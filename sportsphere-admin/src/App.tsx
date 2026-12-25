import React, { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import { ShieldAlert, LogOut, KeyRound } from 'lucide-react';
import { AdminLayout } from './components/Admin/AdminLayout';
import { auth, db, firebaseConfig, googleProvider, isFirebaseConfigured } from './firebase/config';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckError, setAdminCheckError] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSetup, setShowSetup] = useState(!isFirebaseConfigured());
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [appIdInput, setAppIdInput] = useState('');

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
      const timeoutId = setTimeout(() => {
        setChecking(false);
        setAdminCheckError('Admin verification timed out. Please sign in again or check your connection.');
      }, 6000);

      try {
        const tokenRes = await u.getIdTokenResult();
        if (tokenRes.claims?.admin === true) {
          clearTimeout(timeoutId);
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
        clearTimeout(timeoutId);
        setChecking(false);
      }
    });
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) {
      setAuthError('Firebase is not initialized. Verify sportsphere-admin/.env and restart.');
      return;
    }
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
    if (!auth || !googleProvider) {
      setAuthError('Firebase Google Auth is not initialized. Verify sportsphere-admin/.env and restart.');
      return;
    }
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
      <div className="min-h-screen text-slate-100 flex flex-col items-center justify-center gap-3 text-sm font-semibold">
        <div>Verifying Admin Governance Credentials...</div>
        {auth && (
          <button
            type="button"
            onClick={() => {
              if (auth) signOut(auth);
              setChecking(false);
            }}
            className="px-3.5 py-1.5 rounded-lg border border-sky-400/30 bg-slate-900/80 text-xs text-sky-300 hover:bg-slate-800 cursor-pointer"
          >
            Go to Admin Sign In
          </button>
        )}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-7 shadow-xl space-y-5 text-slate-900">
          <div className="flex items-center gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-xs flex items-center justify-center shrink-0">
              <img src="/sportsync-logo.jpg" alt="SportSync" className="h-8 w-auto object-contain block" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">SportSync Admin Console</h1>
              <p className="text-xs text-slate-500">Unified Sports Platform • Admin Access</p>
            </div>
          </div>

          {authError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs font-semibold">
              {authError}
            </div>
          )}

          {!isFirebaseConfigured() && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-900 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                  Firebase API Key Required
                </span>
                <button
                  type="button"
                  onClick={() => setShowSetup((v) => !v)}
                  className="text-[11px] font-bold text-amber-800 underline cursor-pointer"
                >
                  {showSetup ? 'Hide Setup' : 'Configure Now'}
                </button>
              </div>
              {showSetup && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Project <code className="font-mono font-bold">{firebaseConfig.projectId || 'not set'}</code> is missing{' '}
                    <code className="font-mono">VITE_FIREBASE_API_KEY</code>. Paste your Web API Key from Firebase Console → Project Settings:
                  </p>
                  <input
                    type="text"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="AIzaSy... (Firebase Web API Key)"
                    className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-mono outline-hidden focus:border-amber-500"
                  />
                  <input
                    type="text"
                    value={appIdInput}
                    onChange={(e) => setAppIdInput(e.target.value)}
                    placeholder="1:...:web:... (Optional App ID)"
                    className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-mono outline-hidden focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!apiKeyInput.trim()) {
                        setAuthError('Please paste your Firebase Web API Key.');
                        return;
                      }
                      localStorage.setItem(
                        'sportsphere_firebase_config',
                        JSON.stringify({
                          ...firebaseConfig,
                          apiKey: apiKeyInput.trim(),
                          ...(appIdInput.trim() ? { appId: appIdInput.trim() } : {}),
                        })
                      );
                      window.location.reload();
                    }}
                    className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer"
                  >
                    Save Firebase Config &amp; Reload
                  </button>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@sportsync.in"
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-slate-900 outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-slate-900 outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {busy ? 'Signing in...' : 'Sign In as Admin'}
            </button>
          </form>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleLogin}
            className="w-full py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Continue with Google Admin Account
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-white border border-rose-200 rounded-3xl max-w-md w-full p-7 shadow-xl space-y-4 text-slate-900">
          <div className="flex items-center gap-3 text-rose-600">
            <ShieldAlert className="w-7 h-7 shrink-0" />
            <div>
              <h1 className="text-base font-extrabold text-slate-900">Admin Authorization Required</h1>
              <p className="text-xs text-slate-500">Signed in as {user.email}</p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs space-y-1.5">
            <div className="text-slate-500">Your Firebase UID:</div>
            <div className="font-mono text-emerald-700 break-all select-all">{user.uid}</div>
            <div className="text-slate-500 pt-1">Active Project ID: <code className="text-indigo-600">{db?.app.options.projectId || 'none'}</code></div>
            {adminCheckError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-2.5 mt-2 font-mono text-[11px]">
                Error: {adminCheckError}
              </div>
            )}
            <p className="text-slate-500 pt-1 leading-relaxed">
              Ensure <code className="text-indigo-600">firestore.rules</code> is published in Firebase Console and document{' '}
              <code className="text-indigo-600">admin/{user.uid}</code> exists.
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
