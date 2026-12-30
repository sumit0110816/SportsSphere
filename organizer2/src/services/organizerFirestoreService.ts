import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  type Unsubscribe,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase/config';
import type { SportEvent, RegistrationApplicant } from '../types';

function formatTs(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    return (ts as Timestamp).toDate().toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  if (typeof ts === 'string') {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    }
    return ts;
  }
  return 'Just now';
}

function getTsMs(ts: unknown): number {
  if (!ts) return Date.now();
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    return (ts as Timestamp).toDate().getTime();
  }
  if (typeof ts === 'string') {
    const parsed = new Date(ts).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export async function logOrganizerAction(action: string, targetId: string, details: string) {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) return;
  try {
    await addDoc(collection(db, 'organizerLogs'), {
      organizerId: auth.currentUser.uid,
      organizerEmail: auth.currentUser.email || '',
      action,
      targetId,
      details,
      createdAt: serverTimestamp(),
    });
  } catch {
    // non-blocking audit log
  }
}

/**
 * Subscribe in real time to events created by the authenticated organizer
 */
export function subscribeToOrganizerEvents(
  organizerId: string,
  onData: (events: SportEvent[]) => void,
  onError?: (err: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured() || !db) {
    onError?.('Firebase is not configured.');
    return () => {};
  }

  const eventsRef = collection(db, 'events');
  const q = query(eventsRef, where('organizerId', '==', organizerId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          const createdMs = getTsMs(d.createdAt);
          const rawStatus = d.status || (d.approvalStatus === 'Approved' ? 'published' : 'pending');
          return {
            createdMs,
            event: {
              id: docSnap.id,
              eventId: docSnap.id,
              organizerId: d.organizerId || '',
              organizationId: d.organizationId || '',
              organizerName: d.organizerName || 'Verified Organizer',
              title: d.title || 'Untitled Event',
              subtitle: d.subtitle || `${d.participationType || 'Team'} • ${d.circuitTier || 'District'} Level`,
              sport: d.sport || 'Football',
              description: d.description || '',
              posterUrl: d.posterUrl || '',
              posterMediaType: d.posterMediaType || 'image',
              posterPublicId: d.posterPublicId || '',
              date: d.date || '',
              registrationStartDate: d.registrationStartDate || '',
              registrationDeadline: d.registrationDeadline || '',
              startTime: d.startTime || '',
              endTime: d.endTime || '',
              daysLeft: Number(d.daysLeft ?? 14),
              daysLeftColor: d.daysLeftColor || 'blue',
              venue: d.venue || '',
              city: d.city || '',
              district: d.district || '',
              state: d.state || '',
              latitude: typeof d.latitude === 'number' ? d.latitude : d.latitude ? Number(d.latitude) : undefined,
              longitude: typeof d.longitude === 'number' ? d.longitude : d.longitude ? Number(d.longitude) : undefined,
              circuitTier: d.circuitTier || 'District',
              participationType: d.participationType || 'Team',
              registeredCount: Number(d.registeredCount || 0),
              totalCapacity: Number(d.totalCapacity || 16),
              fee: d.fee || `₹${Number(d.feeAmount || 0)}`,
              feeAmount: Number(d.feeAmount || 0),
              paymentCollectionMethod: d.paymentCollectionMethod || 'both',
              paymentQrUrl: d.paymentQrUrl || '',
              paymentQrPublicId: d.paymentQrPublicId || '',
              paymentUpiId: d.paymentUpiId || '',
              paymentAccountName: d.paymentAccountName || '',
              eligibility: d.eligibility || '',
              ageGroup: d.ageGroup || '',
              genderCategory: d.genderCategory || 'Open',
              contactInfo: d.contactInfo || '',
              approvalStatus: d.approvalStatus || 'Pending',
              publicationStatus: d.publicationStatus || 'unpublished',
              status: rawStatus,
              rejectionReason: d.rejectionReason || '',
              createdAt: formatTs(d.createdAt),
            } as SportEvent & { createdMs?: number },
          };
        })
        .sort((a, b) => b.createdMs - a.createdMs)
        .map((x) => x.event);

      onData(items);
    },
    (err) => {
      onError?.(err.message || 'Failed to load events from Firestore.');
    }
  );
}

/**
 * Create a new event in Firestore with initial Pending Approval status
 */
export async function createOrganizerEvent(
  eventData: Omit<SportEvent, 'id' | 'registeredCount' | 'status' | 'approvalStatus' | 'publicationStatus'>,
  organizationId: string,
  organizerName: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'You must be signed in with Firebase Auth to create an event.' };
  }

  try {
    const docRef = doc(collection(db, 'events'));
    const docPayload = {
      ...eventData,
      eventId: docRef.id,
      organizerId: auth.currentUser.uid,
      organizationId: organizationId || 'Verified Collegiate Org',
      organizerName: organizerName || auth.currentUser.displayName || 'Tournament Director',
      registeredCount: 0,
      approvalStatus: 'Pending',
      publicationStatus: 'unpublished',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(docRef, docPayload);
    await logOrganizerAction('EVENT_CREATED', docRef.id, `Created event "${eventData.title}"`);

    return { success: true, id: docRef.id };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create event in Firestore.',
    };
  }
}

/**
 * Update an existing event owned by the authenticated organizer
 */
export async function updateOrganizerEvent(
  eventId: string,
  updates: Partial<SportEvent>,
  ownerId?: string
): Promise<{ success: boolean; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Firebase Authentication required.' };
  }
  if (ownerId && ownerId !== auth.currentUser.uid) {
    return { success: false, error: 'Unauthorized: You cannot edit another organizer’s event.' };
  }

  try {
    const safeUpdates = { ...updates };
    delete (safeUpdates as any).id;
    delete (safeUpdates as any).eventId;
    delete (safeUpdates as any).organizerId;
    delete (safeUpdates as any).approvalStatus;
    delete (safeUpdates as any).publicationStatus;

    await updateDoc(doc(db, 'events', eventId), {
      ...safeUpdates,
      updatedAt: serverTimestamp(),
    });
    await logOrganizerAction('EVENT_UPDATED', eventId, `Updated event details`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update event.' };
  }
}

/**
 * Cancel or mark an organizer's own event as Completed
 */
export async function updateEventLifecycleStatus(
  eventId: string,
  nextStatus: 'Completed' | 'cancelled',
  ownerId?: string
): Promise<{ success: boolean; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Firebase Authentication required.' };
  }
  if (ownerId && ownerId !== auth.currentUser.uid) {
    return { success: false, error: 'Unauthorized: You cannot manage another organizer’s event.' };
  }

  try {
    await updateDoc(doc(db, 'events', eventId), {
      status: nextStatus,
      approvalStatus: nextStatus === 'Completed' ? 'Completed' : 'Cancelled',
      publicationStatus: nextStatus === 'cancelled' ? 'unpublished' : 'published',
      updatedAt: serverTimestamp(),
    });
    await logOrganizerAction('EVENT_STATUS_CHANGED', eventId, `Marked event as ${nextStatus}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update event status.' };
  }
}

/**
 * Real-time event-specific registration list (strictly scoped by eventId!)
 */
export function subscribeToEventRegistrations(
  eventId: string,
  onData: (registrations: RegistrationApplicant[]) => void,
  onError?: (err: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured() || !db || !eventId || !auth?.currentUser) {
    onData([]);
    return () => {};
  }

  const regsRef = collection(db, 'registrations');
  const q = query(
    regsRef,
    where('eventId', '==', eventId),
    where('organizerId', '==', auth.currentUser.uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          const ms = getTsMs(d.registeredAt);
          const regStatus = d.registrationStatus || d.status || 'Pending';
          return {
            ms,
            item: {
              id: docSnap.id,
              registrationId: d.registrationId || docSnap.id,
              eventId: d.eventId || eventId,
              athleteId: d.athleteId || '',
              name: d.athleteName || d.name || 'Athlete',
              email: d.email || '',
              phone: d.phone || '',
              tournament: d.eventTitle || d.tournament || '',
              sport: d.sport || '',
              teamOrCollege: d.teamName || d.teamOrCollege || 'Individual Entry',
              teamName: d.teamName || '',
              participationType: d.participationType || 'Individual',
              documentsStatus: d.documentsStatus || 'Verified',
              feeAmount: Number(d.feeAmount || 0),
              feeStatus: d.paymentStatus || d.feeStatus || 'Pending',
              paymentId: d.paymentId || '',
              paymentProofUrl: d.paymentProofUrl || '',
              paymentMethod: d.paymentMethod || '',
              status:
                regStatus === 'Confirmed' || regStatus === 'Approved'
                  ? 'Approved'
                  : regStatus === 'Rejected' || regStatus === 'Declined'
                  ? 'Declined'
                  : 'Pending',
              rejectionReason: d.rejectionReason || '',
              checkedIn: Boolean(d.checkedIn),
              bibNumber: d.bibNumber || '',
              laneInfo: d.laneInfo || '',
              appliedAt: formatTs(d.registeredAt),
            } as RegistrationApplicant,
          };
        })
        .sort((a, b) => b.ms - a.ms)
        .map((x) => x.item);

      onData(items);
    },
    (err) => {
      onError?.(err.message || 'Failed to subscribe to registrations.');
    }
  );
}

/**
 * Confirm an eligible registration (does NOT touch paymentStatus)
 */
export async function confirmEventRegistration(
  registrationId: string
): Promise<{ success: boolean; error?: string }> {
  const isSyncRecord = registrationId.startsWith('reg-') || registrationId.startsWith('coach-reg-');
  if (isSyncRecord) {
    try {
      const res = await fetch('/api/sync/update-registration-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: registrationId, decision: 'Approved', reason: '' }),
      });
      if (!res.ok) return { success: false, error: 'Failed to confirm synced registration.' };
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Confirm failed.' };
    }
  }
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Authentication required.' };
  }
  try {
    await updateDoc(doc(db, 'registrations', registrationId), {
      registrationStatus: 'Confirmed',
      status: 'Approved',
      rejectionReason: '',
      reviewedAt: serverTimestamp(),
      reviewedBy: auth.currentUser.uid,
    });
    await logOrganizerAction('REGISTRATION_CONFIRMED', registrationId, 'Confirmed participant registration');
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Confirm failed.' };
  }
}

/**
 * Reject an invalid registration with a required reason
 */
export async function rejectEventRegistration(
  registrationId: string,
  reason: string
): Promise<{ success: boolean; error?: string }> {
  if (!reason.trim()) {
    return { success: false, error: 'Rejection reason is required.' };
  }
  const isSyncRecord = registrationId.startsWith('reg-') || registrationId.startsWith('coach-reg-');
  if (isSyncRecord) {
    try {
      const res = await fetch('/api/sync/update-registration-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: registrationId, decision: 'Declined', reason: reason.trim() }),
      });
      if (!res.ok) return { success: false, error: 'Failed to reject synced registration.' };
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Rejection failed.' };
    }
  }
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Authentication required.' };
  }
  try {
    await updateDoc(doc(db, 'registrations', registrationId), {
      registrationStatus: 'Rejected',
      status: 'Declined',
      rejectionReason: reason.trim(),
      reviewedAt: serverTimestamp(),
      reviewedBy: auth.currentUser.uid,
    });
    await logOrganizerAction('REGISTRATION_REJECTED', registrationId, `Rejected: ${reason.trim()}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Rejection failed.' };
  }
}

/**
 * Mark participant check-in / attendance
 */
export async function toggleParticipantCheckIn(
  registrationId: string,
  checkedIn: boolean
): Promise<{ success: boolean; error?: string }> {
  const isSyncRecord = registrationId.startsWith('reg-') || registrationId.startsWith('coach-reg-');
  if (isSyncRecord) {
    try {
      const res = await fetch('/api/sync/update-registration-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: registrationId, checkedIn }),
      });
      if (!res.ok) return { success: false, error: 'Failed to update check-in.' };
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Check-in failed.' };
    }
  }
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Authentication required.' };
  }
  try {
    await updateDoc(doc(db, 'registrations', registrationId), {
      checkedIn,
      checkedInAt: checkedIn ? serverTimestamp() : null,
    });
    await logOrganizerAction('PARTICIPANT_CHECKIN', registrationId, `Check-in set to ${checkedIn}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Check-in update failed.' };
  }
}

export interface EventShareLink {
  id: string;
  token: string;
  eventId: string;
  expiresAt: string;
  revoked: boolean;
  shareUrl: string;
}

export async function createEventShareLink(
  eventId: string,
  expiryHours: number
): Promise<{ success: boolean; link?: EventShareLink; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Firebase Authentication required to create a share link.' };
  }
  try {
    const token =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `shr_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const expiresDate = new Date(Date.now() + expiryHours * 3600 * 1000);
    const expiresAt = expiresDate.toISOString();
    const docRef = await addDoc(collection(db, 'eventShareTokens'), {
      token,
      eventId,
      organizerId: auth.currentUser.uid,
      expiresAt,
      revoked: false,
      createdAt: serverTimestamp(),
    });
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';
    const shareUrl = `${origin}/?sharedEvent=${encodeURIComponent(eventId)}&token=${encodeURIComponent(token)}`;
    await logOrganizerAction('SHARE_LINK_CREATED', eventId, `Created protected share link (expires ${expiresAt})`);
    return {
      success: true,
      link: { id: docRef.id, token, eventId, expiresAt, revoked: false, shareUrl },
    };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to create share link.' };
  }
}

export async function revokeEventShareLink(
  shareDocId: string
): Promise<{ success: boolean; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Authentication required.' };
  }
  try {
    await updateDoc(doc(db, 'eventShareTokens', shareDocId), {
      revoked: true,
      revokedAt: serverTimestamp(),
    });
    await logOrganizerAction('SHARE_LINK_REVOKED', shareDocId, 'Revoked protected share link');
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to revoke share link.' };
  }
}

export function subscribeToEventShareLinks(
  eventId: string,
  organizerId: string,
  onData: (links: EventShareLink[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured() || !db || !eventId || !organizerId) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'eventShareTokens'),
    where('organizerId', '==', organizerId),
    where('eventId', '==', eventId)
  );
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001';
  return onSnapshot(q, (snap) => {
    const items: EventShareLink[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          token: data.token || '',
          eventId: data.eventId || eventId,
          expiresAt: data.expiresAt || '',
          revoked: Boolean(data.revoked),
          shareUrl: `${origin}/?sharedEvent=${encodeURIComponent(eventId)}&token=${encodeURIComponent(data.token || '')}`,
        };
      })
      .filter((l) => !l.revoked);
    onData(items);
  });
}

export interface AnnouncementRecord {
  id: string;
  organizerId: string;
  organizerName: string;
  eventId: string;
  eventTitle: string;
  title: string;
  message: string;
  targetAudience: 'event_participants' | 'specific_event' | 'all_my_events';
  attachmentUrl?: string;
  publishMode: 'now' | 'scheduled' | 'draft';
  scheduledFor?: string;
  status: 'published' | 'scheduled' | 'draft';
  recipientCount: number;
  createdAt: string;
}

export function subscribeToOrganizerAnnouncements(
  organizerId: string,
  onData: (items: AnnouncementRecord[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured() || !db || !organizerId) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'announcements'), where('organizerId', '==', organizerId));
  return onSnapshot(q, (snap) => {
    const items = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          ms: getTsMs(data.createdAt),
          record: {
            id: d.id,
            organizerId: data.organizerId || organizerId,
            organizerName: data.organizerName || 'Verified Organizer',
            eventId: data.eventId || '',
            eventTitle: data.eventTitle || 'All My Events',
            title: data.title || '',
            message: data.message || '',
            targetAudience: data.targetAudience || 'event_participants',
            attachmentUrl: data.attachmentUrl || '',
            publishMode: data.publishMode || 'now',
            scheduledFor: data.scheduledFor || '',
            status: data.status || 'published',
            recipientCount: Number(data.recipientCount || 0),
            createdAt: formatTs(data.createdAt),
          } as AnnouncementRecord,
        };
      })
      .sort((a, b) => b.ms - a.ms)
      .map((x) => x.record);
    onData(items);
  });
}

export async function createOrganizerAnnouncement(
  input: {
    eventId: string;
    eventTitle: string;
    title: string;
    message: string;
    targetAudience: 'event_participants' | 'specific_event' | 'all_my_events';
    attachmentUrl?: string;
    publishMode: 'now' | 'scheduled' | 'draft';
    scheduledFor?: string;
  },
  organizerEvents: SportEvent[],
  organizerName: string
): Promise<{ success: boolean; recipientCount?: number; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Firebase Authentication required.' };
  }
  const uid = auth.currentUser.uid;
  const status: 'published' | 'scheduled' | 'draft' =
    input.publishMode === 'now'
      ? 'published'
      : input.publishMode === 'scheduled'
      ? 'scheduled'
      : 'draft';

  try {
    // Determine target event IDs strictly owned by this organizer
    const targetEvents =
      input.targetAudience === 'all_my_events'
        ? organizerEvents
        : organizerEvents.filter((e) => e.id === input.eventId);

    if (input.targetAudience !== 'all_my_events' && targetEvents.length === 0) {
      return { success: false, error: 'Unauthorized: Selected event not found under your account.' };
    }

    // Collect distinct athlete recipients from registrations scoped to target event(s)
    const recipientMap = new Map<string, { eventId: string; eventTitle: string }>();
    if (status === 'published') {
      for (const ev of targetEvents) {
        const regSnap = await getDocs(
          query(
            collection(db, 'registrations'),
            where('eventId', '==', ev.id),
            where('organizerId', '==', uid)
          )
        );
        regSnap.forEach((docSnap) => {
          const r = docSnap.data();
          if (r.athleteId && !recipientMap.has(r.athleteId)) {
            recipientMap.set(r.athleteId, { eventId: ev.id, eventTitle: ev.title });
          }
        });
      }
    }

    const annRef = await addDoc(collection(db, 'announcements'), {
      organizerId: uid,
      organizerName: auth.currentUser.displayName || organizerName,
      eventId: input.targetAudience === 'all_my_events' ? 'ALL' : input.eventId,
      eventTitle: input.targetAudience === 'all_my_events' ? 'All My Events' : input.eventTitle,
      title: input.title.trim(),
      message: input.message.trim(),
      targetAudience: input.targetAudience,
      attachmentUrl: input.attachmentUrl || '',
      publishMode: input.publishMode,
      scheduledFor: input.scheduledFor || '',
      status,
      recipientCount: recipientMap.size,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (status === 'published' && recipientMap.size > 0) {
      await Promise.all(
        Array.from(recipientMap.entries()).map(([athleteId, evMeta]) =>
          addDoc(collection(db, 'notifications'), {
            recipientId: athleteId,
            announcementId: annRef.id,
            eventId: evMeta.eventId,
            eventTitle: evMeta.eventTitle,
            organizerId: uid,
            organizerName: auth?.currentUser?.displayName || organizerName,
            title: input.title.trim(),
            message: input.message.trim(),
            attachmentUrl: input.attachmentUrl || '',
            read: false,
            createdAt: serverTimestamp(),
          })
        )
      );
    }

    await logOrganizerAction(
      'ANNOUNCEMENT_CREATED',
      annRef.id,
      `${status.toUpperCase()} "${input.title}" (${recipientMap.size} recipients)`
    );
    return { success: true, recipientCount: recipientMap.size };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save announcement.',
    };
  }
}

export async function updateOrganizerAnnouncement(
  id: string,
  updates: { title: string; message: string; status?: 'published' | 'scheduled' | 'draft' }
): Promise<{ success: boolean; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Authentication required.' };
  }
  try {
    await updateDoc(doc(db, 'announcements', id), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update announcement.' };
  }
}

export async function deleteOrganizerAnnouncement(
  id: string
): Promise<{ success: boolean; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Authentication required.' };
  }
  try {
    await deleteDoc(doc(db, 'announcements', id));
    await logOrganizerAction('ANNOUNCEMENT_DELETED', id, 'Deleted announcement');
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to delete announcement.' };
  }
}

/**
 * Subscribe to registrations across all events owned by this organizer
 * (used by Overview, Teams & Athletes, Payments, Certificates, Analytics)
 */
export function subscribeToOrganizerAllRegistrations(
  events: SportEvent[],
  onData: (regs: RegistrationApplicant[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured() || !db || events.length === 0) {
    onData([]);
    return () => {};
  }

  const perEventMap = new Map<string, RegistrationApplicant[]>();
  const unsubs = events.map((ev) =>
    subscribeToEventRegistrations(ev.id, (items) => {
      perEventMap.set(
        ev.id,
        items.map((item) => ({
          ...item,
          tournament: item.tournament || ev.title,
          sport: item.sport || ev.sport,
        }))
      );
      const merged: RegistrationApplicant[] = [];
      perEventMap.forEach((arr) => merged.push(...arr));
      onData(merged);
    })
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

export interface FixtureRecord {
  id: string;
  organizerId: string;
  eventId: string;
  eventTitle: string;
  sport: string;
  round: string;
  participantA: string;
  participantB: string;
  scoreA: number;
  scoreB: number;
  matchDate: string;
  matchTime: string;
  venue: string;
  status: 'Scheduled' | 'Live' | 'Completed';
}

export function subscribeToOrganizerFixtures(
  organizerId: string,
  onData: (fixtures: FixtureRecord[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured() || !db || !organizerId) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'fixtures'), where('organizerId', '==', organizerId));
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        organizerId: data.organizerId || organizerId,
        eventId: data.eventId || '',
        eventTitle: data.eventTitle || '',
        sport: data.sport || 'Football',
        round: data.round || 'Quarter Final',
        participantA: data.participantA || 'TBD',
        participantB: data.participantB || 'TBD',
        scoreA: Number(data.scoreA || 0),
        scoreB: Number(data.scoreB || 0),
        matchDate: data.matchDate || '',
        matchTime: data.matchTime || '',
        venue: data.venue || '',
        status: data.status || 'Scheduled',
      } as FixtureRecord;
    });
    onData(items);
  });
}

export async function createOrganizerFixture(
  payload: Omit<FixtureRecord, 'id' | 'organizerId'>
): Promise<{ success: boolean; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Authentication required.' };
  }
  try {
    const ref = await addDoc(collection(db, 'fixtures'), {
      ...payload,
      organizerId: auth.currentUser.uid,
      createdAt: serverTimestamp(),
    });
    await logOrganizerAction('FIXTURE_CREATED', ref.id, `${payload.participantA} vs ${payload.participantB}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to create fixture.' };
  }
}

export async function updateOrganizerFixture(
  fixtureId: string,
  updates: Partial<FixtureRecord>
): Promise<{ success: boolean; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Authentication required.' };
  }
  try {
    await updateDoc(doc(db, 'fixtures', fixtureId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update fixture.' };
  }
}

export interface VenueRecord {
  id: string;
  organizerId: string;
  name: string;
  location: string;
  sportType: string;
  capacity: number;
  status: 'Available' | 'Booked' | 'Maintenance';
}

export function subscribeToOrganizerVenues(
  organizerId: string,
  onData: (venues: VenueRecord[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured() || !db || !organizerId) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'venues'), where('organizerId', '==', organizerId));
  return onSnapshot(q, (snap) => {
    onData(
      snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          organizerId: data.organizerId || organizerId,
          name: data.name || '',
          location: data.location || '',
          sportType: data.sportType || 'Multi-Sport',
          capacity: Number(data.capacity || 100),
          status: data.status || 'Available',
        };
      })
    );
  });
}

export async function createOrganizerVenue(
  payload: Omit<VenueRecord, 'id' | 'organizerId'>
): Promise<{ success: boolean; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Authentication required.' };
  }
  try {
    await addDoc(collection(db, 'venues'), {
      ...payload,
      organizerId: auth.currentUser.uid,
      createdAt: serverTimestamp(),
    });
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to add venue.' };
  }
}

export interface CertificateRecord {
  id: string;
  organizerId: string;
  eventId: string;
  eventTitle: string;
  registrationId: string;
  athleteId: string;
  athleteName: string;
  achievement: string;
  issuedAt: string;
}

export function subscribeToOrganizerCertificates(
  organizerId: string,
  onData: (certs: CertificateRecord[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured() || !db || !organizerId) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'certificates'), where('organizerId', '==', organizerId));
  return onSnapshot(q, (snap) => {
    onData(
      snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          organizerId: data.organizerId || organizerId,
          eventId: data.eventId || '',
          eventTitle: data.eventTitle || '',
          registrationId: data.registrationId || '',
          athleteId: data.athleteId || '',
          athleteName: data.athleteName || '',
          achievement: data.achievement || 'Participation',
          issuedAt: formatTs(data.issuedAt),
        };
      })
    );
  });
}

export async function issueOrganizerCertificate(payload: {
  eventId: string;
  eventTitle: string;
  registrationId: string;
  athleteId: string;
  athleteName: string;
  achievement: string;
}): Promise<{ success: boolean; error?: string }> {
  if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
    return { success: false, error: 'Authentication required.' };
  }
  try {
    const ref = await addDoc(collection(db, 'certificates'), {
      ...payload,
      organizerId: auth.currentUser.uid,
      issuedAt: serverTimestamp(),
    });
    if (payload.athleteId) {
      await addDoc(collection(db, 'notifications'), {
        recipientId: payload.athleteId,
        eventId: payload.eventId,
        eventTitle: payload.eventTitle,
        organizerId: auth.currentUser.uid,
        organizerName: auth.currentUser.displayName || 'Organizer',
        title: `Certificate Issued: ${payload.achievement}`,
        message: `Your digital certificate for ${payload.eventTitle} (${payload.achievement}) is ready.`,
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    await logOrganizerAction('CERTIFICATE_ISSUED', ref.id, `Issued ${payload.achievement} to ${payload.athleteName}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to issue certificate.' };
  }
}
