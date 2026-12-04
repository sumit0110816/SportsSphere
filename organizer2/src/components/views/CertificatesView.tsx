import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2 } from 'lucide-react';
import { RegistrationApplicant, SportEvent } from '../../types';
import { auth } from '../../firebase/config';
import {
  subscribeToOrganizerCertificates,
  issueOrganizerCertificate,
  type CertificateRecord,
} from '../../services/organizerFirestoreService';

interface CertificatesViewProps {
  events: SportEvent[];
  registrations: RegistrationApplicant[];
  showToast: (msg: string) => void;
}

export const CertificatesView: React.FC<CertificatesViewProps> = ({
  events,
  registrations,
  showToast,
}) => {
  const [certs, setCerts] = useState<CertificateRecord[]>([]);
  const [eventId, setEventId] = useState(events[0]?.id || '');
  const [regId, setRegId] = useState('');
  const [achievement, setAchievement] = useState('Winner - 1st Place');
  const [issuing, setIssuing] = useState(false);

  useEffect(() => {
    if (!eventId && events[0]?.id) setEventId(events[0].id);
  }, [events, eventId]);

  useEffect(() => {
    const uid = auth?.currentUser?.uid || '';
    if (!uid) {
      setCerts([]);
      return;
    }
    return subscribeToOrganizerCertificates(uid, setCerts);
  }, [auth?.currentUser?.uid]);

  const confirmedForEvent = useMemo(
    () => registrations.filter((r) => r.eventId === eventId && r.status === 'Approved'),
    [registrations, eventId]
  );

  const selectedEvent = events.find((e) => e.id === eventId);
  const selectedReg = confirmedForEvent.find((r) => r.id === regId) || confirmedForEvent[0];

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent || !selectedReg) {
      showToast('Select an event with at least one confirmed participant.');
      return;
    }
    setIssuing(true);
    const res = await issueOrganizerCertificate({
      eventId: selectedEvent.id,
      eventTitle: selectedEvent.title,
      registrationId: selectedReg.registrationId || selectedReg.id,
      athleteId: selectedReg.athleteId || '',
      athleteName: selectedReg.name,
      achievement,
    });
    setIssuing(false);
    if (res.success) {
      showToast(`Issued "${achievement}" certificate to ${selectedReg.name}.`);
    } else {
      showToast(res.error || 'Failed to issue certificate.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Certificates & Honors</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Issue verified digital certificates to confirmed event participants.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleIssue}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3.5 self-start"
        >
          <h2 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <Award className="w-4 h-4 text-blue-600" /> Issue Certificate
          </h2>

          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Event</label>
            <select
              value={eventId}
              onChange={(e) => {
                setEventId(e.target.value);
                setRegId('');
              }}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold outline-hidden"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.title}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
              Confirmed Participant
            </label>
            <select
              value={selectedReg?.id || ''}
              onChange={(e) => setRegId(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold outline-hidden"
            >
              {confirmedForEvent.length === 0 ? (
                <option value="">No confirmed participants yet</option>
              ) : (
                confirmedForEvent.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.teamName || r.teamOrCollege})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
              Award / Recognition
            </label>
            <select
              value={achievement}
              onChange={(e) => setAchievement(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
            >
              <option>Winner - 1st Place</option>
              <option>Runner-Up - 2nd Place</option>
              <option>3rd Place - Bronze</option>
              <option>Official Participation</option>
              <option>MVP / Best Athlete</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={issuing || !selectedReg}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
          >
            {issuing ? 'Issuing...' : 'Issue & Notify Athlete'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
          <h2 className="font-bold text-slate-800 text-sm">Issued Certificates ({certs.length})</h2>
          <div className="space-y-2.5">
            {certs.map((c) => (
              <div
                key={c.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-extrabold text-slate-900 text-xs">{c.athleteName}</div>
                  <div className="text-[11px] text-blue-700 font-semibold">{c.achievement}</div>
                  <div className="text-[10px] text-slate-500">{c.eventTitle} • Issued {c.issuedAt}</div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" /> Verified
                </span>
              </div>
            ))}
            {certs.length === 0 && (
              <div className="py-12 text-center text-xs text-slate-400">
                No certificates issued yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
