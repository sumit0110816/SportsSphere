import React, { useState, useEffect, useCallback } from 'react';
import { 
  LayoutDashboard, 
  Calendar, 
  Users, 
  CalendarRange, 
  Menu
} from 'lucide-react';
import { ViewId, SportEvent, RegistrationApplicant, ActivityItem } from './types';
import { auth, isFirebaseConfigured } from './firebase/config';
import {
  subscribeToOrganizerEvents,
  subscribeToOrganizerAllRegistrations,
} from './services/organizerFirestoreService';
import { getLoggedInOrganizer } from './utils/userSession';
import {
  INITIAL_EVENTS,
  INITIAL_REGISTRATIONS,
  INITIAL_ACTIVITIES,
  INITIAL_TEAMS,
  INITIAL_SCORES,
  INITIAL_VENUES,
} from './data/mockData';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { Toast } from './components/common/Toast';
import { CommandPalette } from './components/common/CommandPalette';
import { CreateEventModal } from './components/modals/CreateEventModal';
import { ReviewApplicantModal } from './components/modals/ReviewApplicantModal';
import { SupportModal } from './components/modals/SupportModal';
import { ReportFairnessModal } from './components/modals/ReportFairnessModal';

import { OverviewView } from './components/views/OverviewView';
import { MyEventsView } from './components/views/MyEventsView';
import { RegistrationsView } from './components/views/RegistrationsView';
import { TeamsAthletesView } from './components/views/TeamsAthletesView';
import { FixturesScheduleView } from './components/views/FixturesScheduleView';
import { ScoresResultsView } from './components/views/ScoresResultsView';
import { PaymentsView } from './components/views/PaymentsView';
import { VenuesResourcesView } from './components/views/VenuesResourcesView';
import { AnnouncementsView } from './components/views/AnnouncementsView';
import { CertificatesView } from './components/views/CertificatesView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { SettingsView } from './components/views/SettingsView';

export default function App() {
  const [currentView, setCurrentView] = useState<ViewId>('overview');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Core Data States
  const organizerSession = getLoggedInOrganizer();
  const [firebaseUid, setFirebaseUid] = useState<string>(() => auth?.currentUser?.uid || '');
  const [events, setEvents] = useState<SportEvent[]>(() => (isFirebaseConfigured() ? [] : INITIAL_EVENTS));
  const [registrations, setRegistrations] = useState<RegistrationApplicant[]>(() =>
    isFirebaseConfigured() ? [] : INITIAL_REGISTRATIONS
  );
  const [activities, setActivities] = useState<ActivityItem[]>(INITIAL_ACTIVITIES);

  // Selected event & modals
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [regStatusPreset, setRegStatusPreset] = useState<'All' | 'Pending' | 'Approved' | 'Declined'>('All');
  const [editingEvent, setEditingEvent] = useState<SportEvent | null>(null);
  const [announcementEventId, setAnnouncementEventId] = useState<string>('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCmdPaletteOpen, setIsCmdPaletteOpen] = useState(false);
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reviewApplicant, setReviewApplicant] = useState<RegistrationApplicant | null>(null);

  // Toast System
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => {
        setToastMessage(null);
      }, 2800);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Global Keyboard Shortcuts (⌘K / Ctrl+K and Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCmdPaletteOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsCmdPaletteOpen(false);
        setIsCreateModalOpen(false);
        setIsSupportModalOpen(false);
        setReviewApplicant(null);
        setIsMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Broadcast published event to Athlete and Coach ecosystems
  const broadcastPublishedEvent = async (event: SportEvent) => {
    try {
      await fetch('/api/sync/publish-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
      });
    } catch {
      try {
        await fetch('http://localhost:3004/api/sync/publish-event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(event),
        });
      } catch {}
    }
  };

  // Subscribe to Firebase Auth & Organizer's Firestore Events
  useEffect(() => {
    if (!auth) return;
    const unsubAuth = auth.onAuthStateChanged((user) => {
      setFirebaseUid(user?.uid || '');
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured() || !firebaseUid) return;
    const unsubEvents = subscribeToOrganizerEvents(
      firebaseUid,
      (firestoreEvents) => {
        setEvents(firestoreEvents);
        setSelectedEventId((prev) =>
          prev && firestoreEvents.some((e) => e.id === prev)
            ? prev
            : firestoreEvents[0]?.id || ''
        );
      },
      (err) => showToast(err)
    );
    return () => unsubEvents();
  }, [firebaseUid, showToast]);

  useEffect(() => {
    if (!isFirebaseConfigured() || !firebaseUid) return;
    return subscribeToOrganizerAllRegistrations(events, setRegistrations);
  }, [firebaseUid, events]);

  // Sync existing events on mount and poll for status updates (only when not using Firestore)
  useEffect(() => {
    if (isFirebaseConfigured() && firebaseUid) return;
    const fetchSyncEvents = async () => {
      try {
        let res = await fetch('/api/sync/events?all=true');
        if (!res.ok) {
          res = await fetch('http://localhost:3004/api/sync/events?all=true');
        }
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.events) && data.events.length > 0) {
            setEvents((prev) => {
              const prevMap = new Map(prev.map((e) => [e.id, e]));
              for (const ev of data.events) {
                const existing = prevMap.get(ev.id);
                if (existing) {
                  prevMap.set(ev.id, {
                    ...existing,
                    status: ev.status === 'published' ? 'Open' : ev.status,
                    rejectionReason: ev.rejectionReason,
                    circuitTier: ev.circuitTier || existing.circuitTier,
                    district: ev.district || existing.district,
                    state: ev.state || existing.state,
                    city: ev.city || existing.city,
                  });
                } else {
                  prevMap.set(ev.id, {
                    ...ev,
                    status: ev.status === 'published' ? 'Open' : ev.status,
                    daysLeft: ev.daysLeft || 14,
                  });
                }
              }
              return Array.from(prevMap.values());
            });
          }
        }
      } catch {}
    };
    fetchSyncEvents();

    const fetchSyncRegistrations = async () => {
      try {
        const res = await fetch('/api/sync/registrations');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.registrations) && data.registrations.length > 0) {
            const mapped: RegistrationApplicant[] = data.registrations.map((r: any) => ({
              id: r.id,
              name: r.athleteName || 'Student Athlete',
              email: r.athleteEmail || 'athlete@sportsphere.edu',
              teamOrCollege: r.teamOrCollege || 'Varsity Squad',
              tournament: r.competitionTitle || 'Tournament Entry',
              sport: r.category || 'Athletics',
              appliedDate: r.appliedDate || 'Just now',
              status: r.organizerStatus === 'Approved' ? 'Approved' : r.organizerStatus === 'Declined' ? 'Declined' : 'Pending',
              feeStatus: 'Paid',
              waiverSigned: true,
              seedOrRank: r.bibNumber || 'Verified',
            }));
            setRegistrations((prev) => {
              const prevIds = new Set(prev.map((p) => p.id));
              const fresh = mapped.filter((m) => !prevIds.has(m.id));
              const updatedPrev = prev.map((p) => {
                const synced = mapped.find((m) => m.id === p.id);
                return synced ? { ...p, status: synced.status } : p;
              });
              return fresh.length > 0 ? [...fresh, ...updatedPrev] : updatedPrev;
            });
          }
        }
      } catch {}
    };

    fetchSyncRegistrations();
    const interval = setInterval(() => {
      fetchSyncEvents();
      fetchSyncRegistrations();
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Event Handlers
  const handleCreateEvent = (newEventData: Omit<SportEvent, 'id'>) => {
    const created: SportEvent = {
      ...newEventData,
      id: `evt-${Date.now()}`,
      status: 'pending',
    };
    setEvents((prev) => [created, ...prev]);
    broadcastPublishedEvent(created);
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        text: `Submitted for Admin sanction: ${created.title}`,
        timeAgo: 'Just now',
        type: 'schedule',
      },
      ...prev,
    ]);
  };

  const handlePublishEvent = (eventId: string) => {
    let publishedItem: SportEvent | null = null;
    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id === eventId) {
          publishedItem = { ...ev, status: 'pending' };
          return publishedItem;
        }
        return ev;
      })
    );
    if (publishedItem) {
      broadcastPublishedEvent(publishedItem);
    }
    showToast('Event submitted to Admin Console (:3003) for review & sanctioning!');
  };

  const handleApplicantDecision = (id: string, decision: 'Approved' | 'Declined') => {
    setRegistrations((prev) =>
      prev.map((reg) => (reg.id === id ? { ...reg, status: decision } : reg))
    );
    fetch('/api/sync/update-registration-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, decision }),
    }).catch(() => {});
    const applicant = registrations.find((r) => r.id === id);
    if (applicant) {
      setActivities((prev) => [
        {
          id: `act-${Date.now()}`,
          text: `Registration ${decision.toLowerCase()}: ${applicant.name}`,
          timeAgo: 'Just now',
          type: 'registration',
        },
        ...prev,
      ]);
    }
    showToast(
      decision === 'Approved'
        ? 'Registration approved & athlete pass generated!'
        : 'Registration declined.'
    );
  };

  const handleBatchApprove = () => {
    setRegistrations((prev) =>
      prev.map((reg) => (reg.status === 'Pending' ? { ...reg, status: 'Approved' } : reg))
    );
    showToast('All pending registrations approved and passes issued!');
  };

  const pendingApprovalsCount = registrations.filter((r) => r.status === 'Pending').length;

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-slate-800">
      {/* Top Header */}
      <Header
        currentView={currentView}
        onOpenCreateModal={() => setIsCreateModalOpen(true)}
        onOpenReportModal={() => setIsReportModalOpen(true)}
        onOpenCmdPalette={() => setIsCmdPaletteOpen(true)}
        onNavigate={(view) => {
          setCurrentView(view);
          setIsMobileSidebarOpen(false);
        }}
        showToast={showToast}
        pendingApprovalsCount={pendingApprovalsCount}
        registrations={registrations}
        isMobileSidebarOpen={isMobileSidebarOpen}
        onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
      />

      {/* Main Container: Sidebar + Content */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Sidebar (Desktop fixed + Mobile slide-out drawer) */}
        <Sidebar
          currentView={currentView}
          onNavigate={(view) => {
            setCurrentView(view);
            setIsMobileSidebarOpen(false);
          }}
          onOpenSupportModal={() => setIsSupportModalOpen(true)}
          pendingApprovalsCount={pendingApprovalsCount}
          isOpenOnMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        />

        {/* Main Workspace Area with bottom padding on mobile for the navbar */}
        <main className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-5 pb-24 md:pb-6">

          {currentView === 'overview' && (
            <OverviewView
              events={events}
              registrations={registrations}
              activities={activities}
              onNavigate={setCurrentView}
              onOpenCreateModal={() => setIsCreateModalOpen(true)}
              onOpenReviewModal={(applicant) => setReviewApplicant(applicant)}
              onPublishEvent={handlePublishEvent}
              showToast={showToast}
              pendingApprovalsCount={pendingApprovalsCount}
            />
          )}

          {currentView === 'events' && (
            <MyEventsView
              events={events}
              onOpenCreateModal={() => {
                setEditingEvent(null);
                setIsCreateModalOpen(true);
              }}
              onEditEvent={(ev) => {
                setEditingEvent(ev);
                setIsCreateModalOpen(true);
              }}
              onOpenEventRegistrations={(eventId, onlyApproved) => {
                setSelectedEventId(eventId);
                setRegStatusPreset(onlyApproved ? 'Approved' : 'All');
                setCurrentView('registrations');
              }}
              onCreateAnnouncementForEvent={(eventId) => {
                setAnnouncementEventId(eventId);
                setCurrentView('announcements');
              }}
              onNavigate={setCurrentView}
              onStatusChanged={showToast}
            />
          )}

          {currentView === 'registrations' && (
            <RegistrationsView
              events={events}
              selectedEventId={selectedEventId}
              onSelectEventId={setSelectedEventId}
              initialStatusFilter={regStatusPreset}
              onOpenReviewModal={(applicant) => setReviewApplicant(applicant)}
              onToast={showToast}
            />
          )}

          {currentView === 'teams' && (
            <TeamsAthletesView
              events={events}
              registrations={registrations}
              onOpenReviewModal={(applicant) => setReviewApplicant(applicant)}
            />
          )}

          {currentView === 'fixtures' && (
            <FixturesScheduleView
              events={events}
              registrations={registrations}
              showToast={showToast}
            />
          )}

          {currentView === 'scores' && (
            <ScoresResultsView showToast={showToast} />
          )}

          {currentView === 'payments' && (
            <PaymentsView
              events={events}
              registrations={registrations}
            />
          )}

          {currentView === 'venues' && (
            <VenuesResourcesView showToast={showToast} />
          )}

          {currentView === 'announcements' && (
            <AnnouncementsView
              events={events}
              initialEventId={announcementEventId}
              organizerName={organizerSession.name}
              showToast={showToast}
            />
          )}

          {currentView === 'certificates' && (
            <CertificatesView
              events={events}
              registrations={registrations}
              showToast={showToast}
            />
          )}

          {currentView === 'analytics' && (
            <AnalyticsView
              events={events}
              registrations={registrations}
            />
          )}

          {currentView === 'settings' && (
            <SettingsView showToast={showToast} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Phone-friendly 1-tap thumb navigation) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shadow-lg">
        <button
          onClick={() => setCurrentView('overview')}
          className={`flex flex-col items-center gap-0.5 p-1 rounded-lg transition-colors cursor-pointer ${
            currentView === 'overview'
              ? 'text-blue-600 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[10px]">Overview</span>
        </button>

        <button
          onClick={() => setCurrentView('events')}
          className={`flex flex-col items-center gap-0.5 p-1 rounded-lg transition-colors cursor-pointer ${
            currentView === 'events'
              ? 'text-blue-600 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Calendar className="w-5 h-5" />
          <span className="text-[10px]">Events</span>
        </button>

        <button
          onClick={() => setCurrentView('registrations')}
          className={`flex flex-col items-center gap-0.5 p-1 rounded-lg transition-colors relative cursor-pointer ${
            currentView === 'registrations'
              ? 'text-blue-600 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[10px]">Regs</span>
          {pendingApprovalsCount > 0 && (
            <span className="absolute top-0 right-1 w-2 h-2 rounded-full bg-rose-600" />
          )}
        </button>

        <button
          onClick={() => setCurrentView('fixtures')}
          className={`flex flex-col items-center gap-0.5 p-1 rounded-lg transition-colors cursor-pointer ${
            currentView === 'fixtures'
              ? 'text-blue-600 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <CalendarRange className="w-5 h-5" />
          <span className="text-[10px]">Fixtures</span>
        </button>

        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="flex flex-col items-center gap-0.5 p-1 rounded-lg text-slate-500 hover:text-slate-900 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
          <span className="text-[10px]">Menu</span>
        </button>
      </nav>

      {/* Global Modals & Dialogs */}
      <CreateEventModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingEvent(null);
        }}
        editingEvent={editingEvent}
        organizerName={organizerSession.name}
        organizationId={organizerSession.organization || 'Verified Collegiate Org'}
        onEventSaved={(savedEvent, isEdit) => {
          if (!isEdit && savedEvent.id) {
            broadcastPublishedEvent(savedEvent as SportEvent);
          }
          showToast(
            isEdit
              ? `Updated "${savedEvent.title}" in Firestore.`
              : `Created "${savedEvent.title}" (Pending Approval).`
          );
        }}
      />

      <ReviewApplicantModal
        isOpen={reviewApplicant !== null}
        applicant={reviewApplicant}
        onClose={() => setReviewApplicant(null)}
        onDecision={handleApplicantDecision}
      />

      <SupportModal
        isOpen={isSupportModalOpen}
        onClose={() => setIsSupportModalOpen(false)}
        showToast={showToast}
      />

      <ReportFairnessModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        showToast={showToast}
      />

      <CommandPalette
        isOpen={isCmdPaletteOpen}
        onClose={() => setIsCmdPaletteOpen(false)}
        onNavigate={setCurrentView}
        onOpenCreateModal={() => setIsCreateModalOpen(true)}
        pendingCount={pendingApprovalsCount}
      />

      {/* Toast Feedback */}
      <Toast message={toastMessage} />
    </div>
  );
}
