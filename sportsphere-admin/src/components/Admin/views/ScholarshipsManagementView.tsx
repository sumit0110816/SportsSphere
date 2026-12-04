import React, { useState, useEffect } from 'react';
import {
  Award,
  Plus,
  CheckCircle2,
  XCircle,
  FileText,
  Sparkles,
  ExternalLink,
  Search,
} from 'lucide-react';
import type { ScholarshipGrant, ScholarshipApplication } from '../../../types/admin';
import {
  getScholarships,
  createScholarship,
  getScholarshipApplications,
  reviewScholarshipApplication,
} from '../../../services/adminService';

interface ScholarshipsManagementViewProps {
  theme: 'light' | 'dark';
}

export const ScholarshipsManagementView: React.FC<ScholarshipsManagementViewProps> = ({ theme }) => {
  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState<'grants' | 'applicants'>('grants');
  const [grants, setGrants] = useState<ScholarshipGrant[]>([]);
  const [applicants, setApplicants] = useState<ScholarshipApplication[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  // Create Grant Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newProvider, setNewProvider] = useState('');
  const [newSport, setNewSport] = useState('All Sports');
  const [newGrant, setNewGrant] = useState('');
  const [newEligibility, setNewEligibility] = useState('');
  const [newDeadline, setNewDeadline] = useState('Jan 30, 2027');
  const [newSlots, setNewSlots] = useState('25 Athletes');
  const [newDescription, setNewDescription] = useState('');
  const [newSchemeCode, setNewSchemeCode] = useState('');
  const [newAuthorityType, setNewAuthorityType] = useState('Central Govt (SAI / MYAS)');
  const [newAgeLimit, setNewAgeLimit] = useState('16 - 25 Years');
  const [newIncomeLimit, setNewIncomeLimit] = useState('≤ ₹8,00,000 / annum');
  const [newGuidelines, setNewGuidelines] = useState('');
  const [requiredDocs, setRequiredDocs] = useState<string[]>([
    'Aadhaar Card / Govt Photo ID',
    'Domicile / Residence Certificate',
    'Family Income Certificate (Revenue / Tehsildar)',
    'Bonafide Student / College ID & Latest Marksheet',
    'Verified Sports Merit / Federation Certificate (Last 2 Years)',
    'Aadhaar-Seeded Bank Passbook / Cancelled Cheque (DBT)',
    'Medical Fitness & Anti-Doping Undertaking',
  ]);
  const [customDocInput, setCustomDocInput] = useState('');

  // Review Modal State
  const [selectedApp, setSelectedApp] = useState<ScholarshipApplication | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject' | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  // Proof View Modal
  const [viewProofUrl, setViewProofUrl] = useState<string | null>(null);

  const loadData = async () => {
    const [fetchedGrants, fetchedApps] = await Promise.all([
      getScholarships(),
      getScholarshipApplications(),
    ]);
    setGrants(fetchedGrants);
    setApplicants(fetchedApps);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newGrant.trim() || !newEligibility.trim()) return;

    await createScholarship({
      title: newTitle.trim(),
      provider: newProvider.trim() || 'National Sports Board',
      schemeCode: newSchemeCode.trim() || `GOV-${Date.now().toString().slice(-5)}`,
      authorityType: newAuthorityType,
      sport: newSport,
      grant: newGrant.trim(),
      eligibility: newEligibility.trim(),
      ageLimit: newAgeLimit.trim(),
      incomeLimit: newIncomeLimit.trim(),
      requiredDocuments: requiredDocs,
      deadline: newDeadline,
      slots: newSlots,
      status: 'Open',
      description: newDescription.trim(),
      guidelines: newGuidelines.trim(),
    });

    setIsCreateModalOpen(false);
    setNewTitle('');
    setNewProvider('');
    setNewSchemeCode('');
    setNewGrant('');
    setNewEligibility('');
    setNewDescription('');
    setNewGuidelines('');
    loadData();
  };

  const handleReviewSubmit = async () => {
    if (!selectedApp || !reviewAction) return;
    const status = reviewAction === 'approve' ? 'approved' : 'rejected';
    await reviewScholarshipApplication(selectedApp.id, status, reviewNotes);
    setSelectedApp(null);
    setReviewAction(null);
    setReviewNotes('');
    loadData();
  };

  const pendingCount = applicants.filter((a) => a.status === 'pending').length;
  const approvedCount = applicants.filter((a) => a.status === 'approved').length;

  return (
    <div style={{ maxWidth: '1440px', margin: '0 auto', paddingBottom: '60px' }}>
      {/* Top Banner Header */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#EFF6FF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#2563EB',
              }}
            >
              <Award size={22} />
            </div>
            <div>
              <h1
                style={{
                  fontSize: '22px',
                  fontWeight: 800,
                  margin: 0,
                  color: isDark ? '#F8FAFC' : '#0F172A',
                }}
              >
                Scholarships & Talent Grants Management
              </h1>
              <p style={{ fontSize: '13px', color: isDark ? '#94A3B8' : '#64748B', margin: '2px 0 0' }}>
                Create national excellence grants and verify collegiate athletic merit applications
              </p>
            </div>
          </div>
        </div>

        {/* Tab Switcher & Create Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              display: 'flex',
              backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
              borderRadius: '10px',
              padding: '4px',
              border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
            }}
          >
            <button
              onClick={() => setActiveTab('grants')}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                backgroundColor: activeTab === 'grants' ? (isDark ? '#3B82F6' : '#FFFFFF') : 'transparent',
                color: activeTab === 'grants' ? (isDark ? '#FFFFFF' : '#1D4ED8') : isDark ? '#94A3B8' : '#64748B',
                boxShadow: activeTab === 'grants' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                transition: 'all 0.15s ease',
              }}
            >
              Active Grants ({grants.length})
            </button>
            <button
              onClick={() => setActiveTab('applicants')}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                backgroundColor: activeTab === 'applicants' ? (isDark ? '#3B82F6' : '#FFFFFF') : 'transparent',
                color: activeTab === 'applicants' ? (isDark ? '#FFFFFF' : '#1D4ED8') : isDark ? '#94A3B8' : '#64748B',
                boxShadow: activeTab === 'applicants' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                transition: 'all 0.15s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>Verification Desk</span>
              {pendingCount > 0 && (
                <span
                  style={{
                    backgroundColor: '#EF4444',
                    color: '#FFFFFF',
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '1px 6px',
                    borderRadius: '999px',
                  }}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          </div>

          <button
            onClick={() => setIsCreateModalOpen(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#2563EB',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '10px',
              padding: '9px 18px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
            }}
          >
            <Plus size={16} />
            <span>Create New Grant</span>
          </button>
        </div>
      </div>

      {/* METRIC OVERVIEW CARDS */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div
          style={{
            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
            border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
            borderRadius: '16px',
            padding: '18px',
          }}
        >
          <span style={{ fontSize: '11.5px', color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
            Active Grants Live
          </span>
          <div style={{ fontSize: '24px', fontWeight: 800, marginTop: '4px', color: '#2563EB' }}>
            {grants.length}
          </div>
          <span style={{ fontSize: '11px', color: '#10B981', fontWeight: 500 }}>All-India AIU Approved</span>
        </div>

        <div
          style={{
            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
            border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
            borderRadius: '16px',
            padding: '18px',
          }}
        >
          <span style={{ fontSize: '11.5px', color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
            Pending Verification
          </span>
          <div style={{ fontSize: '24px', fontWeight: 800, marginTop: '4px', color: '#D97706' }}>
            {pendingCount}
          </div>
          <span style={{ fontSize: '11px', color: '#D97706', fontWeight: 500 }}>Awaiting Admin Audit</span>
        </div>

        <div
          style={{
            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
            border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
            borderRadius: '16px',
            padding: '18px',
          }}
        >
          <span style={{ fontSize: '11.5px', color: isDark ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
            Scholarships Awarded
          </span>
          <div style={{ fontSize: '24px', fontWeight: 800, marginTop: '4px', color: '#10B981' }}>
            {approvedCount}
          </div>
          <span style={{ fontSize: '11px', color: '#10B981', fontWeight: 500 }}>Funds Disbursed</span>
        </div>
      </div>

      {/* TAB 1: ACTIVE GRANTS VIEW */}
      {activeTab === 'grants' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
            gap: '20px',
          }}
        >
          {grants.map((grant) => (
            <div
              key={grant.id}
              style={{
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
                borderRadius: '18px',
                padding: '22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 9px',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(59, 130, 246, 0.15)' : '#EFF6FF',
                      color: '#2563EB',
                      border: `1px solid ${isDark ? '#1E3A8A' : '#BFDBFE'}`,
                    }}
                  >
                    {grant.provider}
                  </span>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '6px',
                      backgroundColor: grant.status === 'Open' ? '#ECFDF5' : '#FEF2F2',
                      color: grant.status === 'Open' ? '#059669' : '#DC2626',
                    }}
                  >
                    {grant.status}
                  </span>
                </div>

                <h3
                  style={{
                    fontSize: '16px',
                    fontWeight: 800,
                    color: isDark ? '#F8FAFC' : '#0F172A',
                    margin: '12px 0 6px',
                    lineHeight: 1.35,
                  }}
                >
                  {grant.title}
                </h3>

                <div
                  style={{
                    backgroundColor: isDark ? '#0F172A' : '#F0FDF4',
                    border: `1px solid ${isDark ? '#1E293B' : '#BBF7D0'}`,
                    borderRadius: '12px',
                    padding: '10px 14px',
                    marginTop: '10px',
                  }}
                >
                  <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color: '#166534' }}>
                    Grant & Benefits
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#14532D', marginTop: '2px' }}>
                    {grant.grant}
                  </div>
                </div>

                <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
                  <div>
                    <span style={{ color: isDark ? '#94A3B8' : '#64748B', display: 'block', fontSize: '10.5px', fontWeight: 600, textTransform: 'uppercase' }}>
                      Target Sport
                    </span>
                    <strong style={{ color: isDark ? '#E2E8F0' : '#334155' }}>{grant.sport}</strong>
                  </div>
                  <div>
                    <span style={{ color: isDark ? '#94A3B8' : '#64748B', display: 'block', fontSize: '10.5px', fontWeight: 600, textTransform: 'uppercase' }}>
                      Eligibility
                    </span>
                    <span style={{ color: isDark ? '#E2E8F0' : '#334155' }}>{grant.eligibility}</span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: '18px',
                  paddingTop: '12px',
                  borderTop: `1px solid ${isDark ? '#334155' : '#F1F5F9'}`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '11.5px',
                  color: isDark ? '#94A3B8' : '#64748B',
                }}
              >
                <span>Deadline: <strong style={{ color: '#D97706' }}>{grant.deadline}</strong></span>
                <span>Slots: <strong>{grant.slots}</strong></span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: APPLICANTS VERIFICATION DESK */}
      {activeTab === 'applicants' && (
        <div>
          {/* Filter Bar */}
          <div
            style={{
              display: 'flex',
              gap: '12px',
              alignItems: 'center',
              flexWrap: 'wrap',
              marginBottom: '16px',
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              padding: '12px 18px',
              borderRadius: '14px',
              border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '240px' }}>
              <Search size={16} color={isDark ? '#94A3B8' : '#64748B'} />
              <input
                type="text"
                placeholder="Search athlete by name, college, or sport..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontSize: '13px',
                  color: isDark ? '#FFFFFF' : '#0F172A',
                  width: '100%',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: 'none',
                    textTransform: 'capitalize',
                    backgroundColor:
                      filterStatus === status
                        ? isDark ? '#3B82F6' : '#2563EB'
                        : isDark ? '#0F172A' : '#F1F5F9',
                    color:
                      filterStatus === status
                        ? '#FFFFFF'
                        : isDark ? '#94A3B8' : '#64748B',
                  }}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {/* Table of Applicants */}
          <div
            style={{
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
              borderRadius: '16px',
              overflow: 'hidden',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr
                  style={{
                    backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                    borderBottom: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
                    color: isDark ? '#94A3B8' : '#64748B',
                    fontSize: '11px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                  }}
                >
                  <th style={{ padding: '14px 18px' }}>Candidate Athlete</th>
                  <th style={{ padding: '14px 18px' }}>Applied Scholarship</th>
                  <th style={{ padding: '14px 18px' }}>Trial Metric & Achievement</th>
                  <th style={{ padding: '14px 18px' }}>Attached Proof</th>
                  <th style={{ padding: '14px 18px' }}>Status</th>
                  <th style={{ padding: '14px 18px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {applicants
                  .filter((a) => {
                    const matchesSearch =
                      a.applicantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      a.applicantCollege.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      a.sport.toLowerCase().includes(searchQuery.toLowerCase());
                    const matchesFilter = filterStatus === 'all' || a.status === filterStatus;
                    return matchesSearch && matchesFilter;
                  })
                  .map((app) => (
                    <tr
                      key={app.id}
                      style={{
                        borderBottom: `1px solid ${isDark ? '#334155' : '#F1F5F9'}`,
                      }}
                    >
                      <td style={{ padding: '14px 18px' }}>
                        <div style={{ fontWeight: 700, color: isDark ? '#F8FAFC' : '#0F172A' }}>
                          {app.applicantName}
                        </div>
                        <div style={{ fontSize: '11px', color: isDark ? '#94A3B8' : '#64748B' }}>
                          {app.applicantCollege} • {app.sport}
                        </div>
                        <div style={{ fontSize: '10.5px', color: isDark ? '#64748B' : '#94A3B8' }}>
                          {app.applicantEmail}
                        </div>
                      </td>

                      <td style={{ padding: '14px 18px', maxWidth: '240px' }}>
                        <div style={{ fontWeight: 600, color: isDark ? '#E2E8F0' : '#334155' }}>
                          {app.scholarshipTitle}
                        </div>
                        <div style={{ fontSize: '11px', color: isDark ? '#94A3B8' : '#64748B' }}>
                          Applied: {new Date(app.submittedAt).toLocaleDateString()}
                        </div>
                      </td>

                      <td style={{ padding: '14px 18px', maxWidth: '300px' }}>
                        <div style={{ fontWeight: 700, color: '#2563EB', fontSize: '12px' }}>
                          {app.metricRecord || 'Standard Varsity Trial'}
                        </div>
                        <div style={{ fontSize: '11.5px', color: isDark ? '#94A3B8' : '#64748B', marginTop: '2px' }}>
                          {app.achievements}
                        </div>
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        {app.documentUrl ? (
                          <button
                            onClick={() => setViewProofUrl(app.documentUrl!)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '5px 10px',
                              borderRadius: '6px',
                              backgroundColor: isDark ? 'rgba(59, 130, 246, 0.15)' : '#EFF6FF',
                              color: '#2563EB',
                              border: 'none',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            <FileText size={13} />
                            <span>View Proof</span>
                            <ExternalLink size={11} />
                          </button>
                        ) : (
                          <span style={{ fontSize: '11px', color: '#94A3B8' }}>No doc</span>
                        )}
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 9px',
                            borderRadius: '999px',
                            backgroundColor:
                              app.status === 'approved'
                                ? '#ECFDF5'
                                : app.status === 'rejected'
                                ? '#FEF2F2'
                                : '#FFFBEB',
                            color:
                              app.status === 'approved'
                                ? '#059669'
                                : app.status === 'rejected'
                                ? '#DC2626'
                                : '#D97706',
                            border: `1px solid ${
                              app.status === 'approved'
                                ? '#A7F3D0'
                                : app.status === 'rejected'
                                ? '#FECACA'
                                : '#FDE68A'
                            }`,
                            textTransform: 'capitalize',
                          }}
                        >
                          {app.status}
                        </span>
                        {app.reviewNotes && (
                          <div style={{ fontSize: '10.5px', color: isDark ? '#94A3B8' : '#64748B', marginTop: '4px' }}>
                            {app.reviewNotes}
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        {app.status === 'pending' ? (
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              onClick={() => {
                                setSelectedApp(app);
                                setReviewAction('approve');
                                setReviewNotes('Merit verified. Approved for national grant disbursement.');
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '6px 12px',
                                borderRadius: '8px',
                                backgroundColor: '#10B981',
                                color: '#FFFFFF',
                                border: 'none',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              <CheckCircle2 size={13} />
                              <span>Approve</span>
                            </button>
                            <button
                              onClick={() => {
                                setSelectedApp(app);
                                setReviewAction('reject');
                                setReviewNotes('');
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '6px 12px',
                                borderRadius: '8px',
                                backgroundColor: isDark ? '#334155' : '#F1F5F9',
                                color: '#DC2626',
                                border: `1px solid ${isDark ? '#475569' : '#E2E8F0'}`,
                                fontSize: '11.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              <XCircle size={13} />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: '11px', color: isDark ? '#94A3B8' : '#64748B' }}>
                            Audit Complete
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: CREATE NEW SCHOLARSHIP */}
      {isCreateModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '20px',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            style={{
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderRadius: '20px',
              border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
              maxWidth: '560px',
              width: '100%',
              padding: '28px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 20px 40px -10px rgba(0,0,0,0.3)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={18} color="#2563EB" />
                <h3 style={{ fontSize: '17px', fontWeight: 800, margin: 0, color: isDark ? '#F8FAFC' : '#0F172A' }}>
                  Create New Scholarship Grant
                </h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '18px', color: '#64748B', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateGrant} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                  Grant Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Khelo India Varsity Gold Fellowship"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    color: isDark ? '#FFFFFF' : '#0F172A',
                    fontSize: '13px',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                    Benefactor / Provider
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sports Authority of India"
                    value={newProvider}
                    onChange={(e) => setNewProvider(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      fontSize: '13px',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                    Target Sport
                  </label>
                  <select
                    value={newSport}
                    onChange={(e) => setNewSport(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      fontSize: '13px',
                    }}
                  >
                    <option value="All Sports">All Sports</option>
                    <option value="Track & Field">Track & Field / Athletics</option>
                    <option value="Football">Football</option>
                    <option value="Badminton">Badminton</option>
                    <option value="Basketball">Basketball</option>
                    <option value="Cricket">Cricket</option>
                    <option value="Swimming">Swimming</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                  Grant Amount & Benefits
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ₹2,00,000 / year + High Performance Kit"
                  value={newGrant}
                  onChange={(e) => setNewGrant(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    color: isDark ? '#FFFFFF' : '#0F172A',
                    fontSize: '13px',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                  Eligibility Criteria
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. All-India Inter-University Top 8 finisher or State Medalist"
                  value={newEligibility}
                  onChange={(e) => setNewEligibility(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    color: isDark ? '#FFFFFF' : '#0F172A',
                    fontSize: '13px',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                    Application Cutoff
                  </label>
                  <input
                    type="text"
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      fontSize: '13px',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                    Available Quota Slots
                  </label>
                  <input
                    type="text"
                    value={newSlots}
                    onChange={(e) => setNewSlots(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      fontSize: '13px',
                    }}
                  />
                </div>
              </div>

              {/* Government Scheme Metadata */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                    Govt Scheme / Order Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. MYAS-KI-2026-04"
                    value={newSchemeCode}
                    onChange={(e) => setNewSchemeCode(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      fontSize: '13px',
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                    Sanctioning Authority
                  </label>
                  <select
                    value={newAuthorityType}
                    onChange={(e) => setNewAuthorityType(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      fontSize: '13px',
                    }}
                  >
                    <option>Central Govt (SAI / MYAS)</option>
                    <option>State Govt Sports Dept</option>
                    <option>University / AIU</option>
                    <option>District Sports Council</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                    Age Limit
                  </label>
                  <input
                    type="text"
                    value={newAgeLimit}
                    onChange={(e) => setNewAgeLimit(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      fontSize: '13px',
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                    Annual Family Income Cap
                  </label>
                  <input
                    type="text"
                    value={newIncomeLimit}
                    onChange={(e) => setNewIncomeLimit(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      fontSize: '13px',
                    }}
                  />
                </div>
              </div>

              {/* Mandatory Government Documents Checklist */}
              <div style={{ padding: '12px', borderRadius: '10px', border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`, backgroundColor: isDark ? '#0F172A' : '#F8FAFC' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: isDark ? '#CBD5E1' : '#334155', marginBottom: '8px' }}>
                  Required Government Documents Checklist (Athletes must submit all checked)
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {[
                    'Aadhaar Card / Govt Photo ID',
                    'Domicile / Residence Certificate',
                    'Family Income Certificate (Revenue / Tehsildar)',
                    'Caste / Category Certificate (if applicable)',
                    'Bonafide Student / College ID & Latest Marksheet',
                    'Verified Sports Merit / Federation Certificate (Last 2 Years)',
                    'Aadhaar-Seeded Bank Passbook / Cancelled Cheque (DBT)',
                    'Medical Fitness & Anti-Doping Undertaking',
                  ].map((docItem) => {
                    const checked = requiredDocs.includes(docItem);
                    return (
                      <label key={docItem} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: isDark ? '#E2E8F0' : '#334155', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setRequiredDocs((prev) =>
                              checked ? prev.filter((d) => d !== docItem) : [...prev, docItem]
                            )
                          }
                        />
                        <span>{docItem}</span>
                      </label>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                  <input
                    type="text"
                    placeholder="Add extra required document..."
                    value={customDocInput}
                    onChange={(e) => setCustomDocInput(e.target.value)}
                    style={{
                      flex: 1,
                      padding: '6px 10px',
                      borderRadius: '6px',
                      border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      fontSize: '12px',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (customDocInput.trim() && !requiredDocs.includes(customDocInput.trim())) {
                        setRequiredDocs((prev) => [...prev, customDocInput.trim()]);
                        setCustomDocInput('');
                      }
                    }}
                    style={{ padding: '6px 12px', borderRadius: '6px', backgroundColor: '#2563EB', color: '#FFF', border: 'none', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    + Add
                  </button>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '4px' }}>
                  Official Guidelines / Verification Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. DBT disbursement only to Aadhaar-linked bank accounts after physical verification."
                  value={newGuidelines}
                  onChange={(e) => setNewGuidelines(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    color: isDark ? '#FFFFFF' : '#0F172A',
                    fontSize: '12.5px',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '8px',
                    border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
                    backgroundColor: 'transparent',
                    color: isDark ? '#CBD5E1' : '#475569',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '9px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#2563EB',
                    color: '#FFFFFF',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Publish Scholarship Grant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REVIEW APPLICATION */}
      {selectedApp && reviewAction && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '20px',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            style={{
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderRadius: '20px',
              border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
              maxWidth: '500px',
              width: '100%',
              padding: '24px',
            }}
          >
            <h3 style={{ fontSize: '16px', fontWeight: 800, margin: '0 0 8px', color: isDark ? '#F8FAFC' : '#0F172A' }}>
              {reviewAction === 'approve' ? 'Approve & Award Scholarship Grant' : 'Reject Scholarship Application'}
            </h3>
            <p style={{ fontSize: '13px', color: isDark ? '#94A3B8' : '#64748B', margin: '0 0 16px' }}>
              Candidate: <strong>{selectedApp.applicantName}</strong> ({selectedApp.applicantCollege})
            </p>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: isDark ? '#CBD5E1' : '#475569', marginBottom: '6px' }}>
                Admin Audit Notes / Feedback to Athlete
              </label>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={reviewAction === 'approve' ? 'Enter disbursement instructions...' : 'Reason for rejection...'}
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '8px',
                  border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  color: isDark ? '#FFFFFF' : '#0F172A',
                  fontSize: '12.5px',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                onClick={() => {
                  setSelectedApp(null);
                  setReviewAction(null);
                }}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
                  backgroundColor: 'transparent',
                  color: isDark ? '#CBD5E1' : '#475569',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleReviewSubmit}
                style={{
                  padding: '8px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: reviewAction === 'approve' ? '#10B981' : '#DC2626',
                  color: '#FFFFFF',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {reviewAction === 'approve' ? 'Confirm Approval & Award' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: VIEW PROOF DOCUMENT */}
      {viewProofUrl && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '20px',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            style={{
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderRadius: '20px',
              maxWidth: '680px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={18} color="#2563EB" />
                <h3 style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: isDark ? '#F8FAFC' : '#0F172A' }}>
                  Candidate Merit Proof & Certificate Document
                </h3>
              </div>
              <button
                onClick={() => setViewProofUrl(null)}
                style={{ background: 'none', border: 'none', fontSize: '18px', color: '#64748B', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                borderRadius: '12px',
                overflow: 'hidden',
                maxHeight: '480px',
                backgroundColor: '#0F172A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={viewProofUrl}
                alt="Verification Proof Document"
                style={{ maxWidth: '100%', maxHeight: '480px', objectFit: 'contain' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px' }}>
              <button
                onClick={() => setViewProofUrl(null)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  backgroundColor: '#2563EB',
                  color: '#FFFFFF',
                  border: 'none',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
