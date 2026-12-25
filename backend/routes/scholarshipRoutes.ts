import express from 'express';
import type { Scholarship } from '../models/Scholarship';

const router = express.Router();

// Admin: Create a scholarship
router.post('/', async (req, res) => {
    try {
        const { title, provider, grant, description, deadline, eligibility, slots, sport } = req.body;
        if (!title || !deadline || !eligibility) {
            return res.status(400).json({ message: 'title, deadline, and eligibility are required' });
        }

        const db = req.app.locals.db;
        const newScholarship: Scholarship = {
            title: String(title).trim(),
            provider: String(provider || 'SportSync Foundation').trim(),
            grant: String(grant || 'Merit Sports Grant').trim(),
            description: String(description || '').trim(),
            deadline: String(deadline).trim(),
            eligibility: String(eligibility).trim(),
            slots: String(slots || 'Open Slots').trim(),
            sport: sport ? String(sport).trim() : 'All Sports',
            status: 'open',
            createdAt: new Date().toISOString()
        };

        const docRef = await db.collection('scholarships').add(newScholarship);
        res.status(201).json({ _id: docRef.id, id: docRef.id, ...newScholarship });
    } catch (error) {
        res.status(500).json({ message: 'Error creating scholarship', error });
    }
});

// Admin: Get all scholarships
router.get('/', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const snapshot = await db.collection('scholarships').orderBy('createdAt', 'desc').get();
        const scholarships = snapshot.docs.map((doc: any) => ({ _id: doc.id, id: doc.id, ...doc.data() }));
        res.json(scholarships);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching scholarships', error });
    }
});

// Athlete: Get active scholarships
router.get('/active', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const snapshot = await db.collection('scholarships').where('status', '==', 'open').get();
        const scholarships = snapshot.docs.map((doc: any) => ({ _id: doc.id, id: doc.id, ...doc.data() }));
        res.json(scholarships);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching active scholarships', error });
    }
});

// Admin: Update scholarship status (open/closed)
router.patch('/:id/status', async (req, res) => {
    try {
        const { status } = req.body;
        if (status !== 'open' && status !== 'closed') {
            return res.status(400).json({ message: 'status must be "open" or "closed"' });
        }
        const db = req.app.locals.db;
        await db.collection('scholarships').doc(req.params.id).update({ status });
        res.json({ message: 'Scholarship status updated successfully', status });
    } catch (error) {
        res.status(500).json({ message: 'Error updating scholarship status', error });
    }
});

// Admin: Delete a scholarship
router.delete('/:id', async (req, res) => {
    try {
        const db = req.app.locals.db;
        await db.collection('scholarships').doc(req.params.id).delete();
        res.json({ message: 'Scholarship deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting scholarship', error });
    }
});

export default router;
