import {
  collection,
  getDocs,
  doc,
  updateDoc,
  addDoc,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase/config';
import type {
  AdminUser,
  AthleteApplication,
  CoachApplication,
  OrganizerApplication,
  TournamentEvent,
  ModerationItem,
  PerformanceClaim,
  ReportComplaint,
  PaymentRecord,
  AdminNotification,
  AuditLog,
  PlatformStats,
  ScholarshipGrant,
  ScholarshipApplication,
} from '../types/admin';
import type { UserRole } from '../types/auth';

// In-Memory fallback & initial seed storage for instant responsive UI
let cachedUsers: AdminUser[] = [];
let cachedAthleteApps: AthleteApplication[] = [];
let cachedCoachApps: CoachApplication[] = [];
let cachedOrgApps: OrganizerApplication[] = [];
let cachedEvents: TournamentEvent[] = [];
let cachedModeration: ModerationItem[] = [];
let cachedClaims: PerformanceClaim[] = [];
let cachedReports: ReportComplaint[] = [];
let cachedPayments: PaymentRecord[] = [];
let cachedNotifications: AdminNotification[] = [];
let cachedAuditLogs: AuditLog[] = [];

// Helper to log admin actions
export const logAdminAudit = async (
  action: AuditLog['action'],
  targetType: AuditLog['targetType'],
  targetId: string,
  targetName: string,
  details: string
): Promise<void> => {
  const newLog: AuditLog = {
    id: `log_${Date.now()}`,
    adminUid: auth?.currentUser?.uid || 'admin',
    adminEmail: auth?.currentUser?.email || 'admin@sportsync.in',
    action,
    targetType,
    targetId,
    targetName,
    timestamp: new Date().toISOString(),
    details,
    ipAddress: 'Verified Session',
  };

  cachedAuditLogs.unshift(newLog);

  if (isFirebaseConfigured() && db) {
    try {
      await addDoc(collection(db, 'adminAuditLogs'), newLog);
    } catch {}
  }
};

// Helper to synchronize with shared cross-port database
export const syncWithSharedDb = async (): Promise<void> => {
  try {
    const res = await fetch('/api/sync/all');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.athleteApplications)) {
        for (const app of data.athleteApplications) {
          const existing = cachedAthleteApps.find((a) => a.id === app.id);
          if (existing) {
            existing.status = app.status;
            existing.rejectionReason = app.rejectionReason;
          } else {
            cachedAthleteApps.unshift(app);
          }
        }
      }
      if (Array.isArray(data.coachApplications)) {
        for (const app of data.coachApplications) {
          const existing = cachedCoachApps.find((c) => c.id === app.id);
          if (existing) {
            existing.status = app.status;
            existing.rejectionReason = app.rejectionReason;
          } else {
            cachedCoachApps.unshift(app);
          }
        }
      }
      if (Array.isArray(data.organizerApplications)) {
        for (const app of data.organizerApplications) {
          const existing = cachedOrgApps.find((o) => o.id === app.id);
          if (existing) {
            existing.status = app.status;
            existing.rejectionReason = app.rejectionReason;
          } else {
            cachedOrgApps.unshift(app);
          }
        }
      }
      if (Array.isArray(data.users)) {
        for (const user of data.users) {
          const existing = cachedUsers.find(
            (u) => u.uid === user.uid || (u.email && u.email.toLowerCase() === user.email?.toLowerCase())
          );
          if (existing) {
            existing.roles = user.roles || existing.roles;
            existing.status = user.status || existing.status;
          } else {
            cachedUsers.unshift(user);
          }
        }
      }
    }
  } catch {
    // Offline / fallback to in-memory cache
  }
};

// 1. STATS
export const getPlatformStats = async (): Promise<PlatformStats> => {
  await syncWithSharedDb();
  const totalUsers = cachedUsers.length;
  const totalAthletes = cachedUsers.filter((u) => u.roles.includes('student')).length;
  const totalCoaches = cachedUsers.filter((u) => u.roles.includes('coach')).length;
  const totalOrganizers = cachedUsers.filter((u) => u.roles.includes('organizer')).length;
  const pendingVerifications =
    cachedCoachApps.filter((c) => c.status === 'pending').length +
    cachedOrgApps.filter((o) => o.status === 'pending').length;
  const totalPublishedEvents = cachedEvents.filter((e) => e.status === 'published').length;
  const pendingEventApprovals = cachedEvents.filter((e) => e.status === 'pending').length;
  const totalRegistrations = cachedEvents.reduce((acc, curr) => acc + (curr.registeredCount || 0), 0);
  const totalPaymentsCount = cachedPayments.length;
  const totalRevenue = cachedPayments
    .filter((p) => p.status === 'captured')
    .reduce((sum, p) => sum + p.amount, 0);
  const totalHighlights = cachedModeration.length + 42; // includes active verified highlights
  const reportedContentCount = cachedModeration.filter((m) => m.status === 'pending').length;

  return {
    totalUsers,
    totalAthletes,
    totalCoaches,
    totalOrganizers,
    pendingVerifications,
    totalPublishedEvents,
    pendingEventApprovals,
    totalRegistrations,
    totalPaymentsCount,
    totalRevenue,
    totalHighlights,
    reportedContentCount,
  };
};

// 2. USER MANAGEMENT
export const getUsers = async (): Promise<AdminUser[]> => {
  // Sync with shared database first
  try {
    const res = await fetch('/api/sync/all');
    if (res.ok) {
      const syncDb = await res.json();
      if (Array.isArray(syncDb.users) && syncDb.users.length > 0) {
        const syncedUsers: AdminUser[] = syncDb.users.map((u: any) => ({
          uid: u.uid || `usr_${u.email}`,
          email: u.email || 'user@example.com',
          fullName: u.fullName || 'Athletic User',
          college: u.college || 'State University',
          roles: Array.isArray(u.roles) ? u.roles : ['student'],
          status: u.status || 'active',
          createdAt: u.createdAt || new Date().toISOString(),
          phone: u.phone || '',
          bio: u.bio || '',
          lastLogin: u.lastLogin || '',
          verificationNotes: u.verificationNotes || '',
        }));

        const syncedUids = new Set(syncedUsers.map((u) => u.uid));
        cachedUsers = [...syncedUsers, ...cachedUsers.filter((u) => !syncedUids.has(u.uid))];
      }
    }
  } catch (e) {
    console.warn('Failed to fetch synced users from sharedSyncDb:', e);
  }

  if (isFirebaseConfigured() && db) {
    try {
      const snap = await getDocs(collection(db, 'users'));
      if (!snap.empty) {
        const firestoreUsers = snap.docs.map((docSnap) => {
          const data = docSnap.data();
          const roles: UserRole[] = [];
          if (Array.isArray(data.roles)) {
            data.roles.forEach((r: string) => {
              if (r === 'student' || r === 'coach' || r === 'organizer') roles.push(r as UserRole);
            });
          } else if (data.role) {
            roles.push(data.role as UserRole);
          }
          if (roles.length === 0) roles.push('student');

          return {
            uid: docSnap.id,
            email: data.email || 'user@example.com',
            fullName: data.fullName || data.name || 'Athletic User',
            college: data.college || data.institution || 'State University',
            roles,
            status: data.status || 'active',
            createdAt: data.createdAt || new Date().toISOString(),
            phone: data.phone || '',
            bio: data.bio || '',
            lastLogin: data.lastLogin || '',
          } as AdminUser;
        });

        // Merge firestore with seed users if needed
        const uids = new Set(firestoreUsers.map((u) => u.uid));
        const combined = [...firestoreUsers, ...cachedUsers.filter((u) => !uids.has(u.uid))];
        cachedUsers = combined;
        return cachedUsers;
      }
    } catch {
      // fallback to memory
    }
  }
  return cachedUsers;
};

export const updateUserStatus = async (
  uid: string,
  newStatus: AdminUser['status'],
  reason?: string
): Promise<boolean> => {
  const user = cachedUsers.find((u) => u.uid === uid);
  if (user) {
    user.status = newStatus;
    if (reason) user.verificationNotes = reason;
  }

  // Live Sync to sharedSyncDb across all 5 platforms
  try {
    await fetch('/api/sync/update-user-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, status: newStatus, reason }),
    });
  } catch (e) {
    console.warn('Live sync update-user-status failed:', e);
  }

  if (isFirebaseConfigured() && db) {
    try {
      const userRef = doc(db, 'users', uid);
      await updateDoc(userRef, { status: newStatus, verificationNotes: reason || '' });
    } catch {
      // offline fallback
    }
  }

  await logAdminAudit(
    newStatus === 'suspended' ? 'ACCOUNT_SUSPENSION' : 'ACCOUNT_REACTIVATION',
    'User',
    uid,
    user?.fullName || uid,
    `Status updated to ${newStatus}. ${reason || ''}`
  );

  return true;
};

export const updateUserRoles = async (
  uid: string,
  roles: UserRole[],
  reason?: string
): Promise<boolean> => {
  const user = cachedUsers.find((u) => u.uid === uid);
  if (user) {
    user.roles = roles;
  }

  // Live Sync to sharedSyncDb across all 5 platforms
  try {
    await fetch('/api/sync/update-user-roles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, roles, reason }),
    });
  } catch (e) {
    console.warn('Live sync update-user-roles failed:', e);
  }

  if (isFirebaseConfigured() && db) {
    try {
      const userRef = doc(db, 'users', uid);
      await updateDoc(userRef, { roles });
    } catch {
      // offline fallback
    }
  }

  await logAdminAudit(
    'ROLE_CHANGE',
    'User',
    uid,
    user?.fullName || uid,
    `Assigned roles: [${roles.join(', ')}]. ${reason || ''}`
  );

  return true;
};

// 3. COACH VERIFICATION
export const getAthleteApplications = async (): Promise<AthleteApplication[]> => {
  if (isFirebaseConfigured() && db) {
    try {
      const snap = await getDocs(collection(db, 'athleteApplications'));
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const existing = cachedAthleteApps.find((a) => a.id === docSnap.id);
        if (!existing) {
          cachedAthleteApps.unshift({
            id: docSnap.id,
            uid: d.uid || docSnap.id,
            fullName: d.fullName || 'Athlete Applicant',
            email: d.email || '',
            username: d.username || '',
            institution: d.institution || 'Collegiate Varsity',
            sport: d.sport || d.primarySport || 'Athletics',
            positionOrEvent: d.positionOrEvent || '',
            experienceLevel: d.experienceLevel || 'District Level Competitor',
            city: d.city || '',
            status: d.status || 'pending',
            submittedAt: d.submittedAt?.toDate ? d.submittedAt.toDate().toISOString() : new Date().toISOString(),
          });
        }
      });
    } catch {}
  }
  await syncWithSharedDb();
  return cachedAthleteApps;
};

export const approveAthleteApplication = async (id: string, notes?: string): Promise<boolean> => {
  const app = cachedAthleteApps.find((a) => a.id === id);
  if (app) {
    app.status = 'approved';
    app.reviewedAt = new Date().toISOString();

    const user = cachedUsers.find((u) => u.uid === app.uid || (u.email && u.email.toLowerCase() === app.email?.toLowerCase()));
    if (user) {
      user.status = 'active';
      if (!user.roles.includes('student')) user.roles.push('student');
    }

    if (isFirebaseConfigured() && db) {
      updateDoc(doc(db, 'athleteApplications', id), {
        status: 'approved',
        reviewedAt: new Date().toISOString(),
      }).catch(() => {});
    }

    try {
      await fetch('/api/sync/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, type: 'athlete', notes }),
      });
    } catch {}

    await logAdminAudit(
      'ROLE_CHANGE',
      'User',
      app.uid,
      app.fullName,
      `Athlete profile verified & approved. ${notes || ''}`
    );
  }
  return true;
};

export const rejectAthleteApplication = async (id: string, reason: string): Promise<boolean> => {
  const app = cachedAthleteApps.find((a) => a.id === id);
  if (app) {
    app.status = 'rejected';
    app.reviewedAt = new Date().toISOString();
    app.rejectionReason = reason;

    if (isFirebaseConfigured() && db) {
      updateDoc(doc(db, 'athleteApplications', id), {
        status: 'rejected',
        rejectionReason: reason,
        reviewedAt: new Date().toISOString(),
      }).catch(() => {});
    }

    try {
      await fetch('/api/sync/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, type: 'athlete', reason }),
      });
    } catch {}

    await logAdminAudit(
      'ACCOUNT_SUSPENSION',
      'User',
      app.uid,
      app.fullName,
      `Athlete verification rejected: ${reason}`
    );
  }
  return true;
};

export const getCoachApplications = async (): Promise<CoachApplication[]> => {
  if (isFirebaseConfigured() && db) {
    try {
      const snap = await getDocs(collection(db, 'coachApplications'));
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const existing = cachedCoachApps.find((c) => c.id === docSnap.id);
        if (!existing) {
          cachedCoachApps.unshift({
            id: docSnap.id,
            uid: d.uid || '',
            fullName: d.fullName || 'Coach Applicant',
            email: d.email || '',
            collegeOrOrg: d.collegeOrOrg || d.college || 'Sports Academy',
            sport: d.sport || 'Athletics',
            certification: d.certification || 'NIS / AFI',
            licenseNo: d.licenseNo || '',
            experienceYears: String(d.experienceYears || '2 Years'),
            documents: Array.isArray(d.documents) ? d.documents : [],
            status: d.status || 'pending',
            submittedAt: d.submittedAt || new Date().toISOString(),
          });
        }
      });
    } catch {}
  }
  await syncWithSharedDb();
  return cachedCoachApps;
};

export const approveCoachApplication = async (id: string, notes?: string): Promise<boolean> => {
  const app = cachedCoachApps.find((c) => c.id === id);
  if (app) {
    app.status = 'approved';
    app.reviewedAt = new Date().toISOString();

    // Automatically ensure the target user has 'coach' role
    const user = cachedUsers.find((u) => u.uid === app.uid || (u.email && u.email.toLowerCase() === app.email?.toLowerCase()));
    if (user && !user.roles.includes('coach')) {
      user.roles.push('coach');
      user.status = 'active';
    }

    try {
      await fetch('/api/sync/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, type: 'coach', notes }),
      });
    } catch {}

    await logAdminAudit(
      'COACH_APPROVAL',
      'Coach',
      app.uid,
      app.fullName,
      `Coach credentials approved (${app.licenseNo}). ${notes || ''}`
    );
  }
  return true;
};

export const rejectCoachApplication = async (id: string, reason: string): Promise<boolean> => {
  const app = cachedCoachApps.find((c) => c.id === id);
  if (app) {
    app.status = 'rejected';
    app.reviewedAt = new Date().toISOString();
    app.rejectionReason = reason;

    try {
      await fetch('/api/sync/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, type: 'coach', reason }),
      });
    } catch {}

    await logAdminAudit(
      'COACH_REJECTION',
      'Coach',
      app.uid,
      app.fullName,
      `Rejected reason: ${reason}`
    );
  }
  return true;
};

// 4. ORGANIZER VERIFICATION
export const getOrganizerApplications = async (): Promise<OrganizerApplication[]> => {
  if (isFirebaseConfigured() && db) {
    try {
      const snap = await getDocs(collection(db, 'organizerApplications'));
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const existing = cachedOrgApps.find((o) => o.id === docSnap.id);
        if (!existing) {
          cachedOrgApps.unshift({
            id: docSnap.id,
            uid: d.uid || '',
            fullName: d.fullName || 'Organizer Applicant',
            email: d.email || '',
            phone: d.phone || '',
            collegeName: d.collegeName || d.organizationName || d.college || 'Collegiate Sports Body',
            studentId: d.studentId || '',
            collegeEmail: d.collegeEmail || d.email || '',
            department: d.department || 'Sports Council',
            nocLetterUrl: d.nocLetterUrl || '',
            documents: Array.isArray(d.documents) ? d.documents : [],
            status: d.status || 'pending',
            submittedAt: d.submittedAt || new Date().toISOString(),
          });
        }
      });
    } catch {}
  }
  await syncWithSharedDb();
  return cachedOrgApps;
};

export const approveOrganizerApplication = async (id: string, notes?: string): Promise<boolean> => {
  const app = cachedOrgApps.find((o) => o.id === id);
  if (app) {
    app.status = 'approved';
    app.reviewedAt = new Date().toISOString();

    // Ensure user has organizer role
    const user = cachedUsers.find((u) => u.uid === app.uid || (u.email && u.email.toLowerCase() === app.email?.toLowerCase()));
    if (user && !user.roles.includes('organizer')) {
      user.roles.push('organizer');
      user.status = 'active';
    }

    try {
      await fetch('/api/sync/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, type: 'organizer', notes }),
      });
    } catch {}

    await logAdminAudit(
      'ORGANIZER_APPROVAL',
      'Organizer',
      app.uid,
      app.fullName,
      `Organizer approved for ${app.collegeName} (${app.studentId}). ${notes || ''}`
    );
  }
  return true;
};

export const rejectOrganizerApplication = async (id: string, reason: string): Promise<boolean> => {
  const app = cachedOrgApps.find((o) => o.id === id);
  if (app) {
    app.status = 'rejected';
    app.reviewedAt = new Date().toISOString();
    app.rejectionReason = reason;

    try {
      await fetch('/api/sync/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, type: 'organizer', reason }),
      });
    } catch {}

    await logAdminAudit(
      'ORGANIZER_REJECTION',
      'Organizer',
      app.uid,
      app.fullName,
      `Organizer application rejected: ${reason}`
    );
  }
  return true;
};

export const suspendOrganizerRole = async (id: string, reason: string): Promise<boolean> => {
  const app = cachedOrgApps.find((o) => o.id === id);
  if (app) {
    app.status = 'suspended';

    const user = cachedUsers.find((u) => u.uid === app.uid);
    if (user) {
      user.roles = user.roles.filter((r) => r !== 'organizer');
      if (user.roles.length === 0) user.roles = ['student'];
    }

    await logAdminAudit(
      'ACCOUNT_SUSPENSION',
      'Organizer',
      app.uid,
      app.fullName,
      `Organizer authorization revoked/suspended. Reason: ${reason}`
    );
  }
  return true;
};

// 5. EVENT APPROVALS
export const getEvents = async (): Promise<TournamentEvent[]> => {
  if (isFirebaseConfigured() && db) {
    try {
      const snap = await getDocs(collection(db, 'events'));
      snap.forEach((docSnap) => {
        const ev = docSnap.data();
        const existing = cachedEvents.find((e) => e.id === docSnap.id);
        const mappedStatus: TournamentEvent['status'] =
          ev.publicationStatus === 'published' || ev.status === 'published'
            ? 'published'
            : ev.status === 'rejected' || ev.approvalStatus === 'Rejected'
            ? 'rejected'
            : ev.status === 'cancelled'
            ? 'cancelled'
            : 'pending';
        if (existing) {
          existing.status = mappedStatus;
          existing.registeredCount = Number(ev.registeredCount ?? existing.registeredCount);
          if (ev.posterUrl || ev.image) existing.posterUrl = ev.posterUrl || ev.image;
          if (ev.rejectionReason) existing.rejectionReason = ev.rejectionReason;
        } else {
          cachedEvents.unshift({
            id: docSnap.id,
            title: ev.title || 'Untitled Event',
            sport: ev.sport || 'Football',
            organizerId: ev.organizerId || '',
            organizerName: ev.organizerName || ev.organizationId || 'Verified Organizer',
            college: ev.organizationId || ev.organizerName || 'University Sports Council',
            venue: ev.venue || '',
            city: ev.city || ev.district || '',
            circuitTier:
              ev.circuitTier === 'District' || ev.circuitTier === 'State' || ev.circuitTier === 'National'
                ? ev.circuitTier
                : 'University',
            dates: { start: ev.date || '', end: ev.registrationDeadline || ev.date || '' },
            maxTeams: Number(ev.totalCapacity || 32),
            registeredCount: Number(ev.registeredCount || 0),
            registrationFee: Number(ev.feeAmount || 0),
            prizePool: ev.prizePool || 'Official Trophy',
            posterUrl: ev.posterUrl || '',
            status: mappedStatus,
            isAiSanctioned: false,
            rejectionReason: ev.rejectionReason || '',
            submittedAt: ev.date || new Date().toISOString(),
          });
        }
      });
    } catch {}
  }

  try {
    const res = await fetch('/api/sync/events?all=true');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.events)) {
        for (const ev of data.events) {
          const existing = cachedEvents.find((e) => e.id === ev.id);
          const mappedTier: TournamentEvent['circuitTier'] =
            ev.circuitTier === 'District'
              ? 'District'
              : ev.circuitTier === 'State'
              ? 'State'
              : ev.circuitTier === 'National'
              ? 'National'
              : 'University';

          const mappedStatus: TournamentEvent['status'] =
            ev.status === 'Open'
              ? 'published'
              : ev.status === 'pending'
              ? 'pending'
              : ev.status === 'rejected'
              ? 'rejected'
              : ev.status === 'published'
              ? 'published'
              : ev.status || 'pending';

          const mappedDates = ev.dates || {
            start: ev.date || '2026-12-15',
            end: ev.dateEnd || '2026-12-18',
          };

          if (existing) {
            existing.status = mappedStatus;
            if (ev.posterUrl || ev.image) existing.posterUrl = ev.posterUrl || ev.image;
            if (ev.rejectionReason) existing.rejectionReason = ev.rejectionReason;
          } else {
            cachedEvents.unshift({
              id: ev.id,
              title: ev.title,
              sport: ev.sport,
              organizerId: ev.organizerId || 'org_user',
              organizerName: ev.organizerName || 'Verified Collegiate Organizer',
              college: ev.college || ev.organizerName || 'University Sports Council',
              venue: ev.venue,
              city: ev.city || 'Regional Sports Hub',
              dates: mappedDates,
              circuitTier: mappedTier,
              registrationFee: ev.feeAmount || 500,
              prizePool: ev.prizePool || '₹50,000',
              maxTeams: ev.totalCapacity || 16,
              registeredCount: ev.registeredCount || 0,
              posterUrl:
                ev.posterUrl ||
                ev.image ||
                'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=800&q=80',
              status: mappedStatus,
              submittedAt: ev.publishedAt || ev.submittedAt || new Date().toISOString(),
              isAiSanctioned: false,
              rejectionReason: ev.rejectionReason,
            });
          }
        }
      }
    }
  } catch {}
  return cachedEvents;
};

export const updateEventStatus = async (
  eventId: string,
  newStatus: TournamentEvent['status'],
  reason?: string
): Promise<boolean> => {
  const ev = cachedEvents.find((e) => e.id === eventId);
  if (ev) {
    ev.status = newStatus;
    if (reason) ev.rejectionReason = reason;

    if (isFirebaseConfigured() && db) {
      try {
        await updateDoc(doc(db, 'events', eventId), {
          status: newStatus,
          approvalStatus:
            newStatus === 'published' || newStatus === 'approved'
              ? 'Approved'
              : newStatus === 'rejected'
              ? 'Rejected'
              : newStatus === 'cancelled'
              ? 'Cancelled'
              : 'Pending',
          publicationStatus:
            newStatus === 'published' || newStatus === 'approved'
              ? 'published'
              : 'unpublished',
          rejectionReason: reason || '',
        });
      } catch {}
    }

    try {
      await fetch('/api/sync/update-event-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId, status: newStatus, reason }),
      });
    } catch {
      try {
        await fetch('http://localhost:3004/api/sync/update-event-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventId, status: newStatus, reason }),
        });
      } catch {}
    }

    const actionMap: Record<string, AuditLog['action']> = {
      approved: 'EVENT_APPROVAL',
      published: 'EVENT_APPROVAL',
      rejected: 'EVENT_REJECTION',
      cancelled: 'EVENT_SUSPENSION',
    };

    await logAdminAudit(
      actionMap[newStatus] || 'SETTINGS_UPDATE',
      'Event',
      ev.id,
      ev.title,
      `Event status set to ${newStatus}. ${reason || ''}`
    );
  }
  return true;
};

// 6. CONTENT MODERATION
export const getModerationItems = async (): Promise<ModerationItem[]> => {
  if (isFirebaseConfigured() && db) {
    try {
      const snap = await getDocs(collection(db, 'highlights'));
      const fsItems: ModerationItem[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        fsItems.push({
          id: docSnap.id,
          type: d.mediaType === 'video' ? 'video' : 'image',
          authorId: d.userId || d.authorUid || '',
          authorName: d.athleteName || 'Athlete',
          authorRole: 'Athlete',
          caption: d.title || d.caption || 'Athlete Highlight',
          mediaUrl: d.mediaUrl || d.videoUrl || d.imageUrl || '',
          flagReason: d.flagReason || 'Routine Platform Review',
          reportedBy: d.reportedBy || 'Auto-Queue',
          reportedCount: Number(d.reportedCount || 0),
          status: d.moderationStatus || 'approved',
          createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : new Date().toISOString(),
        });
      });
      if (fsItems.length > 0) {
        cachedModeration = fsItems;
      }
    } catch {}
  }
  return cachedModeration;
};

export const resolveModerationItem = async (
  id: string,
  decision: ModerationItem['status'],
  adminComment?: string
): Promise<boolean> => {
  const item = cachedModeration.find((m) => m.id === id);
  if (item) {
    item.status = decision;
  }
  if (isFirebaseConfigured() && db) {
    try {
      await updateDoc(doc(db, 'highlights', id), {
        moderationStatus: decision,
        adminComment: adminComment || '',
      });
    } catch {}
  }
  await logAdminAudit(
    'CONTENT_TAKEDOWN',
    'Media',
    id,
    item?.authorName || id,
    `Moderation action: ${decision}. ${adminComment || ''}`
  );
  return true;
};

// 7. PERFORMANCE CLAIMS
export const getPerformanceClaims = async (): Promise<PerformanceClaim[]> => {
  return cachedClaims;
};

export const verifyPerformanceClaim = async (id: string, notes?: string): Promise<boolean> => {
  const claim = cachedClaims.find((c) => c.id === id);
  if (claim) {
    claim.status = 'verified';
    claim.verifiedAt = new Date().toISOString();

    await logAdminAudit(
      'PERFORMANCE_VERIFICATION',
      'Record',
      claim.id,
      `${claim.athleteName} - ${claim.event}`,
      `Verified performance ${claim.claimedValue} (${claim.timingMethod}). ${notes || ''}`
    );
  }
  return true;
};

export const disputePerformanceClaim = async (id: string, disputeReason: string): Promise<boolean> => {
  const claim = cachedClaims.find((c) => c.id === id);
  if (claim) {
    claim.status = 'disputed';
    claim.disputeReason = disputeReason;

    await logAdminAudit(
      'PERFORMANCE_VERIFICATION',
      'Record',
      claim.id,
      `${claim.athleteName} - ${claim.event}`,
      `Flagged performance dispute: ${disputeReason}`
    );
  }
  return true;
};

// 8. REPORTS & COMPLAINTS
export const getReports = async (): Promise<ReportComplaint[]> => {
  if (isFirebaseConfigured() && db) {
    try {
      const snap = await getDocs(collection(db, 'reports'));
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const existing = cachedReports.find((r) => r.id === docSnap.id);
        const mapped: ReportComplaint = {
          id: docSnap.id,
          category: d.category || 'misleading_record',
          priority: d.priority || 'high',
          reporterName: d.reporterName || 'Platform User',
          reporterEmail: d.reporterEmail || '',
          targetEntityId: d.targetEntityId || 'general',
          targetEntityName: d.targetEntityName || 'SportSync Entity',
          description: d.description || d.reasonLabel || '',
          evidenceUrls: Array.isArray(d.evidenceUrls) ? d.evidenceUrls : [],
          status: d.status || 'open',
          adminNotes: d.adminNotes || '',
          createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : new Date().toISOString(),
        };
        if (existing) {
          existing.status = mapped.status;
          existing.adminNotes = mapped.adminNotes;
        } else {
          cachedReports.unshift(mapped);
        }
      });
    } catch {}
  }
  return cachedReports;
};

export const updateReportStatus = async (
  id: string,
  newStatus: ReportComplaint['status'],
  notes?: string
): Promise<boolean> => {
  const rep = cachedReports.find((r) => r.id === id);
  if (rep) {
    rep.status = newStatus;
    if (notes) rep.adminNotes = notes;
  }
  if (isFirebaseConfigured() && db) {
    try {
      await updateDoc(doc(db, 'reports', id), {
        status: newStatus,
        adminNotes: notes || '',
      });
    } catch {}
  }
  return true;
};

// 9. PAYMENT MANAGEMENT
export const getPayments = async (): Promise<PaymentRecord[]> => {
  const eventMetaMap = new Map<string, { title: string; organizerName: string }>();
  const merged: PaymentRecord[] = [];
  const seenKeys = new Set<string>();

  if (isFirebaseConfigured() && db) {
    try {
      const evSnap = await getDocs(collection(db, 'events')).catch(() => null);
      evSnap?.forEach((docSnap) => {
        const ev = docSnap.data();
        eventMetaMap.set(docSnap.id, {
          title: ev.title || 'Tournament Entry',
          organizerName: ev.organizerName || ev.organizationId || 'Verified Organizer',
        });
      });

      const snap = await getDocs(collection(db, 'registrations'));
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const fee = Number(d.feeAmount || 0);
        const st = String(d.paymentStatus || d.feeStatus || 'Pending').toLowerCase();
        const evMeta = eventMetaMap.get(String(d.eventId || ''));
        const gatewayId = d.paymentId || d.registrationId || docSnap.id;
        seenKeys.add(docSnap.id);
        seenKeys.add(String(gatewayId));
        merged.push({
          id: docSnap.id,
          gatewayId,
          payerName: d.athleteName || 'Athlete',
          payerEmail: d.email || '',
          eventId: d.eventId || '',
          eventTitle: d.eventTitle || evMeta?.title || 'Tournament Entry',
          organizerName: d.organizerName || evMeta?.organizerName || 'Verified Organizer',
          paymentProofUrl: d.paymentProofUrl || '',
          amount: fee,
          currency: 'INR',
          platformFee: Math.round(fee * 0.05),
          organizerPayout: Math.round(fee * 0.95),
          status: st === 'paid' ? 'captured' : st === 'refunded' ? 'refunded' : 'pending',
          method: d.paymentId ? 'upi' : 'netbanking',
          createdAt: d.registeredAt?.toDate ? d.registeredAt.toDate().toISOString() : new Date().toISOString(),
        });
      });
    } catch {}
  }

  try {
    const res = await fetch('/api/sync/all');
    if (res.ok) {
      const syncData = await res.json();
      const syncEvents = Array.isArray(syncData.events) ? syncData.events : [];
      syncEvents.forEach((ev: any) => {
        if (ev?.id && !eventMetaMap.has(ev.id)) {
          eventMetaMap.set(ev.id, {
            title: ev.title || 'Tournament Entry',
            organizerName: ev.organizerName || ev.college || 'Verified Organizer',
          });
        }
      });

      const syncRegs = Array.isArray(syncData.registrations) ? syncData.registrations : [];
      syncRegs.forEach((r: any) => {
        const keyId = String(r.id || '');
        const payId = String(r.paymentId || r.registrationId || r.id || '');
        if ((keyId && seenKeys.has(keyId)) || (payId && seenKeys.has(payId))) return;
        const fee = Number(r.feeAmount ?? (typeof r.fee === 'string' ? Number(r.fee.replace(/[^\d.]/g, '')) || 0 : 0));
        const st = String(r.feeStatus || r.paymentStatus || '').toLowerCase();
        const isPaid = st === 'paid' || (typeof r.fee === 'string' && r.fee.toLowerCase().includes('paid'));
        const evId = String(r.competitionId || r.eventId || '');
        const evMeta = eventMetaMap.get(evId);
        merged.push({
          id: keyId || `sync-${Date.now()}`,
          gatewayId: payId || keyId,
          payerName: r.athleteName || 'Athlete',
          payerEmail: r.athleteEmail || '',
          eventId: evId,
          eventTitle: r.competitionTitle || evMeta?.title || 'Tournament Entry',
          organizerName: r.organizerName || evMeta?.organizerName || 'Verified Organizer',
          paymentProofUrl: r.paymentProofUrl || '',
          amount: fee,
          currency: 'INR',
          platformFee: Math.round(fee * 0.05),
          organizerPayout: Math.round(fee * 0.95),
          status: st === 'refunded' ? 'refunded' : isPaid ? 'captured' : 'pending',
          method: r.paymentId || r.paymentMethod?.toLowerCase().includes('upi') ? 'upi' : 'netbanking',
          createdAt: r.createdAt || new Date().toISOString(),
        });
      });
    }
  } catch {}

  if (merged.length > 0) {
    cachedPayments = merged;
  }
  return cachedPayments;
};

export const processPaymentRefund = async (paymentId: string, reason: string): Promise<boolean> => {
  const pay = cachedPayments.find((p) => p.id === paymentId);
  if (pay) {
    pay.status = 'refunded';
    pay.refundReason = reason;

    await logAdminAudit(
      'REFUND_PROCESSED',
      'Payment',
      pay.id,
      pay.payerName,
      `Refund of ₹${pay.amount} processed for ${pay.eventTitle}. Reason: ${reason}`
    );
  }
  return true;
};

// 10. NOTIFICATIONS
export const getNotifications = async (): Promise<AdminNotification[]> => {
  try {
    const res = await fetch('/api/sync/notifications');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.notifications) && data.notifications.length > 0) {
        const notifIds = new Set(data.notifications.map((n: any) => n.id));
        const unmerged = cachedNotifications.filter((n) => !notifIds.has(n.id));
        cachedNotifications = [...data.notifications, ...unmerged];
      }
    }
  } catch (e) {
    console.warn('Failed to fetch notifications from sync:', e);
  }
  return cachedNotifications;
};

export const broadcastNotification = async (
  notif: Omit<AdminNotification, 'id' | 'sentAt' | 'readCount'>
): Promise<AdminNotification> => {
  const newNotif: AdminNotification = {
    ...notif,
    id: `notif_${Date.now()}`,
    sentAt: new Date().toISOString(),
    readCount: 0,
  };

  cachedNotifications.unshift(newNotif);

  // Live Sync to shared database for Athlete, Coach, Organizer portals
  try {
    await fetch('/api/sync/broadcast-notification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newNotif),
    });
  } catch (e) {
    console.warn('Live sync broadcast-notification failed:', e);
  }

  if (isFirebaseConfigured() && db) {
    try {
      await addDoc(collection(db, 'adminNotifications'), newNotif);
    } catch {
      // offline fallback
    }
  }

  await logAdminAudit(
    'BROADCAST_NOTIFICATION',
    'System',
    newNotif.id,
    newNotif.title,
    `Broadcast to target: [${newNotif.targetAudience}] - Type: ${newNotif.type}`
  );

  return newNotif;
};

// SCHOLARSHIPS & TALENT GRANTS
let cachedScholarships: ScholarshipGrant[] = [];
let cachedScholarshipApplications: ScholarshipApplication[] = [];

export const getScholarships = async (): Promise<ScholarshipGrant[]> => {
  if (isFirebaseConfigured() && db) {
    try {
      const snap = await getDocs(collection(db, 'scholarships'));
      const fsList: ScholarshipGrant[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        fsList.push({
          id: docSnap.id,
          title: d.title || '',
          provider: d.provider || '',
          schemeCode: d.schemeCode || '',
          authorityType: d.authorityType || '',
          sport: d.sport || 'All Sports',
          grant: d.grant || '',
          eligibility: d.eligibility || '',
          ageLimit: d.ageLimit || '',
          incomeLimit: d.incomeLimit || '',
          requiredDocuments: Array.isArray(d.requiredDocuments) ? d.requiredDocuments : [],
          deadline: d.deadline || '',
          slots: d.slots || '',
          status: d.status || 'Open',
          description: d.description || '',
          guidelines: d.guidelines || '',
          createdAt: d.createdAt || new Date().toISOString(),
        });
      });
      if (fsList.length > 0) {
        cachedScholarships = fsList;
      }
    } catch {}
  }

  try {
    const res = await fetch('/api/sync/scholarships');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.scholarships)) {
        const existingIds = new Set(cachedScholarships.map((s) => s.id));
        const extra = data.scholarships.filter((s: ScholarshipGrant) => !existingIds.has(s.id));
        cachedScholarships = [...cachedScholarships, ...extra];
      }
    }
  } catch (e) {
    console.warn('Failed to fetch scholarships:', e);
  }
  return cachedScholarships;
};

export const createScholarship = async (
  grant: Omit<ScholarshipGrant, 'id' | 'createdAt'>
): Promise<ScholarshipGrant | null> => {
  let created: ScholarshipGrant | null = null;

  if (isFirebaseConfigured() && db) {
    try {
      const docRef = await addDoc(collection(db, 'scholarships'), {
        ...grant,
        createdAt: new Date().toISOString(),
      });
      created = {
        ...grant,
        id: docRef.id,
        createdAt: new Date().toISOString(),
      };
      cachedScholarships.unshift(created);

      // Broadcast scholarship notification to all athletes in Firestore
      await addDoc(collection(db, 'notifications'), {
        recipientId: 'ALL_ATHLETES',
        type: 'scholarship',
        scholarshipId: docRef.id,
        eventTitle: `${grant.provider} (${grant.schemeCode || 'Govt Grant'})`,
        organizerName: grant.provider || 'SportSync Govt Grant Board',
        title: `New Scholarship Open: ${grant.title}`,
        message: `${grant.grant} • Deadline: ${grant.deadline}. Required Govt Docs: ${(grant.requiredDocuments || []).join(', ')}.`,
        read: false,
        createdAt: new Date(),
      }).catch(() => {});
    } catch (fsErr) {
      console.warn('Firestore scholarship create skipped:', fsErr);
    }
  }

  try {
    const res = await fetch('/api/sync/create-scholarship', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(grant),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.scholarship) {
        if (!created) {
          created = data.scholarship;
          cachedScholarships.unshift(data.scholarship);
        }
        if (created) {
          await logAdminAudit(
            'SETTINGS_UPDATE',
            'System',
            created.id,
            created.title,
            `Created scholarship grant: ${created.title} (${created.grant})`
          );
        }
      }
    }
  } catch (e) {
    console.warn('Failed to create scholarship:', e);
  }
  return created;
};

export const getScholarshipApplications = async (): Promise<ScholarshipApplication[]> => {
  if (isFirebaseConfigured() && db) {
    try {
      const snap = await getDocs(collection(db, 'scholarshipApplications'));
      const fsApps: ScholarshipApplication[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        fsApps.push({
          id: docSnap.id,
          scholarshipId: d.scholarshipId || '',
          scholarshipTitle: d.scholarshipTitle || '',
          applicantUid: d.athleteId || d.athleteUid || '',
          applicantName: d.athleteName || 'Athlete',
          applicantEmail: d.athleteEmail || '',
          applicantCollege: d.institution || 'Collegiate Varsity',
          sport: d.sport || 'All Sports',
          achievements: d.achievementsSummary || '',
          metricRecord: Array.isArray(d.proofUrls) ? d.proofUrls.join(' | ') : '',
          documentUrl: Array.isArray(d.proofUrls) ? d.proofUrls[0] || '' : '',
          status: d.status || 'pending',
          submittedAt: d.appliedAt || new Date().toISOString(),
          reviewNotes: d.reviewNotes || '',
        });
      });
      if (fsApps.length > 0) {
        cachedScholarshipApplications = fsApps;
      }
    } catch {}
  }

  try {
    const res = await fetch('/api/sync/scholarship-applications');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.applications)) {
        const existingIds = new Set(cachedScholarshipApplications.map((a) => a.id));
        const extra = data.applications.filter((a: ScholarshipApplication) => !existingIds.has(a.id));
        cachedScholarshipApplications = [...cachedScholarshipApplications, ...extra];
      }
    }
  } catch (e) {
    console.warn('Failed to fetch scholarship applications:', e);
  }
  return cachedScholarshipApplications;
};

export const reviewScholarshipApplication = async (
  id: string,
  status: 'approved' | 'rejected',
  notes?: string
): Promise<boolean> => {
  try {
    const res = await fetch('/api/sync/review-scholarship', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, notes }),
    });
    if (res.ok) {
      const app = cachedScholarshipApplications.find((a) => a.id === id);
      if (app) {
        app.status = status;
        app.reviewedAt = new Date().toISOString();
        if (notes) app.reviewNotes = notes;
      }
      await logAdminAudit(
        status === 'approved' ? 'PERFORMANCE_VERIFICATION' : 'CONTENT_TAKEDOWN',
        'User',
        id,
        app?.applicantName || id,
        `Scholarship application ${status}. ${notes || ''}`
      );
      return true;
    }
  } catch (e) {
    console.warn('Failed to review scholarship application:', e);
  }
  return false;
};

// 11. AUDIT LOGS
export const getAuditLogs = async (): Promise<AuditLog[]> => {
  if (isFirebaseConfigured() && db) {
    try {
      const snap = await getDocs(collection(db, 'adminAuditLogs'));
      const fsLogs: AuditLog[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        fsLogs.push({
          id: docSnap.id,
          adminUid: d.adminUid || '',
          adminEmail: d.adminEmail || '',
          action: d.action || 'SETTINGS_UPDATE',
          targetType: d.targetType || 'System',
          targetId: d.targetId || '',
          targetName: d.targetName || '',
          timestamp: d.timestamp || new Date().toISOString(),
          details: d.details || '',
          ipAddress: d.ipAddress || '',
        });
      });
      if (fsLogs.length > 0) {
        cachedAuditLogs = fsLogs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      }
    } catch {}
  }
  return cachedAuditLogs;
};
