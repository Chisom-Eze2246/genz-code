import { useState, useEffect } from 'react';
import {
  X,
  LogIn,
  LogOut,
  Mail,
  Phone,
  Building2,
  Calendar,
  Trash2,
  MessageSquare,
  ShieldCheck,
  Inbox,
  CreditCard,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  ADMIN_EMAIL,
  BOOKING_STATUSES,
  BookingStatus,
  OperationType,
  handleFirestoreError,
} from '../firebase';
import { LoadingSpinner } from './LoadingSpinner';
import { getPaystackPaymentUrl, getDepositInfo } from '../paystack';

interface BookingRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  business?: string;
  websiteType: string;
  budget?: string;
  message?: string;
  status: BookingStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const STATUS_LABELS: Record<BookingStatus, { label: string; colorClass: string }> = {
  new: { label: 'New Lead', colorClass: 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/30' },
  contacted: { label: 'Contacted', colorClass: 'bg-amber-500/15 text-amber-500 border-amber-500/30' },
  in_progress: { label: 'In Progress', colorClass: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  closed: { label: 'Closed', colorClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' },
};

export const AdminLeadsModal = ({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [leads, setLeads] = useState<BookingRecord[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState<BookingStatus | 'all'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const isAuthorizedAdmin =
    Boolean(user) &&
    user?.emailVerified === true &&
    user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    if (!isOpen || !authReady || !isAuthorizedAdmin) {
      setLeads([]);
      return;
    }

    setLeadsLoading(true);
    const bookingsQuery = query(
      collection(db, 'bookings'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(
      bookingsQuery,
      (snapshot) => {
        const items: BookingRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            email: String(data.email || ''),
            phone: String(data.phone || ''),
            business: data.business ? String(data.business) : undefined,
            websiteType: String(data.websiteType || 'Business Website'),
            budget: data.budget ? String(data.budget) : undefined,
            message: data.message ? String(data.message) : undefined,
            status: BOOKING_STATUSES.includes(data.status) ? data.status : 'new',
            createdAt: data.createdAt || null,
            updatedAt: data.updatedAt || null,
          };
        });
        setLeads(items);
        setLeadsLoading(false);
      },
      (error) => {
        setLeadsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'bookings');
      }
    );

    return () => unsubscribe();
  }, [isOpen, authReady, isAuthorizedAdmin]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Google Sign-In error:', error);
      setAuthError('Sign-in was canceled or blocked. Please allow the popup and try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleStatusChange = async (bookingId: string, nextStatus: BookingStatus) => {
    setUpdatingId(bookingId);
    const docPath = `bookings/${bookingId}`;
    try {
      await updateDoc(doc(db, 'bookings', bookingId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (bookingId: string) => {
    setUpdatingId(bookingId);
    const docPath = `bookings/${bookingId}`;
    try {
      await deleteDoc(doc(db, 'bookings', bookingId));
      setConfirmDeleteId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    } finally {
      setUpdatingId(null);
    }
  };

  const formatTimestamp = (ts?: Timestamp | null) => {
    if (!ts || typeof ts.toDate !== 'function') return 'Just now';
    return ts.toDate().toLocaleString('en-NG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  const formatWhatsAppHref = (phone: string, name: string) => {
    const cleaned = phone.replace(/[^\d+]/g, '');
    const digits = cleaned.startsWith('0')
      ? `234${cleaned.slice(1)}`
      : cleaned.replace('+', '');
    const text = encodeURIComponent(
      `Hello ${name}, thank you for contacting GENZ CODE regarding your website project!`
    );
    return `https://wa.me/${digits}?text=${text}`;
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredLeads =
    filterStatus === 'all'
      ? leads
      : leads.filter((lead) => lead.status === filterStatus);

  return (
    <div
      className="fixed inset-0 z-[100] bg-[var(--modal-backdrop)] backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leads-portal-title"
        className="w-full max-w-5xl max-h-[92vh] sm:max-h-[88vh] bg-[var(--modal-surface)] border border-[var(--border-hairline)] rounded-[24px] shadow-[var(--surface-shadow)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 bg-[var(--bg-elevated)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-tint)] text-[var(--accent)] flex items-center justify-center flex-shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div className="min-w-0">
              <h3 id="leads-portal-title" className="font-semibold text-base sm:text-lg text-[var(--text-primary)] truncate">
                GENZ CODE Leads Portal
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] truncate">
                Real-time client project inquiries saved in Firestore
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-xs sm:text-sm font-medium text-[var(--text-primary)] flex items-center gap-1.5 transition-colors"
              >
                <LogOut size={15} /> <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors"
              aria-label="Close Leads Portal"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!authReady ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <LoadingSpinner size="md" />
              <p className="text-base text-[var(--text-secondary)]">Checking session...</p>
            </div>
          ) : !user ? (
            <div className="py-12 max-w-md mx-auto text-center">
              <div className="w-16 h-16 rounded-2xl bg-[var(--accent-tint)] text-[var(--accent)] flex items-center justify-center mx-auto mb-5">
                <LogIn size={28} />
              </div>
              <h4 className="text-xl font-semibold text-[var(--text-primary)] mb-2">
                Admin Sign-In Required
              </h4>
              <p className="text-base text-[var(--text-secondary)] mb-6 leading-relaxed">
                Sign in with your authorized Google account ({ADMIN_EMAIL}) to view and manage customer project bookings.
              </p>
              {authError && (
                <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-400">
                  {authError}
                </div>
              )}
              <button
                type="button"
                onClick={handleSignIn}
                disabled={authLoading}
                className="min-h-[48px] px-6 py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-medium text-base rounded-full inline-flex items-center gap-2 transition-colors disabled:opacity-60"
              >
                {authLoading ? <LoadingSpinner size="sm" /> : <LogIn size={18} />}
                <span>Sign in with Google</span>
              </button>
            </div>
          ) : !isAuthorizedAdmin ? (
            <div className="py-12 max-w-md mx-auto text-center">
              <h4 className="text-xl font-semibold text-red-500 mb-2">
                Unauthorized Account
              </h4>
              <p className="text-base text-[var(--text-secondary)] mb-6 break-words">
                Signed in as <span className="text-[var(--text-primary)] break-all">{user.email}</span>. Access is restricted to the verified GENZ CODE admin account.
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[44px] px-5 py-2.5 bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] font-medium rounded-full text-base"
              >
                Switch Account
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setFilterStatus('all')}
                    className={`min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-medium border transition-colors ${
                      filterStatus === 'all'
                        ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                        : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    All ({leads.length})
                  </button>
                  {BOOKING_STATUSES.map((status) => {
                    const count = leads.filter((l) => l.status === status).length;
                    return (
                      <button
                        type="button"
                        key={status}
                        onClick={() => setFilterStatus(status)}
                        className={`min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-medium border transition-colors ${
                          filterStatus === status
                            ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                            : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {STATUS_LABELS[status].label} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {leadsLoading ? (
                <div className="py-12 flex justify-center">
                  <LoadingSpinner size="md" />
                </div>
              ) : filteredLeads.length === 0 ? (
                <div className="py-16 px-4 text-center surface-card">
                  <Inbox size={36} className="text-[var(--text-tertiary)] mx-auto mb-3" />
                  <p className="text-base text-[var(--text-primary)] font-semibold mb-1">No project inquiries yet</p>
                  <p className="text-sm sm:text-base text-[var(--text-secondary)]">
                    Submitted bookings from your website will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredLeads.map((lead) => (
                    <div
                      key={lead.id}
                      className="p-4 sm:p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base font-semibold text-[var(--text-primary)] break-words">{lead.name}</h4>
                            <span
                              className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                                STATUS_LABELS[lead.status].colorClass
                              }`}
                            >
                              {STATUS_LABELS[lead.status].label}
                            </span>
                            <span className="text-xs font-medium text-[var(--text-secondary)] bg-[var(--bg-surface-2)] px-2.5 py-0.5 rounded-full">
                              {lead.websiteType}
                            </span>
                            {lead.budget && (
                              <span className="text-xs font-semibold tabular-nums text-emerald-500 bg-emerald-500/10 px-2.5 py-0.5 rounded-full">
                                {lead.budget}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--text-secondary)] mt-2.5">
                            <span className="inline-flex items-center gap-1.5 break-all">
                              <Mail size={14} className="text-[var(--accent)] flex-shrink-0" /> {lead.email}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Phone size={14} className="text-emerald-500 flex-shrink-0" /> {lead.phone}
                            </span>
                            {lead.business && (
                              <span className="inline-flex items-center gap-1.5 break-words">
                                <Building2 size={14} className="flex-shrink-0" /> {lead.business}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar size={14} className="flex-shrink-0" /> {formatTimestamp(lead.createdAt)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                          <select
                            aria-label={`Status for ${lead.name}`}
                            value={lead.status}
                            disabled={updatingId === lead.id}
                            onChange={(e) =>
                              handleStatusChange(lead.id, e.target.value as BookingStatus)
                            }
                            className="min-h-[44px] bg-[var(--input-bg)] border border-[var(--border-hairline)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          >
                            {BOOKING_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABELS[s].label}
                              </option>
                            ))}
                          </select>

                          {confirmDeleteId === lead.id ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDelete(lead.id)}
                                disabled={updatingId === lead.id}
                                className="min-h-[44px] px-3.5 py-2 rounded-full bg-red-500 hover:bg-red-600 text-white text-xs sm:text-sm font-medium"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[44px] px-3 py-2 rounded-full bg-[var(--bg-surface-2)] text-[var(--text-secondary)] text-xs sm:text-sm"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(lead.id)}
                              className="w-11 h-11 rounded-full bg-[var(--bg-surface-2)] hover:bg-red-500/15 text-[var(--text-secondary)] hover:text-red-500 flex items-center justify-center transition-colors"
                              aria-label={`Delete lead ${lead.name}`}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>

                      {lead.message && (
                        <div className="p-3.5 sm:p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm sm:text-base text-[var(--text-secondary)] whitespace-pre-line leading-relaxed break-words">
                          {lead.message}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2.5 pt-1">
                        <a
                          href={formatWhatsAppHref(lead.phone, lead.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-4 py-2 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-500 text-sm font-medium inline-flex items-center gap-2 transition-colors"
                        >
                          <MessageSquare size={15} /> Reply on WhatsApp
                        </a>
                        <a
                          href={`mailto:${lead.email}?subject=${encodeURIComponent(
                            `Re: Your ${lead.websiteType} Project with GENZ CODE`
                          )}`}
                          className="min-h-[44px] px-4 py-2 rounded-full bg-[var(--accent-tint)] hover:opacity-90 border border-[var(--accent)]/30 text-[var(--accent)] text-sm font-medium inline-flex items-center gap-2 transition-opacity"
                        >
                          <Mail size={15} /> Reply via Email
                        </a>
                        {(() => {
                          const paystackUrl = getPaystackPaymentUrl(lead.websiteType, lead.email);
                          if (!paystackUrl) return null;
                          const deposit = getDepositInfo(lead.websiteType);
                          const cleaned = lead.phone.replace(/[^\d+]/g, '');
                          const digits = cleaned.startsWith('0')
                            ? `234${cleaned.slice(1)}`
                            : cleaned.replace('+', '');
                          const payMsg = encodeURIComponent(
                            `Hello ${lead.name}, here is your secure Paystack checkout link for the ${deposit.label} (${deposit.depositAmount}) to kick off your ${lead.websiteType} with GENZ CODE:\n\n${paystackUrl}`
                          );
                          return (
                            <a
                              href={`https://wa.me/${digits}?text=${payMsg}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] px-4 py-2 rounded-full bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-sm font-medium inline-flex items-center gap-2 transition-colors"
                            >
                              <CreditCard size={15} /> Send Paystack Link
                            </a>
                          );
                        })()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
