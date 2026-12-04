import React, { useMemo, useState } from 'react';
import {
  Calendar,
  MapPin,
  Users,
  Search,
  Plus,
  Clock,
  Eye,
  Edit3,
  ClipboardList,
  UserCheck,
  Settings2,
  Megaphone,
  X,
  CheckCircle2,
  Ban,
  Film,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { SportEvent, ViewId } from '../../types';
import { updateEventLifecycleStatus } from '../../services/organizerFirestoreService';
import { auth } from '../../firebase/config';

interface MyEventsViewProps {
  events: SportEvent[];
  onOpenCreateModal: () => void;
  onEditEvent: (event: SportEvent) => void;
  onOpenEventRegistrations: (eventId: string, onlyApproved?: boolean) => void;
  onCreateAnnouncementForEvent: (eventId: string) => void;
  onNavigate: (view: ViewId) => void;
  onStatusChanged?: (msg: string) => void;
}

const SPORT_COLORS: Record<string, { bg: string; text: string }> = {
  Football: { bg: 'bg-emerald-50', text: 'text-emerald-700' },
  Basketball: { bg: 'bg-orange-50', text: 'text-orange-700' },
  Cricket: { bg: 'bg-blue-50', text: 'text-blue-700' },
  Athletics: { bg: 'bg-purple-50', text: 'text-purple-700' },
  Badminton: { bg: 'bg-rose-50', text: 'text-rose-700' },
  Volleyball: { bg: 'bg-amber-50', text: 'text-amber-700' },
  Tennis: { bg: 'bg-lime-50', text: 'text-lime-700' },
  Swimming: { bg: 'bg-cyan-50', text: 'text-cyan-700' },
};

export const MyEventsView: React.FC<MyEventsViewProps> = ({
  events,
  onOpenCreateModal,
  onEditEvent,
  onOpenEventRegistrations,
  onCreateAnnouncementForEvent,
  onStatusChanged,
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | 'published' | 'pending' | 'rejected' | 'Completed' | 'cancelled'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailsEvent, setDetailsEvent] = useState<SportEvent | null>(null);
  const [manageEvent, setManageEvent] = useState<SportEvent | null>(null);
  const [managing, setManaging] = useState(false);

  const currentUid = auth?.currentUser?.uid || '';

  const counts = useMemo(() => {
    const published = events.filter((e) => e.status === 'published' || e.status === 'Open' || e.publicationStatus === 'published').length;
    const pending = events.filter((e) => e.status === 'pending' || e.approvalStatus === 'Pending').length;
    const completed = events.filter((e) => e.status === 'Completed' || e.approvalStatus === 'Completed').length;
    return { total: events.length, published, pending, completed };
  }, [events]);

  const filtered = useMemo(() => {
    return events.filter((ev) => {
      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'published' && (ev.status === 'published' || ev.status === 'Open' || ev.publicationStatus === 'published')) ||
        (statusFilter === 'pending' && (ev.status === 'pending' || ev.approvalStatus === 'Pending')) ||
        (statusFilter === 'rejected' && (ev.status === 'rejected' || ev.approvalStatus === 'Rejected')) ||
        (statusFilter === 'Completed' && (ev.status === 'Completed' || ev.approvalStatus === 'Completed')) ||
        (statusFilter === 'cancelled' && (ev.status === 'cancelled' || ev.approvalStatus === 'Cancelled'));

      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        ev.title.toLowerCase().includes(q) ||
        ev.sport.toLowerCase().includes(q) ||
        (ev.city || '').toLowerCase().includes(q) ||
        (ev.venue || '').toLowerCase().includes(q);

      return matchesStatus && matchesSearch;
    });
  }, [events, statusFilter, searchQuery]);

  const handleLifecycleChange = async (ev: SportEvent, nextStatus: 'Completed' | 'cancelled') => {
    setManaging(true);
    const res = await updateEventLifecycleStatus(ev.id, nextStatus, ev.organizerId);
    setManaging(false);
    if (res.success) {
      setManageEvent(null);
      onStatusChanged?.(`Event "${ev.title}" marked as ${nextStatus}.`);
    } else {
      onStatusChanged?.(res.error || 'Could not update event status.');
    }
  };

  const renderStatusBadge = (ev: SportEvent) => {
    if (ev.status === 'cancelled' || ev.approvalStatus === 'Cancelled') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700 border border-slate-300">
          Cancelled
        </span>
      );
    }
    if (ev.status === 'Completed' || ev.approvalStatus === 'Completed') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
          Completed
        </span>
      );
    }
    if (ev.status === 'published' || ev.status === 'Open' || ev.publicationStatus === 'published') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Published Live
        </span>
      );
    }
    if (ev.status === 'rejected' || ev.approvalStatus === 'Rejected') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          Rejected
        </span>
      );
    }
    if (ev.approvalStatus === 'Approved') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
          Approved
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
        <Clock className="w-2.5 h-2.5 text-amber-600" />
        Pending Approval
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">My Events</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, edit, monitor approval status, and manage registrations per event in real time.
          </p>
        </div>
        <button
          onClick={onOpenCreateModal}
          className="btn-shine btn-interactive inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm shadow-blue-600/25 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Create Event
        </button>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Events', value: counts.total, color: 'text-slate-900', bg: 'bg-slate-100' },
          { label: 'Published Live', value: counts.published, color: 'text-emerald-700', bg: 'bg-emerald-50' },
          { label: 'Pending Approval', value: counts.pending, color: 'text-amber-700', bg: 'bg-amber-50' },
          { label: 'Completed', value: counts.completed, color: 'text-indigo-700', bg: 'bg-indigo-50' },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex items-center justify-between"
          >
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.label}</div>
              <div className={`text-xl font-extrabold mt-0.5 ${item.color}`}>{item.value}</div>
            </div>
            <div className={`w-8 h-8 rounded-lg ${item.bg}`} />
          </div>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
          {[
            { id: 'All', label: 'All' },
            { id: 'published', label: 'Published' },
            { id: 'pending', label: 'Pending' },
            { id: 'rejected', label: 'Rejected' },
            { id: 'Completed', label: 'Completed' },
            { id: 'cancelled', label: 'Cancelled' },
          ].map((st) => (
            <button
              key={st.id}
              onClick={() => setStatusFilter(st.id as any)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === st.id
                  ? 'bg-white text-blue-700 shadow-sm font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events, sport, city..."
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-2 focus:ring-1 focus:ring-blue-500 focus:border-blue-400 outline-hidden hover:border-slate-300 transition-colors w-56"
          />
        </div>
      </div>

      {/* Event Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((ev) => {
          const sportStyle = SPORT_COLORS[ev.sport] || { bg: 'bg-slate-100', text: 'text-slate-700' };
          const cap = Math.max(1, ev.totalCapacity || 1);
          const fillPct = Math.min(100, Math.round((ev.registeredCount / cap) * 100));
          const isOwner = !ev.organizerId || !currentUid || ev.organizerId === currentUid;
          const isTerminal = ev.status === 'cancelled' || ev.status === 'Completed';

          return (
            <div
              key={ev.id}
              className="bg-white rounded-2xl border border-slate-200 hover:border-blue-300 hover:shadow-lg shadow-2xs transition-all group flex flex-col overflow-hidden"
            >
              {/* Poster Media Preview if uploaded */}
              {ev.posterUrl ? (
                <div className="relative h-32 bg-slate-900 overflow-hidden">
                  {ev.posterMediaType === 'video' ? (
                    <>
                      <video src={ev.posterUrl} className="w-full h-full object-cover opacity-85" muted />
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-bold inline-flex items-center gap-1">
                        <Film className="w-3 h-3" /> Promo Video
                      </span>
                    </>
                  ) : (
                    <img src={ev.posterUrl} alt={ev.title} className="w-full h-full object-cover" />
                  )}
                </div>
              ) : (
                <div
                  className={`h-1.5 ${
                    ev.status === 'published' || ev.status === 'Open'
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-500'
                      : ev.status === 'cancelled'
                      ? 'bg-slate-400'
                      : 'bg-gradient-to-r from-amber-400 to-orange-400'
                  }`}
                />
              )}

              <div className="p-4 flex flex-col gap-3 flex-1">
                {/* Badges row */}
                <div className="flex items-center justify-between gap-1 flex-wrap">
                  <div className="flex items-center gap-1">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${sportStyle.bg} ${sportStyle.text}`}>
                      {ev.sport}
                    </span>
                    {ev.circuitTier && (
                      <span className="px-1.5 py-0.5 rounded-md text-[9px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        {ev.circuitTier}
                      </span>
                    )}
                  </div>
                  {renderStatusBadge(ev)}
                </div>

                {/* Title */}
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm leading-tight group-hover:text-blue-600 transition-colors">
                    {ev.title}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {ev.participationType || 'Team'} • {ev.genderCategory || 'Open'} • {ev.fee || 'Free'}
                  </p>
                </div>

                {/* Location & Meta */}
                <div className="space-y-1.5 text-[11px] text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3 h-3 shrink-0" />
                    <span>{ev.date}</span>
                    {ev.startTime && <span className="text-slate-400">({ev.startTime})</span>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {ev.venue}{ev.city ? `, ${ev.city}` : ''}{ev.state ? `, ${ev.state}` : ''}
                    </span>
                  </div>
                </div>

                {/* Registration fill bar */}
                <div className="mt-auto pt-1">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 mb-1.5">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {ev.registeredCount} / {ev.totalCapacity} {ev.participationType === 'Individual' ? 'Athletes' : 'Teams'}
                    </span>
                    <span className="text-slate-700 font-bold">{fillPct}%</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full transition-all duration-700 ${
                        fillPct > 80 ? 'bg-rose-500' : fillPct > 50 ? 'bg-blue-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                </div>

                {/* 6 Required Card Actions */}
                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => setDetailsEvent(ev)}
                    className="px-2.5 py-1.5 text-[11px] font-bold bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg border border-slate-200 cursor-pointer inline-flex items-center justify-center gap-1"
                  >
                    <Eye className="w-3 h-3" /> View Details
                  </button>
                  <button
                    disabled={!isOwner || isTerminal}
                    onClick={() => onEditEvent(ev)}
                    className="px-2.5 py-1.5 text-[11px] font-bold bg-slate-50 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded-lg border border-slate-200 cursor-pointer inline-flex items-center justify-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Edit3 className="w-3 h-3" /> Edit Event
                  </button>
                  <button
                    onClick={() => onOpenEventRegistrations(ev.id, false)}
                    className="px-2.5 py-1.5 text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg border border-blue-200 cursor-pointer inline-flex items-center justify-center gap-1"
                  >
                    <ClipboardList className="w-3 h-3" /> View Registrations
                  </button>
                  <button
                    onClick={() => onOpenEventRegistrations(ev.id, true)}
                    className="px-2.5 py-1.5 text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg border border-emerald-200 cursor-pointer inline-flex items-center justify-center gap-1"
                  >
                    <UserCheck className="w-3 h-3" /> Participant List
                  </button>
                  <button
                    disabled={!isOwner}
                    onClick={() => setManageEvent(ev)}
                    className="px-2.5 py-1.5 text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg border border-amber-200 cursor-pointer inline-flex items-center justify-center gap-1 disabled:opacity-45"
                  >
                    <Settings2 className="w-3 h-3" /> Manage Event
                  </button>
                  <button
                    onClick={() => onCreateAnnouncementForEvent(ev.id)}
                    className="px-2.5 py-1.5 text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg border border-indigo-200 cursor-pointer inline-flex items-center justify-center gap-1"
                  >
                    <Megaphone className="w-3 h-3" /> Announcement
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center py-16 text-center bg-white rounded-2xl border border-slate-200">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
              <Calendar className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="font-bold text-slate-700 text-sm">No events found</h3>
            <p className="text-xs text-slate-400 mt-1">
              Create your first Firestore event or adjust your status filter.
            </p>
            <button
              onClick={onOpenCreateModal}
              className="mt-4 btn-interactive px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl cursor-pointer shadow-sm"
            >
              + Create Event
            </button>
          </div>
        )}
      </div>

      {/* View Details Modal */}
      {detailsEvent && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setDetailsEvent(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-5 text-white flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">{detailsEvent.title}</h3>
                <p className="text-xs text-slate-300">Event ID: {detailsEvent.id}</p>
              </div>
              <button
                onClick={() => setDetailsEvent(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              {detailsEvent.posterUrl && (
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900 max-h-56 flex items-center justify-center">
                  {detailsEvent.posterMediaType === 'video' ? (
                    <video src={detailsEvent.posterUrl} controls className="max-h-56 w-full object-contain" />
                  ) : (
                    <img src={detailsEvent.posterUrl} alt={detailsEvent.title} className="max-h-56 w-full object-cover" />
                  )}
                </div>
              )}
              <p className="text-slate-600 leading-relaxed">{detailsEvent.description || 'No description provided.'}</p>
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <div><span className="text-slate-400 block">Sport & Level</span><strong className="text-slate-800">{detailsEvent.sport} • {detailsEvent.circuitTier}</strong></div>
                <div><span className="text-slate-400 block">Status</span><strong className="text-slate-800">{detailsEvent.approvalStatus || detailsEvent.status}</strong></div>
                <div><span className="text-slate-400 block">Event Date & Time</span><strong className="text-slate-800">{detailsEvent.date} ({detailsEvent.startTime || '--'} - {detailsEvent.endTime || '--'})</strong></div>
                <div><span className="text-slate-400 block">Registration Window</span><strong className="text-slate-800">{detailsEvent.registrationStartDate || '--'} to {detailsEvent.registrationDeadline || '--'}</strong></div>
                <div><span className="text-slate-400 block">Venue</span><strong className="text-slate-800">{detailsEvent.venue}, {detailsEvent.city}, {detailsEvent.district}, {detailsEvent.state}</strong></div>
                <div><span className="text-slate-400 block">Participation & Capacity</span><strong className="text-slate-800">{detailsEvent.participationType} • Max {detailsEvent.totalCapacity}</strong></div>
                <div><span className="text-slate-400 block">Entry Fee</span><strong className="text-slate-800">{detailsEvent.fee || 'Free'}</strong></div>
                <div><span className="text-slate-400 block">Age & Gender</span><strong className="text-slate-800">{detailsEvent.ageGroup || 'Open'} • {detailsEvent.genderCategory || 'Open'}</strong></div>
                <div className="col-span-2"><span className="text-slate-400 block">Eligibility</span><strong className="text-slate-800">{detailsEvent.eligibility || 'Standard ID'}</strong></div>
                <div className="col-span-2"><span className="text-slate-400 block">Contact Info</span><strong className="text-slate-800">{detailsEvent.contactInfo || '--'}</strong></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manage Event Modal (Cancel / Complete) */}
      {manageEvent && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setManageEvent(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-slate-900 text-sm">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                Manage Event Lifecycle
              </div>
              <button onClick={() => setManageEvent(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Managing <strong>{manageEvent.title}</strong>. Marking as Completed closes new registrations and unlocks final certificates; Cancelling unpublishes the event from athlete discovery.
            </p>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              Only the authenticated owner of this event can perform lifecycle transitions.
            </div>
            <div className="flex gap-2 pt-1">
              <button
                disabled={managing || manageEvent.status === 'Completed'}
                onClick={() => handleLifecycleChange(manageEvent, 'Completed')}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Mark Completed
              </button>
              <button
                disabled={managing || manageEvent.status === 'cancelled'}
                onClick={() => handleLifecycleChange(manageEvent, 'cancelled')}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Ban className="w-3.5 h-3.5" /> Cancel Event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
