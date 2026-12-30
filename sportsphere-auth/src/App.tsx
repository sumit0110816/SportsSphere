import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Header } from './components/Header';
import { RoleSelector } from './components/RoleSelector';
import { AuthForm } from './components/AuthForm';
import { StudentProfileForm } from './components/ProfileSetup/StudentProfileForm';
import { OrganizerProfileForm } from './components/ProfileSetup/OrganizerProfileForm';
import { CoachProfileForm } from './components/ProfileSetup/CoachProfileForm';
import { SuccessScreen } from './components/SuccessScreen';
import { VerificationPendingScreen } from './components/VerificationPendingScreen';
import { SportsLandingHero } from './components/SportsLandingHero';
import {
  type UserRole,
  type AuthMode,
  type AuthStep,
  type BaseCredentials,
  type StudentProfileData,
  type OrganizerProfileData,
  type CoachProfileData,
  type UserSession,
} from './types/auth';
import {
  registerWithEmail,
  loginWithEmail,
  loginWithGoogle,
  saveProfileToFirestore,
  subscribeToAuth,
} from './firebase/authService';

export const App: React.FC = () => {
  const [showLandingHero, setShowLandingHero] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'signup' || params.get('auth') === '1') {
        return false;
      }
    }
    return true;
  });

  const [mode, setMode] = useState<AuthMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'signup') return 'signup';
    }
    return 'login'; // Defaults to Login Page
  });

  const [selectedRole, setSelectedRole] = useState<UserRole | null>('student');
  const [step, setStep] = useState<AuthStep>('credentials');
  const [credentials, setCredentials] = useState<BaseCredentials | null>(null);
  const [session, setSession] = useState<UserSession | null>(null);
  const [currentUid, setCurrentUid] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');
  const [pendingVerificationStatus, setPendingVerificationStatus] = useState<'pending' | 'rejected' | 'approved'>('pending');
  const [pendingRejectionReason, setPendingRejectionReason] = useState<string>('');

  // Subscribe to Firebase auth state if available
  useEffect(() => {
    const unsubscribe = subscribeToAuth((user) => {
      if (user && !session) {
        setCurrentUid(user.uid);
      }
    });
    return () => unsubscribe();
  }, [session]);

  // Mode toggle
  const handleToggleMode = (newMode: AuthMode) => {
    setMode(newMode);
    setAuthError('');
    if (newMode === 'login') {
      if (!selectedRole) setSelectedRole('student');
      setStep('credentials');
    } else {
      setStep('role');
    }
  };

  const handleContinueFromRole = () => {
    if (!selectedRole) return;
    setAuthError('');
    setStep('credentials');
  };

  // Step 2 Signup -> Calls Firebase Auth to create user account
  const handleSignupCredentials = async (creds: BaseCredentials) => {
    if (!selectedRole) return;
    setIsLoading(true);
    setAuthError('');

    const result = await registerWithEmail(creds.email, creds.password, selectedRole);
    setIsLoading(false);

    if (!result.success) {
      setAuthError(result.error || 'Failed to create Firebase user account');
      return;
    }

    setCredentials(creds);
    if (result.user?.uid) {
      setCurrentUid(result.user.uid);
    }
    if (selectedRole === 'admin') {
      const derivedName =
        creds.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) ||
        'Platform Admin';
      setSession({
        role: 'admin',
        email: creds.email,
        name: derivedName,
        profile: null,
        verificationStatus: 'approved',
      });
      setStep('success');
      return;
    }
    setStep('profile');
  };

  // Login -> Authenticates against Firebase Auth & checks Admin Verification Gating
  const handleLoginSubmit = async (role: UserRole, creds: BaseCredentials) => {
    setSelectedRole(role);
    setIsLoading(true);
    setAuthError('');

    const result = await loginWithEmail(creds.email, creds.password, role);
    setIsLoading(false);

    if (!result.success) {
      setAuthError(result.error || 'Failed to log in with credentials');
      return;
    }

    const assignedRole = result.role || role;
    setSelectedRole(assignedRole);
    if (result.user?.uid) {
      setCurrentUid(result.user.uid);
    }

    // Derived user name
    const derivedName =
      (result.profile as { fullName?: string })?.fullName ||
      result.user?.displayName ||
      creds.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

    const newSession: UserSession = {
      role: assignedRole,
      email: result.user?.email || creds.email,
      name: derivedName,
      profile: result.profile || null,
    };

    // Check status against Admin Registry for all roles (including suspension checks)
    try {
      const statusRes = await fetch(
        `/api/sync/check-status?email=${encodeURIComponent(newSession.email)}&role=${assignedRole}`
      );
      if (statusRes.ok) {
        const statusData = await statusRes.json();

        // 1. Account Suspended Check
        if (statusData.status === 'suspended') {
          setAuthError(
            `Account Suspended: ${statusData.rejectionReason || 'This account has been suspended by the Platform Administrator for policy violations.'} Please contact governance@sportsync.org.`
          );
          setIsLoading(false);
          return;
        }

        // 2. Student Athlete & Admin: access granted if not suspended
        if (assignedRole === 'student' || assignedRole === 'admin') {
          newSession.verificationStatus = 'approved';
          setSession(newSession);
          setStep('success');
          return;
        }

        // 3. Organizer & Coach: Admin Verification Check
        if (statusData.status === 'approved') {
          newSession.verificationStatus = 'approved';
          setSession(newSession);
          setStep('success');
          return;
        } else if (statusData.status === 'rejected') {
          newSession.verificationStatus = 'rejected';
          setPendingVerificationStatus('rejected');
          setPendingRejectionReason(statusData.rejectionReason || 'Application rejected by platform administrator.');
          setSession(newSession);
          setStep('verification_pending');
          return;
        } else {
          // Status is 'pending'
          newSession.verificationStatus = 'pending';
          setPendingVerificationStatus('pending');
          setPendingRejectionReason('');
          setSession(newSession);
          setStep('verification_pending');
          return;
        }
      }
    } catch {
      // Local sync fallback
    }

    if (assignedRole === 'student' || assignedRole === 'admin') {
      newSession.verificationStatus = 'approved';
      setSession(newSession);
      setStep('success');
      return;
    }

    // Fallback: Gate as pending verification (Coach, Organizer)
    newSession.verificationStatus = 'pending';
    setPendingVerificationStatus('pending');
    setSession(newSession);
    setStep('verification_pending');
  };

  // Google Sign In
  const handleGoogleSignIn = async (role: UserRole) => {
    setIsLoading(true);
    setAuthError('');

    const result = await loginWithGoogle(role);
    setIsLoading(false);

    if (!result.success) {
      setAuthError(result.error || 'Google Sign-In failed');
      return;
    }

    const assignedRole = result.role || role;
    setSelectedRole(assignedRole);
    if (result.user?.uid) {
      setCurrentUid(result.user.uid);
    }

    // If Google user hasn't completed role-specific profile setup yet, show Profile Setup first
    if (!result.profile && assignedRole !== 'admin') {
      setCredentials({ email: result.user?.email || '', password: '' });
      setStep('profile');
      return;
    }

    const derivedName =
      result.user?.displayName ||
      (result.profile as { fullName?: string })?.fullName ||
      result.user?.email?.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) ||
      'SportSync Member';

    const newSession: UserSession = {
      role: assignedRole,
      email: result.user?.email || '',
      name: derivedName,
      profile: result.profile || null,
    };

    // Check status against Admin Registry for all roles (including suspension checks)
    try {
      const statusRes = await fetch(
        `/api/sync/check-status?email=${encodeURIComponent(newSession.email)}&role=${assignedRole}`
      );
      if (statusRes.ok) {
        const statusData = await statusRes.json();

        // 1. Account Suspended Check
        if (statusData.status === 'suspended') {
          setAuthError(
            `Account Suspended: ${statusData.rejectionReason || 'This account has been suspended by the Platform Administrator for policy violations.'} Please contact governance@sportsync.org.`
          );
          setIsLoading(false);
          return;
        }

        // 2. Student Athlete & Admin: access granted if not suspended
        if (assignedRole === 'student' || assignedRole === 'admin') {
          newSession.verificationStatus = 'approved';
          setSession(newSession);
          setStep('success');
          return;
        }

        // 3. Organizer & Coach: Admin Verification Check
        if (statusData.status === 'approved') {
          newSession.verificationStatus = 'approved';
          setSession(newSession);
          setStep('success');
          return;
        } else if (statusData.status === 'rejected') {
          newSession.verificationStatus = 'rejected';
          setPendingVerificationStatus('rejected');
          setPendingRejectionReason(statusData.rejectionReason || 'Application rejected by platform administrator.');
          setSession(newSession);
          setStep('verification_pending');
          return;
        }
      }
    } catch {}

    if (assignedRole === 'student' || assignedRole === 'admin') {
      newSession.verificationStatus = 'approved';
      setSession(newSession);
      setStep('success');
      return;
    }

    newSession.verificationStatus = 'pending';
    setPendingVerificationStatus('pending');
    setSession(newSession);
    setStep('verification_pending');
  };

  // Step 3 Profile Submissions -> Writes to Cloud Firestore & Sync
  const handleStudentProfileSubmit = async (profile: StudentProfileData) => {
    if (!selectedRole) return;
    setIsLoading(true);

    const uid = currentUid || 'user-' + Date.now();
    await saveProfileToFirestore(uid, 'student', profile);
    setIsLoading(false);

    const newSession: UserSession = {
      role: 'student',
      email: credentials?.email || 'athlete@sportsync.org',
      name: profile.fullName,
      profile,
      verificationStatus: 'approved',
    };
    setSession(newSession);
    setStep('success');
  };

  const handleOrganizerProfileSubmit = async (profile: OrganizerProfileData) => {
    if (!selectedRole) return;
    setIsLoading(true);

    const uid = currentUid || 'user-' + Date.now();
    await saveProfileToFirestore(uid, 'organizer', profile);
    setIsLoading(false);

    const newSession: UserSession = {
      role: 'organizer',
      email: credentials?.email || profile.collegeEmail || 'organizer@sportsync.org',
      name: profile.fullName,
      profile,
      verificationStatus: 'pending',
    };
    setSession(newSession);
    setPendingVerificationStatus('pending');
    setStep('verification_pending');
  };

  const handleCoachProfileSubmit = async (profile: CoachProfileData) => {
    if (!selectedRole) return;
    setIsLoading(true);

    const uid = currentUid || 'user-' + Date.now();
    await saveProfileToFirestore(uid, 'coach', profile);
    setIsLoading(false);

    const newSession: UserSession = {
      role: 'coach',
      email: credentials?.email || profile.email || 'coach@sportsync.org',
      name: profile.fullName,
      profile,
      verificationStatus: 'pending',
    };
    setSession(newSession);
    setPendingVerificationStatus('pending');
    setStep('verification_pending');
  };

  const handleReset = () => {
    setSession(null);
    setCredentials(null);
    setSelectedRole(null);
    setCurrentUid('');
    setAuthError('');
    setPendingVerificationStatus('pending');
    setPendingRejectionReason('');
    setMode('login');
    setStep('credentials');
  };

  const initialDerivedName = credentials?.email
    ? credentials.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
    : '';

  if (showLandingHero && step !== 'success' && step !== 'verification_pending') {
    return (
      <SportsLandingHero
        onEnterPortal={(targetMode, role) => {
          setAuthError('');
          setMode(targetMode);
          if (role) setSelectedRole(role);
          setStep(targetMode === 'signup' ? 'role' : 'credentials');
          setShowLandingHero(false);
        }}
      />
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', position: 'relative', background: '#050D1A', color: '#F8FAFC' }}>
      {/* Background with clean light canvas */}
      <div className="auth-bg" />

      {/* Top Header */}
      <Header
        currentRole={selectedRole}
        mode={mode}
        onToggleMode={handleToggleMode}
        onOpenAdmin={() => {
          window.location.href = 'http://localhost:3003';
        }}
      />

      {/* Back to 3D Sports Landing */}
      <div style={{ position: 'relative', zIndex: 15, maxWidth: '960px', width: '100%', margin: '14px auto 0', padding: '0 20px' }}>
        <button
          onClick={() => setShowLandingHero(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 14px',
            borderRadius: '999px',
            border: '1px solid #CBD5E1',
            background: '#FFFFFF',
            color: '#334155',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(15,23,42,0.05)',
          }}
        >
          ← Back to SportSync Home
        </button>
      </div>

      {/* Main Container */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px 20px 60px',
          position: 'relative',
          zIndex: 10,
          width: '100%',
        }}
      >
        {/* Dynamic view based on step & mode */}
        <AnimatePresence mode="wait">
          {/* STEP 1: Role Selection */}
          {mode === 'signup' && step === 'role' && (
            <motion.div
              key="role-step"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              style={{ width: '100%' }}
            >
              <RoleSelector
                selectedRole={selectedRole}
                onSelectRole={(r) => setSelectedRole(r)}
                onContinue={handleContinueFromRole}
                onSwitchToLogin={() => handleToggleMode('login')}
              />
            </motion.div>
          )}

          {/* STEP 2: Credentials (or Login mode) */}
          {(step === 'credentials' || mode === 'login') &&
            step !== 'success' &&
            step !== 'verification_pending' &&
            step !== 'profile' && (
              <motion.div
                key="auth-form-step"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25 }}
                style={{ width: '100%' }}
              >
                <AuthForm
                  mode={mode}
                  role={selectedRole || 'student'}
                  onSelectRole={(r) => setSelectedRole(r)}
                  onSwitchMode={handleToggleMode}
                  onBackToRoles={() => setStep('role')}
                  onSubmitSignupCredentials={handleSignupCredentials}
                  onSubmitLogin={handleLoginSubmit}
                  onGoogleSignIn={handleGoogleSignIn}
                  isLoading={isLoading}
                  externalError={authError}
                />
              </motion.div>
            )}

          {/* STEP 3: Profile Setup per role */}
          {mode === 'signup' && step === 'profile' && selectedRole === 'student' && (
            <motion.div
              key="student-profile-step"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              style={{ width: '100%' }}
            >
              <StudentProfileForm
                initialEmail={credentials?.email || ''}
                initialName={initialDerivedName}
                onBack={() => setStep('credentials')}
                onSubmit={handleStudentProfileSubmit}
              />
            </motion.div>
          )}

          {mode === 'signup' && step === 'profile' && selectedRole === 'organizer' && (
            <motion.div
              key="organizer-profile-step"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              style={{ width: '100%' }}
            >
              <OrganizerProfileForm
                initialEmail={credentials?.email || ''}
                initialName={initialDerivedName}
                onBack={() => setStep('credentials')}
                onSubmit={handleOrganizerProfileSubmit}
              />
            </motion.div>
          )}

          {mode === 'signup' && step === 'profile' && selectedRole === 'coach' && (
            <motion.div
              key="coach-profile-step"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              style={{ width: '100%' }}
            >
              <CoachProfileForm
                initialEmail={credentials?.email || ''}
                initialName={initialDerivedName}
                onBack={() => setStep('credentials')}
                onSubmit={handleCoachProfileSubmit}
              />
            </motion.div>
          )}

          {/* STEP: Admin Verification Gate (Pending / Rejected) */}
          {step === 'verification_pending' && session && (
            <motion.div
              key="verification-pending-step"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              style={{ width: '100%' }}
            >
              <VerificationPendingScreen
                session={session}
                status={pendingVerificationStatus}
                rejectionReason={pendingRejectionReason}
                onApproved={() => {
                  setSession({ ...session, verificationStatus: 'approved' });
                  setStep('success');
                }}
                onBackToLogin={handleReset}
              />
            </motion.div>
          )}

          {/* STEP 4: Success & Dashboard Redirect */}
          {step === 'success' && session && (
            <motion.div
              key="success-step"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              style={{ width: '100%' }}
            >
              <SuccessScreen session={session} onReset={handleReset} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};

export default App;
