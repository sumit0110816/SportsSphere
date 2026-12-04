import React, { useMemo } from 'react';
import { BarChart3, Users, Trophy, TrendingUp } from 'lucide-react';
import { RegistrationApplicant, SportEvent } from '../../types';

interface AnalyticsViewProps {
  events: SportEvent[];
  registrations: RegistrationApplicant[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ events, registrations }) => {
  const sportBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    registrations.forEach((r) => {
      const sp = r.sport || 'Other';
      map.set(sp, (map.get(sp) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [registrations]);

  const approvalRate = useMemo(() => {
    if (registrations.length === 0) return 0;
    const confirmed = registrations.filter((r) => r.status === 'Approved').length;
    return Math.round((confirmed / registrations.length) * 100);
  }, [registrations]);

  const checkinRate = useMemo(() => {
    if (registrations.length === 0) return 0;
    const checked = registrations.filter((r) => r.checkedIn).length;
    return Math.round((checked / registrations.length) * 100);
  }, [registrations]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Analytics & Insights</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Real-time performance metrics computed from your Firestore events and registrations.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Trophy className="w-4 h-4 text-blue-600" /> Active Events
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">{events.length}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <TrendingUp className="w-4 h-4 text-emerald-600" /> Confirmation Rate
          </div>
          <div className="text-3xl font-extrabold text-emerald-700 mt-2">{approvalRate}%</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Users className="w-4 h-4 text-indigo-600" /> Check-In Attendance
          </div>
          <div className="text-3xl font-extrabold text-indigo-700 mt-2">{checkinRate}%</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex items-center gap-2 font-bold text-slate-800 text-sm">
          <BarChart3 className="w-4 h-4 text-blue-600" /> Registrations by Sport
        </div>
        <div className="space-y-3">
          {sportBreakdown.map(([sport, count]) => {
            const pct = Math.round((count / Math.max(1, registrations.length)) * 100);
            return (
              <div key={sport} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-700">{sport}</span>
                  <span className="text-slate-900 font-bold">{count} ({pct}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
          {sportBreakdown.length === 0 && (
            <p className="text-xs text-slate-400 text-center py-8">
              Analytics will populate as athletes register for your events.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
