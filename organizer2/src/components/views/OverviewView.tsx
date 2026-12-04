import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Users,
  ShieldCheck,
  CreditCard,
  Megaphone,
  Plus,
  ArrowUpRight,
} from 'lucide-react';
import { SportEvent, RegistrationApplicant, ActivityItem, ViewId } from '../../types';
import { auth } from '../../firebase/config';
import {
  subscribeToOrganizerAnnouncements,
  type AnnouncementRecord,
} from '../../services/organizerFirestoreService';

interface OverviewViewProps {
  events: SportEvent[];
  registrations: RegistrationApplicant[];
  activities?: ActivityItem[];
  onNavigate: (view: ViewId) => void;
  onOpenCreateModal: () => void;
  onOpenReviewModal: (applicant: RegistrationApplicant) => void;
  onPublishEvent?: (eventId: string) => void;
  showToast?: (msg: string) => void;
  pendingApprovalsCount?: number;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  events,
  registrations,
  onNavigate,
  onOpenCreateModal,
  onOpenReviewModal,
}) => {
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);

  useEffect(() => {
    const uid = auth?.currentUser?.uid || '';
    if (!uid) {
      setAnnouncements([]);
      return;
    }
    return subscribeToOrganizerAnnouncements(uid, setAnnouncements);
  }, [auth?.currentUser?.uid]);

  const totalEvents = events.length;
  const publishedEvents = events.filter(
    (e) => e.status === 'published' || e.status === 'Open' || e.publicationStatus === 'published'
  ).length;
  const pendingEvents = events.filter(
    (e) => e.status === 'pending' || e.approvalStatus === 'Pending'
  ).length;

  const totalRegistrations = registrations.length;
  const confirmedRegistrations = registrations.filter((r) => r.status === 'Approved').length;
  const pendingPayments = registrations.filter((r) => r.feeStatus === 'Pending').length;

  const upcomingEvents = events.filter(
    (e) => e.status !== 'cancelled' && e.status !== 'Completed'
  ).slice(0, 4);

  const recentRegistrations = registrations.slice(0, 5);
  const recentAnnouncements = announcements.slice(0, 4);

  const statCards: Array<{
    label: string;
    value: number;
    icon: React.ElementType;
    color: string;
    bg: string;
    targetView: ViewId;
  }> = [
    { label: 'Total Events', value: totalEvents, icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50', targetView: 'events' },
    { label: 'Published Events', value: publishedEvents, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50', targetView: 'events' },
    { label: 'Pending Events', value: pendingEvents, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50', targetView: 'events' },
    { label: 'Total Registrations', value: totalRegistrations, icon: Users, color: 'text-indigo-600', bg: 'bg-indigo-50', targetView: 'registrations' },
    { label: 'Confirmed Registrations', value: confirmedRegistrations, icon: ShieldCheck, color: 'text-teal-600', bg: 'bg-teal-50', targetView: 'registrations' },
    { label: 'Pending Payments', value: pendingPayments, icon: CreditCard, color: 'text-rose-600', bg: 'bg-rose-50', targetView: 'payments' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Organizer Overview
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live Firestore metrics synchronized across your events, registrations, and broadcasts.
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

      {/* 6 Real-time Clickable Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              onClick={() => onNavigate(card.targetView)}
              className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-9 h-9 rounded-xl ${card.bg} ${card.color} flex items-center justify-center`}>
                  <Icon className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 transition-colors" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900">{card.value}</div>
              <div className="text-[11px] font-semibold text-slate-500 mt-0.5">{card.label}</div>
            </button>
          );
        })}
      </div>

      {/* Upcoming Events & Recent Registrations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Upcoming Events */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-800 text-sm">Upcoming Events</h2>
            <button
              onClick={() => onNavigate('events')}
              className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="space-y-2.5">
            {upcomingEvents.map((ev) => (
              <div
                key={ev.id}
                onClick={() => onNavigate('events')}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-blue-300 cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 text-xs truncate">{ev.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {ev.sport} • {ev.date} • {ev.venue}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                  {ev.registeredCount}/{ev.totalCapacity}
                </span>
              </div>
            ))}
            {upcomingEvents.length === 0 && (
              <p className="text-xs text-slate-400 py-6 text-center">No upcoming events yet.</p>
            )}
          </div>
        </div>

        {/* Recent Registrations */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-800 text-sm">Recent Registrations</h2>
            <button
              onClick={() => onNavigate('registrations')}
              className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
            >
              Manage All
            </button>
          </div>
          <div className="space-y-2">
            {recentRegistrations.map((reg) => (
              <div
                key={reg.id}
                onClick={() => onOpenReviewModal(reg)}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-blue-300 cursor-pointer flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">{reg.name}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {reg.tournament} • {reg.teamName || reg.teamOrCollege}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    reg.status === 'Approved'
                      ? 'bg-emerald-100 text-emerald-700'
                      : reg.status === 'Declined'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {reg.status}
                </span>
              </div>
            ))}
            {recentRegistrations.length === 0 && (
              <p className="text-xs text-slate-400 py-6 text-center">
                No athlete registrations recorded yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Recent Announcements */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-blue-600" />
            <h2 className="font-bold text-slate-800 text-sm">Recent Announcements</h2>
          </div>
          <button
            onClick={() => onNavigate('announcements')}
            className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
          >
            Create Broadcast
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {recentAnnouncements.map((ann) => (
            <div key={ann.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 text-xs">{ann.title}</span>
                <span className="text-[10px] font-bold uppercase text-blue-600">{ann.status}</span>
              </div>
              <div className="text-[11px] text-slate-500">{ann.eventTitle}</div>
              <p className="text-xs text-slate-600 line-clamp-2">{ann.message}</p>
            </div>
          ))}
          {recentAnnouncements.length === 0 && (
            <p className="text-xs text-slate-400 col-span-full py-4 text-center">
              No announcements published yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
