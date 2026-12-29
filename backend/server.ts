import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { initializeApp, cert, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import scholarshipRoutes from './routes/scholarshipRoutes';
import applicationRoutes from './routes/applicationRoutes';
import notificationRoutes from './routes/notificationRoutes';
import eventRoutes from './routes/eventRoutes';
import paymentRoutes from './routes/paymentRoutes';

dotenv.config();

const serviceAccountPath = path.resolve(__dirname, 'serviceAccountKey.json');
if (!fs.existsSync(serviceAccountPath)) {
    console.error(`Missing Firebase service account file at: ${serviceAccountPath}`);
    console.error('Download your serviceAccountKey.json from Firebase Console -> Project Settings -> Service Accounts and place it in backend/.');
    process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf-8')) as ServiceAccount & {
    project_id?: string;
};

// Initialize Firebase Admin
initializeApp({
    credential: cert(serviceAccount)
});

const db = getFirestore();
const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001,http://localhost:3002,http://localhost:3003')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                callback(null, true); // Allow local dev tools / file://
            }
        },
        credentials: true
    })
);
app.use(express.json({ limit: '10mb' }));

// Pass the database instance to your routes
app.locals.db = db;

// Health & Firestore connectivity check
app.get('/api/health', async (_req, res) => {
    try {
        await db.collection('scholarships').limit(1).get();
        res.json({
            status: 'ok',
            database: 'firebase-firestore',
            projectId: serviceAccount.project_id || null
        });
    } catch (error) {
        res.status(500).json({
            status: 'error',
            database: 'firebase-firestore',
            message: error instanceof Error ? error.message : 'Firestore connection failed'
        });
    }
});

app.use('/api/scholarships', scholarshipRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/payments', paymentRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Connected to Firebase Firestore (project: ${serviceAccount.project_id || 'unknown'})`);
});
