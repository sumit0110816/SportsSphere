import express from 'express';

const router = express.Router();

export interface PlatformNotification {
    id?: string;
    targetAudience: 'all' | 'athletes' | 'coaches' | 'organizers';
    title: string;
    message: string;
    type: 'info' | 'success' | 'warning' | 'alert';
    eventId?: string;
    eventTitle?: string;
    eventStatus?: string;
    read: boolean;
    createdAt: string;
}

// Create a notification (e.g., Admin approving/rejecting an event)
router.post('/', async (req, res) => {
    try {
        const { targetAudience, title, message, type, eventId, eventTitle, eventStatus } = req.body;
        if (!title || !message) {
            return res.status(400).json({ message: 'title and message are required' });
        }

        const db = req.app.locals.db;
        const newNotif: PlatformNotification = {
            targetAudience: targetAudience || 'organizers',
            title: String(title).trim(),
            message: String(message).trim(),
            type: type || 'success',
            eventId: eventId ? String(eventId) : undefined,
            eventTitle: eventTitle ? String(eventTitle) : undefined,
            eventStatus: eventStatus ? String(eventStatus) : undefined,
            read: false,
            createdAt: new Date().toISOString()
        };

        const docRef = await db.collection('notifications').add(newNotif);
        res.status(201).json({ id: docRef.id, ...newNotif });
    } catch (error) {
        res.status(500).json({ message: 'Error creating notification', error });
    }
});

// Get notifications (optionally filtered by ?audience=organizers)
router.get('/', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const audience = req.query.audience ? String(req.query.audience) : null;

        const snapshot = await db.collection('notifications').orderBy('createdAt', 'desc').get();
        let notifications = snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));

        if (audience) {
            notifications = notifications.filter(
                (n: any) => n.targetAudience === audience || n.targetAudience === 'all'
            );
        }

        res.json(notifications);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching notifications', error });
    }
});

// Mark all notifications for an audience as read
router.patch('/mark-all-read', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const audience = req.body.audience ? String(req.body.audience) : 'organizers';

        const snapshot = await db.collection('notifications').where('read', '==', false).get();
        const batch = db.batch();
        let updatedCount = 0;

        snapshot.docs.forEach((doc: any) => {
            const data = doc.data();
            if (data.targetAudience === audience || data.targetAudience === 'all') {
                batch.update(doc.ref, { read: true });
                updatedCount++;
            }
        });

        if (updatedCount > 0) {
            await batch.commit();
        }

        res.json({ message: 'Notifications marked as read', updatedCount });
    } catch (error) {
        res.status(500).json({ message: 'Error updating notifications', error });
    }
});

export default router;
