import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { TERMS_VERSION } from '../constants/legal';
import {
  Loader2,
  CheckCircle,
  XCircle,
  ShieldCheck,
  Edit3,
  Eye,
  Trash2,
  FileCheck2,
  Clock,
  AlertTriangle,
  Tags,
  ClipboardCheck,
  ArrowRight,
} from 'lucide-react';
import { VaultLoadingScreen } from './VaultLoadingScreen';

interface AuditRecipe {
  id: string;
  name?: string;
  station_assignment?: string;
  allergens?: string[];
  tags?: string[];
  steps?: string[];
  ingredients?: { name?: string }[];
}

const OVERLAPPING_TAG_GROUPS: { label: string; tags: string[] }[] = [
  { label: 'Chicken / Poultry', tags: ['chicken', 'poultry'] },
  { label: 'Pasta / Gnocchi', tags: ['pasta', 'gnocchi'] },
  { label: 'Pizza / Panuozzo', tags: ['pizza', 'panuozzo'] },
  { label: 'Main Course / Light Meal', tags: ['main course', 'light meal'] },
  { label: 'Side / Fries / Wedges', tags: ['side', 'sides', 'fries', 'wedges'] },
  { label: 'Vegetarian / Vegan / Veggie', tags: ['vegetarian', 'vegan', 'veggie'] },
];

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
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'all' | 'audit'>('pending');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [draftRoles, setDraftRoles] = useState<Record<string, RoleKey>>({});
  const [savedUid, setSavedUid] = useState<string | null>(null);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [removedNotice, setRemovedNotice] = useState<string | null>(null);
  const [termsByUid, setTermsByUid] = useState<Record<string, Date | null>>({});
  const [termsUnavailable, setTermsUnavailable] = useState(false);
  const [auditRecipes, setAuditRecipes] = useState<AuditRecipe[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditLoaded, setAuditLoaded] = useState(false);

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

  useEffect(() => {
    if (activeTab !== 'audit') return;
    let cancelled = false;
    setAuditLoading(true);
    setAuditError(null);
    const recipesRef = collection(db, 'recipes');

    const unsubscribe = onSnapshot(
      recipesRef,
      (snapshot) => {
        if (cancelled) return;
        const rows = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AuditRecipe, 'id'>),
        }));
        rows.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setAuditRecipes(rows);
        setAuditLoaded(true);
        setAuditLoading(false);
        setAuditError(null);
      },
      (error) => {
        if (cancelled) return;
        console.warn('[AdminDashboard] Failed to load recipes for audit:', error);
        setAuditError('Unable to load live recipes for audit right now.');
        setAuditLoading(false);
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [activeTab]);

  const auditReport = useMemo(() => {
    const missingAllergens = auditRecipes.filter(
      (r) => !Array.isArray(r.allergens) || r.allergens.filter((a) => String(a || '').trim()).length === 0
    );
    const missingSteps = auditRecipes.filter(
      (r) => !Array.isArray(r.steps) || r.steps.filter((s) => String(s || '').trim()).length === 0
    );
    const missingIngredients = auditRecipes.filter(
      (r) => !Array.isArray(r.ingredients) || r.ingredients.length === 0
    );

    // Group raw tag strings by normalized lowercase key to spot case/whitespace duplicates
    const tagVariantsByKey = new Map<string, Map<string, number>>();
    for (const r of auditRecipes) {
      const seenInRecipe = new Set<string>();
      for (const raw of r.tags || []) {
        const trimmed = String(raw || '').trim();
        if (!trimmed) continue;
        const key = trimmed.toLowerCase().replace(/\s+/g, ' ');
        if (!tagVariantsByKey.has(key)) tagVariantsByKey.set(key, new Map());
        const variants = tagVariantsByKey.get(key)!;
        if (!seenInRecipe.has(trimmed)) {
          variants.set(trimmed, (variants.get(trimmed) || 0) + 1);
          seenInRecipe.add(trimmed);
        }
      }
    }

    const duplicateTags = Array.from(tagVariantsByKey.entries())
      .filter(([, variants]) => variants.size > 1)
      .map(([key, variants]) => ({
        key,
        variants: Array.from(variants.entries()).map(([label, count]) => ({ label, count })),
      }))
      .sort((a, b) => a.key.localeCompare(b.key));

    const overlappingGroups = OVERLAPPING_TAG_GROUPS.map((group) => {
      const found = group.tags
        .map((tagKey) => {
          const variants = tagVariantsByKey.get(tagKey);
          if (!variants) return null;
          const total = Array.from(variants.values()).reduce((sum, n) => sum + n, 0);
          return {
            label: Array.from(variants.keys()).join(' / '),
            count: total,
          };
        })
        .filter((item): item is { label: string; count: number } => Boolean(item));
      return { label: group.label, found };
    }).filter((g) => g.found.length > 1);

    const recipesWithoutTags = auditRecipes.filter(
      (r) => !Array.isArray(r.tags) || r.tags.filter((t) => String(t || '').trim()).length === 0
    );

    return {
      total: auditRecipes.length,
      missingAllergens,
      missingSteps,
      missingIngredients,
      recipesWithoutTags,
      duplicateTags,
      overlappingGroups,
      uniqueTagCount: tagVariantsByKey.size,
    };
  }, [auditRecipes]);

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
    <VaultLoadingScreen userName={auth.currentUser?.displayName || auth.currentUser?.email || null} />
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
          {activeTab === 'audit'
            ? 'Recipe Data Audit'
            : pendingCount > 0
              ? `${pendingCount} Pending Approval`
              : 'Team Access'}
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
      <div
        role="tablist"
        aria-label="Admin dashboard sections"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          marginBottom: '16px',
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollbarWidth: 'none',
          padding: '3px',
          borderRadius: '10px',
          background: 'var(--elevated)',
          border: '1px solid var(--border)',
          height: '38px',
        }}
      >
        {(['pending', 'approved', 'all', 'audit'] as const).map(tab => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab)}
              style={{
                minHeight: '48px',
                margin: '-6px 0',
                padding: '0',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <span
                className={
                  isActive
                    ? 'bg-[#242427] dark:bg-[#35353c] text-[#f7f5f0] shadow-[0_1px_4px_rgba(27,26,24,0.14)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(0,0,0,0.45)]'
                    : 'text-[#8f8b83] hover:text-[#f7f5f0]'
                }
                style={{
                  height: '30px',
                  padding: '0 12px',
                  borderRadius: '7px',
                  fontFamily: 'var(--mono)',
                  fontSize: '11px',
                  fontWeight: '600',
                  letterSpacing: '0.06em',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'background-color 150ms ease, color 150ms ease',
                }}
              >
                {tab === 'audit' && <ClipboardCheck style={{ width: 13, height: 13 }} />}
                <span>{tab === 'audit' ? 'AUDIT' : tab.toUpperCase()}</span>
                {tab === 'pending' && pendingCount > 0 && (
                  <span style={{
                    background: 'var(--kitchen-accent)',
                    color: 'var(--kitchen-ink)',
                    borderRadius: '999px',
                    padding: '1px 6px',
                    fontSize: '10px',
                    fontWeight: '700',
                    lineHeight: 1.3,
                  }}>
                    {pendingCount}
                  </span>
                )}
                {tab === 'audit' && auditLoaded && auditReport.missingAllergens.length > 0 && (
                  <span style={{
                    background: isActive ? 'var(--kitchen-accent)' : 'rgba(242, 166, 90, 0.2)',
                    color: isActive ? 'var(--kitchen-ink)' : 'var(--kitchen-accent)',
                    borderRadius: '999px',
                    padding: '1px 6px',
                    fontSize: '10px',
                    fontWeight: '700',
                    lineHeight: 1.3,
                  }}>
                    {auditReport.missingAllergens.length}
                  </span>
                )}
              </span>
            </button>
          );
        })}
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

      {/* Data Audit Tab (Read-Only) */}
      {activeTab === 'audit' ? (
        <div className="space-y-4">
          <div className="rounded-[16px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.10] dark:border-white/[0.15] p-4 shadow-[0_6px_18px_rgba(27,26,24,0.07),0_2px_5px_rgba(27,26,24,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_14px_28px_-2px_rgba(0,0,0,0.90),0_4px_10px_rgba(0,0,0,0.72)]">
            <div className="flex items-start gap-2.5">
              <ClipboardCheck className="w-5 h-5 text-[#f2a65a] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="font-display text-[20px] font-extrabold text-[#f7f5f0] leading-tight">
                  Read-only live recipe audit
                </h2>
                <p className="text-[13.5px] text-[#c5c1b8] mt-1 leading-relaxed">
                  Scans Firestore recipes for missing allergen data, exact duplicate tag variants, overlapping categories, and incomplete prep info. No recipe data is renamed, merged, or modified here.
                </p>
              </div>
            </div>
          </div>

          {auditLoading ? (
            <div className="rounded-[16px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] py-12 flex items-center justify-center gap-2 text-[14px] text-[#c5c1b8]">
              <Loader2 className="w-5 h-5 animate-spin text-[#f2a65a]" aria-hidden="true" />
              <span>Scanning live recipes…</span>
            </div>
          ) : auditError ? (
            <div role="alert" className="rounded-[14px] border border-[#f2a65a]/40 bg-[#3f261e]/60 p-4 text-[14px] text-[#f7f5f0]">
              {auditError}
            </div>
          ) : (
            <>
              {/* Summary Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: 'Total recipes', value: auditReport.total, warn: false },
                  { label: 'No allergens', value: auditReport.missingAllergens.length, warn: auditReport.missingAllergens.length > 0 },
                  { label: 'Dup. tag forms', value: auditReport.duplicateTags.length, warn: auditReport.duplicateTags.length > 0 },
                  { label: 'Overlap groups', value: auditReport.overlappingGroups.length, warn: auditReport.overlappingGroups.length > 0 },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] p-3.5 shadow-[0_5px_14px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_22px_-2px_rgba(0,0,0,0.86)]"
                  >
                    <div className={`font-display text-[28px] font-extrabold leading-none tabular-nums ${stat.warn ? 'text-[#f2a65a]' : 'text-[#f7f5f0]'}`}>
                      {stat.value}
                    </div>
                    <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#a9a59d] mt-1.5">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Missing Allergen Info */}
              <section className="rounded-[18px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] p-4 space-y-3 shadow-[0_6px_18px_rgba(27,26,24,0.07)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_12px_26px_-2px_rgba(0,0,0,0.88)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 text-[#f2a65a] shrink-0" aria-hidden="true" />
                    <h3 className="font-display text-[19px] font-extrabold text-[#f7f5f0] leading-none">
                      Missing allergen info
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.10] text-[#f2a65a] tabular-nums">
                    {auditReport.missingAllergens.length}
                  </span>
                </div>
                {auditReport.missingAllergens.length === 0 ? (
                  <p className="text-[13.5px] text-[#c5c1b8]">Every live recipe lists at least one allergen entry.</p>
                ) : (
                  <div className="space-y-2">
                    {auditReport.missingAllergens.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-2 rounded-[12px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.08] dark:border-white/[0.12] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="font-body text-[14.5px] font-semibold text-[#f7f5f0] truncate">
                            {r.name || 'Untitled Recipe'}
                          </div>
                          <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#a9a59d]">
                            {r.station_assignment || 'OTHER'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Link
                            to={`/edit/${r.id}`}
                            className="min-h-[48px] px-3 rounded-[10px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.10] dark:border-white/[0.14] text-[#f2a65a] text-[13px] font-semibold inline-flex items-center gap-1 hover:bg-[#303034]"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </Link>
                          <Link
                            to={`/recipe/${r.id}`}
                            aria-label={`Open ${r.name || 'recipe'}`}
                            className="min-w-[48px] min-h-[48px] rounded-[10px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.10] dark:border-white/[0.14] text-[#f7f5f0] inline-flex items-center justify-center hover:bg-[#303034]"
                          >
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Duplicate & Overlapping Tags */}
              <section className="rounded-[18px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] p-4 space-y-3 shadow-[0_6px_18px_rgba(27,26,24,0.07)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_12px_26px_-2px_rgba(0,0,0,0.88)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Tags className="w-4 h-4 text-[#f2a65a] shrink-0" aria-hidden="true" />
                    <h3 className="font-display text-[19px] font-extrabold text-[#f7f5f0] leading-none">
                      Category & tag review
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-[6px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.10] text-[#a9a59d] tabular-nums">
                    {auditReport.uniqueTagCount} unique
                  </span>
                </div>

                {auditReport.duplicateTags.length === 0 ? (
                  <p className="text-[13.5px] text-[#c5c1b8]">No exact case/spacing duplicate tags found in live Firestore data.</p>
                ) : (
                  <div className="space-y-2">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#f2a65a]">Exact duplicate variants</p>
                    {auditReport.duplicateTags.map((dup) => (
                      <div
                        key={dup.key}
                        className="flex flex-wrap items-center gap-2 rounded-[12px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.08] px-3 py-2.5"
                      >
                        {dup.variants.map((v) => (
                          <span
                            key={v.label}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#242427] border border-white/[0.12] font-mono text-[12px] text-[#f7f5f0]"
                          >
                            <span>{v.label}</span>
                            <span className="text-[#f2a65a]">({v.count})</span>
                          </span>
                        ))}
                      </div>
                    ))}
                  </div>
                )}

                {auditReport.overlappingGroups.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#a9a59d]">Overlapping tag families</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {auditReport.overlappingGroups.map((g) => (
                        <div
                          key={g.label}
                          className="rounded-[12px] bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.08] px-3 py-2.5 space-y-1.5"
                        >
                          <div className="font-body text-[13.5px] font-semibold text-[#f7f5f0]">{g.label}</div>
                          <div className="flex flex-wrap gap-1.5">
                            {g.found.map((item) => (
                              <span
                                key={item.label}
                                className="font-mono text-[11px] px-2 py-0.5 rounded-[6px] bg-[#242427] border border-white/[0.10] text-[#c5c1b8]"
                              >
                                {item.label}: <strong className="text-[#f2a65a]">{item.count}</strong>
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Incomplete Content Checks */}
              {(auditReport.missingSteps.length > 0 || auditReport.missingIngredients.length > 0 || auditReport.recipesWithoutTags.length > 0) && (
                <section className="rounded-[18px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] p-4 space-y-2.5 shadow-[0_6px_18px_rgba(27,26,24,0.07)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_12px_26px_-2px_rgba(0,0,0,0.88)]">
                  <h3 className="font-display text-[19px] font-extrabold text-[#f7f5f0] leading-none">
                    Other data notes
                  </h3>
                  <ul className="space-y-1.5 text-[13.5px] text-[#c5c1b8]">
                    <li>Recipes without method steps: <strong className="text-[#f7f5f0]">{auditReport.missingSteps.length}</strong></li>
                    <li>Recipes without ingredients: <strong className="text-[#f7f5f0]">{auditReport.missingIngredients.length}</strong></li>
                    <li>Recipes without category tags: <strong className="text-[#f7f5f0]">{auditReport.recipesWithoutTags.length}</strong></li>
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      ) : filteredUsers.length === 0 ? (
        <div
          className="bg-[#242427] dark:bg-[#2a2a2f] shadow-[0_6px_16px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.10),0_12px_24px_-2px_rgba(0,0,0,0.82)]"
          style={{
            textAlign: 'center',
            padding: '48px 16px',
            border: '1px dashed var(--border)',
            borderRadius: '16px',
            fontFamily: 'var(--mono)',
            fontSize: '12px',
            color: 'var(--text-2)',
            letterSpacing: '0.08em',
          }}
        >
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
                className="bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.10] dark:border-white/[0.15] rounded-[16px] shadow-[0_6px_18px_rgba(27,26,24,0.07),0_2px_5px_rgba(27,26,24,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_14px_28px_-2px_rgba(0,0,0,0.90),0_4px_10px_rgba(0,0,0,0.74)]"
                style={{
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

