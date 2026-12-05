import React, { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import { ShieldAlert, LogOut, Lock } from 'lucide-react';
import { AdminLayout } from './components/Admin/AdminLayout';
import { auth, db, googleProvider, isFirebaseConfigured } from './firebase/config';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckError, setAdminCheckError] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured() || !auth) {
      setChecking(false);
      return;
    }

    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        setIsAdmin(false);
        setChecking(false);
        return;
      }

      setChecking(true);
      setAdminCheckError('');
      try {
        const tokenRes = await u.getIdTokenResult();
        if (tokenRes.claims?.admin === true) {
          setIsAdmin(true);
          setChecking(false);
          return;
        }
        if (db) {
          const adminDoc = await getDocFromServer(doc(db, 'admin', u.uid));
          console.log('Admin doc check:', u.uid, adminDoc.exists(), adminDoc.data());
          if (adminDoc.exists()) {
            setIsAdmin(true);
          } else {
            setIsAdmin(false);
            setAdminCheckError(`Document admin/${u.uid} was not found on server in project "${db.app.options.projectId}". Check for any trailing space in the Document ID.`);
          }
        } else {
          setIsAdmin(false);
          setAdminCheckError('Firestore is not initialized.');
        }
      } catch (err) {
        console.error('Admin verification failed:', err);
        setIsAdmin(false);
        setAdminCheckError(err instanceof Error ? err.message : String(err));
      } finally {
        setChecking(false);
      }
    });
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setAuthError('');
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!auth || !googleProvider) return;
    setAuthError('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center text-sm font-semibold">
        Verifying Admin Governance Credentials...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-7 shadow-2xl space-y-5 text-white">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold">SportSync Admin Console</h1>
              <p className="text-xs text-slate-400">Restricted to verified platform administrators</p>
            </div>
          </div>

          {authError && (
            <div className="bg-rose-950/70 border border-rose-800 text-rose-200 rounded-xl p-3 text-xs font-semibold">
              {authError}
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@sportsync.in"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white outline-hidden focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white outline-hidden focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Signing in...' : 'Sign In as Admin'}
            </button>
          </form>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleLogin}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
          >
            Continue with Google Admin Account
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-rose-800/60 rounded-3xl max-w-md w-full p-7 shadow-2xl space-y-4 text-white">
          <div className="flex items-center gap-3 text-rose-400">
            <ShieldAlert className="w-7 h-7 shrink-0" />
            <div>
              <h1 className="text-base font-extrabold">Admin Authorization Required</h1>
              <p className="text-xs text-slate-400">Signed in as {user.email}</p>
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 text-xs space-y-1.5">
            <div className="text-slate-400">Your Firebase UID:</div>
            <div className="font-mono text-emerald-400 break-all select-all">{user.uid}</div>
            <div className="text-slate-400 pt-1">Active Project ID: <code className="text-blue-300">{db?.app.options.projectId || 'none'}</code></div>
            {adminCheckError && (
              <div className="bg-rose-950/70 border border-rose-800 text-rose-200 rounded-xl p-2.5 mt-2 font-mono text-[11px]">
                Error: {adminCheckError}
              </div>
            )}
            <p className="text-slate-400 pt-1 leading-relaxed">
              Ensure <code className="text-blue-300">firestore.rules</code> is published in Firebase Console and document{' '}
              <code className="text-blue-300">admin/{user.uid}</code> exists.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => window.location.reload()}
              className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              Retry Verification
            </button>
            <button
              onClick={() => auth && signOut(auth)}
              className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AdminLayout
      onExitAdmin={() => {
        if (auth) signOut(auth);
      }}
      onOpenPortal={() => {
        window.open('http://localhost:3000', '_blank');
      }}
    />
  );
};

export default App;
