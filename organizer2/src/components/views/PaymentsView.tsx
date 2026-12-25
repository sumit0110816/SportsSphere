import React, { useMemo, useState } from 'react';
import { CreditCard, ShieldCheck, Search } from 'lucide-react';
import { RegistrationApplicant, SportEvent } from '../../types';

interface PaymentsViewProps {
  events: SportEvent[];
  registrations: RegistrationApplicant[];
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({ events, registrations }) => {
  const [eventFilter, setEventFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registrations.filter((r) => {
      const matchEv = eventFilter === 'ALL' || r.eventId === eventFilter;
      const matchQ =
        !q ||
        r.name.toLowerCase().includes(q) ||
        (r.registrationId || r.id).toLowerCase().includes(q) ||
        (r.paymentId || '').toLowerCase().includes(q);
      return matchEv && matchQ;
    });
  }, [registrations, eventFilter, searchQuery]);

  const paidTotal = useMemo(
    () =>
      filtered
        .filter((r) => r.feeStatus === 'Paid')
        .reduce((acc, r) => acc + Number(r.feeAmount || 0), 0),
    [filtered]
  );

  const pendingTotal = useMemo(
    () =>
      filtered
        .filter((r) => r.feeStatus === 'Pending')
        .reduce((acc, r) => acc + Number(r.feeAmount || 0), 0),
    [filtered]
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
          Payments & Entry Fees
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Verified read-only payment ledger synchronized from Firestore registrations.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[10px] font-bold uppercase text-slate-400">Collected Revenue</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">₹{paidTotal}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[10px] font-bold uppercase text-slate-400">Pending Fees</div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">₹{pendingTotal}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="text-[10px] font-bold uppercase text-slate-400">Total Transactions</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{filtered.length}</div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-semibold outline-hidden"
        >
          <option value="ALL">All Events</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search athlete, Reg ID, Payment ID..."
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-2 outline-hidden w-56"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              <tr>
                <th className="py-3 px-4">Participant</th>
                <th className="py-3 px-3">Event</th>
                <th className="py-3 px-3">Payment ID</th>
                <th className="py-3 px-3">Amount</th>
                <th className="py-3 px-4 text-right">Verified Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((reg) => (
                <tr key={reg.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-slate-900">{reg.name}</td>
                  <td className="py-3 px-3 text-slate-600">{reg.tournament}</td>
                  <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                    <div>{reg.paymentId || '—'}</div>
                    {reg.paymentMethod && (
                      <div className="text-[10px] font-sans text-slate-400">{reg.paymentMethod}</div>
                    )}
                    {reg.paymentProofUrl && (
                      <a
                        href={reg.paymentProofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block mt-0.5 text-[10px] font-sans font-bold text-blue-600 hover:underline"
                      >
                        View Receipt →
                      </a>
                    )}
                  </td>
                  <td className="py-3 px-3 font-bold text-slate-800">₹{reg.feeAmount || 0}</td>
                  <td className="py-3 px-4 text-right">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        reg.feeStatus === 'Paid'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : reg.feeStatus === 'Failed'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {reg.feeStatus}
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <CreditCard className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                    No payment records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
