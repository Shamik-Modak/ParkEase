import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Car, Clock, LogOut, MapPin, QrCode, CheckCircle2, History, BellRing, Plus, Bell } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { formatDuration, formatCountdown, notifySessionChanged } from '../utils/formatters';

const MyParkingPage = () => {
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();

  const [activeSession, setActiveSession] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ending, setEnding] = useState(false);
  const [extending, setExtending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [notifPermission, setNotifPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [, setTick] = useState(0);

  const loadSessions = useCallback(async () => {
    try {
      const { data } = await api.get('/sessions/my');
      setActiveSession(data.activeSession || null);
      setHistory(data.history || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  // Keep synced when ended/extended from the global expiry modal
  useEffect(() => {
    const sync = () => loadSessions();
    window.addEventListener('parkease:session-changed', sync);
    return () => window.removeEventListener('parkease:session-changed', sync);
  }, [loadSessions]);

  // Refresh countdown every 1s when timer is active, else every 30s
  useEffect(() => {
    if (!activeSession) return undefined;
    const intervalMs = activeSession.expectedEndTime ? 1000 : 30000;
    const timer = setInterval(() => setTick((n) => n + 1), intervalMs);
    return () => clearInterval(timer);
  }, [activeSession]);

  const handleEnableAlerts = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const res = await Notification.requestPermission();
      setNotifPermission(res);
    } catch {
      // Ignore permission errors
    }
  };

  const handleExtendSession = async (addMinutes) => {
    if (!activeSession) return;
    setExtending(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.patch(`/sessions/${activeSession._id}/extend`, { addMinutes });
      setActiveSession(data.session);
      setMessage(data.message || `Extended by ${addMinutes} min.`);
      notifySessionChanged();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setExtending(false);
    }
  };

  const handleEndSession = async () => {
    if (!activeSession) return;
    setEnding(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post(`/sessions/${activeSession._id}/end`);
      setMessage(data.message || 'Session ended.');
      await loadSessions();
      notifySessionChanged();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setEnding(false);
    }
  };

  const remainingMs = activeSession?.expectedEndTime
    ? new Date(activeSession.expectedEndTime).getTime() - Date.now()
    : null;
  const isExpired = remainingMs !== null && remainingMs <= 0;
  const isWarning = remainingMs !== null && !isExpired && remainingMs <= 2 * 60 * 1000;
  const progressPercent =
    activeSession?.expectedEndTime && activeSession?.entryTime
      ? Math.min(
          100,
          Math.max(
            0,
            ((Date.now() - new Date(activeSession.entryTime).getTime()) /
              Math.max(1, new Date(activeSession.expectedEndTime).getTime() - new Date(activeSession.entryTime).getTime())) *
              100
          )
        )
      : 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">{t('myParking.title')}</h1>
        <p className="mt-1 text-slate-600">{t('myParking.subtitle')}</p>
      </div>

      {!isAuthenticated && (
        <div className="rounded-xl bg-navy-50 border border-navy-100 px-4 py-3 text-sm text-navy-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>{t('myParking.guestNotice')}</span>
          <Link to="/login" className="font-bold underline shrink-0">{t('nav.signIn')}</Link>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">{error}</div>
      )}
      {message && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-700" />
          {message}
        </div>
      )}

      {/* Active session */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2 mb-4">
          <Car className="h-5 w-5 text-emerald-600" />
          {t('myParking.activeTitle')}
        </h2>

        {loading ? (
          <p className="text-slate-500 text-sm">{t('common.loading')}</p>
        ) : activeSession ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-extrabold text-navy-900">
                  {activeSession.parkingId?.name || 'Parking Location'}
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
                  Active
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-700 flex items-center gap-1">
                <MapPin className="h-4 w-4 text-slate-500 shrink-0" />
                {activeSession.parkingId?.address}
              </p>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="bg-white rounded-lg p-2.5 border border-emerald-100">
                  <div className="text-xs text-slate-500">{t('myParking.startedAt')}</div>
                  <div className="font-bold text-navy-900">
                    {new Date(activeSession.entryTime).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
                <div className="bg-white rounded-lg p-2.5 border border-emerald-100">
                  <div className="text-xs text-slate-500">{t('myParking.duration')}</div>
                  <div className="font-bold text-emerald-700">
                    {formatDuration(activeSession.entryTime)}
                  </div>
                </div>
                <div className="bg-white rounded-lg p-2.5 border border-emerald-100">
                  <div className="text-xs text-slate-500">{t('scan.vehicleType')}</div>
                  <div className="font-bold text-navy-900">
                    {t(`common.vehicleLabels.${activeSession.vehicleType}`) || activeSession.vehicleType}
                  </div>
                </div>
                <div className="bg-white rounded-lg p-2.5 border border-emerald-100">
                  <div className="text-xs text-slate-500">{t('myParking.method')}</div>
                  <div className="font-bold text-navy-900 uppercase inline-flex items-center gap-1">
                    <QrCode className="h-3.5 w-3.5" />
                    {activeSession.checkInMethod}
                  </div>
                </div>
              </div>
            </div>

            {/* Live countdown timer & extend controls */}
            {activeSession.expectedEndTime && (
              <div
                className={`rounded-xl border p-4 space-y-3 ${
                  isExpired
                    ? 'bg-red-50 border-red-300'
                    : isWarning
                    ? 'bg-amber-50 border-amber-300'
                    : 'bg-navy-50 border-navy-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isExpired ? (
                      <BellRing className="h-5 w-5 text-red-600 animate-pulse" />
                    ) : (
                      <Clock className={`h-5 w-5 ${isWarning ? 'text-amber-600' : 'text-navy-900'}`} />
                    )}
                    <div>
                      <p
                        className={`text-xs font-bold uppercase tracking-wide ${
                          isExpired ? 'text-red-700' : isWarning ? 'text-amber-800' : 'text-navy-900'
                        }`}
                      >
                        {isExpired
                          ? t('timer.timeEndedTitle')
                          : isWarning
                          ? t('timer.endingSoon')
                          : t('timer.timeRemaining')}
                      </p>
                      <p className="text-xs text-slate-600">
                        {t('timer.endsAt')}:{' '}
                        {new Date(activeSession.expectedEndTime).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {activeSession.plannedDurationMinutes ? ` (${activeSession.plannedDurationMinutes} min)` : ''}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`font-mono text-2xl font-extrabold ${
                      isExpired ? 'text-red-700' : isWarning ? 'text-amber-700' : 'text-navy-900'
                    }`}
                  >
                    {isExpired ? `-${formatCountdown(remainingMs)}` : formatCountdown(remainingMs)}
                  </div>
                </div>

                {isExpired && (
                  <p className="text-sm font-semibold text-red-800">{t('timer.timeEndedBody')}</p>
                )}

                <div className="h-2.5 w-full rounded-full bg-white/80 overflow-hidden border border-slate-200/70">
                  <div
                    className={`h-full transition-all duration-500 ${
                      isExpired ? 'bg-red-600' : isWarning ? 'bg-amber-500' : 'bg-emerald-600'
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-700 mr-1">{t('timer.extendLabel')}</span>
                    {[
                      { mins: 15, label: t('timer.extend15') },
                      { mins: 30, label: t('timer.extend30') },
                      { mins: 60, label: t('timer.extend60') },
                    ].map((opt) => (
                      <button
                        key={opt.mins}
                        type="button"
                        disabled={extending}
                        onClick={() => handleExtendSession(opt.mins)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-navy-900 hover:bg-slate-100 disabled:opacity-60"
                      >
                        <Plus className="h-3 w-3" />
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {notifPermission === 'default' && (
                    <button
                      type="button"
                      onClick={handleEnableAlerts}
                      className="inline-flex items-center gap-1 rounded-lg bg-white border border-navy-200 px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-navy-100"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      {t('timer.enableAlerts')}
                    </button>
                  )}
                  {notifPermission === 'granted' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <Bell className="h-3.5 w-3.5" />
                      {t('timer.alertsEnabled')}
                    </span>
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleEndSession}
              disabled={ending}
              className="w-full h-14 rounded-xl bg-red-600 text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:bg-red-700 disabled:opacity-60"
            >
              <LogOut className="h-5 w-5" />
              {ending ? t('common.loading') : t('myParking.endBtn')}
            </button>
          </div>
        ) : (
          <div className="text-center py-6">
            <p className="text-slate-600 mb-4">{t('myParking.noActive')}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                to="/discover"
                className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-navy-800"
              >
                <MapPin className="h-4 w-4" />
                {t('myParking.findSpotBtn')}
              </Link>
              <Link
                to="/scan"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <QrCode className="h-4 w-4" />
                {t('nav.scanQr')}
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Previous sessions */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2 mb-4">
          <History className="h-5 w-5 text-slate-600" />
          {t('myParking.historyTitle')}
        </h2>

        {history.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">{t('myParking.noHistory')}</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {history.map((s) => (
              <div key={s._id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-navy-900 text-sm sm:text-base">
                    {s.parkingId?.name || 'Parking Location'}
                  </p>
                  <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                    <span>{new Date(s.entryTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDuration(s.entryTime, s.exitTime)}
                      {s.plannedDurationMinutes ? ` (${t('timer.planned')}: ${s.plannedDurationMinutes}m)` : ''}
                    </span>
                    {s.vehicleNumber && <span>• {s.vehicleNumber}</span>}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 self-start sm:self-center">
                  {t(`common.vehicleLabels.${s.vehicleType}`) || s.vehicleType}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default MyParkingPage;
