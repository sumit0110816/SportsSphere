import React, { useEffect, useState } from 'react';
import { X, MapPin, Building2, Award, UserPlus, Check, ShieldCheck, FileText, ExternalLink } from 'lucide-react';
import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../../firebase/config';

export interface AthleteLookupTarget {
  uid?: string;
  name: string;
  handle?: string;
  avatar?: string;
  sport?: string;
}

interface AthleteProfileModalProps {
  target: AthleteLookupTarget | null;
  onClose: () => void;
  onShowToast: (title: string, msg?: string, type?: 'success' | 'info' | 'warning') => void;
}

export const AthleteProfileModal: React.FC<AthleteProfileModalProps> = ({
  target,
  onClose,
  onShowToast,
}) => {
  const [cvData, setCvData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => {
    if (!target || !isFirebaseConfigured() || !db) return;
    const targetKey = target.uid || target.handle || target.name;
    return onSnapshot(collection(db, 'follows'), (snap) => {
      let count = 0;
      let mine = false;
      const myUid = auth?.currentUser?.uid || '';
      snap.forEach((d) => {
        const data = d.data();
        if (data.targetUid === targetKey) {
          count++;
          if (myUid && data.followerUid === myUid) mine = true;
        }
      });
      setFollowersCount(count);
      setIsFollowing(mine);
    });
  }, [target]);

  useEffect(() => {
    if (!target) return;
    setConnected(false);
    setCvData(null);
    setLoading(true);

    const load = async () => {
      try {
        if (target.uid && isFirebaseConfigured() && db) {
          const snap = await getDoc(doc(db, 'users', target.uid));
          if (snap.exists()) {
            setCvData(snap.data());
            setLoading(false);
            return;
          }
        }
        const params = new URLSearchParams();
        if (target.uid) params.set('uid', target.uid);
        if (target.handle) params.set('handle', target.handle.replace(/^@/, ''));
        if (target.name) params.set('name', target.name);
        const res = await fetch(`/api/sync/athlete-cv?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          if (data.found && data.cv) {
            setCvData(data.cv);
          }
        }
      } catch {}
      setLoading(false);
    };

    load();
  }, [target]);

  if (!target) return null;

  const profile = cvData?.profile || cvData || {};
  const displayName = profile.name || target.name;
  const headline = profile.headline || `${target.sport || 'Athletics'} Athlete • Verified SportSync Member`;
  const institution = profile.institution || 'Collegiate Varsity';
  const location = profile.location || 'India';
  const bio = profile.bio || profile.about || 'Verified SportSync athlete sharing match highlights and trial records.';
  const skills: string[] = Array.isArray(cvData?.skills) ? cvData.skills : [target.sport || 'Athletics'];
  const achievements: any[] = Array.isArray(cvData?.achievements) ? cvData.achievements : [];
  const sharedDocs: Array<{ id?: string; docType?: string; title?: string; url?: string }> =
    Array.isArray(cvData?.sharedDocs)
      ? cvData.sharedDocs
      : Array.isArray(cvData?.sharedCertificates)
      ? cvData.sharedCertificates
      : [];

  const handleToggleFollow = async () => {
    if (!target) return;
    if (!isFirebaseConfigured() || !db || !auth?.currentUser) {
      onShowToast('Sign In Required', 'Please sign in with Firebase Auth to follow athletes.', 'warning');
      return;
    }
    const targetKey = target.uid || target.handle || target.name;
    const docId = `${auth.currentUser.uid}_${targetKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    try {
      if (isFollowing) {
        await deleteDoc(doc(db, 'follows', docId));
        onShowToast('Unfollowed', `Stopped following ${displayName}`, 'info');
      } else {
        await setDoc(doc(db, 'follows', docId), {
          followerUid: auth.currentUser.uid,
          followerName: auth.currentUser.displayName || 'Coach',
          followerRole: 'coach',
          targetUid: targetKey,
          targetName: displayName,
          targetRole: 'athlete',
          createdAt: serverTimestamp(),
        });
        onShowToast('Following', `You are now following ${displayName}`, 'success');
      }
    } catch (err) {
      onShowToast('Action Failed', err instanceof Error ? err.message : 'Could not update follow', 'warning');
    }
  };

  const handleConnect = async () => {
    setConnected(true);
    if (isFirebaseConfigured() && db && auth?.currentUser) {
      try {
        await addDoc(collection(db, 'connections'), {
          fromUid: auth.currentUser.uid,
          fromName: auth.currentUser.displayName || 'Coach',
          fromRole: 'coach',
          toUid: target.uid || '',
          toName: displayName,
          toRole: 'athlete',
          status: 'connected',
          createdAt: serverTimestamp(),
        });
      } catch {}
    }
    onShowToast('Connected', `Added ${displayName} to your scouting network`, 'success');
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden max-h-[88vh] flex flex-col"
      >
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={
                profile.avatar ||
                target.avatar ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=ffffff&color=1d4ed8`
              }
              alt={displayName}
              className="w-12 h-12 rounded-2xl object-cover border-2 border-white/40"
            />
            <div>
              <div className="flex items-center gap-1.5 font-extrabold text-base">
                {displayName}
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
              </div>
              <div className="text-xs text-blue-100">{headline}</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {loading && <p className="text-slate-400">Loading athlete Sports CV...</p>}

          <div className="flex flex-wrap gap-3 text-slate-600">
            <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-lg font-bold">
              {followersCount} Followers
            </span>
            <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">
              <Building2 className="w-3.5 h-3.5 text-blue-600" /> {institution}
            </span>
            <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg font-semibold">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" /> {location}
            </span>
          </div>

          <div>
            <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px] mb-1">About</h4>
            <p className="text-slate-600 leading-relaxed">{bio}</p>
          </div>

          <div>
            <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px] mb-1.5">Skills & Disciplines</h4>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((s, i) => (
                <span key={i} className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-bold text-[11px]">
                  {s}
                </span>
              ))}
            </div>
          </div>

          {sharedDocs.length > 0 && (
            <div>
              <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px] mb-1.5">Shared CV, Resume & Certificates</h4>
              <div className="space-y-1.5">
                {sharedDocs.map((d, idx) => (
                  <div key={d.id || idx} className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{d.title || 'Credential'}</div>
                        <div className="text-[10px] text-blue-700 font-semibold">{d.docType || 'Document'}</div>
                      </div>
                    </div>
                    {d.url && (
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-blue-700 font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {achievements.length > 0 && (
            <div>
              <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px] mb-1.5">Verified Achievements</h4>
              <div className="space-y-1.5">
                {achievements.slice(0, 4).map((a: any, idx: number) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="font-semibold text-slate-800">{a.title || a.name || String(a)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-2 border-t border-slate-100">
            <button
              onClick={handleToggleFollow}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                isFollowing
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {isFollowing ? 'Following ✓' : '+ Follow Athlete'}
            </button>
            <button
              onClick={handleConnect}
              disabled={connected}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                connected
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {connected ? <Check className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {connected ? 'Connected' : 'Connect'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
