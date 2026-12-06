import React, { useMemo, useState } from 'react';
import { useMockData } from '../../context/MockDataContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Search, X } from 'lucide-react';

const STATUS_FILTERS = [
  { key: 'pending', label: 'Pending' },
  { key: 'verified', label: 'Verified' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' }
];

const formatDate = (value) => {
  if (!value) return '—';
  const d = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
};

const getDriverStatus = (driver) => driver.verificationStatus || 'pending';

const AdminDrivers = () => {
  const { users, isInitializing } = useMockData();
  const { userData: adminUser } = useAuth();

  const [statusFilter, setStatusFilter] = useState('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const filteredDrivers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return users
      .filter((u) => u.role === 'driver')
      .filter((driver) => {
        const status = getDriverStatus(driver);
        if (statusFilter !== 'all' && status !== statusFilter) return false;

        if (q) {
          const haystack = [
            driver.name,
            driver.plateNumber,
            driver.plate,
            driver.phone
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();

          if (!haystack.includes(q)) return false;
        }

        return true;
      });
  }, [users, statusFilter, searchQuery]);

  const handleVerify = async (driver) => {
    setBusyId(driver.id);
    try {
      await updateDoc(doc(db, 'users', driver.id), {
        verificationStatus: 'verified',
        verifiedAt: serverTimestamp(),
        verifiedBy: adminUser?.uid || ''
      });
    } catch (err) {
      console.error('Failed to verify driver:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (driver) => {
    setBusyId(driver.id);
    try {
      await updateDoc(doc(db, 'users', driver.id), {
        verificationStatus: 'pending'
      });
    } catch (err) {
      console.error('Failed to revoke driver verification:', err);
    } finally {
      setBusyId(null);
    }
  };

  const openRejectDialog = (driver) => {
    setRejectTarget(driver);
    setRejectionReason(driver.rejectionReason || '');
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;

    setBusyId(rejectTarget.id);
    try {
      await updateDoc(doc(db, 'users', rejectTarget.id), {
        verificationStatus: 'rejected',
        rejectionReason: rejectionReason.trim()
      });
      setRejectTarget(null);
      setRejectionReason('');
    } catch (err) {
      console.error('Failed to reject driver:', err);
    } finally {
      setBusyId(null);
    }
  };

  const chipStyle = (active) => ({
    padding: '6px 12px',
    minHeight: '32px',
    borderRadius: 'var(--radius-pill)',
    border: active ? '1px solid var(--ink)' : '1px solid var(--surface-pressed)',
    backgroundColor: active ? 'var(--ink)' : 'var(--canvas)',
    color: active ? 'var(--on-dark)' : 'var(--ink)',
    fontSize: '13px',
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap'
  });

  const statusBadgeStyle = (status) => ({
    display: 'inline-block',
    backgroundColor: status === 'verified' ? 'var(--ink)' : 'var(--canvas-soft)',
    color: status === 'verified' ? 'var(--on-dark)' : 'var(--ink)',
    border: status === 'verified' ? '1px solid var(--ink)' : '1px solid var(--surface-pressed)',
    padding: '2px 8px',
    borderRadius: 'var(--radius-pill)',
    fontSize: '11px',
    fontWeight: 600,
    textTransform: 'uppercase',
    whiteSpace: 'nowrap'
  });

  const renderActions = (driver) => {
    const status = getDriverStatus(driver);
    const isBusy = busyId === driver.id;

    return (
      <div className="flex-row items-center gap-sm" style={{ flexWrap: 'wrap' }}>
        {status !== 'verified' && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={isBusy}
            onClick={() => handleVerify(driver)}
            style={{
              minHeight: '34px',
              padding: '6px 12px',
              fontSize: '13px',
              opacity: isBusy ? 0.6 : 1
            }}
          >
            Verify
          </button>
        )}

        {status !== 'rejected' && status !== 'verified' && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={isBusy}
            onClick={() => openRejectDialog(driver)}
            style={{
              minHeight: '34px',
              padding: '6px 12px',
              fontSize: '13px',
              opacity: isBusy ? 0.6 : 1
            }}
          >
            Reject
          </button>
        )}

        {status === 'verified' && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={isBusy}
            onClick={() => handleRevoke(driver)}
            style={{
              minHeight: '34px',
              padding: '6px 12px',
              fontSize: '13px',
              opacity: isBusy ? 0.6 : 1
            }}
          >
            Revoke
          </button>
        )}
      </div>
    );
  };

  if (isInitializing) {
    return (
      <div style={{ padding: 'var(--space-xl)', color: 'var(--ink)' }}>
        <h1 className="text-display-lg" style={{ marginBottom: 'var(--space-lg)' }}>Drivers</h1>
        <div className="flex-col gap-md">
          <div className="skeleton" style={{ height: '48px', borderRadius: 'var(--radius-md)' }} />
          <div className="skeleton" style={{ height: '120px', borderRadius: 'var(--radius-xl)' }} />
          <div className="skeleton" style={{ height: '120px', borderRadius: 'var(--radius-xl)' }} />
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: 'var(--space-xl)', color: 'var(--ink)' }}>
      <style>{`
        .admin-drivers-cards {
          display: flex;
          flex-direction: column;
          gap: var(--space-md);
        }
        .admin-drivers-table-wrap {
          display: none;
        }
        @media (min-width: 768px) {
          .admin-drivers-cards {
            display: none;
          }
          .admin-drivers-table-wrap {
            display: block;
            overflow-x: auto;
            border: 1px solid var(--surface-pressed);
            border-radius: var(--radius-xl);
            background-color: var(--canvas);
          }
        }
        .admin-drivers-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 14px;
        }
        .admin-drivers-table th {
          padding: 12px 14px;
          border-bottom: 1px solid var(--surface-pressed);
          background-color: var(--canvas-soft);
          color: var(--body);
          font-size: 12px;
          font-weight: 600;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .admin-drivers-table td {
          padding: 12px 14px;
          border-bottom: 1px solid var(--surface-pressed);
          color: var(--ink);
          vertical-align: middle;
        }
        .admin-drivers-table tr:hover td {
          background-color: var(--canvas-softer);
        }
      `}</style>

      <div className="flex-row items-center justify-between" style={{ marginBottom: 'var(--space-lg)', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
        <h1 className="text-display-lg">Drivers</h1>
        <span className="text-body-sm" style={{ color: 'var(--body)' }}>
          {filteredDrivers.length} {filteredDrivers.length === 1 ? 'driver' : 'drivers'}
        </span>
      </div>

      {/* Search Box */}
      <div style={{ position: 'relative', marginBottom: 'var(--space-md)' }}>
        <Search
          size={18}
          color="var(--body)"
          style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
        />
        <input
          type="text"
          className="input-field"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by name, plate, or phone..."
          aria-label="Search drivers"
          style={{ paddingLeft: '42px' }}
        />
      </div>

      {/* Filter Chips */}
      <div className="flex-row items-center gap-sm" style={{ marginBottom: 'var(--space-xl)', flexWrap: 'wrap' }}>
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            style={chipStyle(statusFilter === f.key)}
            onClick={() => setStatusFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filteredDrivers.length === 0 ? (
        <p className="text-body-md text-center" style={{ marginTop: 'var(--space-2xl)', color: 'var(--body)' }}>
          No drivers found.
        </p>
      ) : (
        <>
          {/* Mobile Compact Cards (< 768px) */}
          <div className="admin-drivers-cards">
            {filteredDrivers.map((driver) => {
              const status = getDriverStatus(driver);
              return (
                <div
                  key={driver.id}
                  style={{
                    backgroundColor: 'var(--canvas)',
                    border: '1px solid var(--surface-pressed)',
                    borderRadius: 'var(--radius-xl)',
                    padding: 'var(--space-lg)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-xs)'
                  }}
                >
                  <div className="flex-row justify-between items-center gap-sm">
                    <span className="text-body-md-strong" style={{ color: 'var(--ink)' }}>
                      {driver.name || 'Unnamed Driver'}
                    </span>
                    <span style={statusBadgeStyle(status)}>{status}</span>
                  </div>

                  <p className="text-body-sm" style={{ color: 'var(--body)', margin: 0 }}>
                    Phone: {driver.phone || '—'}
                  </p>
                  <p className="text-body-sm" style={{ color: 'var(--body)', margin: 0 }}>
                    Vehicle: {driver.vehicleType || '—'} • Plate: {driver.plateNumber || driver.plate || '—'}
                  </p>
                  <p className="text-body-sm" style={{ color: 'var(--body)', margin: 0 }}>
                    Licence: {driver.licenseNumber || '—'} • Joined: {formatDate(driver.createdAt || driver.joinedAt || driver.date)}
                  </p>

                  {status === 'rejected' && driver.rejectionReason && (
                    <p className="text-body-sm" style={{ color: 'var(--ink)', margin: '4px 0 0' }}>
                      Reason: {driver.rejectionReason}
                    </p>
                  )}

                  <div style={{ marginTop: 'var(--space-sm)' }}>{renderActions(driver)}</div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (>= 768px) */}
          <div className="admin-drivers-table-wrap">
            <table className="admin-drivers-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Vehicle type</th>
                  <th>Plate</th>
                  <th>Licence number</th>
                  <th>Status</th>
                  <th>Joined date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDrivers.map((driver) => {
                  const status = getDriverStatus(driver);
                  return (
                    <tr key={driver.id}>
                      <td className="text-body-sm-strong">{driver.name || 'Unnamed Driver'}</td>
                      <td>{driver.phone || '—'}</td>
                      <td>{driver.vehicleType || '—'}</td>
                      <td>{driver.plateNumber || driver.plate || '—'}</td>
                      <td>{driver.licenseNumber || '—'}</td>
                      <td>
                        <span style={statusBadgeStyle(status)}>{status}</span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {formatDate(driver.createdAt || driver.joinedAt || driver.date)}
                      </td>
                      <td>{renderActions(driver)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Reject Reason Dialog */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reject driver"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.55)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            boxSizing: 'border-box'
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setRejectTarget(null);
          }}
        >
          <form
            onSubmit={handleConfirmReject}
            className="card flex-col gap-md"
            style={{
              width: '100%',
              maxWidth: '380px',
              backgroundColor: 'var(--canvas)',
              position: 'relative',
              padding: 'var(--space-xl)'
            }}
          >
            <button
              type="button"
              aria-label="Close"
              onClick={() => setRejectTarget(null)}
              style={{
                position: 'absolute',
                top: '14px',
                right: '14px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '6px'
              }}
            >
              <X size={20} color="var(--ink)" />
            </button>

            <h2 className="text-display-sm">Reject driver</h2>
            <p className="text-body-sm" style={{ color: 'var(--body)', margin: 0 }}>
              Provide a reason for rejecting {rejectTarget.name || 'this driver'}.
            </p>

            <textarea
              className="input-field"
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter rejection reason..."
              required
              style={{ resize: 'vertical', minHeight: '88px' }}
            />

            <div className="flex-row items-center justify-between gap-sm">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setRejectTarget(null)}
                style={{ flex: 1 }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busyId === rejectTarget.id || !rejectionReason.trim()}
                style={{
                  flex: 1,
                  opacity: busyId === rejectTarget.id || !rejectionReason.trim() ? 0.6 : 1
                }}
              >
                {busyId === rejectTarget.id ? 'Saving...' : 'Reject'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminDrivers;
