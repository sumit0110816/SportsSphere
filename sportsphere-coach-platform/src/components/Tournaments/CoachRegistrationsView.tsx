import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, Trophy, ArrowRight, ClipboardCheck } from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../../firebase/config';
import { TabView } from '../../types/sports';

export interface CoachRegistrationItem {
  id: string;
  eventId: string;
  eventTitle: string;
  sport: string;
  venue: string;
  eventDate: string;
  teamName: string;
  feeAmount: number;
  registrationStatus: string;
  paymentStatus: string;
  registeredAtStr: string;
}

interface CoachRegistrationsViewProps {
  onNavigate: (tab: TabView, targetId?: string) => void;
}

export const CoachRegistrationsView: React.FC<CoachRegistrationsViewProps> = ({ onNavigate }) => {
  const [registrations, setRegistrations] = useState<CoachRegistrationItem[]>([]);
  const [publishedEvents, setPublishedEvents] = useState<any[]>([]);

  useEffect(() => {
    const loadLocal = (): CoachRegistrationItem[] => {
      try {
        const raw = localStorage.getItem('coach_registrations_v1');
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    };

    const localItems = loadLocal();
    setRegistrations(localItems);

    const mergeWithSync = async (baseItems: CoachRegistrationItem[]) => {
      try {
        const res = await fetch('/api/sync/registrations');
        if (!res.ok) return baseItems;
        const data = await res.json();
        const rows = Array.isArray(data.registrations) ? data.registrations : [];
        const syncMap = new Map<string, any>();
        rows.forEach((r: any) => {
          if (r.id) syncMap.set(r.id, r);
          if (r.registrationId) syncMap.set(r.registrationId, r);
        });

        const updated = baseItems.map((item) => {
          const synced = syncMap.get(item.id);
          if (!synced) return item;
          const nextStatus =
            synced.organizerStatus === 'Approved' || synced.status === 'Confirmed'
              ? 'Confirmed'
              : synced.organizerStatus === 'Declined' || synced.status === 'Declined'
              ? 'Rejected'
              : item.registrationStatus;
          return {
            ...item,
            registrationStatus: nextStatus,
            paymentStatus: synced.feeStatus || synced.paymentStatus || item.paymentStatus,
          };
        });

        const seenIds = new Set(updated.map((u) => u.id));
        const extraCoachSync = rows
          .filter((r: any) => r.registeredByRole === 'coach' && !seenIds.has(r.id))
          .map((r: any) => ({
            id: r.id,
            eventId: r.competitionId || r.eventId || '',
            eventTitle: r.competitionTitle || 'Tournament Entry',
            sport: r.category || 'Athletics',
            venue: r.venue || 'Sanctioned Arena',
            eventDate: r.eventDate || 'Upcoming',
            teamName: r.teamOrCollege || 'Coach Squad',
            feeAmount: Number(r.feeAmount || 0),
            registrationStatus:
              r.organizerStatus === 'Approved' || r.status === 'Confirmed'
                ? 'Confirmed'
                : r.organizerStatus === 'Declined' || r.status === 'Declined'
                ? 'Rejected'
                : 'Pending',
            paymentStatus: r.feeStatus || (Number(r.feeAmount || 0) > 0 ? 'Pending' : 'Waived'),
            registeredAtStr: r.appliedDate || 'Just now',
          }));

        const finalMerged = [...updated, ...extraCoachSync];
        setRegistrations(finalMerged);
        return finalMerged;
      } catch {
        return baseItems;
      }
    };

    mergeWithSync(localItems);
    const syncTimer = setInterval(() => {
      setRegistrations((curr) => {
        mergeWithSync(curr.length > 0 ? curr : loadLocal());
        return curr;
      });
    }, 3000);

    if (!isFirebaseConfigured() || !db) {
      return () => clearInterval(syncTimer);
    }

    const uid = auth?.currentUser?.uid;
    let unsubRegs: (() => void) | undefined;
    if (uid) {
      const q = query(collection(db, 'registrations'), where('athleteId', '==', uid));
      unsubRegs = onSnapshot(q, (snap) => {
        const fsItems: CoachRegistrationItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            eventId: data.eventId || '',
            eventTitle: data.eventTitle || 'Tournament Entry',
            sport: data.sport || 'Athletics',
            venue: data.venue || 'Sanctioned Arena',
            eventDate: data.eventDate || 'Upcoming',
            teamName: data.teamName || 'Coach Squad',
            feeAmount: Number(data.feeAmount || 0),
            registrationStatus: data.registrationStatus || data.status || 'Pending',
            paymentStatus: data.paymentStatus || 'Pending',
            registeredAtStr: data.registeredAt?.toDate
              ? data.registeredAt.toDate().toLocaleDateString()
              : 'Just now',
          };
        });
        const fsIds = new Set(fsItems.map((x) => x.eventId || x.id));
        const merged = [...fsItems, ...loadLocal().filter((l) => !fsIds.has(l.eventId || l.id))];
        setRegistrations(merged);
      });
    }

    const evQ = query(collection(db, 'events'), where('publicationStatus', '==', 'published'));
    const unsubEvents = onSnapshot(evQ, (snap) => {
      setPublishedEvents(
        snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }))
      );
    });

    return () => {
      clearInterval(syncTimer);
      unsubRegs?.();
      unsubEvents();
    };
  }, []);

  return (
    <div className="w-full px-3 sm:px-6 pb-28 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-['Plus_Jakarta_Sans'] flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-blue-600" />
            Event Registrations &amp; Available Events
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track your registered teams and browse live sanctioned tournaments open for coach/team entry.
          </p>
        </div>
        <button
          onClick={() => onNavigate('tournaments')}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm cursor-pointer"
        >
          <span>Browse &amp; Register Events</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Coach's Submitted Registrations */}
      <section className="space-y-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          My Team Registrations ({registrations.length})
        </h2>

        {registrations.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <Trophy className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-800">No Event Registrations Yet</div>
            <p className="text-xs text-slate-500">
              Open Tournaments or click an event below to register your squad.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {registrations.map((reg) => (
              <div
                key={reg.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        reg.registrationStatus === 'Confirmed' || reg.registrationStatus === 'Approved'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : reg.registrationStatus === 'Rejected'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {reg.registrationStatus}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{reg.registeredAtStr}</span>
                  </div>
                  <div className="font-extrabold text-sm text-slate-900">{reg.eventTitle}</div>
                  <div className="text-xs font-semibold text-blue-600">{reg.sport} • {reg.teamName}</div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> {reg.eventDate}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> {reg.venue}
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">
                      Fee: <strong className="text-slate-800">{reg.feeAmount > 0 ? `₹${reg.feeAmount}` : 'Free'}</strong>
                    </span>
                    <span className={`font-bold ${reg.paymentStatus === 'Paid' || reg.paymentStatus === 'Waived' ? 'text-emerald-700' : 'text-amber-700'}`}>
                      Payment: {reg.paymentStatus}
                    </span>
                  </div>
                  {reg.eventId && (
                    <button
                      onClick={() => onNavigate('tournaments', reg.eventId)}
                      className="w-full py-1.5 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] cursor-pointer transition-colors"
                    >
                      {reg.feeAmount > 0 && reg.paymentStatus === 'Pending'
                        ? 'Fill Details & Make Payment →'
                        : 'View Event & Details →'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Live Published Events Open for Registration */}
      <section className="space-y-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Published Events Open for Registration ({publishedEvents.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {publishedEvents.map((ev) => (
            <div
              key={ev.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold uppercase">
                    {ev.sport || 'Athletics'}
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700">
                    {Number(ev.feeAmount || 0) > 0 ? `₹${ev.feeAmount}` : 'Free'}
                  </span>
                </div>
                <div className="font-extrabold text-sm text-slate-900">{ev.title}</div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> {ev.date || 'Upcoming'}
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> {ev.venue || ev.city || 'Sanctioned Venue'}
                </div>
              </div>
              <button
                onClick={() => onNavigate('tournaments', ev.id)}
                className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Open Event &amp; Register →
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
