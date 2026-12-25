import express from 'express';
import type { Application, UploadedDocument } from '../models/Application';

const router = express.Router();

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
const ALLOWED_MIME_PREFIXES = [
    'data:application/pdf;base64,',
    'data:image/jpeg;base64,',
    'data:image/png;base64,'
];

/**
 * Validates that an uploaded document has an allowed extension, MIME header,
 * non-empty size, and valid binary magic bytes (PDF, JPEG, or PNG).
 */
function validateCertificateDocument(
    doc: UploadedDocument | undefined | null,
    label: string
): { valid: boolean; reason?: string } {
    if (!doc || !doc.name || !doc.dataUrl) {
        return { valid: false, reason: `${label} is missing.` };
    }

    const lowerName = String(doc.name).toLowerCase().trim();
    const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasValidExt) {
        return {
            valid: false,
            reason: `${label} ("${doc.name}") must be a .pdf, .jpg, .jpeg, or .png file.`
        };
    }

    const dataUrl = String(doc.dataUrl);
    const matchedPrefix = ALLOWED_MIME_PREFIXES.find((prefix) =>
        dataUrl.toLowerCase().startsWith(prefix)
    );
    if (!matchedPrefix) {
        return {
            valid: false,
            reason: `${label} ("${doc.name}") has an invalid MIME type. Only PDF, JPG, and PNG are allowed.`
        };
    }

    const base64Data = dataUrl.slice(matchedPrefix.length);
    let buffer: Buffer;
    try {
        buffer = Buffer.from(base64Data, 'base64');
    } catch {
        return { valid: false, reason: `${label} ("${doc.name}") has corrupted base64 data.` };
    }

    if (buffer.length < 16) {
        return { valid: false, reason: `${label} ("${doc.name}") is empty or too small.` };
    }
    if (buffer.length > 500 * 1024) {
        return { valid: false, reason: `${label} ("${doc.name}") exceeds the 500 KB per-file limit.` };
    }

    // Check binary magic bytes
    const isPdf = buffer.slice(0, 5).toString('ascii') === '%PDF-';
    const isPng =
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a;
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

    if (matchedPrefix.includes('pdf') && !isPdf) {
        return { valid: false, reason: `${label} ("${doc.name}") is not a valid PDF file.` };
    }
    if (matchedPrefix.includes('png') && !isPng) {
        return { valid: false, reason: `${label} ("${doc.name}") is not a valid PNG image.` };
    }
    if (matchedPrefix.includes('jpeg') && !isJpeg) {
        return { valid: false, reason: `${label} ("${doc.name}") is not a valid JPEG image.` };
    }

    return { valid: true };
}

function validateApplicationDocuments(appData: {
    achievementCertificates?: UploadedDocument[];
    casteIncomeCertificate?: UploadedDocument;
}) {
    const certs = Array.isArray(appData.achievementCertificates) ? appData.achievementCertificates : [];
    const achievementErrors: string[] = [];

    if (certs.length === 0) {
        achievementErrors.push('At least 1 Achievement Certificate is required.');
    } else {
        certs.forEach((cert, idx) => {
            const check = validateCertificateDocument(cert, `Achievement Certificate #${idx + 1}`);
            if (!check.valid && check.reason) achievementErrors.push(check.reason);
        });
    }

    const casteCheck = validateCertificateDocument(
        appData.casteIncomeCertificate,
        'Caste & Income Certificate'
    );

    const errors = [...achievementErrors, ...(casteCheck.valid || !casteCheck.reason ? [] : [casteCheck.reason])];
    return {
        achievementCertsValid: achievementErrors.length === 0,
        casteIncomeCertValid: casteCheck.valid,
        allValid: errors.length === 0,
        notes: errors.length === 0 ? 'All certificates verified (Valid PDF/JPG/PNG format)' : errors.join(' ')
    };
}

// Athlete: Submit an application
router.post('/', async (req, res) => {
    try {
        const {
            scholarshipId,
            scholarshipTitle,
            athleteName,
            athleteEmail,
            sport,
            college,
            gpa,
            casteCategory,
            annualFamilyIncome,
            achievements,
            achievementCertificates,
            casteIncomeCertificate,
            statement
        } = req.body;

        if (!scholarshipId || !athleteName || !athleteEmail || !gpa || !achievements) {
            return res.status(400).json({
                message: 'scholarshipId, athleteName, athleteEmail, gpa, and achievements are required'
            });
        }

        if (!casteCategory || !annualFamilyIncome) {
            return res.status(400).json({
                message: 'Caste category and annual family income are required'
            });
        }

        const docValidation = validateApplicationDocuments({
            achievementCertificates,
            casteIncomeCertificate
        });

        if (!docValidation.allValid) {
            return res.status(400).json({
                message: `Invalid certificate format: ${docValidation.notes}`
            });
        }

        const db = req.app.locals.db;

        // Prevent duplicate applications for the same scholarship by the same athlete
        const existingSnap = await db
            .collection('applications')
            .where('scholarshipId', '==', String(scholarshipId))
            .where('athleteEmail', '==', String(athleteEmail).trim().toLowerCase())
            .get();

        if (!existingSnap.empty) {
            return res.status(409).json({ message: 'You have already applied for this scholarship' });
        }

        const newApp: Application = {
            scholarshipId: String(scholarshipId),
            scholarshipTitle: scholarshipTitle ? String(scholarshipTitle).trim() : '',
            athleteName: String(athleteName).trim(),
            athleteEmail: String(athleteEmail).trim().toLowerCase(),
            sport: sport ? String(sport).trim() : '',
            college: college ? String(college).trim() : '',
            gpa: String(gpa).trim(),
            casteCategory: String(casteCategory).trim(),
            annualFamilyIncome: String(annualFamilyIncome).trim(),
            achievements: String(achievements).trim(),
            achievementCertificates: achievementCertificates.map((c: UploadedDocument) => ({
                ...c,
                formatValid: true
            })),
            casteIncomeCertificate: {
                ...casteIncomeCertificate,
                formatValid: true
            },
            documentValidation: docValidation,
            statement: statement ? String(statement).trim() : '',
            status: 'pending',
            submittedAt: new Date().toISOString()
        };

        const docRef = await db.collection('applications').add(newApp);
        res.status(201).json({ _id: docRef.id, id: docRef.id, ...newApp });
    } catch (error) {
        res.status(500).json({ message: 'Error submitting application', error });
    }
});

// Admin: Get all applications
router.get('/', async (_req, res) => {
    try {
        const db = _req.app.locals.db;
        const snapshot = await db.collection('applications').orderBy('submittedAt', 'desc').get();
        const apps = snapshot.docs.map((doc: any) => {
            const data = doc.data();
            const documentValidation = validateApplicationDocuments(data);
            return {
                _id: doc.id,
                id: doc.id,
                ...data,
                documentValidation
            };
        });
        res.json(apps);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching applications', error });
    }
});

// Athlete: Get applications by athlete email
router.get('/athlete/:email', async (req, res) => {
    try {
        const db = req.app.locals.db;
        const email = String(req.params.email).trim().toLowerCase();
        const snapshot = await db
            .collection('applications')
            .where('athleteEmail', '==', email)
            .get();
        const apps = snapshot.docs.map((doc: any) => ({ _id: doc.id, id: doc.id, ...doc.data() }));
        res.json(apps);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching athlete applications', error });
    }
});

// Admin: Update application status (Enforces valid certificates before approval; otherwise auto-rejects)
router.patch('/:id/status', async (req, res) => {
    try {
        const { status } = req.body;
        if (!['pending', 'approved', 'rejected'].includes(status)) {
            return res.status(400).json({ message: 'status must be pending, approved, or rejected' });
        }

        const db = req.app.locals.db;
        const docRef = db.collection('applications').doc(req.params.id);
        const snap = await docRef.get();
        if (!snap.exists) {
            return res.status(404).json({ message: 'Application not found' });
        }

        const appData = snap.data() as Application;

        if (status === 'approved') {
            const docValidation = validateApplicationDocuments(appData);
            if (!docValidation.allValid) {
                const rejectionReason = `Auto-rejected: ${docValidation.notes}`;
                await docRef.update({
                    status: 'rejected',
                    rejectionReason,
                    documentValidation: docValidation,
                    reviewedAt: new Date().toISOString()
                });
                return res.status(400).json({
                    message: rejectionReason,
                    status: 'rejected',
                    autoRejected: true
                });
            }
        }

        await docRef.update({
            status,
            reviewedAt: new Date().toISOString()
        });
        res.json({ message: 'Status updated successfully', status });
    } catch (error) {
        res.status(500).json({ message: 'Error updating status', error });
    }
});

export default router;
