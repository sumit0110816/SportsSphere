import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle,
  XCircle,
  AlertCircle,
  Search,
  Users,
  UserCheck,
  ShieldCheck,
  CheckCheck,
  ClipboardCheck,
  Calendar,
  X,
  Mail,
  Phone,
  Download,
  Share2,
  Copy,
  Ban,
  FileSpreadsheet,
  FileText,
  Clock,
} from 'lucide-react';
import { RegistrationApplicant, SportEvent } from '../../types';
import {
  subscribeToEventRegistrations,
  confirmEventRegistration,
  rejectEventRegistration,
  toggleParticipantCheckIn,
  createEventShareLink,
  revokeEventShareLink,
  subscribeToEventShareLinks,
  type EventShareLink,
} from '../../services/organizerFirestoreService';
import {
  exportParticipantsCSV,
  exportParticipantsExcel,
  exportParticipantsPDF,
} from '../../utils/participantExport';
import { auth } from '../../firebase/config';

interface RegistrationsViewProps {
  events: SportEvent[];
  selectedEventId: string;
  onSelectEventId: (eventId: string) => void;
  initialStatusFilter?: 'All' | 'Pending' | 'Approved' | 'Declined';
  onOpenReviewModal: (reg: RegistrationApplicant) => void;
  onToast?: (msg: string) => void;
}

type StatusTab = 'All' | 'Pending' | 'Approved' | 'Declined';
const STATUS_TABS: StatusTab[] = ['All', 'Pending', 'Approved', 'Declined'];

export const RegistrationsView: React.FC<RegistrationsViewProps> = ({
  events,
  selectedEventId,
  onSelectEventId,
  initialStatusFilter = 'All',
  onOpenReviewModal,
  onToast,
}) => {
  const activeEventId = selectedEventId || events[0]?.id || '';
  const activeEvent = events.find((e) => e.id === activeEventId) || null;

  const [registrations, setRegistrations] = useState<RegistrationApplicant[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [filterStatus, setFilterStatus] = useState<StatusTab>(initialStatusFilter);
  const [paymentFilter, setPaymentFilter] = useState<'All' | 'Paid' | 'Pending' | 'Failed'>('All');
  const [participationFilter, setParticipationFilter] = useState<'All' | 'Team' | 'Individual'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Reject with reason modal state
  const [rejectTarget, setRejectTarget] = useState<RegistrationApplicant | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Download & Share List state
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [expiryHours, setExpiryHours] = useState<number>(168);
  const [shareLinks, setShareLinks] = useState<EventShareLink[]>([]);
  const [creatingShare, setCreatingShare] = useState(false);

  useEffect(() => {
    setFilterStatus(initialStatusFilter);
  }, [initialStatusFilter]);

  useEffect(() => {
    if (!activeEventId) {
      setRegistrations([]);
      return;
    }
    setLoading(true);
    setErrorMsg('');

    let firestoreItems: RegistrationApplicant[] = [];
    let syncItems: RegistrationApplicant[] = [];
    let cancelled = false;

    const mergeAndSet = () => {
      if (cancelled) return;
      const seen = new Set<string>();
      const merged: RegistrationApplicant[] = [];
      for (const item of firestoreItems) {
        const key = item.registrationId || item.id;
        seen.add(key);
        merged.push(item);
      }
      for (const item of syncItems) {
        const key = item.registrationId || item.id;
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(item);
        }
      }
      setRegistrations(merged);
    };

    const fetchSyncForEvent = async () => {
      try {
        const res = await fetch('/api/sync/registrations');
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const rows = Array.isArray(data.registrations) ? data.registrations : [];
        syncItems = rows
          .filter((r: any) => r.competitionId === activeEventId || r.eventId === activeEventId)
          .map((r: any) => ({
            id: r.id,
            registrationId: r.registrationId || r.id,
            eventId: r.competitionId || r.eventId || activeEventId,
            athleteId: r.athleteUid || '',
            name: r.athleteName || 'Athlete',
            email: r.athleteEmail || '',
            phone: r.phone || '',
            tournament: r.competitionTitle || activeEvent?.title || '',
            sport: r.category || activeEvent?.sport || '',
            teamOrCollege: r.teamOrCollege || 'Individual Entry',
            teamName: r.teamOrCollege || '',
            participationType: r.participationType || 'Team',
            documentsStatus: 'Verified',
            feeAmount: Number(r.feeAmount || 0),
            feeStatus: r.feeStatus || (Number(r.feeAmount || 0) > 0 ? 'Paid' : 'Waived'),
            paymentId: r.paymentId || '',
            paymentProofUrl: r.paymentProofUrl || '',
            paymentMethod: r.paymentMethod || '',
            status:
              r.organizerStatus === 'Approved'
                ? 'Approved'
                : r.organizerStatus === 'Declined'
                ? 'Declined'
                : 'Pending',
            rejectionReason: r.rejectionReason || '',
            checkedIn: Boolean(r.checkedIn),
            bibNumber: r.bibNumber || '',
            laneInfo: r.laneInfo || '',
            appliedAt: r.appliedDate || 'Just now',
          }));
        mergeAndSet();
      } catch {
        // Non-blocking fallback
      }
    };

    fetchSyncForEvent();
    const syncTimer = setInterval(fetchSyncForEvent, 3000);

    const unsub = subscribeToEventRegistrations(
      activeEventId,
      (items) => {
        firestoreItems = items;
        mergeAndSet();
        setLoading(false);
      },
      (err) => {
        setErrorMsg(err);
        setLoading(false);
      }
    );

    return () => {
      cancelled = true;
      clearInterval(syncTimer);
      unsub();
    };
  }, [activeEventId]);

  useEffect(() => {
    const uid = auth?.currentUser?.uid || '';
    if (!activeEventId || !uid) {
      setShareLinks([]);
      return;
    }
    return subscribeToEventShareLinks(activeEventId, uid, setShareLinks);
  }, [activeEventId]);

  const statusCounts = useMemo(
    () => ({
      All: registrations.length,
      Pending: registrations.filter((r) => r.status === 'Pending').length,
      Approved: registrations.filter((r) => r.status === 'Approved').length,
      Declined: registrations.filter((r) => r.status === 'Declined').length,
    }),
    [registrations]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registrations.filter((r) => {
      const matchStatus = filterStatus === 'All' || r.status === filterStatus;
      const matchPay = paymentFilter === 'All' || r.feeStatus === paymentFilter;
      const matchPart =
        participationFilter === 'All' ||
        (r.participationType || 'Individual') === participationFilter;
      const matchSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        (r.registrationId || r.id).toLowerCase().includes(q) ||
        (r.teamName || r.teamOrCollege || '').toLowerCase().includes(q);
      return matchStatus && matchPay && matchPart && matchSearch;
    });
  }, [registrations, filterStatus, paymentFilter, participationFilter, searchQuery]);

  const handleConfirm = async (reg: RegistrationApplicant) => {
    setBusyId(reg.id);
    const res = await confirmEventRegistration(reg.id);
    setBusyId(null);
    if (res.success) {
      setRegistrations((prev) =>
        prev.map((r) => (r.id === reg.id ? { ...r, status: 'Approved', rejectionReason: '' } : r))
      );
    }
    onToast?.(res.success ? `Confirmed ${reg.name}'s registration.` : res.error || 'Confirm failed.');
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    const res = await rejectEventRegistration(rejectTarget.id, rejectReason);
    setBusyId(null);
    if (res.success) {
      setRegistrations((prev) =>
        prev.map((r) =>
          r.id === rejectTarget.id ? { ...r, status: 'Declined', rejectionReason: rejectReason.trim() } : r
        )
      );
      onToast?.(`Rejected ${rejectTarget.name}'s registration.`);
      setRejectTarget(null);
      setRejectReason('');
    } else {
      onToast?.(res.error || 'Rejection failed.');
    }
  };

  const handleCheckIn = async (reg: RegistrationApplicant) => {
    setBusyId(reg.id);
    const nextChecked = !reg.checkedIn;
    const res = await toggleParticipantCheckIn(reg.id, nextChecked);
    setBusyId(null);
    if (res.success) {
      setRegistrations((prev) =>
        prev.map((r) => (r.id === reg.id ? { ...r, checkedIn: nextChecked } : r))
      );
    } else {
      onToast?.(res.error || 'Failed to update check-in.');
    }
  };

  const handleBatchApprove = async () => {
    const pendingList = registrations.filter((r) => r.status === 'Pending');
    if (pendingList.length === 0) return;
    await Promise.all(pendingList.map((r) => confirmEventRegistration(r.id)));
    onToast?.(`Confirmed ${pendingList.length} pending registrations.`);
  };

  const handleExport = (format: 'csv' | 'xlsx' | 'pdf') => {
    if (!activeEvent) {
      onToast?.('Select an event first to export its participant list.');
      return;
    }
    if (format === 'csv') exportParticipantsCSV(activeEvent, filtered);
    if (format === 'xlsx') exportParticipantsExcel(activeEvent, filtered);
    if (format === 'pdf') exportParticipantsPDF(activeEvent, filtered);
    setShowDownloadMenu(false);
    onToast?.(`Exported ${filtered.length} participant(s) as ${format.toUpperCase()}.`);
  };

  const handleCreateShareLink = async () => {
    if (!activeEventId) return;
    setCreatingShare(true);
    const res = await createEventShareLink(activeEventId, expiryHours);
    setCreatingShare(false);
    if (res.success && res.link) {
      onToast?.('Protected share link created.');
    } else {
      onToast?.(res.error || 'Could not create share link.');
    }
  };

  const handleCopyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onToast?.('Share link copied to clipboard.');
    } catch {
      onToast?.('Copy failed — please copy the link manually.');
    }
  };

  const handleNativeShare = async (url: string) => {
    if (navigator.share && activeEvent) {
      try {
        await navigator.share({
          title: `${activeEvent.title} — Participant List`,
          text: `Protected participant roster for ${activeEvent.title}`,
          url,
        });
      } catch {}
    } else {
      handleCopyLink(url);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Event Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Event Registrations & Participant List
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time Firestore listener scoped strictly to the selected event.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-2xs">
            <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
            <select
              value={activeEventId}
              onChange={(e) => onSelectEventId(e.target.value)}
              className="text-xs font-bold text-slate-800 bg-transparent outline-hidden max-w-[240px]"
            >
              {events.length === 0 ? (
                <option value="">No events created yet</option>
              ) : (
                events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.sport})
                  </option>
                ))
              )}
            </select>
          </div>

          {statusCounts.Pending > 0 && (
            <button
              onClick={handleBatchApprove}
              className="btn-shine btn-interactive inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm shadow-emerald-600/25 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              Confirm Pending ({statusCounts.Pending})
            </button>
          )}

          {/* Download List Dropdown */}
          <div className="relative">
            <button
              disabled={!activeEvent}
              onClick={() => setShowDownloadMenu((prev) => !prev)}
              className="btn-interactive inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl shadow-2xs cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              Download List
            </button>
            {showDownloadMenu && (
              <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl border border-slate-200 shadow-xl z-30 py-1 text-xs">
                <button
                  onClick={() => handleExport('csv')}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  Download CSV (.csv)
                </button>
                <button
                  onClick={() => handleExport('xlsx')}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  Download Excel (.xlsx)
                </button>
                <button
                  onClick={() => handleExport('pdf')}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-rose-600" />
                  Download PDF (.pdf)
                </button>
              </div>
            )}
          </div>

          {/* Share List Button */}
          <button
            disabled={!activeEvent}
            onClick={() => setShowShareModal(true)}
            className="btn-interactive inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share List
          </button>
        </div>
      </div>

      {/* Selected Event Banner */}
      {activeEvent && (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-extrabold text-slate-900">{activeEvent.title}</span>
            <span className="text-slate-500 ml-2">
              {activeEvent.date} • {activeEvent.venue}
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white border border-blue-200 text-blue-700 font-bold text-[11px]">
            Event ID: {activeEvent.id}
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Stat Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total', value: statusCounts.All, icon: Users, color: 'blue' },
          { label: 'Pending', value: statusCounts.Pending, icon: AlertCircle, color: 'amber' },
          { label: 'Approved', value: statusCounts.Approved, icon: UserCheck, color: 'emerald' },
          { label: 'Declined', value: statusCounts.Declined, icon: XCircle, color: 'rose' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div
            key={label}
            className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 flex items-center gap-3 shadow-2xs cursor-pointer hover:shadow-md transition-all"
            onClick={() => setFilterStatus(label as StatusTab)}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                color === 'blue'
                  ? 'bg-blue-100 text-blue-600'
                  : color === 'amber'
                  ? 'bg-amber-100 text-amber-600'
                  : color === 'emerald'
                  ? 'bg-emerald-100 text-emerald-600'
                  : 'bg-rose-100 text-rose-600'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xl font-extrabold text-slate-900">{value}</div>
              <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                {label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filter + Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {STATUS_TABS.map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  filterStatus === st
                    ? 'bg-white text-blue-700 shadow-sm font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {st === 'Approved' ? 'Confirmed' : st === 'Declined' ? 'Rejected' : st}
              </button>
            ))}
          </div>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as any)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 outline-hidden"
          >
            <option value="All">All Payments</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Payment Pending</option>
            <option value="Failed">Payment Failed</option>
          </select>

          <select
            value={participationFilter}
            onChange={(e) => setParticipationFilter(e.target.value as any)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 outline-hidden"
          >
            <option value="All">Team & Individual</option>
            <option value="Team">Team Only</option>
            <option value="Individual">Individual Only</option>
          </select>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, Reg ID, team..."
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-2 focus:ring-1 focus:ring-blue-500 focus:border-blue-400 outline-hidden hover:border-slate-300 transition-colors w-56"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                <th className="py-3 px-4">Participant</th>
                <th className="py-3 px-3">Registration ID</th>
                <th className="py-3 px-3">Contact</th>
                <th className="py-3 px-3">Team / Type</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Payment (Read-Only)</th>
                <th className="py-3 px-3">Check-In</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filtered.map((reg) => (
                <tr key={reg.id} className="hover:bg-blue-50/30 transition-colors group">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-xs font-extrabold shrink-0">
                        {reg.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">{reg.name}</div>
                        <div className="text-[10px] text-slate-400">{reg.sport || activeEvent?.sport}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 font-mono text-[11px] text-slate-600">
                    {reg.registrationId || reg.id}
                  </td>
                  <td className="py-3.5 px-3 text-[11px] text-slate-600">
                    <div className="flex items-center gap-1">
                      <Mail className="w-3 h-3 text-slate-400" />
                      <span>{reg.email || '—'}</span>
                    </div>
                    <div className="flex items-center gap-1 text-slate-400 mt-0.5">
                      <Phone className="w-3 h-3" />
                      <span>{reg.phone || '—'}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="text-slate-800 font-semibold">{reg.teamName || reg.teamOrCollege}</div>
                    <div className="text-[10px] text-slate-400">{reg.participationType || 'Individual'}</div>
                  </td>
                  <td className="py-3.5 px-3 text-slate-500">{reg.appliedAt}</td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        reg.feeStatus === 'Paid'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : reg.feeStatus === 'Failed'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {reg.feeStatus} {reg.feeAmount ? `₹${reg.feeAmount}` : ''}
                    </span>
                    {reg.paymentId && (
                      <div className="text-[10px] font-mono text-slate-500 mt-1">
                        UTR: {reg.paymentId}
                      </div>
                    )}
                    {reg.paymentProofUrl && (
                      <a
                        href={reg.paymentProofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-[10px] font-bold text-blue-600 hover:underline mt-0.5"
                      >
                        View Screenshot →
                      </a>
                    )}
                  </td>
                  <td className="py-3.5 px-3">
                    <button
                      disabled={busyId === reg.id}
                      onClick={() => handleCheckIn(reg)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
                        reg.checkedIn
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      {reg.checkedIn ? 'Checked In' : 'Check In'}
                    </button>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {reg.status === 'Pending' ? (
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <button
                          disabled={busyId === reg.id}
                          onClick={() => handleConfirm(reg)}
                          className="btn-interactive px-2.5 py-1 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 cursor-pointer text-[11px]"
                        >
                          Confirm
                        </button>
                        <button
                          disabled={busyId === reg.id}
                          onClick={() => {
                            setRejectTarget(reg);
                            setRejectReason('');
                          }}
                          className="btn-interactive px-2.5 py-1 bg-rose-50 text-rose-600 font-bold rounded-lg hover:bg-rose-100 border border-rose-200 cursor-pointer text-[11px]"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => onOpenReviewModal(reg)}
                          className="btn-interactive px-2.5 py-1 bg-blue-50 text-blue-600 font-bold rounded-lg hover:bg-blue-100 cursor-pointer text-[11px]"
                        >
                          Details
                        </button>
                      </div>
                    ) : reg.status === 'Approved' ? (
                      <div className="inline-flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold text-[11px] bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                          <ShieldCheck className="w-3.5 h-3.5" /> Confirmed
                        </span>
                        <button
                          onClick={() => onOpenReviewModal(reg)}
                          className="px-2 py-1 text-[11px] font-bold text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                        >
                          View
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <span
                          title={reg.rejectionReason || ''}
                          className="inline-flex items-center gap-1 text-rose-600 font-bold text-[11px] bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Rejected
                        </span>
                        <button
                          onClick={() => onOpenReviewModal(reg)}
                          className="px-2 py-1 text-[11px] font-bold text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                        >
                          View
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && filtered.length === 0 && (
            <div className="text-center py-16">
              <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Users className="w-7 h-7 text-slate-300" />
              </div>
              <p className="text-sm font-bold text-slate-600">
                {activeEventId ? 'No registrations for this event yet' : 'Select or create an event'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Athletes who register for this event appear here automatically in real time.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Share List Modal */}
      {showShareModal && activeEvent && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowShareModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-slate-900 text-sm">
                <Share2 className="w-4 h-4 text-indigo-600" />
                Protected Participant List Sharing
              </div>
              <button
                onClick={() => setShowShareModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Generate an authorized, expiring read-only share token for <strong>{activeEvent.title}</strong>. Private participant data is never exposed publicly in Firestore.
            </p>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={expiryHours}
                  onChange={(e) => setExpiryHours(Number(e.target.value))}
                  className="bg-transparent font-semibold text-slate-700 outline-hidden"
                >
                  <option value={24}>Expires in 24 Hours</option>
                  <option value={168}>Expires in 7 Days</option>
                  <option value={720}>Expires in 30 Days</option>
                </select>
              </div>
              <button
                disabled={creatingShare}
                onClick={handleCreateShareLink}
                className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-60"
              >
                {creatingShare ? 'Generating...' : 'Generate Share Link'}
              </button>
            </div>

            {shareLinks.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Active Share Links
                </div>
                {shareLinks.map((lnk) => (
                  <div
                    key={lnk.id}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-mono truncate text-slate-700">{lnk.shareUrl}</div>
                      <div className="text-[10px] text-slate-400">
                        Expires: {new Date(lnk.expiresAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      onClick={() => handleCopyLink(lnk.shareUrl)}
                      className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                      title="Copy Link"
                    >
                      <Copy className="w-3.5 h-3.5 text-slate-600" />
                    </button>
                    <button
                      onClick={() => handleNativeShare(lnk.shareUrl)}
                      className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                      title="Share via Device"
                    >
                      <Share2 className="w-3.5 h-3.5 text-indigo-600" />
                    </button>
                    <button
                      onClick={() => revokeEventShareLink(lnk.id)}
                      className="p-1.5 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer"
                      title="Revoke Link"
                    >
                      <Ban className="w-3.5 h-3.5 text-rose-600" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject With Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setRejectTarget(null)}
        >
          <form
            onSubmit={handleRejectSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 text-sm">
                Reject Registration — {rejectTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Rejection Reason (Required) *
              </label>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Age eligibility mismatch or incomplete team roster..."
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 outline-hidden"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="flex-1 py-2 text-xs font-bold bg-slate-100 text-slate-700 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === rejectTarget.id}
                className="flex-1 py-2 text-xs font-bold bg-rose-600 text-white rounded-xl hover:bg-rose-700 cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
