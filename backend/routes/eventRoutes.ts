import express from 'express';

const router = express.Router();

const getSportPoster = (sport: string): string => {
    const s = (sport || '').toLowerCase();
    if (s.includes('basketball')) return 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=800&q=80';
    if (s.includes('badminton')) return 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80';
    if (s.includes('football') || s.includes('soccer')) return 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=800&q=80';
    if (s.includes('swim') || s.includes('aquatic')) return 'https://images.unsplash.com/photo-1519315901367-f34ff9154487?auto=format&fit=crop&w=800&q=80';
    if (s.includes('cricket')) return 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=800&q=80';
    return 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=800&q=80';
};

// Organizer: Create a new event (supports both College & Open Walk-in Local Talent)
router.post('/', async (req, res) => {
    try {
        const {
            title,
            sport,
            organizerName,
            college,
            venue,
            city,
            date,
            dates,
            circuitTier,
            eligibilityScope,
            walkInAllowed,
            registrationFee,
            prizePool,
            maxTeams,
            posterUrl
        } = req.body;

        if (!title || !sport || !venue) {
            return res.status(400).json({ message: 'title, sport, and venue are required' });
        }

        const isWalkIn =
            Boolean(walkInAllowed) ||
            eligibilityScope === 'walkin_open' ||
            circuitTier === 'Local Community' ||
            circuitTier === 'Open Walk-in';

        const db = req.app.locals.db;
        const newEvent = {
            title: String(title).trim(),
            sport: String(sport).trim(),
            organizerId: req.body.organizerId || 'org_local',
            organizerName: String(organizerName || 'Local Organizer').trim(),
            college: String(college || (isWalkIn ? 'Local Community Open' : 'SportsSync Partner')).trim(),
            venue: String(venue).trim(),
            city: String(city || 'Local City Hub').trim(),
            dates: dates || { start: String(date || 'Upcoming'), end: String(date || 'Upcoming') },
            circuitTier: circuitTier || (isWalkIn ? 'Open Walk-in' : 'University'),
            eligibilityScope: isWalkIn ? 'walkin_open' : 'college',
            walkInAllowed: isWalkIn,
            registrationFee: Number(registrationFee) || 0,
            prizePool: String(prizePool || 'Medals & Certificates').trim(),
            maxTeams: Number(maxTeams) || 32,
            registeredCount: 0,
            posterUrl: posterUrl || getSportPoster(sport),
            status: 'pending',
            submittedAt: new Date().toISOString(),
            isAiSanctioned: false
        };

        const docRef = await db.collection('events').add(newEvent);
        res.status(201).json({ id: docRef.id, ...newEvent });
    } catch (error) {
        res.status(500).json({ message: 'Error creating event', error });
    }
});

// Admin: Get all events
router.get('/', async (_req, res) => {
    try {
        const db = _req.app.locals.db;
        const snapshot = await db.collection('events').orderBy('submittedAt', 'desc').get();
        const events = snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));
        res.json(events);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching events', error });
    }
});

// Athlete / Walk-in Talent: Get published/approved events
router.get('/published', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const snapshot = await db.collection('events').get();
        const events = snapshot.docs
            .map((doc: any) => ({ id: doc.id, ...doc.data() }))
            .filter((e: any) => e.status === 'published' || e.status === 'approved');
        res.json(events);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching published events', error });
    }
});

// Admin: Update event status (approved, published, rejected, cancelled)
router.patch('/:id/status', async (req, res) => {
    try {
        const { status, reason } = req.body;
        if (!['draft', 'pending', 'approved', 'published', 'rejected', 'cancelled'].includes(status)) {
            return res.status(400).json({ message: 'Invalid event status' });
        }

        const db = req.app.locals.db;
        const docRef = db.collection('events').doc(req.params.id);
        const snap = await docRef.get();
        if (!snap.exists) {
            return res.status(404).json({ message: 'Event not found in Firestore' });
        }

        const updatePayload: Record<string, any> = { status };
        if (reason) updatePayload.rejectionReason = String(reason);
        await docRef.update(updatePayload);

        res.json({ message: 'Event status updated', status });
    } catch (error) {
        res.status(500).json({ message: 'Error updating event status', error });
    }
});

export default router;
