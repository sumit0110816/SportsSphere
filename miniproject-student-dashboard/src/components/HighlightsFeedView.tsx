import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase/config';
import type { HighlightItem } from '../types';
import { subscribeToHighlights, deleteHighlightWithBackend } from '../services/highlightsService';

interface HighlightsFeedViewProps {
  onOpenPostModal: () => void;
  showToast: (msg: string) => void;
}

export const HighlightsFeedView: React.FC<HighlightsFeedViewProps> = ({
  onOpenPostModal,
  showToast,
}) => {
  const [highlights, setHighlights] = useState<HighlightItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [feedError, setFeedError] = useState<string>('');
  const [sportFilter, setSportFilter] = useState<string>('All');
  const [currentUser, setCurrentUser] = useState<User | null>(auth?.currentUser ?? null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (user) => setCurrentUser(user));
  }, []);

  useEffect(() => {
    setLoading(true);
    setFeedError('');
    const unsub = subscribeToHighlights(
      (items) => {
        setHighlights(items);
        setLoading(false);
        setFeedError('');
      },
      (errMsg) => {
        setFeedError(errMsg);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const handleDelete = async (item: HighlightItem) => {
    setDeletingId(item.id);
    const res = await deleteHighlightWithBackend(item.id);
    setDeletingId(null);
    if (res.success) {
      showToast('Highlight and Cloudinary asset deleted.');
    } else {
      showToast(res.error || 'Could not delete highlight.');
    }
  };

  const sports = ['All', ...Array.from(new Set(highlights.map((h) => h.sport)))];
  const filteredHighlights =
    sportFilter === 'All'
      ? highlights
      : highlights.filter((h) => h.sport.toLowerCase() === sportFilter.toLowerCase());

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-blue-600 text-[26px]">movie</span>
            <h1 className="text-2xl font-black text-slate-900">Athlete Highlights Feed</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase tracking-wider">
              Live Firestore Sync
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Verified sprint clips, match reels, and training highlights streamed via Cloudinary
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPostModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">add_a_photo</span>
          <span>Post Highlight</span>
        </button>
      </div>

      {/* Sport Filters */}
      {highlights.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6">
          {sports.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSportFilter(sp)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                sportFilter === sp
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {sp}
            </button>
          ))}
        </div>
      )}

      {/* Firebase Config / Error Notice */}
      {feedError && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <span className="material-symbols-outlined text-[20px] text-amber-600 shrink-0">info</span>
          <div>
            <p className="font-bold">Real-Time Highlights Unavailable</p>
            <p className="mt-0.5 text-[11px] leading-relaxed">{feedError}</p>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white rounded-3xl border border-slate-200 overflow-hidden animate-pulse">
              <div className="aspect-video bg-slate-200" />
              <div className="p-5 space-y-2">
                <div className="h-4 bg-slate-200 rounded w-1/3" />
                <div className="h-3 bg-slate-200 rounded w-3/4" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !feedError && filteredHighlights.length === 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
            <span className="material-symbols-outlined text-[28px]">videocam</span>
          </div>
          <h3 className="text-base font-extrabold text-slate-900">No highlights published yet</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            {isFirebaseConfigured()
              ? 'Be the first athlete to upload a verified 30-second video clip or performance photo to the feed.'
              : 'Configure Firebase in .env and sign in to post and stream real highlights.'}
          </p>
          <button
            type="button"
            onClick={onOpenPostModal}
            className="mt-5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
          >
            Post Your First Highlight
          </button>
        </div>
      )}

      {/* Highlights Grid */}
      {!loading && filteredHighlights.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHighlights.map((item) => {
            const isOwner = Boolean(currentUser && currentUser.uid === item.userId);
            return (
              <article
                key={item.id}
                className="bg-white rounded-3xl border border-slate-200 shadow-xs hover:shadow-lg transition-all overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* Media Container */}
                  <div className="relative aspect-video bg-slate-950 overflow-hidden">
                    {item.mediaType === 'video' ? (
                      <video
                        src={item.mediaUrl}
                        controls
                        preload="metadata"
                        playsInline
                        className="w-full h-full object-contain bg-black"
                      />
                    ) : (
                      <img
                        src={item.mediaUrl}
                        alt={item.caption}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    )}

                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md text-white text-[10px] font-bold uppercase tracking-wider">
                      {item.sport}
                    </span>

                    {item.mediaType === 'video' && item.duration > 0 && (
                      <span className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-mono">
                        {item.duration}s
                      </span>
                    )}
                  </div>

                  {/* Metadata */}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {item.athleteName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate">{item.athleteName}</h3>
                          <p className="text-[11px] text-slate-400">{item.createdAt}</p>
                        </div>
                      </div>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          disabled={deletingId === item.id}
                          title="Delete highlight"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed mt-2">{item.caption}</p>
                  </div>
                </div>

                <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-mono truncate max-w-[70%]" title={item.publicId}>
                    {item.mediaType === 'video' ? 'Video Highlight' : 'Photo Highlight'}
                  </span>
                  <span className="text-emerald-600 font-bold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Published
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
