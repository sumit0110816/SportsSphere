import React, { useState } from 'react';
import { CheckCircle2, XCircle, GraduationCap } from 'lucide-react';
import type { AthleteApplication } from '../../../types/admin';

interface AthleteVerificationViewProps {
  applications: AthleteApplication[];
  theme: 'light' | 'dark';
  onApprove: (id: string, notes?: string) => void;
  onReject: (id: string, reason: string) => void;
}

export const AthleteVerificationView: React.FC<AthleteVerificationViewProps> = ({
  applications,
  theme,
  onApprove,
  onReject,
}) => {
  const isDark = theme === 'dark';
  const [tab, setTab] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [rejectModalApp, setRejectModalApp] = useState<AthleteApplication | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const filtered = applications.filter((app) => app.status === tab);

  const handleConfirmReject = () => {
    if (!rejectModalApp || !rejectReason.trim()) return;
    onReject(rejectModalApp.id, rejectReason.trim());
    setRejectModalApp(null);
    setRejectReason('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div
        style={{
          backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
          borderRadius: '12px',
          padding: '20px',
          border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <GraduationCap size={18} color="#0284C7" />
            <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: isDark ? '#FFFFFF' : '#0F172A' }}>
              Athlete Profile Verification Registry
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: '13px', color: isDark ? '#94A3B8' : '#64748B' }}>
            Review athlete sign-up profiles, institution details, and sport credentials before granting dashboard access.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          {(['pending', 'approved', 'rejected'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: 600,
                textTransform: 'capitalize',
                border: tab === t ? '1px solid #0284C7' : `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                backgroundColor: tab === t ? '#0284C7' : isDark ? '#0F172A' : '#F8FAFC',
                color: tab === t ? '#FFFFFF' : isDark ? '#CBD5E1' : '#334155',
                cursor: 'pointer',
              }}
            >
              {t} ({applications.filter((a) => a.status === t).length})
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div
          style={{
            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
            borderRadius: '12px',
            padding: '48px 20px',
            textAlign: 'center',
            border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
            color: '#64748B',
            fontSize: '14px',
          }}
        >
          No {tab} athlete verification requests.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
          {filtered.map((app) => (
            <div
              key={app.id}
              style={{
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderRadius: '12px',
                padding: '18px',
                border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontWeight: 700, fontSize: '15px', color: isDark ? '#FFFFFF' : '#0F172A' }}>
                    {app.fullName}
                  </div>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '999px',
                      textTransform: 'uppercase',
                      backgroundColor:
                        app.status === 'approved' ? '#ECFDF5' : app.status === 'rejected' ? '#FEF2F2' : '#EFF6FF',
                      color:
                        app.status === 'approved' ? '#059669' : app.status === 'rejected' ? '#DC2626' : '#0284C7',
                    }}
                  >
                    {app.status}
                  </span>
                </div>
                <div style={{ fontSize: '12.5px', color: '#64748B' }}>{app.email}</div>
                <div style={{ fontSize: '12.5px', color: isDark ? '#CBD5E1' : '#334155' }}>
                  <strong>Sport:</strong> {app.sport} {app.positionOrEvent ? `(${app.positionOrEvent})` : ''}
                </div>
                <div style={{ fontSize: '12.5px', color: isDark ? '#CBD5E1' : '#334155' }}>
                  <strong>Institution:</strong> {app.institution || 'Collegiate Varsity'} {app.city ? `• ${app.city}` : ''}
                </div>
                <div style={{ fontSize: '12px', color: '#64748B' }}>
                  <strong>Level:</strong> {app.experienceLevel || 'District Level Competitor'}
                </div>
                {app.rejectionReason && (
                  <div style={{ fontSize: '12px', color: '#DC2626', backgroundColor: '#FEF2F2', padding: '8px', borderRadius: '8px' }}>
                    Reason: {app.rejectionReason}
                  </div>
                )}
              </div>

              {app.status === 'pending' && (
                <div style={{ display: 'flex', gap: '8px', paddingTop: '8px', borderTop: `1px solid ${isDark ? '#334155' : '#F1F5F9'}` }}>
                  <button
                    onClick={() => onApprove(app.id)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#059669',
                      color: '#FFFFFF',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <CheckCircle2 size={14} /> Approve Athlete
                  </button>
                  <button
                    onClick={() => setRejectModalApp(app)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #FECACA',
                      backgroundColor: '#FEF2F2',
                      color: '#DC2626',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <XCircle size={14} /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {rejectModalApp && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderRadius: '12px',
              padding: '22px',
              maxWidth: '420px',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: isDark ? '#FFFFFF' : '#0F172A' }}>
              Reject Athlete Application — {rejectModalApp.fullName}
            </h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter reason for rejection..."
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                fontSize: '13px',
                boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                onClick={() => {
                  setRejectModalApp(null);
                  setRejectReason('');
                }}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                  background: 'transparent',
                  color: isDark ? '#CBD5E1' : '#334155',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReject}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#DC2626',
                  color: '#FFFFFF',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
