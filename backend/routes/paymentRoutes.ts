import { Router, type Request, type Response } from 'express';
import crypto from 'crypto';
import type { Firestore } from 'firebase-admin/firestore';

const router = Router();

function getRazorpayCredentials() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  return {
    keyId,
    keySecret,
    isConfigured: Boolean(keyId && keySecret && !keyId.includes('YOUR_')),
  };
}

/**
 * GET /api/payments/config
 * Returns whether live/test Razorpay API keys are configured on the backend.
 */
router.get('/config', (_req: Request, res: Response) => {
  const { keyId, isConfigured } = getRazorpayCredentials();
  res.json({
    configured: isConfigured,
    keyId: isConfigured ? keyId : '',
    mode: isConfigured ? 'live' : 'sandbox',
  });
});

/**
 * POST /api/payments/create-order
 * Creates a Razorpay order via Razorpay REST API (or returns a sandbox order if keys are not configured).
 */
router.post('/create-order', async (req: Request, res: Response) => {
  try {
    const { amount, eventId, eventTitle, athleteName, athleteEmail } = req.body || {};
    const numericAmount = Number(amount || 0);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      res.status(400).json({ success: false, error: 'Valid positive payment amount (INR) is required.' });
      return;
    }

    const amountPaise = Math.round(numericAmount * 100);
    const receipt = `ss_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
    const { keyId, keySecret, isConfigured } = getRazorpayCredentials();
    const db = req.app.locals.db as Firestore | undefined;

    if (isConfigured) {
      const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt,
          notes: {
            eventId: String(eventId || ''),
            eventTitle: String(eventTitle || ''),
            athleteName: String(athleteName || ''),
            athleteEmail: String(athleteEmail || ''),
          },
        }),
      });

      const orderData = (await rzpRes.json()) as { id?: string; error?: { description?: string } };
      if (!rzpRes.ok || !orderData.id) {
        res.status(502).json({
          success: false,
          error: orderData?.error?.description || 'Failed to create Razorpay order.',
        });
        return;
      }

      if (db) {
        await db.collection('paymentOrders').doc(orderData.id).set({
          orderId: orderData.id,
          amount: numericAmount,
          amountPaise,
          currency: 'INR',
          receipt,
          eventId: String(eventId || ''),
          eventTitle: String(eventTitle || ''),
          athleteName: String(athleteName || ''),
          athleteEmail: String(athleteEmail || ''),
          mode: 'live',
          status: 'created',
          createdAt: new Date().toISOString(),
        }).catch(() => {});
      }

      res.json({
        success: true,
        mode: 'live',
        keyId,
        order: orderData,
      });
      return;
    }

    // Sandbox fallback when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not yet set in backend/.env
    const sandboxOrder = {
      id: `order_sandbox_${Date.now()}`,
      amount: amountPaise,
      currency: 'INR',
      receipt,
      status: 'created',
    };

    if (db) {
      await db.collection('paymentOrders').doc(sandboxOrder.id).set({
        orderId: sandboxOrder.id,
        amount: numericAmount,
        amountPaise,
        currency: 'INR',
        receipt,
        eventId: String(eventId || ''),
        eventTitle: String(eventTitle || ''),
        athleteName: String(athleteName || ''),
        athleteEmail: String(athleteEmail || ''),
        mode: 'sandbox',
        status: 'created',
        createdAt: new Date().toISOString(),
      }).catch(() => {});
    }

    res.json({
      success: true,
      mode: 'sandbox',
      keyId: '',
      order: sandboxOrder,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Order creation failed.',
    });
  }
});

/**
 * POST /api/payments/verify
 * Verifies Razorpay HMAC-SHA256 payment signature (or sandbox test payment).
 */
router.post('/verify', async (req: Request, res: Response) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      mode,
    } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id) {
      res.status(400).json({ success: false, error: 'Missing payment or order ID.' });
      return;
    }

    const { keySecret, isConfigured } = getRazorpayCredentials();
    const db = req.app.locals.db as Firestore | undefined;

    if (mode !== 'sandbox' && isConfigured) {
      if (!razorpay_signature) {
        res.status(400).json({ success: false, error: 'Missing Razorpay signature.' });
        return;
      }
      const expectedSignature = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (expectedSignature !== razorpay_signature) {
        res.status(400).json({ success: false, error: 'Invalid Razorpay payment signature.' });
        return;
      }
    }

    if (db) {
      await db.collection('paymentOrders').doc(String(razorpay_order_id)).set(
        {
          paymentId: String(razorpay_payment_id),
          signature: String(razorpay_signature || 'sandbox_verified'),
          status: 'paid',
          verifiedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    }

    res.json({
      success: true,
      verified: true,
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Payment verification failed.',
    });
  }
});

export default router;
