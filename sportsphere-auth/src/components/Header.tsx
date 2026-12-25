import React from 'react';
import type { UserRole } from '../types/auth';

interface HeaderProps {
  currentRole?: UserRole | null;
  mode: 'signup' | 'login';
  onToggleMode: (mode: 'signup' | 'login') => void;
  onOpenAdmin?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ mode, onToggleMode }) => {
  return (
    <>
      <header style={{
        width: '100%',
        padding: '14px 28px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'relative',
        zIndex: 20,
        borderBottom: '1px solid #E2E8F0',
        background: '#FFFFFF',
        boxShadow: '0 1px 2px 0 rgba(15, 23, 42, 0.03)'
      }}>
        {/* Brand logo & athletic identity */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            background: 'rgba(255, 255, 255, 0.96)',
            borderRadius: '12px',
            padding: '5px 12px',
            display: 'flex',
            alignItems: 'center',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.25)'
          }}>
            <img
              src="/sportsync-logo.jpg"
              alt="SportSync - Unified Sports Platform"
              style={{ height: '30px', width: 'auto', objectFit: 'contain', display: 'block' }}
            />
          </div>
        </div>

        {/* Right side simple auth link */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button
            type="button"
            onClick={() => onToggleMode(mode === 'signup' ? 'login' : 'signup')}
            style={{
              background: 'none',
              border: 'none',
              color: '#475569',
              fontSize: '13px',
              fontWeight: 500,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            {mode === 'signup' ? (
              <span>Already registered? <strong style={{ color: '#1D4ED8', fontWeight: 600 }}>Sign In</strong></span>
            ) : (
              <span>Need an account? <strong style={{ color: '#1D4ED8', fontWeight: 600 }}>Create Account</strong></span>
            )}
          </button>
        </div>
      </header>
    </>
  );
};
