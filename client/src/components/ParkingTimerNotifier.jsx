import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { BellRing, Clock, LogOut, Plus, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useLanguage } from '../context/LanguageContext';
import { formatCountdown, notifySessionChanged } from '../utils/formatters';

const playGentleChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.55);
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
};

const ParkingTimerNotifier = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [activeSession, setActiveSession] = useState(null);
  const [remainingMs, setRemainingMs] = useState(null);
  const [showExpiredModal, setShowExpiredModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const alertedKeyRef = useRef('');

  const fetchActive = useCallback(async () => {
    try {
      const { data } = await api.get('/sessions/my');
      setActiveSession(data.activeSession || null);
    } catch {
      // Silent background sync
    }
  }, []);

  useEffect(() => {
    fetchActive();
  }, [fetchActive, user?._id]);

  useEffect(() => {
    const handleCustom = () => fetchActive();
    window.addEventListener('parkease:session-changed', handleCustom);
    return () => window.removeEventListener('parkease:session-changed', handleCustom);
  }, [fetchActive]);

  useEffect(() => {
    if (!socket) return;
    const handleSocket = () => fetchActive();
    socket.on('session:updated', handleSocket);
    return () => socket.off('session:updated', handleSocket);
  }, [socket, fetchActive]);

  // Live 1-second countdown ticker
  useEffect(() => {
    if (!activeSession?.expectedEndTime) {
      setRemainingMs(null);
      setShowExpiredModal(false);
      return undefined;
    }

    const sessionKey = `${activeSession._id}_${activeSession.expectedEndTime}`;

    const tick = () => {
      const diff = new Date(activeSession.expectedEndTime).getTime() - Date.now();
      setRemainingMs(diff);

      if (diff <= 0) {
        const dismissed = sessionStorage.getItem(`parkease_dismissed_${sessionKey}`);
        if (!dismissed && alertedKeyRef.current !== sessionKey) {
          alertedKeyRef.current = sessionKey;
          setShowExpiredModal(true);
          playGentleChime();
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(t('timer.timeEndedTitle'), {
                body: `${activeSession.parkingId?.name || 'ParkEase'}: ${t('timer.timeEndedBody')}`,
              });
            } catch {
              // Ignore notification constructor failures
            }
          }
        }
      } else {
        setShowExpiredModal(false);
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeSession, t]);

  const handleDismiss = () => {
    if (activeSession?.expectedEndTime) {
      const sessionKey = `${activeSession._id}_${activeSession.expectedEndTime}`;
      sessionStorage.setItem(`parkease_dismissed_${sessionKey}`, '1');
    }
    setShowExpiredModal(false);
  };

  const handleExtend = async (minutes) => {
    if (!activeSession) return;
    setBusy(true);
    try {
      const { data } = await api.patch(`/sessions/${activeSession._id}/extend`, { addMinutes: minutes });
      setActiveSession(data.session);
      setShowExpiredModal(false);
      alertedKeyRef.current = '';
      notifySessionChanged();
    } catch {
      // Keep alert open on transient failure
    } finally {
      setBusy(false);
    }
  };

  const handleEndSession = async () => {
    if (!activeSession) return;
    setBusy(true);
    try {
      await api.post(`/sessions/${activeSession._id}/end`);
      setActiveSession(null);
      setShowExpiredModal(false);
      alertedKeyRef.current = '';
      notifySessionChanged();
    } catch {
      // Silent fallback
    } finally {
      setBusy(false);
    }
  };

  if (!activeSession || !activeSession.expectedEndTime || remainingMs === null) {
    return null;
  }

  const isExpired = remainingMs <= 0;
  const isWarning = !isExpired && remainingMs <= 2 * 60 * 1000;
  const onMyParking = location.pathname === '/my-parking';

  return (
    <>
      {/* Subtle floating countdown pill when browsing other pages */}
      {!onMyParking && !showExpiredModal && (
        <button
          type="button"
          onClick={() => navigate('/my-parking')}
          className={`fixed bottom-20 md:bottom-5 right-4 z-40 inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 shadow-lg border text-sm font-bold transition-colors no-print ${
            isExpired
              ? 'bg-red-600 text-white border-red-700 animate-pulse'
              : isWarning
              ? 'bg-amber-500 text-white border-amber-600'
              : 'bg-navy-900 text-white border-navy-800 hover:bg-navy-800'
          }`}
        >
          {isExpired ? <BellRing className="h-4 w-4" /> : <Clock className="h-4 w-4 text-emerald-300" />}
          <span className="font-mono">{isExpired ? `-${formatCountdown(remainingMs)}` : formatCountdown(remainingMs)}</span>
          <span className="hidden sm:inline text-xs font-semibold opacity-90">
            {isExpired ? t('timer.timeEndedTitle') : t('nav.myParking')}
          </span>
        </button>
      )}

      {/* Prominent expiry notification modal */}
      {showExpiredModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 no-print">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border-2 border-red-500 relative">
            <button
              type="button"
              onClick={handleDismiss}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label={t('timer.dismiss')}
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mx-auto h-14 w-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mb-3">
              <BellRing className="h-7 w-7" />
            </div>

            <h2 className="text-xl font-extrabold text-center text-red-700">
              {t('timer.timeEndedTitle')}
            </h2>
            <p className="text-center text-sm font-bold text-navy-900 mt-1">
              {activeSession.parkingId?.name || 'ParkEase Location'}
            </p>
            <p className="text-center text-sm text-slate-600 mt-2 leading-relaxed">
              {t('timer.timeEndedBody')}
            </p>

            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-center">
              <span className="text-xs font-semibold text-red-800">{t('timer.overdueBy')}: </span>
              <span className="font-mono text-base font-extrabold text-red-700">
                {formatCountdown(remainingMs)}
              </span>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleEndSession}
                className="w-full h-12 rounded-xl bg-red-600 text-white font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-red-700 disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                {t('myParking.endBtn')}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleExtend(15)}
                className="w-full h-11 rounded-xl bg-emerald-600 text-white font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-emerald-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {t('timer.extendLabel')} {t('timer.extend15')}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleDismiss();
                    navigate('/my-parking');
                  }}
                  className="h-10 rounded-xl border border-slate-300 text-xs font-bold text-navy-900 hover:bg-slate-50"
                >
                  {t('timer.viewMyParking')}
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="h-10 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {t('timer.dismiss')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ParkingTimerNotifier;
