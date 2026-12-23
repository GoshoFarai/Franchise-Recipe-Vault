import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { TERMS_VERSION } from '../constants/legal';
import { Loader2, CheckCircle, XCircle, ShieldCheck, Edit3, Eye, Trash2, FileCheck2, Clock } from 'lucide-react';

interface User {
  uid: string;
  email: string;
  displayName: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedRole: string;
  role: string | null;
}

type RoleKey = 'staff' | 'chef' | 'manager' | 'admin';

const ROLE_OPTIONS: { key: RoleKey; label: string; capability: string; canEditRecipes: boolean }[] = [
  { key: 'staff',   label: 'STAFF',   capability: 'View & AI only',    canEditRecipes: false },
  { key: 'chef',    label: 'CHEF',    capability: 'Add & edit recipes', canEditRecipes: true  },
  { key: 'manager', label: 'MANAGER', capability: 'Add & edit recipes', canEditRecipes: true  },
  { key: 'admin',   label: 'ADMIN',   capability: 'Full access',        canEditRecipes: true  },
];

const STATUS_CONFIG = {
  pending:  { label: 'PENDING',  color: 'var(--warning)', bg: 'rgba(163, 95, 0, 0.10)',  border: 'rgba(163, 95, 0, 0.35)'  },
  approved: { label: 'APPROVED', color: 'var(--teal)',    bg: 'var(--teal-bg)',          border: 'var(--teal-border)'       },
  rejected: { label: 'REJECTED', color: 'var(--danger)',  bg: 'rgba(200, 50, 63, 0.10)', border: 'rgba(200, 50, 63, 0.35)'  },
};

const ROLE_LABELS: Record<string, string> = {
  admin:   'ADMIN',
  manager: 'MANAGER',
  chef:    'CHEF',
  staff:   'STAFF',
};

function canRoleEditRecipes(role: string | null | undefined): boolean {
  return role === 'admin' || role === 'manager' || role === 'chef';
}

function normalizeRoleKey(role: string | null | undefined): RoleKey {
  if (role === 'admin' || role === 'manager' || role === 'chef' || role === 'staff') {
    return role;
  }
  return 'staff';
}

export const AdminDashboard = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'all'>('pending');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [draftRoles, setDraftRoles] = useState<Record<string, RoleKey>>({});
  const [savedUid, setSavedUid] = useState<string | null>(null);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [removedNotice, setRemovedNotice] = useState<string | null>(null);
  const [termsByUid, setTermsByUid] = useState<Record<string, Date | null>>({});
  const [termsUnavailable, setTermsUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    const usersRef = collection(db, 'users');

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      unsubscribe = onSnapshot(usersRef, (snapshot) => {
        if (cancelled) return;
        const usersData = snapshot.docs.map(d => ({
          uid: d.id,
          ...d.data()
        })) as User[];
        setUsers(usersData);
        setErrorMsg(null);
        setLoading(false);
      }, (error) => {
        if (cancelled) return;
        console.warn('[AdminDashboard] Failed to load users:', error);
        const code = (error as { code?: string })?.code;
        setErrorMsg(
          code === 'permission-denied'
            ? 'Missing Firestore permissions to list users. Publish the updated firestore.rules in Firebase Console and refresh.'
            : 'Unable to load users right now. Please try again.'
        );
        setLoading(false);
      });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (unsubscribe) unsubscribe();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    const termsRef = collection(db, 'user_terms_acceptance');

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      unsubscribe = onSnapshot(termsRef, (snapshot) => {
        if (cancelled) return;
        const map: Record<string, Date | null> = {};
        snapshot.docs.forEach((d) => {
          const data = d.data() as { user_id?: string; terms_version?: number; accepted_at?: { toDate?: () => Date } };
          if (data.terms_version === TERMS_VERSION && typeof data.user_id === 'string') {
            map[data.user_id] = data.accepted_at?.toDate ? data.accepted_at.toDate() : null;
          }
        });
        setTermsByUid(map);
        setTermsUnavailable(false);
      }, (error) => {
        if (cancelled) return;
        console.warn('[AdminDashboard] Failed to load terms acceptance:', error);
        const code = (error as { code?: string })?.code;
        if (code === 'permission-denied') {
          setTermsUnavailable(true);
        }
      });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const showSavedFeedback = (uid: string) => {
    setSavedUid(uid);
    window.setTimeout(() => {
      setSavedUid(prev => (prev === uid ? null : prev));
    }, 2000);
  };

  const approveUser = async (uid: string, roleToGrant: RoleKey) => {
    setActionLoading(uid + '-approve');
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'users', uid), {
        status: 'approved',
        role: roleToGrant,
        approvedAt: new Date(),
      });
      showSavedFeedback(uid);
    } catch (error) {
      console.warn('[AdminDashboard] Failed to approve user:', error);
      setErrorMsg('Failed to approve user. Check admin permissions and try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const updateUserRole = async (uid: string, nextRole: RoleKey) => {
    setActionLoading(`${uid}-role-${nextRole}`);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'users', uid), {
        role: nextRole,
      });
      showSavedFeedback(uid);
    } catch (error) {
      console.warn('[AdminDashboard] Failed to update user role:', error);
      setErrorMsg('Failed to update user role. Check admin permissions and try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const rejectUser = async (uid: string) => {
    setActionLoading(uid + '-reject');
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'users', uid), {
        status: 'rejected',
        role: null,
      });
    } catch (error) {
      console.warn('[AdminDashboard] Failed to reject user:', error);
      setErrorMsg('Failed to reject user. Check admin permissions and try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const removeUser = async (target: User) => {
    setActionLoading(target.uid + '-remove');
    setErrorMsg(null);
    setRemovedNotice(null);
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        status: 'rejected',
        role: null,
      });
      setConfirmRemoveUid(null);
      const label = target.displayName || target.email || 'User';
      setRemovedNotice(`${label} has been removed and no longer has access to Recipe Vault.`);
      window.setTimeout(() => {
        setRemovedNotice(prev => (prev && prev.startsWith(`${label} `) ? null : prev));
      }, 5000);
    } catch (error) {
      console.warn('[AdminDashboard] Failed to remove user:', error);
      setErrorMsg('Failed to remove user. Check admin permissions and try again.');
    } finally {
      setActionLoading(null);
    }
  };

  const filteredUsers = users.filter(u => {
    if (activeTab === 'all') return true;
    return String(u.status || 'pending').toLowerCase() === activeTab;
  });

  const pendingCount = users.filter(u => String(u.status || 'pending').toLowerCase() === 'pending').length;

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}>
      <Loader2 style={{ width: 24, height: 24, color: 'var(--teal)', animation: 'spin 1s linear infinite' }} />
    </div>
  );

  return (
    <div className="admin-dashboard-shell" style={{ padding: '0 16px 32px', maxWidth: '820px', margin: '0 auto' }}>

      {/* Header */}
      <div style={{ marginBottom: '16px', paddingBottom: '14px', borderBottom: '1.5px solid var(--text-1)' }}>
        <div style={{
          fontFamily: 'var(--mono)',
          fontSize: '11px',
          fontWeight: '600',
          letterSpacing: '0.08em',
          color: 'var(--text-2)',
          marginBottom: '4px',
        }}>
          USER MANAGEMENT & RECIPE PERMISSIONS
        </div>
        <h1 style={{
          fontFamily: 'var(--display)',
          fontSize: '30px',
          fontWeight: '800',
          lineHeight: 1.05,
          textTransform: 'uppercase',
          color: 'var(--text-1)',
          letterSpacing: '0.01em',
        }}>
          {pendingCount > 0 ? `${pendingCount} Pending Approval` : 'Team Access'}
        </h1>
        <p style={{
          fontFamily: 'var(--body)',
          fontSize: '14px',
          color: 'var(--text-2)',
          marginTop: '4px',
          lineHeight: 1.4,
        }}>
          Grant Chef, Manager, or Admin roles to let team members add and edit recipes, or keep them on Staff for view-only access.
        </p>
        {(() => {
          const approvedUsers = users.filter((u) => u.status === 'approved');
          const acceptedCount = approvedUsers.filter((u) => Object.prototype.hasOwnProperty.call(termsByUid, u.uid)).length;
          return (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                borderRadius: '4px',
                background: termsUnavailable ? 'rgba(163, 95, 0, 0.10)' : 'var(--elevated)',
                border: `1px solid ${termsUnavailable ? 'rgba(163, 95, 0, 0.35)' : 'var(--border)'}`,
                color: termsUnavailable ? 'var(--warning)' : 'var(--text-1)',
                fontFamily: 'var(--mono)',
                fontSize: '11px',
                fontWeight: '600',
                letterSpacing: '0.06em',
              }}>
                {termsUnavailable ? (
                  <>
                    <Clock style={{ width: 12, height: 12 }} />
                    <span>PUBLISH FIRESTORE.RULES TO VIEW TERMS v{TERMS_VERSION} STATUS</span>
                  </>
                ) : (
                  <>
                    <FileCheck2 style={{ width: 12, height: 12, color: 'var(--teal)' }} />
                    <span>TERMS v{TERMS_VERSION} ACCEPTED: {acceptedCount} / {approvedUsers.length} APPROVED</span>
                  </>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Tabs */}
      <div style={{
        display: 'flex',
        gap: '8px',
        marginBottom: '16px',
        overflowX: 'auto',
        scrollbarWidth: 'none',
      }}>
        {(['pending', 'approved', 'all'] as const).map(tab => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            style={{
              minHeight: '44px',
              height: '44px',
              padding: '0 16px',
              borderRadius: '6px',
              border: '1.5px solid var(--text-1)',
              background: activeTab === tab ? 'var(--text-1)' : 'transparent',
              color: activeTab === tab ? 'var(--base)' : 'var(--text-1)',
              fontFamily: 'var(--mono)',
              fontSize: '12px',
              fontWeight: '600',
              letterSpacing: '0.06em',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>{tab.toUpperCase()}</span>
            {tab === 'pending' && pendingCount > 0 && (
              <span style={{
                background: 'var(--kitchen-accent)',
                color: 'var(--kitchen-ink)',
                borderRadius: '4px',
                padding: '1px 6px',
                fontSize: '11px',
                fontWeight: '700',
              }}>
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            marginBottom: '16px',
            padding: '12px 14px',
            borderRadius: '6px',
            background: 'rgba(200, 50, 63, 0.10)',
            border: '1.5px solid rgba(200, 50, 63, 0.35)',
            color: 'var(--danger)',
            fontFamily: 'var(--body)',
            fontSize: '13px',
            lineHeight: 1.45,
          }}
        >
          {errorMsg}
        </div>
      )}

      {removedNotice && (
        <div
          role="status"
          style={{
            marginBottom: '16px',
            padding: '12px 14px',
            borderRadius: '6px',
            background: 'var(--teal-bg)',
            border: '1.5px solid var(--teal-border)',
            color: 'var(--teal)',
            fontFamily: 'var(--body)',
            fontSize: '13px',
            fontWeight: '600',
            lineHeight: 1.45,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <span>{removedNotice}</span>
          <button
            type="button"
            onClick={() => setRemovedNotice(null)}
            style={{
              minHeight: '44px',
              padding: '0 8px',
              background: 'transparent',
              border: 'none',
              color: 'var(--teal)',
              fontFamily: 'var(--mono)',
              fontSize: '11px',
              fontWeight: '600',
              letterSpacing: '0.06em',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            DISMISS
          </button>
        </div>
      )}

      {/* User list */}
      {filteredUsers.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '48px 16px',
          border: '1px dashed var(--border)',
          borderRadius: '8px',
          fontFamily: 'var(--mono)',
          fontSize: '12px',
          color: 'var(--text-2)',
          letterSpacing: '0.08em',
        }}>
          NO USERS IN THIS CATEGORY
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredUsers.map(user => {
            const statusCfg = STATUS_CONFIG[user.status] || STATUS_CONFIG.pending;
            const isApproved = user.status === 'approved';
            const currentOrDraftRole: RoleKey = isApproved
              ? normalizeRoleKey(user.role)
              : (draftRoles[user.uid] || normalizeRoleKey(user.requestedRole));
            const hasRecipeWriteAccess = isApproved && canRoleEditRecipes(user.role);
            const isPrimaryAdminAccount =
              user.uid === auth.currentUser?.uid || user.email === 'fatsogee8@gmail.com';

            return (
              <div
                key={user.uid}
                style={{
                  background: 'var(--surface)',
                  border: '1.5px solid var(--border)',
                  borderRadius: '8px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                {/* User info */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{
                      fontFamily: 'var(--body)',
                      fontSize: '16px',
                      fontWeight: '600',
                      color: 'var(--text-1)',
                      marginBottom: '2px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {user.displayName || 'Unknown'}
                      {isPrimaryAdminAccount && (
                        <span style={{
                          marginLeft: '6px',
                          fontSize: '12px',
                          fontWeight: '500',
                          color: 'var(--text-2)',
                        }}>
                          (You)
                        </span>
                      )}
                    </div>
                    <div style={{
                      fontFamily: 'var(--mono)',
                      fontSize: '12px',
                      color: 'var(--text-2)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {user.email}
                    </div>
                  </div>

                  {/* Status badge */}
                  <div style={{
                    padding: '4px 9px',
                    borderRadius: '4px',
                    background: statusCfg.bg,
                    border: `1px solid ${statusCfg.border}`,
                    color: statusCfg.color,
                    fontFamily: 'var(--mono)',
                    fontSize: '10px',
                    fontWeight: '600',
                    letterSpacing: '0.08em',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}>
                    {statusCfg.label}
                  </div>
                </div>

                {/* Role & Recipe Access summary */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <div style={{
                    fontFamily: 'var(--mono)',
                    fontSize: '10px',
                    color: 'var(--text-2)',
                    letterSpacing: '0.06em',
                  }}>
                    REQUESTED:
                  </div>
                  <div style={{
                    padding: '3px 8px',
                    borderRadius: '4px',
                    background: 'var(--elevated)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-1)',
                    fontFamily: 'var(--mono)',
                    fontSize: '10px',
                    fontWeight: '600',
                    letterSpacing: '0.08em',
                  }}>
                    {ROLE_LABELS[user.requestedRole] || user.requestedRole?.toUpperCase() || 'STAFF'}
                  </div>

                  {isApproved && (
                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      background: hasRecipeWriteAccess ? 'var(--teal-bg)' : 'var(--elevated)',
                      border: `1px solid ${hasRecipeWriteAccess ? 'var(--teal-border)' : 'var(--border)'}`,
                      color: hasRecipeWriteAccess ? 'var(--teal)' : 'var(--text-2)',
                      fontFamily: 'var(--mono)',
                      fontSize: '10px',
                      fontWeight: '600',
                      letterSpacing: '0.06em',
                    }}>
                      {hasRecipeWriteAccess
                        ? <Edit3 style={{ width: 11, height: 11 }} />
                        : <Eye style={{ width: 11, height: 11 }} />
                      }
                      <span>{hasRecipeWriteAccess ? 'CAN ADD & EDIT RECIPES' : 'VIEW & AI ONLY'}</span>
                    </div>
                  )}

                  {isApproved && !termsUnavailable && (() => {
                    const hasAccepted = Object.prototype.hasOwnProperty.call(termsByUid, user.uid);
                    const acceptedDate = termsByUid[user.uid];
                    const dateLabel = acceptedDate
                      ? ` · ${acceptedDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
                      : '';
                    return (
                      <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '3px 8px',
                        borderRadius: '4px',
                        background: hasAccepted ? 'var(--teal-bg)' : 'rgba(163, 95, 0, 0.10)',
                        border: `1px solid ${hasAccepted ? 'var(--teal-border)' : 'rgba(163, 95, 0, 0.35)'}`,
                        color: hasAccepted ? 'var(--teal)' : 'var(--warning)',
                        fontFamily: 'var(--mono)',
                        fontSize: '10px',
                        fontWeight: '600',
                        letterSpacing: '0.06em',
                      }}>
                        {hasAccepted
                          ? <FileCheck2 style={{ width: 11, height: 11 }} />
                          : <Clock style={{ width: 11, height: 11 }} />
                        }
                        <span>
                          {hasAccepted ? `TERMS v${TERMS_VERSION} ACCEPTED${dateLabel}` : `TERMS v${TERMS_VERSION} PENDING`}
                        </span>
                      </div>
                    );
                  })()}

                  {savedUid === user.uid && (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontFamily: 'var(--mono)',
                      fontSize: '10px',
                      fontWeight: '600',
                      color: 'var(--teal)',
                    }}>
                      <ShieldCheck style={{ width: 12, height: 12 }} />
                      SAVED
                    </span>
                  )}
                </div>

                {/* Role & Recipe Permission Selector */}
                <div style={{
                  padding: '10px',
                  borderRadius: '6px',
                  background: 'var(--canvas)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}>
                  <div style={{
                    fontFamily: 'var(--mono)',
                    fontSize: '10px',
                    fontWeight: '600',
                    letterSpacing: '0.08em',
                    color: 'var(--text-2)',
                  }}>
                    {isApproved ? 'GRANT ROLE & RECIPE PERMISSION' : 'SELECT ROLE TO GRANT ON APPROVAL'}
                  </div>

                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '6px',
                  }}>
                    {ROLE_OPTIONS.map((opt) => {
                      const isSelected = currentOrDraftRole === opt.key;
                      const isUpdatingThis = actionLoading === `${user.uid}-role-${opt.key}`;
                      const isDisabled =
                        !!actionLoading ||
                        (isPrimaryAdminAccount && isApproved && opt.key !== 'admin');

                      return (
                        <button
                          key={opt.key}
                          type="button"
                          disabled={isDisabled}
                          aria-pressed={isSelected}
                          onClick={() => {
                            if (isApproved) {
                              if (opt.key !== user.role) {
                                void updateUserRole(user.uid, opt.key);
                              }
                            } else {
                              setDraftRoles(prev => ({ ...prev, [user.uid]: opt.key }));
                            }
                          }}
                          style={{
                            minHeight: '46px',
                            padding: '8px 10px',
                            borderRadius: '6px',
                            border: `1.5px solid ${
                              isSelected
                                ? (opt.canEditRecipes ? 'var(--teal)' : 'var(--text-1)')
                                : 'var(--border)'
                            }`,
                            background: isSelected
                              ? (opt.canEditRecipes ? 'var(--teal-bg)' : 'var(--elevated)')
                              : 'var(--surface)',
                            color: isSelected
                              ? (opt.canEditRecipes ? 'var(--teal)' : 'var(--text-1)')
                              : 'var(--text-2)',
                            cursor: isDisabled ? 'not-allowed' : 'pointer',
                            opacity: isDisabled && !isSelected ? 0.45 : 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'flex-start',
                            justifyContent: 'center',
                            textAlign: 'left',
                            gap: '2px',
                            transition: 'border-color 150ms ease, background-color 150ms ease',
                          }}
                        >
                          <span style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontFamily: 'var(--mono)',
                            fontSize: '11px',
                            fontWeight: '600',
                            letterSpacing: '0.06em',
                          }}>
                            {isUpdatingThis && (
                              <Loader2 style={{ width: 11, height: 11, animation: 'spin 1s linear infinite' }} />
                            )}
                            {opt.label}
                          </span>
                          <span style={{
                            fontFamily: 'var(--body)',
                            fontSize: '12px',
                            fontWeight: '500',
                            color: 'var(--text-2)',
                          }}>
                            {opt.capability}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Remove access for approved users (excluding current/primary admin) */}
                {user.status === 'approved' && !isPrimaryAdminAccount && (
                  confirmRemoveUid === user.uid ? (
                    <div
                      role="alertdialog"
                      aria-label={`Confirm removing ${user.displayName || user.email}`}
                      style={{
                        padding: '12px',
                        borderRadius: '6px',
                        background: 'rgba(200, 50, 63, 0.08)',
                        border: '1.5px solid rgba(200, 50, 63, 0.35)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      <div style={{
                        fontFamily: 'var(--body)',
                        fontSize: '13px',
                        fontWeight: '500',
                        color: 'var(--text-1)',
                        lineHeight: 1.4,
                      }}>
                        Remove <strong>{user.displayName || user.email}</strong> from Recipe Vault? Their access will be revoked immediately and they will stay blocked if they try to sign in again.
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveUid(null)}
                          disabled={!!actionLoading}
                          style={{
                            flex: 1,
                            minHeight: '44px',
                            padding: '0 14px',
                            background: 'var(--surface)',
                            border: '1.5px solid var(--border)',
                            borderRadius: '6px',
                            color: 'var(--text-1)',
                            fontFamily: 'var(--display)',
                            fontSize: '16px',
                            fontWeight: '700',
                            letterSpacing: '0.06em',
                            textTransform: 'uppercase',
                            cursor: 'pointer',
                            opacity: actionLoading ? 0.5 : 1,
                          }}
                        >
                          CANCEL
                        </button>
                        <button
                          type="button"
                          onClick={() => removeUser(user)}
                          disabled={!!actionLoading}
                          style={{
                            flex: 1,
                            minHeight: '44px',
                            padding: '0 14px',
                            background: 'var(--danger)',
                            border: 'none',
                            borderRadius: '6px',
                            color: '#ffffff',
                            fontFamily: 'var(--display)',
                            fontSize: '16px',
                            fontWeight: '700',
                            letterSpacing: '0.06em',
                            textTransform: 'uppercase',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            opacity: actionLoading ? 0.5 : 1,
                          }}
                        >
                          {actionLoading === user.uid + '-remove'
                            ? <Loader2 style={{ width: 15, height: 15, animation: 'spin 1s linear infinite' }} />
                            : <Trash2 style={{ width: 15, height: 15 }} />
                          }
                          CONFIRM REMOVE
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setConfirmRemoveUid(user.uid);
                        }}
                        disabled={!!actionLoading}
                        style={{
                          minHeight: '44px',
                          padding: '0 16px',
                          background: 'transparent',
                          border: '1.5px solid var(--danger)',
                          borderRadius: '6px',
                          color: 'var(--danger)',
                          fontFamily: 'var(--display)',
                          fontSize: '15px',
                          fontWeight: '700',
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          opacity: actionLoading ? 0.5 : 1,
                        }}
                      >
                        <Trash2 style={{ width: 15, height: 15 }} />
                        REMOVE USER
                      </button>
                    </div>
                  )
                )}

                {/* Approve / Reject Actions for Pending or Rejected */}
                {user.status !== 'approved' && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => approveUser(user.uid, currentOrDraftRole)}
                      disabled={!!actionLoading}
                      style={{
                        flex: 1,
                        minHeight: '44px',
                        padding: '0 14px',
                        background: 'var(--kitchen-accent)',
                        border: 'none',
                        borderRadius: '6px',
                        color: 'var(--kitchen-ink)',
                        fontFamily: 'var(--display)',
                        fontSize: '17px',
                        fontWeight: '800',
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        opacity: actionLoading ? 0.5 : 1,
                      }}
                    >
                      {actionLoading === user.uid + '-approve'
                        ? <Loader2 style={{ width: 15, height: 15, animation: 'spin 1s linear infinite' }} />
                        : <CheckCircle style={{ width: 15, height: 15 }} />
                      }
                      APPROVE AS {ROLE_LABELS[currentOrDraftRole]}
                    </button>
                    {user.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => rejectUser(user.uid)}
                        disabled={!!actionLoading}
                        style={{
                          minHeight: '44px',
                          padding: '0 16px',
                          background: 'transparent',
                          border: '1.5px solid var(--danger)',
                          borderRadius: '6px',
                          color: 'var(--danger)',
                          fontFamily: 'var(--display)',
                          fontSize: '16px',
                          fontWeight: '700',
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          opacity: actionLoading ? 0.5 : 1,
                        }}
                      >
                        {actionLoading === user.uid + '-reject'
                          ? <Loader2 style={{ width: 15, height: 15, animation: 'spin 1s linear infinite' }} />
                          : <XCircle style={{ width: 15, height: 15 }} />
                        }
                        REJECT
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

