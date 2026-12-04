import React, { useEffect, useMemo, useState } from 'react';
import { CalendarRange, Plus, MapPin, Clock } from 'lucide-react';
import { RegistrationApplicant, SportEvent } from '../../types';
import { auth } from '../../firebase/config';
import {
  subscribeToOrganizerFixtures,
  createOrganizerFixture,
  type FixtureRecord,
} from '../../services/organizerFirestoreService';

interface FixturesScheduleViewProps {
  events: SportEvent[];
  registrations: RegistrationApplicant[];
  showToast: (msg: string) => void;
}

export const FixturesScheduleView: React.FC<FixturesScheduleViewProps> = ({
  events,
  registrations,
  showToast,
}) => {
  const [fixtures, setFixtures] = useState<FixtureRecord[]>([]);
  const [selectedEventId, setSelectedEventId] = useState(events[0]?.id || '');
  const [round, setRound] = useState('Quarter Final');
  const [participantA, setParticipantA] = useState('');
  const [participantB, setParticipantB] = useState('');
  const [matchDate, setMatchDate] = useState('');
  const [matchTime, setMatchTime] = useState('10:00');
  const [venue, setVenue] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selectedEventId && events[0]?.id) {
      setSelectedEventId(events[0].id);
    }
  }, [events, selectedEventId]);

  useEffect(() => {
    const uid = auth?.currentUser?.uid || '';
    if (!uid) {
      setFixtures([]);
      return;
    }
    return subscribeToOrganizerFixtures(uid, setFixtures);
  }, [auth?.currentUser?.uid]);

  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const confirmedParticipants = useMemo(
    () =>
      registrations.filter(
        (r) => r.eventId === selectedEventId && r.status === 'Approved'
      ),
    [registrations, selectedEventId]
  );

  const eventFixtures = useMemo(
    () =>
      selectedEventId
        ? fixtures.filter((f) => f.eventId === selectedEventId)
        : fixtures,
    [fixtures, selectedEventId]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) {
      showToast('Select an event first.');
      return;
    }
    if (!participantA.trim() || !participantB.trim() || !matchDate) {
      showToast('Select/enter both participants and a match date.');
      return;
    }
    setSaving(true);
    const res = await createOrganizerFixture({
      eventId: selectedEvent.id,
      eventTitle: selectedEvent.title,
      sport: selectedEvent.sport,
      round,
      participantA: participantA.trim(),
      participantB: participantB.trim(),
      scoreA: 0,
      scoreB: 0,
      matchDate,
      matchTime,
      venue: venue.trim() || selectedEvent.venue,
      status: 'Scheduled',
    });
    setSaving(false);
    if (res.success) {
      showToast('Fixture scheduled & saved to Firestore.');
      setParticipantA('');
      setParticipantB('');
    } else {
      showToast(res.error || 'Failed to schedule fixture.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
          Fixtures & Match Schedule
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Schedule matches using confirmed participants from your events.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3.5 self-start"
        >
          <h2 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" /> Schedule Match
          </h2>

          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
              Event
            </label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold outline-hidden"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
              Round
            </label>
            <select
              value={round}
              onChange={(e) => setRound(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-hidden"
            >
              <option>Qualifier</option>
              <option>Quarter Final</option>
              <option>Semi Final</option>
              <option>Final</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                Participant A
              </label>
              <input
                list="confirmed-list-a"
                value={participantA}
                onChange={(e) => setParticipantA(e.target.value)}
                placeholder="Team / Athlete A"
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-hidden"
              />
              <datalist id="confirmed-list-a">
                {confirmedParticipants.map((p) => (
                  <option key={p.id} value={p.teamName || p.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
                Participant B
              </label>
              <input
                list="confirmed-list-b"
                value={participantB}
                onChange={(e) => setParticipantB(e.target.value)}
                placeholder="Team / Athlete B"
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-hidden"
              />
              <datalist id="confirmed-list-b">
                {confirmedParticipants.map((p) => (
                  <option key={p.id} value={p.teamName || p.name} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              required
              value={matchDate}
              onChange={(e) => setMatchDate(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-hidden"
            />
            <input
              type="time"
              required
              value={matchTime}
              onChange={(e) => setMatchTime(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-hidden"
            />
          </div>

          <input
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder={`Venue (default: ${selectedEvent?.venue || 'Main Ground'})`}
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-hidden"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Create Fixture'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
          <h2 className="font-bold text-slate-800 text-sm">Scheduled Matches</h2>
          <div className="space-y-2.5">
            {eventFixtures.map((fx) => (
              <div
                key={fx.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="text-[10px] font-bold uppercase text-blue-600">{fx.round}</span>
                  <div className="font-extrabold text-slate-900 text-sm">
                    {fx.participantA} <span className="text-slate-400 font-normal">vs</span> {fx.participantB}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-3 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {fx.matchDate} {fx.matchTime}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {fx.venue}
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 self-start sm:self-center">
                  {fx.status}
                </span>
              </div>
            ))}
            {eventFixtures.length === 0 && (
              <div className="py-12 text-center text-xs text-slate-400">
                <CalendarRange className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                No fixtures scheduled for this event yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
