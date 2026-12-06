import React, { useMemo, useState } from 'react';
import { useMockData } from '../../context/MockDataContext';
import { Search, Star, ChevronDown, ChevronUp, Download } from 'lucide-react';

const PAGE_SIZE = 20;

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'requested', label: 'Requested' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' }
];

const TYPE_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'ride', label: 'Ride' },
  { key: 'parcel', label: 'Parcel' },
  { key: 'emergency', label: 'Emergency' }
];

const DATE_FILTERS = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 days' },
  { key: 'all', label: 'All' }
];

const formatPlace = (place) => {
  if (!place) return '—';
  return place === 'Current Location' ? 'Pinned location' : place;
};

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const getPaymentStatus = (ride) => {
  if (ride.status === 'completed' || ride.status === 'student_rating') return 'Paid';
  if (ride.status === 'payment_pending') return 'Pending';
  if (ride.status === 'cancelled') return 'Cancelled';
  return 'Unpaid';
};

const formatStatusLabel = (status) => {
  if (!status) return 'UNKNOWN';
  return status.replace(/_/g, ' ').toUpperCase();
};

const AdminRecords = () => {
  const { rides } = useMockData();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedId, setExpandedId] = useState(null);

  const filteredRides = useMemo(() => {
    const now = new Date();
    const todayStr = now.toDateString();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const q = searchQuery.trim().toLowerCase();

    return rides.filter((ride) => {
      if (statusFilter !== 'all' && ride.status !== statusFilter) return false;

      const rideType = (ride.type || 'ride').toLowerCase();
      if (typeFilter !== 'all' && rideType !== typeFilter) return false;

      if (dateFilter !== 'all') {
        const d = ride.date ? new Date(ride.date) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
        if (dateFilter === 'today' && d.toDateString() !== todayStr) return false;
        if (dateFilter === '7d' && now.getTime() - d.getTime() > sevenDaysMs) return false;
      }

      if (q) {
        const haystack = [
          ride.id,
          ride.studentName,
          ride.driverName,
          ride.pickup,
          formatPlace(ride.pickup),
          ride.dropoff,
          formatPlace(ride.dropoff),
          ...(Array.isArray(ride.stops) ? ride.stops.map(formatPlace) : [])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [rides, searchQuery, statusFilter, typeFilter, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRides.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRides = filteredRides.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setCurrentPage(1);
    setExpandedId(null);
  };

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const handleExportCsv = () => {
    if (filteredRides.length === 0) return;

    const escapeCsvCell = (value) => {
      const str = value == null ? '' : String(value);
      if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'Date',
      'Ride ID',
      'Type',
      'Student',
      'Driver',
      'Pickup',
      'Destination',
      'Fare',
      'Status',
      'Student rating',
      'Driver rating'
    ];

    const rows = filteredRides.map((ride) => [
      ride.date || '',
      ride.id || '',
      (ride.type || 'ride').toUpperCase(),
      ride.studentName || '',
      ride.driverName || '',
      ride.pickup ? formatPlace(ride.pickup) : '',
      ride.dropoff ? formatPlace(ride.dropoff) : '',
      ride.price != null ? ride.price : '',
      ride.status || '',
      ride.studentRating != null ? ride.studentRating : '',
      ride.driverRating != null ? ride.driverRating : ''
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map(escapeCsvCell).join(','))
        .join('\r\n');

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const filename = `central-ride-records-${yyyy}-${mm}-${dd}.csv`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderExpandedDetails = (ride) => (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: 'var(--space-md)',
        padding: 'var(--space-md)',
        backgroundColor: 'var(--canvas-soft)',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--surface-pressed)'
      }}
    >
      <div>
        <p className="text-body-sm" style={{ color: 'var(--body)', margin: 0 }}>Stops</p>
        <p className="text-body-sm-strong" style={{ color: 'var(--ink)', margin: '4px 0 0' }}>
          {Array.isArray(ride.stops) && ride.stops.length > 0
            ? ride.stops.map(formatPlace).join(', ')
            : 'None'}
        </p>
      </div>
      <div>
        <p className="text-body-sm" style={{ color: 'var(--body)', margin: 0 }}>Payment status</p>
        <p className="text-body-sm-strong" style={{ color: 'var(--ink)', margin: '4px 0 0' }}>
          {getPaymentStatus(ride)}
        </p>
      </div>
      <div>
        <p className="text-body-sm" style={{ color: 'var(--body)', margin: 0 }}>Ratings</p>
        <p className="text-body-sm-strong" style={{ color: 'var(--ink)', margin: '4px 0 0' }}>
          Driver: {ride.driverRating ? `${ride.driverRating} / 5` : 'Not rated'} • Student:{' '}
          {ride.studentRating ? `${ride.studentRating} / 5` : 'Not rated'}
        </p>
      </div>
    </div>
  );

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

  const neutralBadgeStyle = {
    display: 'inline-block',
    backgroundColor: 'var(--canvas-soft)',
    color: 'var(--ink)',
    border: '1px solid var(--surface-pressed)',
    padding: '2px 8px',
    borderRadius: 'var(--radius-pill)',
    fontSize: '11px',
    fontWeight: 600,
    whiteSpace: 'nowrap'
  };

  return (
    <div style={{ padding: 'var(--space-xl)', color: 'var(--ink)' }}>
      <style>{`
        .admin-records-cards {
          display: flex;
          flex-direction: column;
          gap: var(--space-md);
        }
        .admin-records-table-wrap {
          display: none;
        }
        @media (min-width: 768px) {
          .admin-records-cards {
            display: none;
          }
          .admin-records-table-wrap {
            display: block;
            overflow-x: auto;
            border: 1px solid var(--surface-pressed);
            border-radius: var(--radius-xl);
            background-color: var(--canvas);
          }
        }
        .admin-records-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 14px;
        }
        .admin-records-table th {
          padding: 12px 14px;
          border-bottom: 1px solid var(--surface-pressed);
          background-color: var(--canvas-soft);
          color: var(--body);
          font-size: 12px;
          font-weight: 600;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .admin-records-table td {
          padding: 12px 14px;
          border-bottom: 1px solid var(--surface-pressed);
          color: var(--ink);
          vertical-align: middle;
        }
        .admin-records-row {
          cursor: pointer;
        }
        .admin-records-row:hover {
          background-color: var(--canvas-softer);
        }
      `}</style>

      <div className="flex-row items-center justify-between" style={{ marginBottom: 'var(--space-lg)', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
        <h1 className="text-display-lg">All Records</h1>
        <div className="flex-row items-center gap-md">
          <span className="text-body-sm" style={{ color: 'var(--body)' }}>
            {filteredRides.length} {filteredRides.length === 1 ? 'record' : 'records'}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={filteredRides.length === 0}
            onClick={handleExportCsv}
            style={{
              minHeight: '36px',
              padding: '6px 14px',
              fontSize: '13px',
              opacity: filteredRides.length === 0 ? 0.5 : 1,
              cursor: filteredRides.length === 0 ? 'not-allowed' : 'pointer'
            }}
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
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
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setCurrentPage(1);
            setExpandedId(null);
          }}
          placeholder="Search by ID, student, driver, or place..."
          aria-label="Search records"
          style={{ paddingLeft: '42px' }}
        />
      </div>

      {/* Filter Chips */}
      <div className="flex-col gap-sm" style={{ marginBottom: 'var(--space-xl)' }}>
        <div className="flex-row items-center gap-sm" style={{ flexWrap: 'wrap' }}>
          <span className="text-body-sm" style={{ color: 'var(--body)', minWidth: '48px' }}>Date:</span>
          {DATE_FILTERS.map((f) => (
            <button key={f.key} type="button" style={chipStyle(dateFilter === f.key)} onClick={() => handleFilterChange(setDateFilter)(f.key)}>
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex-row items-center gap-sm" style={{ flexWrap: 'wrap' }}>
          <span className="text-body-sm" style={{ color: 'var(--body)', minWidth: '48px' }}>Status:</span>
          {STATUS_FILTERS.map((f) => (
            <button key={f.key} type="button" style={chipStyle(statusFilter === f.key)} onClick={() => handleFilterChange(setStatusFilter)(f.key)}>
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex-row items-center gap-sm" style={{ flexWrap: 'wrap' }}>
          <span className="text-body-sm" style={{ color: 'var(--body)', minWidth: '48px' }}>Type:</span>
          {TYPE_FILTERS.map((f) => (
            <button key={f.key} type="button" style={chipStyle(typeFilter === f.key)} onClick={() => handleFilterChange(setTypeFilter)(f.key)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {paginatedRides.length === 0 ? (
        <p className="text-body-md text-center" style={{ marginTop: 'var(--space-2xl)', color: 'var(--body)' }}>
          No records found.
        </p>
      ) : (
        <>
          {/* Mobile Compact Cards (< 768px) */}
          <div className="admin-records-cards">
            {paginatedRides.map((ride) => {
              const isExpanded = expandedId === ride.id;
              return (
                <div
                  key={ride.id}
                  onClick={() => toggleExpand(ride.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleExpand(ride.id);
                    }
                  }}
                  style={{
                    backgroundColor: 'var(--canvas)',
                    border: '1px solid var(--surface-pressed)',
                    borderRadius: 'var(--radius-xl)',
                    padding: 'var(--space-lg)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-xs)',
                    cursor: 'pointer'
                  }}
                >
                  <div className="flex-row justify-between items-center gap-sm">
                    <span className="text-body-sm-strong" style={{ color: 'var(--ink)' }}>
                      #{ride.id ? ride.id.slice(-6) : '—'} • {(ride.type || 'ride').toUpperCase()}
                    </span>
                    <span style={neutralBadgeStyle}>{formatStatusLabel(ride.status)}</span>
                  </div>

                  <p className="text-body-sm" style={{ color: 'var(--body)', margin: 0 }}>
                    {formatDateTime(ride.date)}
                  </p>

                  <p className="text-body-sm-strong" style={{ color: 'var(--ink)', margin: '2px 0 0' }}>
                    {formatPlace(ride.pickup)} → {formatPlace(ride.dropoff)}
                  </p>

                  <div className="flex-row justify-between items-center" style={{ marginTop: '4px' }}>
                    <span className="text-body-sm" style={{ color: 'var(--body)' }}>
                      {ride.studentName || '—'} • {ride.driverName || 'Unassigned'}
                    </span>
                    <span className="text-body-sm-strong" style={{ color: 'var(--ink)' }}>
                      {ride.price != null ? `GH₵ ${Number(ride.price).toFixed(2)}` : '—'}
                    </span>
                  </div>

                  <div className="flex-row justify-between items-center" style={{ marginTop: '2px' }}>
                    <span className="flex-row items-center gap-xs text-body-sm" style={{ color: 'var(--body)' }}>
                      <Star size={12} fill={ride.driverRating ? 'var(--ink)' : 'none'} color="var(--ink)" />
                      {ride.driverRating ? ride.driverRating : '—'}
                    </span>
                    <span className="flex-row items-center gap-xs text-body-sm" style={{ color: 'var(--body)' }}>
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </span>
                  </div>

                  {isExpanded && (
                    <div style={{ marginTop: 'var(--space-sm)' }} onClick={(e) => e.stopPropagation()}>
                      {renderExpandedDetails(ride)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table (>= 768px) */}
          <div className="admin-records-table-wrap">
            <table className="admin-records-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Ride ID</th>
                  <th>Type</th>
                  <th>Student</th>
                  <th>Driver</th>
                  <th>Route</th>
                  <th>Fare</th>
                  <th>Status</th>
                  <th>Rating</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRides.map((ride) => {
                  const isExpanded = expandedId === ride.id;
                  return (
                    <React.Fragment key={ride.id}>
                      <tr
                        className="admin-records-row"
                        onClick={() => toggleExpand(ride.id)}
                        aria-expanded={isExpanded}
                      >
                        <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(ride.date)}</td>
                        <td style={{ fontFamily: 'monospace' }}>{ride.id ? ride.id.slice(-6) : '—'}</td>
                        <td>{(ride.type || 'ride').toUpperCase()}</td>
                        <td>{ride.studentName || '—'}</td>
                        <td>{ride.driverName || '—'}</td>
                        <td>
                          {formatPlace(ride.pickup)} → {formatPlace(ride.dropoff)}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {ride.price != null ? `GH₵ ${Number(ride.price).toFixed(2)}` : '—'}
                        </td>
                        <td>
                          <span style={neutralBadgeStyle}>{formatStatusLabel(ride.status)}</span>
                        </td>
                        <td>
                          {ride.driverRating ? (
                            <span className="flex-row items-center gap-xs">
                              <Star size={12} fill="var(--ink)" color="var(--ink)" />
                              {ride.driverRating}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={9} style={{ backgroundColor: 'var(--canvas)', padding: 'var(--space-md)' }}>
                            {renderExpandedDetails(ride)}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div
            className="flex-row items-center justify-between"
            style={{ marginTop: 'var(--space-xl)', gap: 'var(--space-md)' }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              disabled={safePage <= 1}
              onClick={() => {
                setCurrentPage((p) => Math.max(1, p - 1));
                setExpandedId(null);
              }}
              style={{ opacity: safePage <= 1 ? 0.5 : 1, cursor: safePage <= 1 ? 'not-allowed' : 'pointer' }}
            >
              Previous
            </button>
            <span className="text-body-sm" style={{ color: 'var(--body)' }}>
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={safePage >= totalPages}
              onClick={() => {
                setCurrentPage((p) => Math.min(totalPages, p + 1));
                setExpandedId(null);
              }}
              style={{ opacity: safePage >= totalPages ? 0.5 : 1, cursor: safePage >= totalPages ? 'not-allowed' : 'pointer' }}
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminRecords;
