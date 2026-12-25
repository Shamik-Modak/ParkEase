import { useState, useEffect, useCallback } from 'react';
import { Plus, Edit3, Trash2, Check, X, Accessibility, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useSocket } from '../context/SocketContext';
import StatusBadge from './StatusBadge';
import ParkingMap from './ParkingMap';

const emptyDropOffForm = {
  name: '',
  address: '',
  area: 'Sitabuldi',
  latitude: '21.1432',
  longitude: '79.0823',
  status: 'Available',
  trafficLevel: 'Low',
  permittedVehicleTypes: ['car', 'auto'],
  wheelchairAccessible: true,
  stepFreeAccess: true,
  accessibilityFacilitiesText: 'Step-free kerb cut, Shaded waiting spot',
  verificationStatus: 'pending',
  legallyPermitted: true,
  isDemoData: true,
  description: '',
};

const AdminDropOffPanel = ({ onNotify = () => {} }) => {
  const { socket } = useSocket();
  const [dropOffs, setDropOffs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyDropOffForm);
  const [saving, setSaving] = useState(false);

  const loadDropOffs = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/dropoffs/admin/all');
      setDropOffs(data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDropOffs();
  }, [loadDropOffs]);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadDropOffs();
    socket.on('dropoff:created', refresh);
    socket.on('dropoff:updated', refresh);
    socket.on('dropoff:deleted', refresh);
    return () => {
      socket.off('dropoff:created', refresh);
      socket.off('dropoff:updated', refresh);
      socket.off('dropoff:deleted', refresh);
    };
  }, [socket, loadDropOffs]);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyDropOffForm);
    setShowModal(true);
  };

  const openEdit = (dp) => {
    setEditingId(dp._id);
    setForm({
      name: dp.name,
      address: dp.address,
      area: dp.area || 'Sitabuldi',
      latitude: String(dp.latitude),
      longitude: String(dp.longitude),
      status: dp.status,
      trafficLevel: dp.trafficLevel || 'Unknown',
      permittedVehicleTypes: dp.permittedVehicleTypes || ['car', 'auto'],
      wheelchairAccessible: Boolean(dp.wheelchairAccessible),
      stepFreeAccess: Boolean(dp.stepFreeAccess),
      accessibilityFacilitiesText: (dp.accessibilityFacilities || []).join(', '),
      verificationStatus: dp.verificationStatus || 'pending',
      legallyPermitted: dp.legallyPermitted !== false,
      isDemoData: dp.isDemoData !== false,
      description: dp.description || '',
    });
    setShowModal(true);
  };

  const toggleVehicle = (v) => {
    setForm((prev) => {
      const exists = prev.permittedVehicleTypes.includes(v);
      const next = exists
        ? prev.permittedVehicleTypes.filter((x) => x !== v)
        : [...prev.permittedVehicleTypes, v];
      return { ...prev, permittedVehicleTypes: next.length ? next : [v] };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name,
        address: form.address,
        area: form.area,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        status: form.status,
        trafficLevel: form.trafficLevel,
        permittedVehicleTypes: form.permittedVehicleTypes,
        wheelchairAccessible: form.wheelchairAccessible,
        stepFreeAccess: form.stepFreeAccess,
        accessibilityFacilities: form.accessibilityFacilitiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        verificationStatus: form.verificationStatus,
        legallyPermitted: form.legallyPermitted,
        isDemoData: form.isDemoData,
        description: form.description,
      };
      if (editingId) {
        await api.put(`/dropoffs/${editingId}`, payload);
        onNotify('Drop-off point updated.');
      } else {
        await api.post('/dropoffs', payload);
        onNotify('Drop-off point added.');
      }
      setShowModal(false);
      await loadDropOffs();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const quickStatusUpdate = async (id, patch) => {
    try {
      await api.patch(`/dropoffs/${id}/status`, patch);
      onNotify('Drop-off status updated.');
      await loadDropOffs();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleVerify = async (id, verificationStatus) => {
    try {
      await api.patch(`/dropoffs/${id}/verify`, { verificationStatus });
      onNotify(`Drop-off point marked as ${verificationStatus}.`);
      await loadDropOffs();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete drop-off point "${name}"?`)) return;
    try {
      await api.delete(`/dropoffs/${id}`);
      onNotify('Drop-off point deleted.');
      await loadDropOffs();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const verifiedCount = dropOffs.filter((d) => d.verified).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Drop-off Point Management</h2>
          <p className="text-xs sm:text-sm text-slate-600">
            <strong>{verifiedCount}</strong> verified (visible to drivers) •{' '}
            <strong>{dropOffs.length - verifiedCount}</strong> unverified / rejected (hidden from drivers).
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-700 self-start"
        >
          <Plus className="h-4 w-4" /> Add Drop-off Point
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      {loading ? (
        <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <>
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Drop-off Location</th>
                    <th className="py-3 px-4">Availability</th>
                    <th className="py-3 px-4">Traffic (Manual Demo)</th>
                    <th className="py-3 px-4">Accessibility</th>
                    <th className="py-3 px-4">Verification</th>
                    <th className="py-3 px-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dropOffs.map((dp) => (
                    <tr key={dp._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-navy-900">{dp.name}</div>
                        <div className="text-xs text-slate-500">{dp.area} • {dp.address}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={dp.status}
                          onChange={(e) => quickStatusUpdate(dp._id, { status: e.target.value })}
                          className="h-8 rounded-lg border border-slate-300 px-2 text-xs font-semibold bg-white"
                        >
                          <option value="Available">Available</option>
                          <option value="Occupied">Occupied</option>
                          <option value="Unavailable">Unavailable</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={dp.trafficLevel || 'Unknown'}
                          onChange={(e) => quickStatusUpdate(dp._id, { trafficLevel: e.target.value })}
                          className="h-8 rounded-lg border border-slate-300 px-2 text-xs font-semibold bg-white"
                        >
                          <option value="Low">Low</option>
                          <option value="Medium">Medium</option>
                          <option value="High">High</option>
                          <option value="Unknown">Unknown</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {dp.wheelchairAccessible ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 font-semibold text-teal-800">
                            <Accessibility className="h-3.5 w-3.5" /> Wheelchair
                          </span>
                        ) : (
                          <span className="text-slate-400">Standard</span>
                        )}
                        {dp.stepFreeAccess && (
                          <div className="text-[11px] text-sky-700 mt-0.5 font-medium">Step-free</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={dp.verificationStatus} />
                        {dp.verified && dp.legallyPermitted && (
                          <div className="text-[11px] text-emerald-700 mt-0.5 flex items-center gap-1 font-medium">
                            <ShieldCheck className="h-3 w-3" /> Visible to drivers
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {dp.verificationStatus !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => handleVerify(dp._id, 'approved')}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 inline-flex items-center gap-1"
                            >
                              <Check className="h-3.5 w-3.5" /> Approve
                            </button>
                          )}
                          {dp.verificationStatus === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleVerify(dp._id, 'rejected')}
                              className="rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-xs font-bold text-red-700"
                            >
                              Reject
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(dp)}
                            className="rounded-lg border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100"
                            title="Edit"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(dp._id, dp.name)}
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

          <div className="space-y-2">
            <h3 className="text-base font-bold text-navy-900">All Drop-off Points Map</h3>
            <ParkingMap dropOffPoints={dropOffs} heightClass="h-[380px]" />
          </div>
        </>
      )}

      {/* Add / Edit Drop-off Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-extrabold text-navy-900">
                {editingId ? 'Edit Drop-off Point' : 'Add Drop-off Point'}
              </h3>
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
                <label className="block text-xs font-bold text-slate-700 mb-1">Name *</label>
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
                <label className="block text-xs font-bold text-slate-700 mb-1">Area</label>
                <select
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="Sitabuldi">Sitabuldi</option>
                  <option value="Dharampeth">Dharampeth</option>
                  <option value="Sadar">Sadar</option>
                  <option value="Sadar">Airport</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Verification Status</label>
                <select
                  value={form.verificationStatus}
                  onChange={(e) => setForm({ ...form, verificationStatus: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="pending">Pending (Hidden)</option>
                  <option value="approved">Approved / Verified (Visible)</option>
                  <option value="rejected">Rejected (Hidden)</option>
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
                <label className="block text-xs font-bold text-slate-700 mb-1">Availability Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="Available">Available</option>
                  <option value="Occupied">Occupied</option>
                  <option value="Unavailable">Unavailable</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Traffic Level (Manual Demo)</label>
                <select
                  value={form.trafficLevel}
                  onChange={(e) => setForm({ ...form, trafficLevel: e.target.value })}
                  className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Unknown">Unknown</option>
                </select>
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-5 pt-2">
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
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.legallyPermitted}
                    onChange={(e) => setForm({ ...form, legallyPermitted: e.target.checked })}
                  />
                  Legally Permitted
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Permitted Vehicles</label>
                <div className="flex flex-wrap gap-2">
                  {['two-wheeler', 'car', 'auto', 'van'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => toggleVehicle(v)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                        form.permittedVehicleTypes.includes(v)
                          ? 'bg-navy-900 text-white border-navy-900'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Accessibility Facilities (comma separated)</label>
                <input
                  value={form.accessibilityFacilitiesText}
                  onChange={(e) => setForm({ ...form, accessibilityFacilitiesText: e.target.value })}
                  placeholder="Wheelchair ramp, Shaded bay, Seating nearby"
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
                className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Drop-off Point'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminDropOffPanel;
