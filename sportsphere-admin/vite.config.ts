import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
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
      console.error('Error reading sharedSyncDb in admin:', e);
    }
    return { users: [], coachApplications: [], organizerApplications: [] };
  };

  const writeDb = (data: any) => {
    try {
      fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error writing sharedSyncDb in admin:', e);
    }
  };

  return {
    name: 'shared-sync-admin-plugin',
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

        if (req.url === '/api/sync/all' && req.method === 'GET') {
          const db = readDb();
          res.end(JSON.stringify(db));
          return;
        }

        if (req.url?.startsWith('/api/sync/events') && req.method === 'GET') {
          const db = readDb();
          const allEvents = Array.isArray(db.events) ? db.events : [];
          const urlObj = new URL(req.url, 'http://localhost');
          const showAll = urlObj.searchParams.get('all') === 'true';
          const events = showAll
            ? allEvents
            : allEvents.filter((e: any) => e.status === 'published' || e.status === 'Open');
          res.end(JSON.stringify({ events }));
          return;
        }

        if (req.url?.startsWith('/api/sync/notifications') && req.method === 'GET') {
          const db = readDb();
          const allNotifs = Array.isArray(db.notifications) ? db.notifications : [];
          const urlObj = new URL(req.url, 'http://localhost');
          const target = urlObj.searchParams.get('target');
          const notifications = target && target !== 'all'
            ? allNotifs.filter((n: any) => n.target === 'all' || n.target === target)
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

        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const payload = JSON.parse(body || '{}');
              const db = readDb();

              if (req.url === '/api/sync/publish-event') {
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
                  district: payload.district || payload.city || 'Central District',
                  state: payload.state || 'Karnataka',
                  circuitTier: payload.circuitTier || 'District',
                  registeredCount: payload.registeredCount || 0,
                  totalCapacity: payload.totalCapacity || 16,
                  status: payload.status || 'pending',
                  fee: payload.fee || '₹500 / team',
                  feeAmount: payload.feeAmount || 500,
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
              }

              if (req.url === '/api/sync/update-event-status') {
                const { eventId, status, reason } = payload;
                if (!Array.isArray(db.events)) {
                  db.events = [];
                }
                const ev = db.events.find((e: any) => e.id === eventId);
                if (ev) {
                  ev.status = status;
                  if (reason) ev.rejectionReason = reason;
                  ev.sanctionedAt = new Date().toISOString();
                }
                writeDb(db);
                res.end(JSON.stringify({ success: true, event: ev }));
                return;
              }

              if (req.url === '/api/sync/approve') {
                const { id, type, notes } = payload;
                if (type === 'coach') {
                  const app = db.coachApplications.find((c: any) => c.id === id);
                  if (app) {
                    app.status = 'approved';
                    app.reviewedAt = new Date().toISOString();
                    if (notes) app.verificationNotes = notes;
                    const u = db.users.find(
                      (user: any) => user.email?.toLowerCase() === app.email?.toLowerCase()
                    );
                    if (u) {
                      u.status = 'approved';
                      if (!u.roles.includes('coach')) u.roles.push('coach');
                    }
                  }
                } else if (type === 'athlete') {
                  if (!Array.isArray(db.athleteApplications)) db.athleteApplications = [];
                  const app = db.athleteApplications.find((a: any) => a.id === id);
                  if (app) {
                    app.status = 'approved';
                    app.reviewedAt = new Date().toISOString();
                    if (notes) app.verificationNotes = notes;
                    const u = db.users.find(
                      (user: any) => user.email?.toLowerCase() === app.email?.toLowerCase()
                    );
                    if (u) {
                      u.status = 'active';
                      if (!u.roles.includes('student')) u.roles.push('student');
                    }
                  }
                } else if (type === 'organizer') {
                  const app = db.organizerApplications.find((o: any) => o.id === id);
                  if (app) {
                    app.status = 'approved';
                    app.reviewedAt = new Date().toISOString();
                    if (notes) app.verificationNotes = notes;
                    const u = db.users.find(
                      (user: any) =>
                        user.email?.toLowerCase() === app.email?.toLowerCase() ||
                        user.email?.toLowerCase() === app.collegeEmail?.toLowerCase()
                    );
                    if (u) {
                      u.status = 'approved';
                      if (!u.roles.includes('organizer')) u.roles.push('organizer');
                    }
                  }
                }
                writeDb(db);
                res.end(JSON.stringify({ success: true }));
                return;
              }

              if (req.url === '/api/sync/update-user-status') {
                const { uid, status, reason } = payload;
                if (!Array.isArray(db.users)) db.users = [];
                const u = db.users.find((user: any) => user.uid === uid);
                if (u) {
                  u.status = status;
                  if (reason) u.verificationNotes = reason;
                }
                writeDb(db);
                res.end(JSON.stringify({ success: true, user: u }));
                return;
              }

              if (req.url === '/api/sync/update-user-roles') {
                const { uid, roles } = payload;
                if (!Array.isArray(db.users)) db.users = [];
                const u = db.users.find((user: any) => user.uid === uid);
                if (u) {
                  u.roles = roles;
                }
                writeDb(db);
                res.end(JSON.stringify({ success: true, user: u }));
                return;
              }

              if (req.url === '/api/sync/broadcast-notification') {
                if (!Array.isArray(db.notifications)) db.notifications = [];
                const newNotif = {
                  id: payload.id || `notif_${Date.now()}`,
                  title: payload.title,
                  message: payload.message,
                  target: payload.target || 'all',
                  priority: payload.priority || 'medium',
                  sentAt: payload.sentAt || new Date().toISOString(),
                  sentBy: payload.sentBy || 'Platform Governance Admin',
                  readCount: 0,
                };
                db.notifications.unshift(newNotif);
                writeDb(db);
                res.end(JSON.stringify({ success: true, notification: newNotif }));
                return;
              }

              if (req.url === '/api/sync/create-scholarship') {
                if (!Array.isArray(db.scholarships)) db.scholarships = [];
                const newScholarship = {
                  id: payload.id || `sch_${Date.now()}`,
                  title: payload.title,
                  provider: payload.provider || 'State Athletics Board',
                  sport: payload.sport || 'All Sports',
                  grant: payload.grant,
                  eligibility: payload.eligibility,
                  deadline: payload.deadline || 'Dec 31, 2026',
                  slots: payload.slots || '20 Slots',
                  status: payload.status || 'Open',
                  description: payload.description || '',
                  createdAt: new Date().toISOString(),
                };
                db.scholarships.unshift(newScholarship);

                // Automatically notify all athletes & coaches about the new grant opportunity
                if (!Array.isArray(db.notifications)) db.notifications = [];
                db.notifications.unshift({
                  id: `notif_sch_${Date.now()}`,
                  title: `New Grant Live: ${newScholarship.title}`,
                  message: `${newScholarship.provider} has opened applications for "${newScholarship.title}" (${newScholarship.grant}). Review criteria and apply now!`,
                  target: 'all',
                  priority: 'high',
                  sentAt: new Date().toISOString(),
                  sentBy: 'Platform Governance Admin',
                  readCount: 0,
                });

                writeDb(db);
                res.end(JSON.stringify({ success: true, scholarship: newScholarship }));
                return;
              }

              if (req.url === '/api/sync/apply-scholarship') {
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
              }

              if (req.url === '/api/sync/review-scholarship') {
                const { id, status, notes } = payload;
                if (!Array.isArray(db.scholarshipApplications)) db.scholarshipApplications = [];
                const app = db.scholarshipApplications.find((a: any) => a.id === id);
                if (app) {
                  app.status = status;
                  app.reviewedAt = new Date().toISOString();
                  if (notes) app.reviewNotes = notes;

                  // Automatically notify the candidate athlete about their award or update
                  if (!Array.isArray(db.notifications)) db.notifications = [];
                  db.notifications.unshift({
                    id: `notif_review_${Date.now()}`,
                    title: status === 'approved'
                      ? `🏆 Scholarship Awarded: ${app.scholarshipTitle}`
                      : `⚠️ Scholarship Application Update: ${app.scholarshipTitle}`,
                    message: status === 'approved'
                      ? `Congratulations ${app.applicantName}! Your application for "${app.scholarshipTitle}" has been approved by the Admin Governance Board. ${notes || ''}`
                      : `Your application for "${app.scholarshipTitle}" was reviewed. Note: ${notes || 'Criteria requirements not satisfied.'}`,
                    target: 'athletes',
                    recipientEmail: app.applicantEmail,
                    priority: 'high',
                    sentAt: new Date().toISOString(),
                    sentBy: 'Platform Governance Admin',
                    readCount: 0,
                  });
                }
                writeDb(db);
                res.end(JSON.stringify({ success: true, application: app }));
                return;
              }

              if (req.url === '/api/sync/reject') {
                const { id, type, reason } = payload;
                if (type === 'coach') {
                  const app = db.coachApplications.find((c: any) => c.id === id);
                  if (app) {
                    app.status = 'rejected';
                    app.rejectionReason = reason;
                    app.reviewedAt = new Date().toISOString();
                    const u = db.users.find(
                      (user: any) => user.email?.toLowerCase() === app.email?.toLowerCase()
                    );
                    if (u) {
                      u.status = 'rejected';
                      u.verificationNotes = reason;
                    }
                  }
                } else if (type === 'athlete') {
                  if (!Array.isArray(db.athleteApplications)) db.athleteApplications = [];
                  const app = db.athleteApplications.find((a: any) => a.id === id);
                  if (app) {
                    app.status = 'rejected';
                    app.rejectionReason = reason;
                    app.reviewedAt = new Date().toISOString();
                    const u = db.users.find(
                      (user: any) => user.email?.toLowerCase() === app.email?.toLowerCase()
                    );
                    if (u) {
                      u.status = 'rejected';
                      u.verificationNotes = reason;
                    }
                  }
                } else if (type === 'organizer') {
                  const app = db.organizerApplications.find((o: any) => o.id === id);
                  if (app) {
                    app.status = 'rejected';
                    app.rejectionReason = reason;
                    app.reviewedAt = new Date().toISOString();
                    const u = db.users.find(
                      (user: any) =>
                        user.email?.toLowerCase() === app.email?.toLowerCase() ||
                        user.email?.toLowerCase() === app.collegeEmail?.toLowerCase()
                    );
                    if (u) {
                      u.status = 'rejected';
                      u.verificationNotes = reason;
                    }
                  }
                }
                writeDb(db);
                res.end(JSON.stringify({ success: true }));
                return;
              }

              if (req.url === '/api/sync/update-user-status') {
                const { uid, status, reason } = payload;
                if (!Array.isArray(db.users)) db.users = [];
                const u = db.users.find((user: any) => user.uid === uid);
                if (u) {
                  u.status = status;
                  if (reason) u.verificationNotes = reason;
                }
                writeDb(db);
                res.end(JSON.stringify({ success: true, user: u }));
                return;
              }

              if (req.url === '/api/sync/update-user-roles') {
                const { uid, roles } = payload;
                if (!Array.isArray(db.users)) db.users = [];
                const u = db.users.find((user: any) => user.uid === uid);
                if (u) {
                  u.roles = roles;
                }
                writeDb(db);
                res.end(JSON.stringify({ success: true, user: u }));
                return;
              }

              if (req.url === '/api/sync/broadcast-notification') {
                if (!Array.isArray(db.notifications)) db.notifications = [];
                const newNotif = {
                  id: payload.id || `notif_${Date.now()}`,
                  title: payload.title,
                  message: payload.message,
                  target: payload.target || 'all',
                  priority: payload.priority || 'medium',
                  sentAt: payload.sentAt || new Date().toISOString(),
                  sentBy: payload.sentBy || 'Platform Governance Admin',
                  readCount: 0,
                };
                db.notifications.unshift(newNotif);
                writeDb(db);
                res.end(JSON.stringify({ success: true, notification: newNotif }));
                return;
              }

              if (req.url === '/api/sync/create-scholarship') {
                if (!Array.isArray(db.scholarships)) db.scholarships = [];
                const newScholarship = {
                  id: payload.id || `sch_${Date.now()}`,
                  title: payload.title,
                  provider: payload.provider || 'State Athletics Board',
                  sport: payload.sport || 'All Sports',
                  grant: payload.grant,
                  eligibility: payload.eligibility,
                  deadline: payload.deadline || 'Dec 31, 2026',
                  slots: payload.slots || '20 Slots',
                  status: payload.status || 'Open',
                  description: payload.description || '',
                  createdAt: new Date().toISOString(),
                };
                db.scholarships.unshift(newScholarship);

                // Automatically notify all athletes & coaches about the new grant opportunity
                if (!Array.isArray(db.notifications)) db.notifications = [];
                db.notifications.unshift({
                  id: `notif_sch_${Date.now()}`,
                  title: `New Grant Live: ${newScholarship.title}`,
                  message: `${newScholarship.provider} has opened applications for "${newScholarship.title}" (${newScholarship.grant}). Review criteria and apply now!`,
                  target: 'all',
                  priority: 'high',
                  sentAt: new Date().toISOString(),
                  sentBy: 'Platform Governance Admin',
                  readCount: 0,
                });

                writeDb(db);
                res.end(JSON.stringify({ success: true, scholarship: newScholarship }));
                return;
              }

              if (req.url === '/api/sync/apply-scholarship') {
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
              }

              if (req.url === '/api/sync/review-scholarship') {
                const { id, status, notes } = payload;
                if (!Array.isArray(db.scholarshipApplications)) db.scholarshipApplications = [];
                const app = db.scholarshipApplications.find((a: any) => a.id === id);
                if (app) {
                  app.status = status;
                  app.reviewedAt = new Date().toISOString();
                  if (notes) app.reviewNotes = notes;

                  // Automatically notify the candidate athlete about their award or update
                  if (!Array.isArray(db.notifications)) db.notifications = [];
                  db.notifications.unshift({
                    id: `notif_review_${Date.now()}`,
                    title: status === 'approved'
                      ? `🏆 Scholarship Awarded: ${app.scholarshipTitle}`
                      : `⚠️ Scholarship Application Update: ${app.scholarshipTitle}`,
                    message: status === 'approved'
                      ? `Congratulations ${app.applicantName}! Your application for "${app.scholarshipTitle}" has been approved by the Admin Governance Board. ${notes || ''}`
                      : `Your application for "${app.scholarshipTitle}" was reviewed. Note: ${notes || 'Criteria requirements not satisfied.'}`,
                    target: 'athletes',
                    recipientEmail: app.applicantEmail,
                    priority: 'high',
                    sentAt: new Date().toISOString(),
                    sentBy: 'Platform Governance Admin',
                    readCount: 0,
                  });
                }
                writeDb(db);
                res.end(JSON.stringify({ success: true, application: app }));
                return;
              }
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
              return;
            }

            res.end(JSON.stringify({ ok: true }));
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), sharedSyncPlugin()],
  server: {
    host: true,
    port: 3003,
    strictPort: true,
  },
});
