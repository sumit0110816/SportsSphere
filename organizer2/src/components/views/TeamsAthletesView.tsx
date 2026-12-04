import React, { useMemo, useState } from 'react';
import { Users, Search, ShieldCheck, Mail, Phone, Award } from 'lucide-react';
import { RegistrationApplicant, SportEvent } from '../../types';

interface TeamsAthletesViewProps {
  events: SportEvent[];
  registrations: RegistrationApplicant[];
  onOpenReviewModal: (reg: RegistrationApplicant) => void;
}

export const TeamsAthletesView: React.FC<TeamsAthletesViewProps> = ({
  events,
  registrations,
  onOpenReviewModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [eventFilter, setEventFilter] = useState<string>('ALL');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registrations.filter((r) => {
      const matchEvent = eventFilter === 'ALL' || r.eventId === eventFilter;
      const matchQuery =
        !q ||
        r.name.toLowerCase().includes(q) ||
        (r.teamName || r.teamOrCollege || '').toLowerCase().includes(q) ||
        (r.sport || '').toLowerCase().includes(q);
      return matchEvent && matchQuery;
    });
  }, [registrations, eventFilter, searchQuery]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Teams & Athletes</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Athletes and teams registered across your authorized events.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-semibold text-slate-700 outline-hidden"
        >
          <option value="ALL">All My Events ({events.length})</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search athlete, team, sport..."
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-2 outline-hidden w-56"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((reg) => (
          <div
            key={reg.id}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3 hover:border-blue-300 transition-all"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                  {reg.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="font-extrabold text-slate-900 text-sm">{reg.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {reg.teamName || reg.teamOrCollege || 'Individual Entry'}
                  </div>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  reg.status === 'Approved'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : reg.status === 'Declined'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {reg.status}
              </span>
            </div>

            <div className="text-[11px] text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
              <div className="flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="font-semibold truncate">{reg.tournament}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{reg.email || '—'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{reg.phone || '—'}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Fee: {reg.feeStatus}
              </span>
              <button
                onClick={() => onOpenReviewModal(reg)}
                className="px-3 py-1.5 text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg cursor-pointer"
              >
                View Profile
              </button>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="col-span-full bg-white rounded-2xl border border-slate-200 py-14 text-center">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-600">No athletes or teams match your filter.</p>
          </div>
        )}
      </div>
    </div>
  );
};
