import { useState, useEffect, useRef } from 'react';
import { BellRing, MapPin, Navigation, X, AlertCircle } from 'lucide-react';
import { useAssistedMode } from '../context/AssistedModeContext';
import { useLanguage } from '../context/LanguageContext';

const PROXIMITY_THRESHOLD_METERS = 150;

const calcDistanceMeters = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

/**
 * Opt-in proximity alert for the recommended verified drop-off point.
 * - Never tracks user without explicit button click / permission.
 * - Only runs while the application is open (no false background guarantee).
 * - Alerts once per drop-off ID to avoid repeated notifications.
 */
const DropOffAlertBanner = ({ recommendedDropOff, onViewLocation }) => {
  const { assistedMode, hasAlertedDropOff, markDropOffAlerted } = useAssistedMode();
  const { t } = useLanguage();

  const [watching, setWatching] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [currentDistMeters, setCurrentDistMeters] = useState(null);
  const [activeAlert, setActiveAlert] = useState(null);
  const watchIdRef = useRef(null);

  const stopWatching = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setWatching(false);
  };

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!assistedMode || !recommendedDropOff) {
      stopWatching();
    }
  }, [assistedMode, recommendedDropOff]);

  const startWatching = () => {
    setPermissionDenied(false);
    setUnsupported(false);

    if (!navigator.geolocation) {
      setUnsupported(true);
      return;
    }

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    stopWatching();
    setWatching(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (!recommendedDropOff) return;
        const dist = calcDistanceMeters(
          pos.coords.latitude,
          pos.coords.longitude,
          recommendedDropOff.latitude,
          recommendedDropOff.longitude
        );
        setCurrentDistMeters(dist);

        if (dist <= PROXIMITY_THRESHOLD_METERS && !hasAlertedDropOff(recommendedDropOff._id)) {
          markDropOffAlerted(recommendedDropOff._id);
          setActiveAlert({
            dropOff: recommendedDropOff,
            userDistanceMeters: dist,
          });

          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(t('dropOff.alertTitle'), {
                body: `${recommendedDropOff.name} — ${t('dropOff.alertBody')}`,
              });
            } catch {
              // Foreground alert modal remains shown
            }
          }
        }
      },
      (err) => {
        stopWatching();
        if (err.code === 1) {
          setPermissionDenied(true);
        } else {
          setUnsupported(true);
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  };

  if (!assistedMode || !recommendedDropOff) return null;

  return (
    <div className="space-y-3">
      {/* Opt-in proximity alert control bar */}
      <div className="rounded-xl bg-teal-50 border border-teal-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs sm:text-sm text-teal-950">
          <BellRing className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">{t('dropOff.proximityControlTitle')}</p>
            <p className="text-xs text-teal-900 mt-0.5">
              {watching
                ? currentDistMeters !== null
                  ? `${t('dropOff.watchingActive')} (~${currentDistMeters}m away)`
                  : t('dropOff.watchingActive')
                : t('dropOff.proximityHint')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!watching ? (
            <button
              type="button"
              onClick={startWatching}
              className="rounded-lg bg-teal-600 hover:bg-teal-700 px-3.5 py-2 text-xs font-bold text-white"
            >
              {t('dropOff.enableProximity')}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopWatching}
              className="rounded-lg border border-teal-400 bg-white px-3.5 py-2 text-xs font-bold text-teal-900 hover:bg-teal-100"
            >
              {t('dropOff.stopProximity')}
            </button>
          )}
        </div>
      </div>

      {/* Fallback message when permission denied or unavailable */}
      {(permissionDenied || unsupported) && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            {permissionDenied ? t('dropOff.permissionDenied') : t('dropOff.locationUnsupported')}
          </span>
        </div>
      )}

      {/* Active proximity alert banner / popup */}
      {activeAlert && (
        <div className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 rounded-2xl bg-white border-2 border-teal-600 shadow-2xl p-5">
          <button
            type="button"
            onClick={() => setActiveAlert(null)}
            className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            aria-label={t('timer.dismiss')}
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
              <BellRing className="h-6 w-6" />
            </div>
            <div className="min-w-0 pr-5">
              <h3 className="text-base font-extrabold text-teal-900">
                {t('dropOff.alertTitle')}
              </h3>
              <p className="text-sm font-bold text-navy-900 mt-0.5">
                {activeAlert.dropOff.name}
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {t('dropOff.alertBody')}
              </p>
              {activeAlert.dropOff.distanceMeters !== undefined && (
                <p className="text-xs font-semibold text-teal-800 mt-1.5 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {activeAlert.dropOff.distanceMeters}m from destination
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => {
                onViewLocation && onViewLocation(activeAlert.dropOff);
                setActiveAlert(null);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 px-3.5 py-2.5 text-xs font-bold text-white"
            >
              <Navigation className="h-4 w-4" />
              {t('dropOff.viewLocation')}
            </button>
            <button
              type="button"
              onClick={() => setActiveAlert(null)}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t('timer.dismiss')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DropOffAlertBanner;
