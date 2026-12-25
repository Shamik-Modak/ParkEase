import { useState, useEffect, useCallback } from 'react';
import {
  MapPin,
  Users,
  AlertTriangle,
  BarChart3,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  CheckCircle2,
  Building2,
  QrCode,
  Download,
  Printer,
  Accessibility,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { useSocket } from '../context/SocketContext';
import StatusBadge from '../components/StatusBadge';
import ParkingMap from '../components/ParkingMap';
import AdminDropOffPanel from '../components/AdminDropOffPanel';

const emptyForm = {
  name: '',
  address: '',
  area: 'Sitabuldi',
  zoneType: 'side-lane',
  description: '',
  latitude: '21.1435',
  longitude: '79.0820',
  totalCapacity: '20',
  occupiedSpaces: '0',
  allowedVehicleTypes: ['two-wheeler', 'car'],
  isFree: true,
  hourlyRate: '0',
  partnerId: '',
  status: 'active',
  verificationStatus: 'approved',
  isDemoData: true,
  wheelchairAccessible: false,
  stepFreeAccess: false,
  accessibilityFacilitiesText: '',
};

const AdminDashboard = () => {
  const { socket } = useSocket();
  const [activeTab, setActiveTab] = useState('locations');

  const [overview, setOverview] = useState(null);
  const [locations, setLocations] = useState([]);
  const [partners, setPartners] = useState([]);
  const [reports, setReports] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Location modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // QR modal
  const [qrModal, setQrModal] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);

  const openQrModal = async (loc) => {
    setQrLoading(true);
    setQrModal({ name: loc.name, area: loc.area, loading: true });
    try {
      const { data } = await api.get(`/qr/generate/${loc._id}`);
      setQrModal({ ...data.data, loading: false });
    } catch (err) {
      setError(getErrorMessage(err));
      setQrModal(null);
    } finally {
      setQrLoading(false);
    }
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [ovRes, locRes, partRes, repRes, anRes] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/locations'),
        api.get('/admin/partners'),
        api.get('/reports'),
        api.get('/admin/analytics'),
      ]);
      setOverview(ovRes.data.data);
      setLocations(locRes.data.data || []);
      setPartners(partRes.data.data || []);
      setReports(repRes.data.data || []);
      setAnalytics(anRes.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadAll();
    socket.on('parking:updated', refresh);
    socket.on('parking:created', refresh);
    socket.on('parking:deleted', refresh);
    socket.on('report:created', refresh);
    socket.on('report:updated', refresh);
    return () => {
      socket.off('parking:updated', refresh);
      socket.off('parking:created', refresh);
      socket.off('parking:deleted', refresh);
      socket.off('report:created', refresh);
      socket.off('report:updated', refresh);
    };
  }, [socket, loadAll]);

  const openAddModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (loc) => {
    setEditingId(loc._id);
    setForm({
      name: loc.name,
      address: loc.address,
      area: loc.area,
      zoneType: loc.zoneType || 'side-lane',
      description: loc.description || '',
      latitude: String(loc.latitude),
      longitude: String(loc.longitude),
      totalCapacity: String(loc.totalCapacity),
      occupiedSpaces: String(loc.occupiedSpaces),
      allowedVehicleTypes: loc.allowedVehicleTypes || ['two-wheeler', 'car'],
      isFree: loc.parkingCharges?.isFree ?? true,
      hourlyRate: String(loc.parkingCharges?.hourlyRate || 0),
      partnerId: loc.partnerId?._id || '',
      status: loc.status,
      verificationStatus: loc.verificationStatus,
      isDemoData: loc.isDemoData ?? false,
      wheelchairAccessible: Boolean(loc.wheelchairAccessible),
      stepFreeAccess: Boolean(loc.stepFreeAccess),
      accessibilityFacilitiesText: (loc.accessibilityFacilities || []).join(', '),
    });
    setShowModal(true);
  };

  const handleVehicleToggle = (v) => {
    setForm((prev) => {
      const exists = prev.allowedVehicleTypes.includes(v);
      const next = exists
        ? prev.allowedVehicleTypes.filter((x) => x !== v)
        : [...prev.allowedVehicleTypes, v];
      return { ...prev, allowedVehicleTypes: next.length ? next : [v] };
    });
  };

  const handleSaveLocation = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name,
        address: form.address,
        area: form.area,
        zoneType: form.zoneType,
        description: form.description,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        totalCapacity: Number(form.totalCapacity),
        occupiedSpaces: Number(form.occupiedSpaces),
        allowedVehicleTypes: form.allowedVehicleTypes,
        parkingCharges: {
          isFree: form.isFree,
          hourlyRate: form.isFree ? 0 : Number(form.hourlyRate || 0),
          note: form.isFree ? 'Free parking' : `₹${form.hourlyRate}/hr`,
        },
        partnerId: form.partnerId || null,
        status: form.status,
        verificationStatus: form.verificationStatus,
        isDemoData: form.isDemoData,
        wheelchairAccessible: form.wheelchairAccessible,
        stepFreeAccess: form.stepFreeAccess,
        accessibilityFacilities: (form.accessibilityFacilitiesText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editingId) {
        await api.put(`/parkings/${editingId}`, payload);
        showToast('Parking location updated.');
      } else {
        await api.post('/parkings', payload);
        showToast('New parking location added.');
      }
      setShowModal(false);
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const quickUpdateLocation = async (id, patch, msg) => {
    try {
      await api.put(`/parkings/${id}`, patch);
      showToast(msg);
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDeleteLocation = async (id, name) => {
    if (!window.confirm(`Remove "${name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/parkings/${id}`);
      showToast('Parking location deleted.');
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleReportStatus = async (reportId, status) => {
    try {
      await api.patch(`/reports/${reportId}/status`, { status });
      showToast(`Report marked as ${status}.`);
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const approvedLocations = locations.filter((l) => l.verificationStatus === 'approved' && l.status !== 'inactive');

  const tabs = [
    { id: 'locations', label: 'Parking Locations', icon: MapPin },
    { id: 'dropoffs', label: 'Drop-off Points', icon: Accessibility },
    { id: 'reports', label: `Reports (${overview?.pendingReports || 0})`, icon: AlertTriangle },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'map', label: 'Map View', icon: MapPin },
    { id: 'partners', label: 'Partners', icon: Users },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">Municipal Admin Dashboard</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Monitor approved Nagpur parking zones, verify proposals, manage reports, and review utilization analytics.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 self-start"
        >
          <Plus className="h-4 w-4" /> Add Parking Location
        </button>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      {/* Overview KPIs */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Total Locations</p>
            <p className="text-2xl font-extrabold text-navy-900 mt-1">{overview.totalLocations}</p>
            <p className="text-[11px] text-amber-700 font-medium">{overview.pendingLocations} pending</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Total Capacity</p>
            <p className="text-2xl font-extrabold text-navy-900 mt-1">{overview.totalCapacity}</p>
          </div>
          <div className="rounded-2xl bg-white border border-emerald-200 p-4 shadow-sm">
            <p className="text-xs font-semibold text-emerald-700">Available Spaces</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">{overview.availableSpaces}</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Occupied Spaces</p>
            <p className="text-2xl font-extrabold text-slate-800 mt-1">{overview.occupiedSpaces}</p>
            <p className="text-[11px] text-slate-500 font-medium">{overview.utilizationPercent}% used</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Parking Partners</p>
            <p className="text-2xl font-extrabold text-navy-900 mt-1">{overview.registeredPartners}</p>
          </div>
          <div className="rounded-2xl bg-white border border-amber-200 p-4 shadow-sm">
            <p className="text-xs font-semibold text-amber-800">Pending Reports</p>
            <p className="text-2xl font-extrabold text-amber-700 mt-1">{overview.pendingReports}</p>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto gap-2 pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <>
          {/* TAB 1: LOCATIONS */}
          {activeTab === 'locations' && (
            <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4">Zone</th>
                      <th className="py-3 px-4">Capacity</th>
                      <th className="py-3 px-4">Partner</th>
                      <th className="py-3 px-4">Verification</th>
                      <th className="py-3 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {locations.map((loc) => (
                      <tr key={loc._id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-navy-900">{loc.name}</div>
                          <div className="text-xs text-slate-500">{loc.area} • {loc.qrToken}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-slate-700">
                          {loc.zoneType === 'main-road' ? 'Main Road' : 'Side Lane'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-emerald-700">{loc.availableSpaces}</span> free /{' '}
                          <span className="font-semibold text-slate-800">{loc.totalCapacity}</span>
                          <div className="text-[11px] text-slate-500 capitalize">Status: {loc.status}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-700">
                          {loc.partnerId?.name || <span className="text-slate-400">Unassigned</span>}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={loc.verificationStatus} />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {loc.verificationStatus !== 'approved' && (
                              <button
                                type="button"
                                onClick={() =>
                                  quickUpdateLocation(
                                    loc._id,
                                    { verificationStatus: 'approved', status: 'active' },
                                    'Location approved for drivers.'
                                  )
                                }
                                className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 inline-flex items-center gap-1"
                                title="Approve"
                              >
                                <Check className="h-3.5 w-3.5" /> Approve
                              </button>
                            )}
                            {loc.verificationStatus === 'pending' && (
                              <button
                                type="button"
                                onClick={() =>
                                  quickUpdateLocation(loc._id, { verificationStatus: 'rejected' }, 'Location rejected.')
                                }
                                className="rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-xs font-bold text-red-700"
                              >
                                Reject
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openQrModal(loc)}
                              className="rounded-lg border border-navy-200 bg-navy-50 p-1.5 text-navy-900 hover:bg-navy-100"
                              title="View / Download QR Code"
                            >
                              <QrCode className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(loc)}
                              className="rounded-lg border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100"
                              title="Edit"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteLocation(loc._id, loc.name)}
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: DROP-OFF POINTS */}
          {activeTab === 'dropoffs' && (
            <AdminDropOffPanel onNotify={showToast} />
          )}

          {/* TAB 2: REPORTS */}
          {activeTab === 'reports' && (
            <div className="space-y-4">
              {reports.length === 0 ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-slate-500">
                  No community reports submitted yet.
                </div>
              ) : (
                reports.map((rep) => (
                  <div key={rep._id} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={rep.status} />
                        <span className="rounded-md bg-navy-50 px-2 py-0.5 text-xs font-bold text-navy-900">
                          {rep.reportType.replace(/-/g, ' ')}
                        </span>
                        <span className="text-xs text-slate-500">
                          {new Date(rep.createdAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <h3 className="font-bold text-navy-900">
                        {rep.parkingId?.name || 'Parking Location'} ({rep.parkingId?.area})
                      </h3>
                      <p className="text-sm text-slate-700">{rep.description}</p>
                      <p className="text-xs text-slate-500">Reported by: {rep.reporterName}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {rep.status !== 'reviewed' && rep.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => handleReportStatus(rep._id, 'reviewed')}
                          className="rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-100"
                        >
                          Mark Reviewed
                        </button>
                      )}
                      {rep.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => handleReportStatus(rep._id, 'resolved')}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          Resolve
                        </button>
                      )}
                      {rep.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleReportStatus(rep._id, 'rejected')}
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: ANALYTICS */}
          {activeTab === 'analytics' && analytics && (
            <div className="space-y-6">
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-950">
                <strong>Note:</strong> Charts below reflect seeded <strong>demonstration prototype data</strong> for Sitabuldi, Dharampeth, and Sadar alongside any live sessions created in this app. They do not represent real-world municipal survey statistics.
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Area Utilization */}
                <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
                  <h3 className="text-base font-bold text-navy-900 mb-4">Parking Utilization by Area (Demo)</h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.utilizationByArea}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="area" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="occupied" name="Occupied" fill="#0F2942" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="available" name="Available" fill="#16A34A" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Main-road vs Side-lane */}
                <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
                  <h3 className="text-base font-bold text-navy-900 mb-4">Main Road vs Side Lane Comparison (Demo)</h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.zoneComparison}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="type" tick={{ fontSize: 12 }} />
                        <YAxis unit="%" tick={{ fontSize: 12 }} domain={[0, 100]} />
                        <Tooltip />
                        <Bar dataKey="utilization" name="Utilization %" fill="#D97706" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Daily Parking Activity */}
                <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm lg:col-span-2">
                  <h3 className="text-base font-bold text-navy-900 mb-4">Daily Parking Activity — Last 7 Days (Demo + Live)</h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={analytics.dailyActivity}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                        <Tooltip />
                        <Legend />
                        <Line type="monotone" dataKey="sessions" name="Total Sessions" stroke="#0F2942" strokeWidth={3} />
                        <Line type="monotone" dataKey="sideLane" name="Side Lanes" stroke="#16A34A" strokeWidth={2} />
                        <Line type="monotone" dataKey="mainRoad" name="Main Road Kerbs" stroke="#DC2626" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Most used */}
                <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
                  <h3 className="text-base font-bold text-navy-900 mb-3">Most-Used Locations (Demo)</h3>
                  <div className="space-y-3">
                    {analytics.mostUsed.map((item) => (
                      <div key={item.fullName}>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-navy-900 truncate pr-2">{item.fullName}</span>
                          <span className="text-red-700 shrink-0">{item.utilization}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-red-600" style={{ width: `${item.utilization}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Underutilized */}
                <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
                  <h3 className="text-base font-bold text-navy-900 mb-3">Underutilized Locations (Demo)</h3>
                  <div className="space-y-3">
                    {analytics.underutilized.map((item) => (
                      <div key={item.fullName}>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-navy-900 truncate pr-2">{item.fullName}</span>
                          <span className="text-emerald-700 shrink-0">{item.utilization}% ({item.available} free)</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-emerald-600" style={{ width: `${item.utilization}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: MAP VIEW */}
          {activeTab === 'map' && (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                Showing all <strong>{approvedLocations.length}</strong> approved active parking locations across Nagpur.
              </p>
              <ParkingMap locations={approvedLocations} heightClass="h-[520px]" />
            </div>
          )}

          {/* TAB 5: PARTNERS */}
          {activeTab === 'partners' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {partners.map((p) => (
                <div key={p._id} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-navy-900">{p.name}</h3>
                      <p className="text-xs text-slate-500">{p.email}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs font-semibold text-slate-600">
                    Assigned Locations: <strong className="text-emerald-700">{p.assignedLocationsCount}</strong>
                  </p>
                  <ul className="mt-2 space-y-1 text-xs text-slate-700">
                    {p.assignedLocations.map((l) => (
                      <li key={l._id}>• [{l.area}] {l.name}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ADD / EDIT LOCATION MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveLocation}
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-navy-900">
                {editingId ? 'Edit Parking Location' : 'Add Parking Location'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Location Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Address *</label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Area *</label>
                <select
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="Sitabuldi">Sitabuldi</option>
                  <option value="Dharampeth">Dharampeth</option>
                  <option value="Sadar">Sadar</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Zone Type</label>
                <select
                  value={form.zoneType}
                  onChange={(e) => setForm({ ...form, zoneType: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="side-lane">Side Lane</option>
                  <option value="main-road">Main Road Kerb</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Latitude *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Longitude *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Total Capacity *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.totalCapacity}
                  onChange={(e) => setForm({ ...form, totalCapacity: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Occupied Spaces</label>
                <input
                  type="number"
                  min={0}
                  value={form.occupiedSpaces}
                  onChange={(e) => setForm({ ...form, occupiedSpaces: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Assigned Partner</label>
                <select
                  value={form.partnerId}
                  onChange={(e) => setForm({ ...form, partnerId: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="">Unassigned</option>
                  {partners.map((p) => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Verification Status</label>
                <select
                  value={form.verificationStatus}
                  onChange={(e) => setForm({ ...form, verificationStatus: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="approved">Approved</option>
                  <option value="pending">Pending</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Operational Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="active">Active</option>
                  <option value="temporarily-unavailable">Temporarily Unavailable</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="flex items-center gap-3 pt-4">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isFree}
                    onChange={(e) => setForm({ ...form, isFree: e.target.checked })}
                  />
                  Free Parking
                </label>
                {!form.isFree && (
                  <input
                    type="number"
                    min={0}
                    placeholder="₹/hr"
                    value={form.hourlyRate}
                    onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                    className="w-24 h-9 rounded-lg border border-slate-300 px-2 text-sm"
                  />
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Allowed Vehicles</label>
                <div className="flex flex-wrap gap-2">
                  {['two-wheeler', 'car', 'auto', 'van'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => handleVehicleToggle(v)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                        form.allowedVehicleTypes.includes(v)
                          ? 'bg-navy-900 text-white border-navy-900'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.wheelchairAccessible}
                    onChange={(e) => setForm({ ...form, wheelchairAccessible: e.target.checked })}
                  />
                  Wheelchair Accessible
                </label>
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.stepFreeAccess}
                    onChange={(e) => setForm({ ...form, stepFreeAccess: e.target.checked })}
                  />
                  Step-free Access
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Accessibility Facilities (comma separated)</label>
                <input
                  value={form.accessibilityFacilitiesText}
                  onChange={(e) => setForm({ ...form, accessibilityFacilitiesText: e.target.value })}
                  placeholder="Ramp access, Shaded waiting bay"
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-navy-900 px-5 py-2 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Location'}
              </button>
            </div>
          </form>
        </div>
      )}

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
                  onClick={() => {
                    const link = document.createElement('a');
                    link.href = qrModal.qrDataUrl;
                    link.download = `ParkEase-${qrModal.qrToken}.png`;
                    link.click();
                  }}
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

export default AdminDashboard;
