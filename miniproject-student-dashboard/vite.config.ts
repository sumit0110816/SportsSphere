import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import fs from 'fs';
import path from 'path';

function sharedSyncPlugin(): Plugin {
  const dbPath = path.resolve(__dirname, '../sharedSyncDb.json');

  const readDb = () => {
    try {
      if (fs.existsSync(dbPath)) {
        return JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
      }
    } catch (e) {
      console.error('Error reading sharedSyncDb in student dashboard:', e);
    }
    return { users: [], coachApplications: [], organizerApplications: [], events: [] };
  };

  const writeDb = (data: any) => {
    try {
      fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error writing sharedSyncDb in student dashboard:', e);
    }
  };

  return {
    name: 'shared-sync-student-plugin',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/sync')) {
          return next();
        }

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        if (req.url?.startsWith('/api/sync/events') && req.method === 'GET') {
          const db = readDb();
          const events = Array.isArray(db.events) ? db.events : [];
          res.end(JSON.stringify({ events }));
          return;
        }

        if (req.url?.startsWith('/api/sync/notifications') && req.method === 'GET') {
          const db = readDb();
          const allNotifs = Array.isArray(db.notifications) ? db.notifications : [];
          const urlObj = new URL(req.url, 'http://localhost');
          const target = urlObj.searchParams.get('target');
          const notifications = target && target !== 'all'
            ? allNotifs.filter((n: any) => n.target === 'all' || n.target === target || n.target === 'athletes' || n.targetAudience === 'all' || n.targetAudience === 'athletes')
            : allNotifs;
          res.end(JSON.stringify({ notifications }));
          return;
        }

        if (req.url?.startsWith('/api/sync/scholarships') && req.method === 'GET') {
          const db = readDb();
          const scholarships = Array.isArray(db.scholarships) ? db.scholarships : [];
          res.end(JSON.stringify({ scholarships }));
          return;
        }

        if (req.url?.startsWith('/api/sync/scholarship-applications') && req.method === 'GET') {
          const db = readDb();
          const allApps = Array.isArray(db.scholarshipApplications) ? db.scholarshipApplications : [];
          const urlObj = new URL(req.url, 'http://localhost');
          const email = urlObj.searchParams.get('applicantEmail')?.toLowerCase();
          const uid = urlObj.searchParams.get('applicantUid');
          const applications = email
            ? allApps.filter((a: any) => a.applicantEmail?.toLowerCase() === email || a.applicantUid === uid)
            : allApps;
          res.end(JSON.stringify({ applications }));
          return;
        }

        if (req.url?.startsWith('/api/sync/registrations') && req.method === 'GET') {
          const db = readDb();
          const allRegs = Array.isArray(db.registrations) ? db.registrations : [];
          const urlObj = new URL(req.url, 'http://localhost');
          const email = urlObj.searchParams.get('email')?.toLowerCase();
          const registrations = email
            ? allRegs.filter((r: any) => !r.athleteEmail || r.athleteEmail.toLowerCase() === email)
            : allRegs;
          res.end(JSON.stringify({ registrations }));
          return;
        }

        if (req.url?.startsWith('/api/sync/athlete-cv') && req.method === 'GET') {
          const db = readDb();
          const cvs = Array.isArray(db.athleteCvs) ? db.athleteCvs : [];
          const urlObj = new URL(req.url, 'http://localhost');
          const handle = urlObj.searchParams.get('handle')?.toLowerCase().replace(/^@/, '');
          const uid = urlObj.searchParams.get('uid');
          const email = urlObj.searchParams.get('email')?.toLowerCase();
          const name = urlObj.searchParams.get('name')?.toLowerCase();

          const cv = cvs.find((c: any) => {
            if (uid && c.userId && c.userId === uid) return true;
            if (email && (c.email?.toLowerCase() === email || c.profile?.email?.toLowerCase() === email)) return true;
            if (handle && (c.profile?.handle || '').toLowerCase().replace(/^@/, '') === handle) return true;
            if (name && (c.profile?.name || '').toLowerCase() === name) return true;
            return false;
          });
          res.end(JSON.stringify({ found: Boolean(cv), cv: cv || null, cvs }));
          return;
        }

        if (req.url === '/api/sync/publish-event' && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const payload = JSON.parse(body || '{}');
              const db = readDb();
              if (!Array.isArray(db.events)) {
                db.events = [];
              }
              const existingIdx = db.events.findIndex((e: any) => e.id === payload.id);
              const publishedEvent = {
                id: payload.id || `evt-${Date.now()}`,
                title: payload.title,
                subtitle: payload.subtitle || "Men's & Women's • Intercollegiate Tournament",
                sport: payload.sport || 'Football',
                date: payload.date || 'Dec 15, 2026',
                daysLeft: payload.daysLeft || 14,
                venue: payload.venue || 'University Sports Complex',
                city: payload.city || 'National Campus Arena',
                registeredCount: payload.registeredCount || 0,
                totalCapacity: payload.totalCapacity || 16,
                status: payload.status || 'Open',
                fee: payload.fee || '₹500 / team',
                feeAmount: payload.feeAmount ?? 500,
                paymentCollectionMethod: payload.paymentCollectionMethod || 'both',
                paymentQrUrl: payload.paymentQrUrl || '',
                paymentQrPublicId: payload.paymentQrPublicId || '',
                paymentUpiId: payload.paymentUpiId || '',
                paymentAccountName: payload.paymentAccountName || '',
                organizerName: payload.organizerName || 'Verified Collegiate Organizer',
                publishedAt: new Date().toISOString(),
              };

              if (existingIdx >= 0) {
                db.events[existingIdx] = { ...db.events[existingIdx], ...publishedEvent };
              } else {
                db.events.unshift(publishedEvent);
              }

              writeDb(db);
              res.end(JSON.stringify({ success: true, event: publishedEvent }));
              return;
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
              return;
            }
          });
          return;
        }

        if (req.url === '/api/sync/apply-scholarship' && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const payload = JSON.parse(body || '{}');
              const db = readDb();
              if (!Array.isArray(db.scholarshipApplications)) db.scholarshipApplications = [];
              const newApplication = {
                id: payload.id || `sch_app_${Date.now()}`,
                scholarshipId: payload.scholarshipId,
                scholarshipTitle: payload.scholarshipTitle,
                applicantUid: payload.applicantUid || `usr_${Date.now()}`,
                applicantName: payload.applicantName,
                applicantEmail: payload.applicantEmail,
                applicantCollege: payload.applicantCollege,
                sport: payload.sport,
                achievements: payload.achievements,
                metricRecord: payload.metricRecord,
                documentUrl: payload.documentUrl || 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=80',
                status: 'pending',
                submittedAt: new Date().toISOString(),
                reviewedAt: null,
                reviewNotes: '',
              };
              db.scholarshipApplications.unshift(newApplication);
              writeDb(db);
              res.end(JSON.stringify({ success: true, application: newApplication }));
              return;
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
              return;
            }
          });
          return;
        }

        if (req.url === '/api/sync/register-event' && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const payload = JSON.parse(body || '{}');
              const db = readDb();
              if (!Array.isArray(db.registrations)) db.registrations = [];
              const reg = {
                id: payload.id || `reg-${Date.now()}`,
                competitionId: payload.competitionId || '',
                competitionTitle: payload.competitionTitle || 'Tournament Entry',
                category: payload.category || 'Collegiate Division',
                appliedDate: payload.appliedDate || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                eventDate: payload.eventDate || 'Upcoming',
                venue: payload.venue || 'Sanctioned Arena',
                fee: payload.fee || '₹500 (Paid)',
                feeAmount: Number(payload.feeAmount || 0),
                feeStatus: payload.feeStatus || (Number(payload.feeAmount || 0) === 0 ? 'Waived' : 'Paid'),
                paymentId: payload.paymentId || '',
                paymentProofUrl: payload.paymentProofUrl || '',
                paymentMethod: payload.paymentMethod || (Number(payload.feeAmount || 0) === 0 ? 'Free' : 'UPI QR Scanner'),
                status: payload.status || 'Confirmed',
                organizerStatus: payload.organizerStatus || 'Pending',
                bibNumber: payload.bibNumber || `SS-${Math.floor(1000 + Math.random() * 9000)}`,
                laneInfo: payload.laneInfo || `Heat ${Math.floor(1 + Math.random() * 4)}, Lane ${Math.floor(1 + Math.random() * 8)}`,
                qrCodeSeed: payload.qrCodeSeed || `SS-${Date.now()}`,
                athleteName: payload.athleteName || 'Student Athlete',
                athleteEmail: payload.athleteEmail || '',
                athleteUid: payload.athleteUid || '',
                teamOrCollege: payload.teamOrCollege || 'Varsity Squad',
                createdAt: new Date().toISOString(),
              };
              db.registrations.unshift(reg);
              if (Array.isArray(db.events) && reg.competitionId) {
                const ev = db.events.find((e: any) => e.id === reg.competitionId);
                if (ev) ev.registeredCount = (Number(ev.registeredCount) || 0) + 1;
              }
              if (!Array.isArray(db.notifications)) db.notifications = [];
              db.notifications.unshift({
                id: `notif-pay-${Date.now()}`,
                target: 'organizers',
                targetAudience: 'organizers',
                type: 'payment',
                title: Number(reg.feeAmount) > 0
                  ? `Payment Received: ₹${reg.feeAmount} from ${reg.athleteName}`
                  : `New Free Registration: ${reg.athleteName}`,
                message: Number(reg.feeAmount) > 0
                  ? `${reg.competitionTitle} • UTR/Ref: ${reg.paymentId || 'Verified'}`
                  : `${reg.competitionTitle} • Free Entry`,
                eventId: reg.competitionId,
                paymentId: reg.paymentId,
                amount: reg.feeAmount,
                createdAt: new Date().toISOString(),
                read: false,
              });
              writeDb(db);
              res.end(JSON.stringify({ success: true, registration: reg }));
              return;
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
              return;
            }
          });
          return;
        }

        if (req.url === '/api/sync/save-athlete-cv' && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const payload = JSON.parse(body || '{}');
              const db = readDb();
              if (!Array.isArray(db.athleteCvs)) db.athleteCvs = [];
              const handle = String(payload.profile?.handle || 'student_athlete').toLowerCase().replace(/^@/, '');
              const uid = payload.userId || '';
              const email = String(payload.email || payload.profile?.email || '').toLowerCase();
              const idx = db.athleteCvs.findIndex(
                (c: any) =>
                  (uid && c.userId === uid) ||
                  (email && (c.email?.toLowerCase() === email || c.profile?.email?.toLowerCase() === email)) ||
                  (c.profile?.handle || '').toLowerCase().replace(/^@/, '') === handle
              );
              const cvRecord = {
                ...payload,
                updatedAt: new Date().toISOString(),
              };
              if (idx >= 0) {
                db.athleteCvs[idx] = cvRecord;
              } else {
                db.athleteCvs.unshift(cvRecord);
              }
              writeDb(db);
              res.end(JSON.stringify({ success: true, cv: cvRecord }));
              return;
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
              return;
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), sharedSyncPlugin()],
    resolve: {
      alias: {
        '@': import.meta.dirname,
      },
    },
    server: {
      host: true,
      port: 3000,
      strictPort: true,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
