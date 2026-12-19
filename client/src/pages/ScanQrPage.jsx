import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { QRCodeCanvas } from 'qrcode.react';
import { Camera, CameraOff, QrCode, CheckCircle2, AlertCircle, MapPin, LogOut, Download, Info, Clock } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { DURATION_OPTIONS, getOrCreateGuestToken, notifySessionChanged } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';

const ScanQrPage = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState(searchParams.get('code') ? 'manual' : 'camera');
  const [manualCode, setManualCode] = useState(searchParams.get('code') || '');
  const [allParkings, setAllParkings] = useState([]);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const scannerRef = useRef(null);

  const [foundParking, setFoundParking] = useState(null);
  const [activeSessionHere, setActiveSessionHere] = useState(null);
  const [vehicleType, setVehicleType] = useState('car');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [plannedDuration, setPlannedDuration] = useState(30);

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/parkings')
      .then((res) => setAllParkings(res.data.data || []))
      .catch(() => {});
  }, []);

  const verifyCode = async (code) => {
    if (!code || !code.trim()) return;
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post('/qr/verify', { code: code.trim() });
      const parking = data.data.parking;
      setFoundParking(parking);
      setActiveSessionHere(data.data.activeSessionAtLocation || null);
      if (parking.allowedVehicleTypes?.length) {
        setVehicleType(parking.allowedVehicleTypes[0]);
      }
      stopCamera();
    } catch (err) {
      setFoundParking(null);
      setActiveSessionHere(null);
      setError(getErrorMessage(err, 'Invalid QR code.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const preCode = searchParams.get('code');
    if (preCode) {
      setManualCode(preCode);
      verifyCode(preCode);
    }
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startCamera = async () => {
    setCameraError('');
    setError('');
    try {
      const scanner = new Html5Qrcode('parkease-qr-reader');
      scannerRef.current = scanner;
      setCameraActive(true);
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          verifyCode(decodedText);
        },
        () => {}
      );
    } catch {
      setCameraActive(false);
      setCameraError(t('scan.cameraError'));
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        await scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const handleCheckIn = async () => {
    if (!foundParking) return;
    setActionLoading(true);
    setError('');
    setMessage('');
    try {
      // Gently ask for browser notification permission so expiry alert fires in background too
      if (plannedDuration && typeof Notification !== 'undefined' && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }

      const { data } = await api.post('/qr/action', {
        code: foundParking.qrToken,
        action: 'check-in',
        vehicleType,
        vehicleNumber,
        plannedDurationMinutes: plannedDuration,
        guestToken: getOrCreateGuestToken(),
      });
      setFoundParking(data.parking);
      setActiveSessionHere(data.session);
      setMessage(data.message || 'Checked in successfully!');
      notifySessionChanged();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    if (!foundParking) return;
    setActionLoading(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post('/qr/action', {
        code: foundParking.qrToken,
        action: 'check-out',
        guestToken: getOrCreateGuestToken(),
      });
      setFoundParking(data.parking || foundParking);
      setActiveSessionHere(null);
      setMessage(data.message || 'Parking session ended!');
      notifySessionChanged();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="text-center mb-6">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center mb-3">
          <QrCode className="h-7 w-7" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">{t('scan.title')}</h1>
        <p className="mt-1 text-sm sm:text-base text-slate-600">{t('scan.subtitle')}</p>
      </div>

      {/* Mode tabs */}
      <div className="grid grid-cols-3 rounded-2xl bg-white border border-slate-200 p-1 mb-5 shadow-sm">
        <button
          type="button"
          onClick={() => {
            setTab('camera');
            setError('');
          }}
          className={`rounded-xl py-2.5 text-xs sm:text-sm font-bold transition-colors ${
            tab === 'camera' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          {t('scan.cameraTab')}
        </button>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            setTab('manual');
          }}
          className={`rounded-xl py-2.5 text-xs sm:text-sm font-bold transition-colors ${
            tab === 'manual' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          {t('scan.manualTab')}
        </button>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            setTab('generate');
            setError('');
          }}
          className={`rounded-xl py-2.5 text-xs sm:text-sm font-bold transition-colors ${
            tab === 'generate' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          View QR Boards
        </button>
      </div>

      {/* Camera Scanner */}
      {tab === 'camera' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm text-center mb-5">
          <div className="relative mx-auto max-w-xs overflow-hidden rounded-xl bg-slate-100 border-2 border-dashed border-slate-300 min-h-[220px] flex items-center justify-center">
            <div id="parkease-qr-reader" className="w-full" />
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-slate-500 bg-slate-50">
                <Camera className="h-10 w-10 text-slate-400 mb-2" />
                <p className="text-sm font-semibold text-navy-900">Camera Scanner Ready</p>
                <p className="text-xs text-slate-500 mt-1">
                  This box is for <strong>scanning</strong> a parking board QR code. Click the green button below to start your camera.
                </p>
              </div>
            )}
          </div>
          <p className="mt-3 text-xs sm:text-sm text-slate-600">{t('scan.cameraHint')}</p>
          {cameraError && (
            <p className="mt-3 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">
              {cameraError}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <Camera className="h-5 w-5" />
                {t('scan.startCamera')}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white hover:bg-red-700"
              >
                <CameraOff className="h-5 w-5" />
                {t('scan.stopCamera')}
              </button>
            )}
          </div>
          <div className="mt-4 rounded-xl bg-navy-50 border border-navy-100 px-3.5 py-2.5 text-xs text-navy-900 flex items-center justify-center gap-1.5">
            <Info className="h-4 w-4 shrink-0 text-navy-700" />
            <span>
              Want to <strong>generate</strong> a QR code to test or print? Click{' '}
              <button
                type="button"
                onClick={() => setTab('generate')}
                className="font-bold underline text-emerald-700"
              >
                View QR Boards
              </button>{' '}
              or open the <Link to="/partner" className="font-bold underline">Partner Panel</Link>.
            </span>
          </div>
        </div>
      )}

      {/* Demo QR Board Viewer / Generator */}
      {tab === 'generate' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm mb-5 space-y-4">
          <div className="text-center">
            <h2 className="text-lg font-bold text-navy-900">Generated Parking QR Codes</h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Select or scan any QR board below with your phone camera, or click <strong>Use This Code</strong> to check in.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {allParkings.map((p) => {
              const qrValue = `${window.location.origin}/scan?code=${encodeURIComponent(p.qrToken || '')}`;
              return (
                <div
                  key={p._id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col items-center text-center"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">{p.area}</span>
                  <h3 className="text-sm font-bold text-navy-900 mt-0.5 line-clamp-2 min-h-[40px]">{p.name}</h3>
                  <div className="my-3 rounded-xl bg-white p-2.5 border border-slate-200 shadow-sm">
                    <QRCodeCanvas
                      id={`qr-canvas-${p.qrToken}`}
                      value={qrValue}
                      size={136}
                      fgColor="#0F2942"
                      level="M"
                    />
                  </div>
                  <p className="font-mono text-xs font-extrabold text-navy-900">{p.qrToken}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{p.availableSpaces} / {p.totalCapacity} free</p>
                  <div className="mt-3 flex gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setManualCode(p.qrToken);
                        verifyCode(p.qrToken);
                      }}
                      className="flex-1 rounded-lg bg-emerald-600 px-2.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      Use This Code
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const canvas = document.getElementById(`qr-canvas-${p.qrToken}`);
                        if (!canvas) return;
                        const link = document.createElement('a');
                        link.href = canvas.toDataURL('image/png');
                        link.download = `ParkEase-${p.qrToken}.png`;
                        link.click();
                      }}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-100"
                      title="Download PNG"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Manual entry / fallback */}
      {tab === 'manual' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4 mb-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyCode(manualCode);
            }}
            className="space-y-3"
          >
            <label className="block text-sm font-semibold text-navy-900">
              {t('scan.manualCodeLabel')}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="PK-SIT-SIDE-01"
                className="flex-1 h-12 rounded-xl border border-slate-300 px-4 text-base font-mono uppercase"
              />
              <button
                type="submit"
                disabled={loading}
                className="h-12 px-5 rounded-xl bg-navy-900 text-white font-bold text-sm hover:bg-navy-800 disabled:opacity-60"
              >
                {loading ? t('common.loading') : t('scan.verifyBtn')}
              </button>
            </div>
          </form>

          <div className="pt-3 border-t border-slate-200">
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              {t('scan.orSelectLocation')}
            </label>
            <select
              value={foundParking?.qrToken || ''}
              onChange={(e) => {
                if (e.target.value) {
                  setManualCode(e.target.value);
                  verifyCode(e.target.value);
                }
              }}
              className="w-full h-12 rounded-xl border border-slate-300 px-3 text-sm bg-white"
            >
              <option value="">-- Choose a Nagpur demo location --</option>
              {allParkings.map((p) => (
                <option key={p._id} value={p.qrToken}>
                  [{p.area}] {p.name} ({p.availableSpaces} free)
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Alerts */}
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start gap-2">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" />
            <span className="font-semibold">{message}</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/my-parking')}
            className="text-xs font-bold underline text-emerald-800 shrink-0"
          >
            {t('nav.myParking')} →
          </button>
        </div>
      )}

      {/* Verified parking confirmation card */}
      {foundParking && (
        <div className="rounded-2xl bg-white border-2 border-navy-900 p-5 sm:p-6 shadow-md space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                {foundParking.area} • {foundParking.qrToken}
              </span>
              <h2 className="text-xl font-extrabold text-navy-900 mt-0.5">{foundParking.name}</h2>
              <p className="text-sm text-slate-600 flex items-center gap-1 mt-1">
                <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                {foundParking.address}
              </p>
            </div>
            <StatusBadge status={foundParking.availabilityStatus} />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-center">
              <div className="text-2xl font-extrabold text-emerald-700">{foundParking.availableSpaces}</div>
              <div className="text-xs font-semibold text-emerald-900">{t('card.availableSpaces')}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
              <div className="text-2xl font-extrabold text-slate-800">{foundParking.occupiedSpaces}</div>
              <div className="text-xs font-semibold text-slate-600">{t('card.occupiedSpaces')}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
              <div className="text-2xl font-extrabold text-navy-900">{foundParking.totalCapacity}</div>
              <div className="text-xs font-semibold text-slate-600">{t('card.totalCapacity')}</div>
            </div>
          </div>

          {activeSessionHere ? (
            <div className="space-y-3 pt-2">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-semibold text-emerald-900">
                {t('scan.alreadyActiveHere')}
              </div>
              <button
                type="button"
                onClick={handleCheckOut}
                disabled={actionLoading}
                className="w-full h-14 rounded-xl bg-red-600 text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:bg-red-700 disabled:opacity-60"
              >
                <LogOut className="h-5 w-5" />
                {actionLoading ? t('common.loading') : t('scan.endSession')}
              </button>
            </div>
          ) : (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {t('scan.vehicleType')}
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                  >
                    {(foundParking.allowedVehicleTypes || ['car']).map((v) => (
                      <option key={v} value={v}>
                        {t(`common.vehicleLabels.${v}`) || v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {t('scan.vehicleNumber')}
                  </label>
                  <input
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                    placeholder="MH 31 AB 1234"
                    className="w-full h-11 rounded-xl border border-slate-300 px-3 text-sm uppercase"
                  />
                </div>
              </div>

              {/* Quick direct parking duration selector */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                <label className="text-sm font-semibold text-navy-900 flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-emerald-600" />
                  {t('scan.durationLabel')}
                </label>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.minutes}
                      type="button"
                      onClick={() => setPlannedDuration(opt.minutes)}
                      className={`h-11 rounded-xl border text-xs sm:text-sm font-bold transition-colors ${
                        plannedDuration === opt.minutes
                          ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPlannedDuration(null)}
                    className={`h-11 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors ${
                      plannedDuration === null
                        ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {t('scan.noLimit')}
                  </button>
                </div>
                {plannedDuration && (
                  <p className="text-xs text-slate-600">
                    {t('scan.reminderHint')}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleCheckIn}
                disabled={
                  actionLoading ||
                  foundParking.availableSpaces <= 0 ||
                  foundParking.status !== 'active'
                }
                className="w-full h-14 rounded-xl bg-emerald-600 text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="h-5 w-5" />
                {actionLoading
                  ? t('common.loading')
                  : foundParking.availableSpaces <= 0
                  ? t('status.full')
                  : t('scan.confirmPark')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ScanQrPage;
