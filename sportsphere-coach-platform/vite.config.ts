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
      console.error('Error reading sharedSyncDb in coach platform:', e);
    }
    return { users: [], coachApplications: [], organizerApplications: [], events: [] };
  };

  const writeDb = (data: any) => {
    try {
      fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error writing sharedSyncDb in coach platform:', e);
    }
  };

  return {
    name: 'shared-sync-coach-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.startsWith('/api/live-news') && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Access-Control-Allow-Origin', '*');
          const decodeHtml = (s: string) =>
            s
              .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
              .replace(/<[^>]+>/g, ' ')
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&#39;/g, "'")
              .replace(/\s+/g, ' ')
              .trim();
          const inferCategory = (text: string) => {
            const t = text.toLowerCase();
            if (t.includes('football') || t.includes('soccer') || t.includes('isl') || t.includes('premier league') || t.includes('fifa')) return 'Football';
            if (t.includes('cricket') || t.includes('ipl') || t.includes('bcci') || t.includes('test match')) return 'Cricket';
            if (t.includes('basketball') || t.includes('nba')) return 'Basketball';
            if (t.includes('athletic') || t.includes('sprint') || t.includes('marathon') || t.includes('javelin') || t.includes('track')) return 'Athletics';
            if (t.includes('olympic') || t.includes('federation') || t.includes('sai') || t.includes('khelo')) return 'Regulations';
            return 'Scouting';
          };
          const parseRss = (xml: string, scope: 'national' | 'international', defaultSource: string) => {
            const items: any[] = [];
            const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
            for (const block of itemMatches.slice(0, 10)) {
              const title = decodeHtml((block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
              const link = decodeHtml((block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '');
              const pubDate = decodeHtml((block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
              const rawDesc = (block.match(/<description\b[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || '';
              const summary = decodeHtml(rawDesc).slice(0, 220) || title;
              const source = decodeHtml((block.match(/<source\b[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || defaultSource);
              const thumb =
                (block.match(/<media:thumbnail[^>]*url=["']([^"']+)["']/i) || [])[1] ||
                (block.match(/<enclosure[^>]*url=["']([^"']+)["']/i) || [])[1] ||
                '';
              if (!title) continue;
              const category = inferCategory(`${title} ${summary}`);
              const ts = pubDate ? new Date(pubDate) : new Date();
              const timeStr = Number.isNaN(ts.getTime())
                ? 'Live'
                : ts.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
              items.push({
                id: `live-${scope}-${Buffer.from(link || title).toString('base64').slice(0, 14)}`,
                title,
                category,
                tag: source.toUpperCase(),
                scope,
                summary,
                content: `${summary}\n\nSource: ${source}\nPublished: ${pubDate || timeStr}`,
                source,
                sourceUrl: link,
                timestamp: timeStr,
                readTime: '2 min read',
                image: thumb,
              });
            }
            return items;
          };

          try {
            const [inRes, bbcRes] = await Promise.allSettled([
              fetch('https://news.google.com/rss/search?q=india+sports+athletics+football+cricket&hl=en-IN&gl=IN&ceid=IN:en', {
                headers: { 'User-Agent': 'SportSync/1.0' },
              }).then((r) => (r.ok ? r.text() : '')),
              fetch('https://feeds.bbci.co.uk/sport/rss.xml', {
                headers: { 'User-Agent': 'SportSync/1.0' },
              }).then((r) => (r.ok ? r.text() : '')),
            ]);
            const inItems = inRes.status === 'fulfilled' && inRes.value ? parseRss(inRes.value, 'national', 'India Sports') : [];
            const bbcItems = bbcRes.status === 'fulfilled' && bbcRes.value ? parseRss(bbcRes.value, 'international', 'BBC Sport') : [];
            const articles = [...inItems.slice(0, 8), ...bbcItems.slice(0, 8)];
            res.end(JSON.stringify({ success: true, fetchedAt: new Date().toISOString(), articles }));
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, articles: [], error: String(err) }));
          }
          return;
        }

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

        if (req.url?.startsWith('/api/sync/registrations') && req.method === 'GET') {
          const db = readDb();
          const registrations = Array.isArray(db.registrations) ? db.registrations : [];
          res.end(JSON.stringify({ registrations }));
          return;
        }

        if (req.url?.startsWith('/api/sync/notifications') && req.method === 'GET') {
          const db = readDb();
          const allNotifs = Array.isArray(db.notifications) ? db.notifications : [];
          const urlObj = new URL(req.url, 'http://localhost');
          const target = urlObj.searchParams.get('target');
          const notifications = target && target !== 'all'
            ? allNotifs.filter((n: any) => n.target === 'all' || n.target === target || n.target === 'coaches' || n.targetAudience === 'all' || n.targetAudience === 'coaches')
            : allNotifs;
          res.end(JSON.stringify({ notifications }));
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
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
              return;
            }
          });
          return;
        }

        if (req.url === '/api/sync/register' && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const payload = JSON.parse(body || '{}');
              const db = readDb();
              if (!Array.isArray(db.registrations)) db.registrations = [];
              const regRecord = {
                id: payload.id || `coach-reg-${Date.now()}`,
                registrationId: payload.registrationId || payload.id || `coach-reg-${Date.now()}`,
                competitionId: payload.eventId || payload.competitionId || '',
                competitionTitle: payload.eventTitle || payload.competitionTitle || 'Tournament Entry',
                category: payload.sport || 'Athletics',
                appliedDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                eventDate: payload.eventDate || 'Upcoming',
                venue: payload.venue || 'Sanctioned Arena',
                fee: Number(payload.feeAmount || 0) > 0 ? `₹${Number(payload.feeAmount)}` : 'Free',
                feeAmount: Number(payload.feeAmount || 0),
                feeStatus: Number(payload.feeAmount || 0) > 0 ? 'Pending' : 'Waived',
                paymentId: payload.paymentId || '',
                paymentProofUrl: payload.paymentProofUrl || '',
                paymentMethod: payload.paymentMethod || 'Free',
                status: 'Pending',
                organizerStatus: 'Pending',
                athleteName: payload.athleteName || 'Coach Squad',
                athleteEmail: payload.athleteEmail || '',
                phone: payload.phone || '',
                teamOrCollege: payload.teamName || 'Coach Squad',
                participationType: 'Team',
                registeredByRole: 'coach',
                createdAt: new Date().toISOString(),
              };
              db.registrations.unshift(regRecord);
              writeDb(db);
              res.end(JSON.stringify({ success: true, registration: regRecord }));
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
      port: 3002,
      strictPort: true,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
