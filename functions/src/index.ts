import * as crypto from 'crypto';
import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

// Configure these in Firebase Secret Manager (never expose in frontend code):
// firebase functions:secrets:set CLOUDINARY_API_KEY
// firebase functions:secrets:set CLOUDINARY_API_SECRET
const CLOUDINARY_API_KEY = defineSecret('CLOUDINARY_API_KEY');
const CLOUDINARY_API_SECRET = defineSecret('CLOUDINARY_API_SECRET');

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'ksh8nmnu';
const ALLOWED_FOLDER_PREFIX = 'sportsync/';
const ALLOWED_IMAGE_FORMATS = new Set(['jpg', 'jpeg', 'png']);
const ALLOWED_VIDEO_FORMATS = new Set(['mp4', 'webm']);
const MAX_IMAGE_BYTES = (Number(process.env.MAX_IMAGE_SIZE_MB) || 10) * 1024 * 1024;
const MAX_VIDEO_BYTES = (Number(process.env.MAX_VIDEO_SIZE_MB) || 50) * 1024 * 1024;
const MAX_VIDEO_DURATION_SEC = Number(process.env.MAX_VIDEO_DURATION_SEC) || 30;

function signCloudinaryParams(params: Record<string, string | number>, apiSecret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex');
}

async function verifyBearerUser(req: { headers: Record<string, string | string[] | undefined> }) {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing or invalid Authorization Bearer token.');
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  return admin.auth().verifyIdToken(idToken);
}

async function destroyCloudinaryAsset(
  publicId: string,
  resourceType: 'image' | 'video',
  apiKey: string,
  apiSecret: string
) {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams({ public_id: publicId, timestamp }, apiSecret);

  const form = new URLSearchParams();
  form.set('public_id', publicId);
  form.set('api_key', apiKey);
  form.set('timestamp', String(timestamp));
  form.set('signature', signature);

  await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/destroy`, {
    method: 'POST',
    body: form,
  });
}

/**
 * 1. Generate signed upload parameters for production Cloudinary uploads
 */
export const getCloudinaryUploadSignature = onRequest(
  { cors: true, secrets: [CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    try {
      await verifyBearerUser(req);
      const folder = String(req.body?.folder || 'sportsync/highlights');
      if (!folder.startsWith(ALLOWED_FOLDER_PREFIX)) {
        res.status(400).json({ error: 'Invalid target folder.' });
        return;
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const apiKey = CLOUDINARY_API_KEY.value();
      const apiSecret = CLOUDINARY_API_SECRET.value();
      const signature = signCloudinaryParams({ folder, timestamp }, apiSecret);

      res.status(200).json({ signature, timestamp, apiKey, cloudName: CLOUD_NAME, folder });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Unauthorized' });
    }
  }
);

/**
 * 2. Trusted server-side media validation before publishing highlight to Firestore
 */
export const validateAndPublishHighlight = onRequest(
  { cors: true, secrets: [CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    try {
      const decodedUser = await verifyBearerUser(req);
      const { athleteName, sport, caption, publicId, mediaType } = req.body || {};

      if (!publicId || typeof publicId !== 'string' || !publicId.startsWith(ALLOWED_FOLDER_PREFIX)) {
        res.status(400).json({ error: 'Invalid Cloudinary publicId.' });
        return;
      }

      if (mediaType !== 'image' && mediaType !== 'video') {
        res.status(400).json({ error: 'Invalid mediaType. Must be image or video.' });
        return;
      }

      const apiKey = CLOUDINARY_API_KEY.value();
      const apiSecret = CLOUDINARY_API_SECRET.value();
      const basicAuth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');

      // Query Cloudinary Admin Resource API for trusted metadata
      const resourceRes = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/resources/${mediaType}/upload/${encodeURIComponent(publicId)}`,
        {
          headers: { Authorization: `Basic ${basicAuth}` },
        }
      );

      if (!resourceRes.ok) {
        res.status(400).json({ error: 'Uploaded media could not be verified on Cloudinary.' });
        return;
      }

      const asset = (await resourceRes.json()) as {
        secure_url: string;
        format: string;
        bytes: number;
        duration?: number;
      };

      const format = (asset.format || '').toLowerCase();
      const bytes = Number(asset.bytes || 0);
      const duration = Number(asset.duration || 0);

      if (mediaType === 'image') {
        if (!ALLOWED_IMAGE_FORMATS.has(format) || bytes > MAX_IMAGE_BYTES) {
          await destroyCloudinaryAsset(publicId, 'image', apiKey, apiSecret);
          res.status(400).json({ error: 'Image failed server-side format or size validation and was removed.' });
          return;
        }
      } else {
        if (!ALLOWED_VIDEO_FORMATS.has(format) || bytes > MAX_VIDEO_BYTES || duration > MAX_VIDEO_DURATION_SEC) {
          await destroyCloudinaryAsset(publicId, 'video', apiKey, apiSecret);
          res.status(400).json({
            error: `Video failed server-side validation (duration=${duration}s, max=${MAX_VIDEO_DURATION_SEC}s) and was removed.`,
          });
          return;
        }
      }

      const docRef = await db.collection('highlights').add({
        userId: decodedUser.uid,
        athleteName: String(athleteName || decodedUser.name || 'SportSync Athlete'),
        sport: String(sport || 'Athletics'),
        caption: String(caption || ''),
        mediaUrl: asset.secure_url,
        publicId,
        mediaType,
        duration: mediaType === 'video' ? Math.round(duration * 10) / 10 : 0,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        status: 'published',
      });

      res.status(200).json({ success: true, id: docRef.id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Server validation failed' });
    }
  }
);

/**
 * 3. Ownership-verified highlight and Cloudinary asset deletion
 */
export const deleteHighlightAsset = onRequest(
  { cors: true, secrets: [CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    try {
      const decodedUser = await verifyBearerUser(req);
      const { highlightId } = req.body || {};
      if (!highlightId || typeof highlightId !== 'string') {
        res.status(400).json({ error: 'Missing highlightId.' });
        return;
      }

      const docRef = db.collection('highlights').doc(highlightId);
      const snap = await docRef.get();
      if (!snap.exists) {
        res.status(404).json({ error: 'Highlight not found.' });
        return;
      }

      const data = snap.data() as { userId?: string; publicId?: string; mediaType?: 'image' | 'video' };
      const isAdmin = decodedUser.admin === true;
      if (data.userId !== decodedUser.uid && !isAdmin) {
        res.status(403).json({ error: 'Forbidden: You do not own this highlight.' });
        return;
      }

      if (data.publicId) {
        await destroyCloudinaryAsset(
          data.publicId,
          data.mediaType === 'image' ? 'image' : 'video',
          CLOUDINARY_API_KEY.value(),
          CLOUDINARY_API_SECRET.value()
        );
      }

      await docRef.delete();
      res.status(200).json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Delete failed' });
    }
  }
);
