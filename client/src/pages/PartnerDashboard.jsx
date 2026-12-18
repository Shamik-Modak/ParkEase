import { useState, useEffect, useCallback } from 'react';
import { Plus, Minus, QrCode, Download, Printer, X, PauseCircle, PlayCircle, Clock, RefreshCw } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { formatTimeAgo } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';

const PartnerDashboard = () => {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [summary, setSummary] = useState({
    locationCount: 0,
    totalCapacity: 0,
    occupiedSpaces: 0,
    availableSpaces: 0,
    utilizationPercent: 0,
  });
  const [locations, setLocations] = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // QR modal
  const [qrModal, setQrModal] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadData = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/parkings/partner/mine');
      setSummary(data.summary);
      setLocations(data.data || []);
      setRecentSessions(data.recentSessions || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!socket) return;
    const onParkingChange = () => loadData();
    socket.on('parking:updated', onParkingChange);
    socket.on('session:updated', onParkingChange);
    return () => {
      socket.off('parking:updated', onParkingChange);
      socket.off('session:updated', onParkingChange);
    };
  }, [socket, loadData]);

  const adjustAvailability = async (parkingId, payload) => {
    setBusyId(parkingId);
    setError('');
    try {
      const { data } = await api.patch(`/parkings/${parkingId}/availability`, payload);
      showToast(data.message || 'Updated!');
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const openQrModal = async (parking) => {
    setQrLoading(true);
    setQrModal({ name: parking.name, area: parking.area, loading: true });
    try {
      const { data } = await api.get(`/qr/generate/${parking._id}`);
      setQrModal({ ...data.data, loading: false });
    } catch (err) {
      setError(getErrorMessage(err));
      setQrModal(null);
    } finally {
      setQrLoading(false);
    }
  };

  const downloadQr = () => {
    if (!qrModal?.qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrModal.qrDataUrl;
    link.download = `ParkEase-${qrModal.qrToken}.png`;
    link.click();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">Parking Partner Dashboard</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Welcome, <strong>{user?.name}</strong>. Use the large buttons below to update live parking counts.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-slate-50 self-start"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-900">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Overview cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Capacity</p>
          <p className="mt-1 text-3xl font-extrabold text-navy-900">{summary.totalCapacity}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Occupied Spaces</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-800">{summary.occupiedSpaces}</p>
        </div>
        <div className="rounded-2xl bg-white border border-emerald-200 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-emerald-700">Available Spaces</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-700">{summary.availableSpaces}</p>
        </div>
        <div className="rounded-2xl bg-navy-900 text-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-300">Current Utilization</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-400">{summary.utilizationPercent}%</p>
        </div>
      </div>

      {/* Assigned parking locations */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-navy-900">Your Assigned Locations ({locations.length})</h2>
        {loading ? (
          <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        ) : locations.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-slate-600">
            No parking locations are assigned to your account yet. Contact the municipal administrator.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {locations.map((loc) => {
              const isPaused = loc.status === 'temporarily-unavailable';
              const isBusy = busyId === loc._id;
              return (
                <div key={loc._id} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap gap-2 mb-1">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{loc.area}</span>
                        <StatusBadge status={loc.verificationStatus} />
                      </div>
                      <h3 className="text-lg font-bold text-navy-900">{loc.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{loc.address}</p>
                    </div>
                    <StatusBadge status={loc.availabilityStatus} />
                  </div>

                  {/* Utilization bar */}
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>Occupied: {loc.occupiedSpaces} / {loc.totalCapacity}</span>
                      <span className="text-emerald-700">Available: {loc.availableSpaces}</span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          loc.utilizationPercent >= 95
                            ? 'bg-red-600'
                            : loc.utilizationPercent >= 75
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(100, loc.utilizationPercent)}%` }}
                      />
                    </div>
                  </div>

                  {/* Big touch-friendly buttons */}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={isBusy || loc.occupiedSpaces <= 0}
                      onClick={() => adjustAvailability(loc._id, { action: 'decrement' })}
                      className="h-14 rounded-xl bg-emerald-600 text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      <Minus className="h-6 w-6" />
                      1 Vehicle Left
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || loc.availableSpaces <= 0}
                      onClick={() => adjustAvailability(loc._id, { action: 'increment' })}
                      className="h-14 rounded-xl bg-navy-900 text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:bg-navy-800 disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      <Plus className="h-6 w-6" />
                      1 Vehicle Parked
                    </button>
                  </div>

                  {/* Quick set & controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => adjustAvailability(loc._id, { occupiedSpaces: 0, status: 'active' })}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Mark Empty
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          adjustAvailability(loc._id, {
                            status: isPaused ? 'active' : 'temporarily-unavailable',
                            availabilityKnown: isPaused,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          isPaused
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-900 border border-amber-200'
                        }`}
                      >
                        {isPaused ? <PlayCircle className="h-3.5 w-3.5" /> : <PauseCircle className="h-3.5 w-3.5" />}
                        {isPaused ? 'Re-open Location' : 'Pause / Unavailable'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => openQrModal(loc)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-navy-50 border border-navy-200 px-3 py-1.5 text-xs font-bold text-navy-900 hover:bg-navy-100"
                    >
                      <QrCode className="h-4 w-4" />
                      QR Code
                    </button>
                  </div>

                  <p className="text-xs text-slate-400 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> Updated {formatTimeAgo(loc.lastUpdated)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Parking Activity */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
        <h2 className="text-lg font-bold text-navy-900 mb-4">Recent Parking Activity</h2>
        {recentSessions.length === 0 ? (
          <p className="text-sm text-slate-500">No recent parking check-ins recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Location</th>
                  <th className="py-2.5 pr-4">Vehicle</th>
                  <th className="py-2.5 pr-4">Method</th>
                  <th className="py-2.5 pr-4">Entry</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentSessions.map((s) => (
                  <tr key={s._id}>
                    <td className="py-3 pr-4 font-semibold text-navy-900">{s.parkingId?.name || '—'}</td>
                    <td className="py-3 pr-4 text-slate-700">
                      {s.vehicleType} {s.vehicleNumber ? `(${s.vehicleNumber})` : ''}
                    </td>
                    <td className="py-3 pr-4 uppercase text-xs font-bold text-slate-600">{s.checkInMethod}</td>
                    <td className="py-3 pr-4 text-slate-600">
                      {new Date(s.entryTime).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          s.status === 'active'
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* QR Code View / Download / Print Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setQrModal(null)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 no-print"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="qr-print-area text-center">
              <p className="text-sm font-extrabold text-navy-900 uppercase tracking-wider">
                Park<span className="text-emerald-600">Ease</span> Parking Board
              </p>
              <h3 className="text-xl font-extrabold text-navy-900 mt-1">{qrModal.name}</h3>
              <p className="text-xs text-slate-500">{qrModal.area}</p>

              <div className="my-5 flex items-center justify-center">
                {qrLoading || qrModal.loading ? (
                  <div className="h-60 w-60 rounded-xl bg-slate-100 animate-pulse" />
                ) : (
                  <img
                    src={qrModal.qrDataUrl}
                    alt={`QR Code for ${qrModal.name}`}
                    className="h-60 w-60 rounded-xl border-2 border-navy-900 p-2 bg-white"
                  />
                )}
              </div>

              {!qrModal.loading && (
                <>
                  <p className="font-mono text-base font-extrabold text-navy-900">{qrModal.qrToken}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Scan to check in when parking and check out when leaving.
                  </p>
                </>
              )}
            </div>

            {!qrModal.loading && (
              <div className="mt-5 grid grid-cols-2 gap-3 no-print">
                <button
                  type="button"
                  onClick={downloadQr}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-800"
                >
                  <Download className="h-4 w-4" /> Download
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-navy-900 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" /> Print Board
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PartnerDashboard;
