import {
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  type Unsubscribe,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase/config';
import type { HighlightItem } from '../types';
import type { HighlightMediaType } from './cloudinaryService';

export interface PublishHighlightPayload {
  athleteName: string;
  sport: string;
  caption: string;
  mediaUrl: string;
  publicId: string;
  mediaType: HighlightMediaType;
  duration: number;
}

const HIGHLIGHTS_COLLECTION = 'highlights';

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const date = (ts as Timestamp).toDate();
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  if (typeof ts === 'string') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
  return 'Just now';
}

/**
 * Subscribe to real-time published highlights from Firestore using onSnapshot
 */
export function subscribeToHighlights(
  onData: (items: HighlightItem[]) => void,
  onError: (errMsg: string) => void
): Unsubscribe {
  if (!isFirebaseConfigured() || !db) {
    onError('Firebase is not configured. Add your VITE_FIREBASE_* keys in .env to enable the real-time Highlights Feed.');
    return () => {};
  }

  const highlightsRef = collection(db, HIGHLIGHTS_COLLECTION);
  const primaryQuery = query(
    highlightsRef,
    where('status', '==', 'published'),
    orderBy('createdAt', 'desc')
  );

  let fallbackUnsub: Unsubscribe | null = null;

  const primaryUnsub = onSnapshot(
    primaryQuery,
    (snapshot) => {
      const items: HighlightItem[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          userId: data.userId || '',
          athleteName: data.athleteName || 'Athlete',
          sport: data.sport || 'Athletics',
          caption: data.caption || '',
          mediaUrl: data.mediaUrl || '',
          publicId: data.publicId || '',
          mediaType: data.mediaType === 'image' ? 'image' : 'video',
          duration: Number(data.duration || 0),
          createdAt: formatTimestamp(data.createdAt),
          status: data.status || 'published',
        };
      });
      onData(items);
    },
    (error) => {
      // Fallback if composite index (status + createdAt) is not yet deployed in Firestore
      if (error.code === 'failed-precondition' && db) {
        const fallbackQuery = query(highlightsRef, where('status', '==', 'published'));
        fallbackUnsub = onSnapshot(
          fallbackQuery,
          (snapshot) => {
            const docsWithTs = snapshot.docs.map((docSnap) => {
              const data = docSnap.data();
              const ms = data.createdAt?.toDate ? data.createdAt.toDate().getTime() : 0;
              return {
                ms,
                item: {
                  id: docSnap.id,
                  userId: data.userId || '',
                  athleteName: data.athleteName || 'Athlete',
                  sport: data.sport || 'Athletics',
                  caption: data.caption || '',
                  mediaUrl: data.mediaUrl || '',
                  publicId: data.publicId || '',
                  mediaType: (data.mediaType === 'image' ? 'image' : 'video') as HighlightMediaType,
                  duration: Number(data.duration || 0),
                  createdAt: formatTimestamp(data.createdAt),
                  status: data.status || 'published',
                },
              };
            });
            docsWithTs.sort((a, b) => b.ms - a.ms);
            onData(docsWithTs.map((d) => d.item));
          },
          (fallbackErr) => {
            onError(fallbackErr.message || 'Failed to subscribe to Firestore highlights.');
          }
        );
      } else {
        onError(error.message || 'Failed to subscribe to Firestore highlights.');
      }
    }
  );

  return () => {
    primaryUnsub();
    if (fallbackUnsub) fallbackUnsub();
  };
}

/**
 * Validate and publish highlight to Firestore.
 * Uses trusted backend Cloud Function when VITE_CLOUD_FUNCTIONS_BASE_URL is configured;
 * otherwise requires an authenticated Firebase user and writes directly with serverTimestamp().
 */
export async function publishHighlight(
  payload: PublishHighlightPayload
): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!isFirebaseConfigured() || !auth || !db) {
    return {
      success: false,
      error: 'Firebase is not configured. Please add your VITE_FIREBASE_* credentials in .env.',
    };
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      success: false,
      error: 'You must be signed in with Firebase Authentication to publish a highlight.',
    };
  }

  if (payload.mediaType === 'video' && payload.duration > 30) {
    return {
      success: false,
      error: 'Videos longer than 30 seconds cannot be published.',
    };
  }

  const functionsBaseUrl = import.meta.env.VITE_CLOUD_FUNCTIONS_BASE_URL;

  // Trusted server-side validation path (recommended for production)
  if (functionsBaseUrl) {
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch(`${functionsBaseUrl.replace(/\/$/, '')}/validateAndPublishHighlight`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          error: data.error || 'Server-side highlight validation failed.',
        };
      }
      return { success: true, id: data.id };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to reach trusted validation backend.',
      };
    }
  }

  // Direct Firestore write path for initial unsigned development/testing
  try {
    const docRef = await addDoc(collection(db, HIGHLIGHTS_COLLECTION), {
      userId: currentUser.uid,
      athleteName: payload.athleteName,
      sport: payload.sport,
      caption: payload.caption,
      mediaUrl: payload.mediaUrl,
      publicId: payload.publicId,
      mediaType: payload.mediaType,
      duration: payload.duration,
      createdAt: serverTimestamp(),
      status: 'published',
    });
    return { success: true, id: docRef.id };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save highlight metadata to Firestore.',
    };
  }
}

/**
 * Delete a highlight via trusted backend so Cloudinary asset ownership is verified
 * and API secrets stay strictly on the server.
 */
export async function deleteHighlightWithBackend(
  highlightId: string
): Promise<{ success: boolean; error?: string }> {
  if (!isFirebaseConfigured() || !auth) {
    return { success: false, error: 'Firebase Authentication is not configured.' };
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    return { success: false, error: 'Sign in with Firebase Authentication to manage your highlights.' };
  }

  const functionsBaseUrl = import.meta.env.VITE_CLOUD_FUNCTIONS_BASE_URL;
  if (!functionsBaseUrl) {
    return {
      success: false,
      error: 'Asset deletion requires the trusted Cloud Functions backend (VITE_CLOUD_FUNCTIONS_BASE_URL) so Cloudinary API secrets are never exposed on the client.',
    };
  }

  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch(`${functionsBaseUrl.replace(/\/$/, '')}/deleteHighlightAsset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ highlightId }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Failed to delete highlight.' };
    }
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error deleting highlight.',
    };
  }
}
