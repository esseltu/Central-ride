import React, { useState } from 'react';
import { useMockData } from '../../context/MockDataContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import {
  Activity,
  Users,
  Calendar,
  CheckCircle,
  XCircle,
  Banknote,
  AlertCircle,
  Star,
  MapPin,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// AdminDashboard component: Displays platform stats, unresolved/resolved SOS alerts, and user rating categories.
const AdminDashboard = () => {
  const { rides, alerts, users } = useMockData();
  const { userData: currentUser } = useAuth();
  const navigate = useNavigate();

  const [showRatingModal, setShowRatingModal] = useState(false);
  const [showResolved, setShowResolved] = useState(false);
  const [resolvingId, setResolvingId] = useState(null);

  const todayStr = new Date().toDateString();
  const isToday = (iso) => {
    if (!iso) return false;
    const d = new Date(iso);
    return !Number.isNaN(d.getTime()) && d.toDateString() === todayStr;
  };

  const activeRidesCount = rides.filter(
    r => r.status !== 'completed' && r.status !== 'cancelled'
  ).length;

  const twoMinutesAgo = Date.now() - 2 * 60 * 1000;
  const onlineDriversCount = users.filter(
    u =>
      u.role === 'driver' &&
      u.verificationStatus === 'verified' &&
      typeof u.lastSeen === 'number' &&
      u.lastSeen >= twoMinutesAgo
  ).length;

  const ridesToday = rides.filter(r => isToday(r.date));
  const ridesTodayCount = ridesToday.length;
  const completedToday = ridesToday.filter(r => r.status === 'completed');
  const completedTodayCount = completedToday.length;
  const cancelledTodayCount = ridesToday.filter(r => r.status === 'cancelled').length;
  const revenueToday = completedToday.reduce((sum, r) => sum + (Number(r.price) || 0), 0);

  const sortedAlerts = [...alerts].sort((a, b) => {
    const timeA = new Date(a.time || 0).getTime();
    const timeB = new Date(b.time || 0).getTime();
    return timeB - timeA;
  });

  const unresolvedAlerts = sortedAlerts.filter(a => a.resolved !== true);
  const resolvedAlerts = sortedAlerts.filter(a => a.resolved === true);

  const handleResolveAlert = async (alertId) => {
    setResolvingId(alertId);
    try {
      await updateDoc(doc(db, 'alerts', alertId), {
        resolved: true,
        resolvedAt: serverTimestamp(),
        resolvedBy: currentUser?.name || currentUser?.email || currentUser?.uid || 'admin'
      });
    } catch (err) {
      console.error('Failed to resolve alert:', err);
    } finally {
      setResolvingId(null);
    }
  };

  const formatDateTime = (value) => {
    if (!value) return 'Unknown time';
    const d = value?.toDate ? value.toDate() : new Date(value);
    if (Number.isNaN(d.getTime())) return 'Unknown time';
    return d.toLocaleString();
  };

  const statCards = [
    { label: 'Active rides', value: activeRidesCount, icon: Activity },
    { label: 'Online drivers', value: onlineDriversCount, icon: Users },
    { label: 'Rides today', value: ridesTodayCount, icon: Calendar },
    { label: 'Completed today', value: completedTodayCount, icon: CheckCircle },
    { label: 'Cancelled today', value: cancelledTodayCount, icon: XCircle },
    { label: 'Revenue today', value: `GH₵ ${revenueToday.toFixed(2)}`, icon: Banknote },
    { label: 'Open SOS', value: unresolvedAlerts.length, icon: AlertCircle },
    {
      label: 'Ratings',
      value: 'View',
      icon: Star,
      onClick: () => setShowRatingModal(true)
    }
  ];

  return (
    <div style={{ padding: 'var(--space-xl)', color: 'var(--ink)' }}>
      <style>{`
        .admin-stat-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--space-md);
          margin-bottom: var(--space-2xl);
        }
        @media (min-width: 900px) {
          .admin-stat-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }
      `}</style>

      <h1 className="text-display-lg" style={{ marginBottom: 'var(--space-xl)' }}>
        Admin Dashboard
      </h1>

      {/* 8-card stat grid: 2 columns on mobile, 4 columns at >= 900px */}
      <div className="admin-stat-grid">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          const isInteractive = typeof stat.onClick === 'function';
          return (
            <div
              key={stat.label}
              className="card flex-col gap-sm"
              onClick={stat.onClick}
              role={isInteractive ? 'button' : undefined}
              tabIndex={isInteractive ? 0 : undefined}
              onKeyDown={
                isInteractive
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        stat.onClick();
                      }
                    }
                  : undefined
              }
              style={{
                padding: 'var(--space-lg)',
                border: '1px solid var(--surface-pressed)',
                backgroundColor: 'var(--canvas)',
                color: 'var(--ink)',
                cursor: isInteractive ? 'pointer' : 'default'
              }}
            >
              <div className="flex-row items-center justify-between">
                <span className="text-body-sm" style={{ color: 'var(--body)' }}>
                  {stat.label}
                </span>
                <div
                  className="btn-icon flex-col justify-center items-center"
                  style={{ width: '36px', height: '36px', backgroundColor: 'var(--canvas-soft)', color: 'var(--ink)' }}
                >
                  <Icon size={18} color="var(--ink)" />
                </div>
              </div>
              <p className="text-display-md" style={{ color: 'var(--ink)' }}>
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* SOS Panel (red accent reserved exclusively for the SOS panel) */}
      <section
        aria-label="Open SOS Alerts"
        style={{
          border: unresolvedAlerts.length > 0 ? '1px solid var(--status-sos)' : '1px solid var(--surface-pressed)',
          borderRadius: 'var(--radius-xl)',
          padding: 'var(--space-xl)',
          backgroundColor: 'var(--canvas)',
          marginBottom: 'var(--space-xl)'
        }}
      >
        <div className="flex-row items-center justify-between" style={{ marginBottom: 'var(--space-md)' }}>
          <div className="flex-row items-center gap-sm">
            <AlertCircle size={20} color={unresolvedAlerts.length > 0 ? 'var(--status-sos)' : 'var(--ink)'} />
            <h2
              className="text-display-sm"
              style={{ color: unresolvedAlerts.length > 0 ? 'var(--status-sos)' : 'var(--ink)' }}
            >
              Open SOS ({unresolvedAlerts.length})
            </h2>
          </div>
        </div>

        {unresolvedAlerts.length === 0 ? (
          <p className="text-body-sm" style={{ color: 'var(--body)', margin: 0 }}>
            No unresolved SOS alerts.
          </p>
        ) : (
          <div className="flex-col gap-md">
            {unresolvedAlerts.map((alertItem) => {
              const hasCoords = alertItem.lat != null && alertItem.lng != null;
              return (
                <div
                  key={alertItem.id}
                  style={{
                    border: '1px solid var(--status-sos)',
                    borderRadius: 'var(--radius-lg)',
                    padding: 'var(--space-lg)',
                    backgroundColor: 'var(--canvas-soft)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-sm)'
                  }}
                >
                  <div className="flex-row items-center justify-between gap-sm" style={{ flexWrap: 'wrap' }}>
                    <p className="text-body-md-strong" style={{ color: 'var(--status-sos)', margin: 0 }}>
                      {alertItem.userName || 'Unknown Student'}
                    </p>
                    <span className="text-body-sm" style={{ color: 'var(--body)' }}>
                      {formatDateTime(alertItem.time)}
                    </span>
                  </div>

                  {alertItem.location && (
                    <p className="text-body-sm" style={{ color: 'var(--ink)', margin: 0 }}>
                      {alertItem.location}
                    </p>
                  )}

                  <div className="flex-row items-center gap-sm" style={{ flexWrap: 'wrap', marginTop: 'var(--space-xs)' }}>
                    <button
                      type="button"
                      className="btn"
                      disabled={resolvingId === alertItem.id}
                      onClick={() => handleResolveAlert(alertItem.id)}
                      style={{
                        backgroundColor: 'var(--status-sos)',
                        color: 'var(--on-dark)',
                        padding: 'var(--space-sm) var(--space-lg)',
                        minHeight: '40px',
                        fontSize: '14px',
                        fontWeight: 500,
                        opacity: resolvingId === alertItem.id ? 0.6 : 1
                      }}
                    >
                      {resolvingId === alertItem.id ? 'Resolving...' : 'Resolve'}
                    </button>

                    {hasCoords && (
                      <a
                        href={`https://www.google.com/maps?q=${alertItem.lat},${alertItem.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary"
                        style={{
                          padding: 'var(--space-sm) var(--space-lg)',
                          minHeight: '40px',
                          fontSize: '14px',
                          textDecoration: 'none',
                          borderColor: 'var(--status-sos)',
                          color: 'var(--status-sos)'
                        }}
                      >
                        <MapPin size={16} />
                        Open location
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Collapsed Resolved Alerts List */}
      <section
        style={{
          border: '1px solid var(--surface-pressed)',
          borderRadius: 'var(--radius-xl)',
          backgroundColor: 'var(--canvas)',
          overflow: 'hidden'
        }}
      >
        <button
          type="button"
          aria-expanded={showResolved}
          onClick={() => setShowResolved((prev) => !prev)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 'var(--space-lg) var(--space-xl)',
            backgroundColor: 'var(--canvas)',
            color: 'var(--ink)',
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'var(--font-text)',
            fontSize: '16px',
            fontWeight: 600
          }}
        >
          <span>Resolved ({resolvedAlerts.length})</span>
          {showResolved ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </button>

        {showResolved && (
          <div
            className="flex-col gap-sm"
            style={{
              padding: '0 var(--space-xl) var(--space-xl)',
              borderTop: '1px solid var(--surface-pressed)'
            }}
          >
            {resolvedAlerts.length === 0 ? (
              <p className="text-body-sm" style={{ color: 'var(--body)', marginTop: 'var(--space-md)' }}>
                No resolved alerts.
              </p>
            ) : (
              resolvedAlerts.map((alertItem) => (
                <div
                  key={alertItem.id}
                  style={{
                    marginTop: 'var(--space-md)',
                    padding: 'var(--space-md)',
                    borderRadius: 'var(--radius-lg)',
                    backgroundColor: 'var(--canvas-soft)',
                    border: '1px solid var(--surface-pressed)'
                  }}
                >
                  <div className="flex-row items-center justify-between gap-sm" style={{ flexWrap: 'wrap' }}>
                    <p className="text-body-md-strong" style={{ color: 'var(--ink)', margin: 0 }}>
                      {alertItem.userName || 'Unknown Student'}
                    </p>
                    <span className="text-body-sm" style={{ color: 'var(--body)' }}>
                      {formatDateTime(alertItem.time)}
                    </span>
                  </div>
                  {alertItem.resolvedBy && (
                    <p className="text-body-sm" style={{ color: 'var(--body)', margin: '4px 0 0' }}>
                      Resolved by {alertItem.resolvedBy}
                      {alertItem.resolvedAt ? ` • ${formatDateTime(alertItem.resolvedAt)}` : ''}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Ratings Role Selector Modal */}
      {showRatingModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.6)',
            zIndex: 9999,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '24px',
            boxSizing: 'border-box'
          }}
        >
          <div
            className="card flex-col gap-md"
            style={{
              width: '100%',
              maxWidth: '360px',
              backgroundColor: 'var(--canvas)',
              position: 'relative',
              padding: 'var(--space-2xl) var(--space-xl)'
            }}
          >
            <button
              type="button"
              onClick={() => setShowRatingModal(false)}
              aria-label="Close"
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '8px'
              }}
            >
              <X size={24} color="var(--ink)" />
            </button>
            <h2 className="text-display-md text-center" style={{ marginBottom: 'var(--space-md)' }}>
              View Ratings
            </h2>

            <button
              type="button"
              className="btn w-full"
              style={{
                minHeight: '44px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--canvas-soft)',
                color: 'var(--ink)',
                border: 'none',
                cursor: 'pointer'
              }}
              onClick={() => {
                setShowRatingModal(false);
                navigate('/admin/ratings/student');
              }}
            >
              Students
            </button>
            <button
              type="button"
              className="btn w-full"
              style={{
                minHeight: '44px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--canvas-soft)',
                color: 'var(--ink)',
                border: 'none',
                cursor: 'pointer'
              }}
              onClick={() => {
                setShowRatingModal(false);
                navigate('/admin/ratings/driver');
              }}
            >
              Drivers (Car)
            </button>
            <button
              type="button"
              className="btn w-full"
              style={{
                minHeight: '44px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--canvas-soft)',
                color: 'var(--ink)',
                border: 'none',
                cursor: 'pointer'
              }}
              onClick={() => {
                setShowRatingModal(false);
                navigate('/admin/ratings/rider');
              }}
            >
              Riders (Motor)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
