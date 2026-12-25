import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Crosshair, ExternalLink, X, Navigation, Radio } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useSocket } from '../context/SocketContext';
import { useAssistedMode } from '../context/AssistedModeContext';
import {
  NAGPUR_CENTER,
  NAGPUR_PRESET_AREAS,
  fetchOsrmRoute,
  getExternalMapUrl,
  getOsmDirectionsUrl,
} from '../utils/formatters';
import ParkingMap from '../components/ParkingMap';
import ParkingCard from '../components/ParkingCard';
import AssistedModeToggle from '../components/AssistedModeToggle';
import DropOffCard from '../components/DropOffCard';
import DropOffAlertBanner from '../components/DropOffAlertBanner';

const DiscoverPage = () => {
  const { t } = useLanguage();
  const { socket, connected } = useSocket();
  const { assistedMode } = useAssistedMode();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [area, setArea] = useState(searchParams.get('area') || 'all');
  const [vehicleType, setVehicleType] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [freeOnly, setFreeOnly] = useState(false);
  const [sortBy, setSortBy] = useState('distance');

  const initialLat = parseFloat(searchParams.get('lat'));
  const initialLng = parseFloat(searchParams.get('lng'));
  const [referencePoint, setReferencePoint] = useState(
    !Number.isNaN(initialLat) && !Number.isNaN(initialLng)
      ? { lat: initialLat, lng: initialLng }
      : NAGPUR_CENTER
  );

  const [parkings, setParkings] = useState([]);
  const [dropOffs, setDropOffs] = useState([]);
  const [recommendedDropOff, setRecommendedDropOff] = useState(null);
  const [selectedDropOff, setSelectedDropOff] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  const [routeCoords, setRouteCoords] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeFallback, setRouteFallback] = useState(false);

  const fetchDropOffs = useCallback(async () => {
    try {
      const params = {
        lat: referencePoint.lat,
        lng: referencePoint.lng,
      };
      if (area !== 'all') params.area = area;
      if (vehicleType !== 'all') params.vehicleType = vehicleType;

      const { data } = await api.get('/dropoffs', { params });
      const list = data.data || [];
      setDropOffs(list);
      setRecommendedDropOff(data.recommended || null);

      const preDrop = searchParams.get('dropoff');
      if (preDrop) {
        const match = list.find((d) => String(d._id) === String(preDrop));
        if (match) setSelectedDropOff(match);
      }
    } catch {
      setDropOffs([]);
      setRecommendedDropOff(null);
    }
  }, [referencePoint, area, vehicleType, searchParams]);

  const fetchParkings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        lat: referencePoint.lat,
        lng: referencePoint.lng,
        sortBy,
      };
      if (assistedMode) params.assisted = 'true';
      if (search.trim()) params.search = search.trim();
      if (area !== 'all') params.area = area;
      if (vehicleType !== 'all') params.vehicleType = vehicleType;
      if (statusFilter !== 'all') params.status = statusFilter;
      if (freeOnly) params.freeOnly = 'true';

      const { data } = await api.get('/parkings', { params });
      const list = data.data || [];
      setParkings(list);

      const preselectId = searchParams.get('selected');
      if (preselectId) {
        const match = list.find((p) => String(p._id) === String(preselectId));
        if (match) setSelected(match);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load parking locations.'));
    } finally {
      setLoading(false);
    }
  }, [referencePoint, sortBy, assistedMode, search, area, vehicleType, statusFilter, freeOnly, searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchParkings();
      fetchDropOffs();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchParkings, fetchDropOffs]);

  // Real-time Socket.IO updates
  useEffect(() => {
    if (!socket) return;

    const handleUpdated = (updated) => {
      if (updated.verificationStatus !== 'approved' || updated.status === 'inactive') {
        setParkings((prev) => prev.filter((p) => String(p._id) !== String(updated._id)));
        return;
      }
      setParkings((prev) => {
        const exists = prev.some((p) => String(p._id) === String(updated._id));
        if (!exists) return prev;
        return prev.map((p) =>
          String(p._id) === String(updated._id)
            ? {
                ...p,
                ...updated,
                distanceKm: p.distanceKm,
                walkingKm: p.walkingKm,
                walkingMeters: p.walkingMeters,
                walkingMinutes: p.walkingMinutes,
              }
            : p
        );
      });
      setSelected((prev) =>
        prev && String(prev._id) === String(updated._id)
          ? {
              ...prev,
              ...updated,
              distanceKm: prev.distanceKm,
              walkingKm: prev.walkingKm,
              walkingMeters: prev.walkingMeters,
              walkingMinutes: prev.walkingMinutes,
            }
          : prev
      );
    };

    const handleDeleted = ({ _id }) => {
      setParkings((prev) => prev.filter((p) => String(p._id) !== String(_id)));
      setSelected((prev) => (prev && String(prev._id) === String(_id) ? null : prev));
    };

    socket.on('parking:updated', handleUpdated);
    socket.on('parking:deleted', handleDeleted);
    socket.on('parking:created', fetchParkings);
    socket.on('dropoff:created', fetchDropOffs);
    socket.on('dropoff:updated', fetchDropOffs);
    socket.on('dropoff:deleted', fetchDropOffs);

    return () => {
      socket.off('parking:updated', handleUpdated);
      socket.off('parking:deleted', handleDeleted);
      socket.off('parking:created', fetchParkings);
      socket.off('dropoff:created', fetchDropOffs);
      socket.off('dropoff:updated', fetchDropOffs);
      socket.off('dropoff:deleted', fetchDropOffs);
    };
  }, [socket, fetchParkings, fetchDropOffs]);

  const handleUseLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setReferencePoint({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setArea('all');
      },
      () => {
        setError('Unable to fetch current GPS location. Please pick an area manually.');
      }
    );
  };

  const handleGetDirections = async (parking) => {
    setSelected(parking);
    setSelectedDropOff(null);
    setRouteLoading(true);
    setRouteFallback(false);
    setRouteCoords(null);
    setRouteInfo(null);

    const targetLat = parking.entranceLatitude || parking.latitude;
    const targetLng = parking.entranceLongitude || parking.longitude;
    const route = await fetchOsrmRoute(referencePoint.lat, referencePoint.lng, targetLat, targetLng);

    setRouteLoading(false);
    if (route) {
      setRouteCoords(route.coordinates);
      setRouteInfo({
        distanceKm: route.distanceKm,
        durationMin: route.durationMin,
        parking,
      });
    } else {
      setRouteFallback(true);
    }
  };

  const handleNavigateDropOff = async (dropOff) => {
    setSelectedDropOff(dropOff);
    setSelected(null);
    setRouteLoading(true);
    setRouteFallback(false);
    setRouteCoords(null);
    setRouteInfo(null);

    const route = await fetchOsrmRoute(referencePoint.lat, referencePoint.lng, dropOff.latitude, dropOff.longitude);
    setRouteLoading(false);
    if (route) {
      setRouteCoords(route.coordinates);
      setRouteInfo({
        distanceKm: route.distanceKm,
        durationMin: route.durationMin,
        parking: {
          ...dropOff,
          entranceLatitude: dropOff.latitude,
          entranceLongitude: dropOff.longitude,
        },
      });
    } else {
      setSelected({
        ...dropOff,
        entranceLatitude: dropOff.latitude,
        entranceLongitude: dropOff.longitude,
      });
      setRouteFallback(true);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearRoute = () => {
    setRouteCoords(null);
    setRouteInfo(null);
    setRouteFallback(false);
  };

  const clearFilters = () => {
    setSearch('');
    setArea('all');
    setVehicleType('all');
    setStatusFilter('all');
    setFreeOnly(false);
    setSortBy('distance');
    setReferencePoint(NAGPUR_CENTER);
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {/* Header + Live status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">{t('discover.title')}</h1>
          <div className="mt-1 flex items-center gap-2 text-xs sm:text-sm font-medium">
            <Radio className={`h-4 w-4 ${connected ? 'text-emerald-600' : 'text-amber-500'}`} />
            <span className={connected ? 'text-emerald-700' : 'text-amber-700'}>
              {connected ? t('discover.liveConnected') : t('discover.liveOffline')}
            </span>
          </div>
        </div>

        {/* Marker legend */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-emerald-600" /> {t('status.available')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-amber-500" /> {t('status.limited')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-red-600" /> {t('status.full')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-slate-500" /> {t('status.unknown')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-teal-600" /> {t('dropOff.title')}
          </span>
        </div>
      </div>

      {/* Assisted Mode toggle & opt-in proximity alert */}
      <div className="space-y-3 mb-5">
        <AssistedModeToggle />
        <DropOffAlertBanner
          recommendedDropOff={recommendedDropOff}
          onViewLocation={(dp) => handleNavigateDropOff(dp)}
        />
      </div>

      {/* Filters toolbar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm mb-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('discover.searchPlaceholder')}
              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <select
            value={area}
            onChange={(e) => {
              const val = e.target.value;
              setArea(val);
              const preset = NAGPUR_PRESET_AREAS.find((a) => a.id === val);
              if (preset) setReferencePoint({ lat: preset.lat, lng: preset.lng });
            }}
            className="md:col-span-2 h-11 rounded-xl border border-slate-300 px-3 text-sm bg-white"
          >
            <option value="all">{t('discover.allAreas')}</option>
            {NAGPUR_PRESET_AREAS.map((a) => (
              <option key={a.id} value={a.id}>{a.label}</option>
            ))}
          </select>

          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value)}
            className="md:col-span-2 h-11 rounded-xl border border-slate-300 px-3 text-sm bg-white"
          >
            <option value="all">{t('discover.allVehicles')}</option>
            <option value="two-wheeler">{t('common.vehicleLabels.two-wheeler')}</option>
            <option value="car">{t('common.vehicleLabels.car')}</option>
            <option value="auto">{t('common.vehicleLabels.auto')}</option>
            <option value="van">{t('common.vehicleLabels.van')}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="md:col-span-2 h-11 rounded-xl border border-slate-300 px-3 text-sm bg-white"
          >
            <option value="all">{t('discover.allStatuses')}</option>
            <option value="available">{t('status.available')}</option>
            <option value="limited">{t('status.limited')}</option>
            <option value="full">{t('status.full')}</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="md:col-span-2 h-11 rounded-xl border border-slate-300 px-3 text-sm bg-white font-medium"
          >
            <option value="distance">{t('discover.sortBy')}: {t('discover.sortDistance')}</option>
            <option value="available">{t('discover.sortBy')}: {t('discover.sortAvailable')}</option>
            <option value="walking">{t('discover.sortBy')}: {t('discover.sortWalking')}</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={(e) => setFreeOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              {t('discover.freeOnly')}
            </label>
            <button
              type="button"
              onClick={handleUseLocation}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-xs font-semibold text-navy-900"
            >
              <Crosshair className="h-3.5 w-3.5" />
              {t('home.useMyLocation')}
            </button>
          </div>
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-semibold text-slate-600 hover:text-navy-900 underline"
          >
            {t('discover.clearFilters')}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Map + Recommendations Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Map Column */}
        <div className="lg:col-span-7 lg:sticky lg:top-20 space-y-3">
          <ParkingMap
            locations={parkings}
            dropOffPoints={dropOffs}
            recommendedDropOffId={recommendedDropOff?._id}
            selectedId={selected?._id}
            selectedDropOffId={selectedDropOff?._id}
            onSelectLocation={(loc) => {
              setSelected(loc);
              setSelectedDropOff(null);
            }}
            onSelectDropOff={(dp) => {
              setSelectedDropOff(dp);
              setSelected(null);
            }}
            referencePoint={referencePoint}
            routeCoords={routeCoords}
            heightClass="h-[360px] sm:h-[440px] lg:h-[580px]"
          />

          {/* Active route summary or fallback */}
          {routeLoading && (
            <div className="rounded-xl bg-white border border-slate-200 p-3.5 text-sm text-slate-700">
              Calculating route to parking entrance...
            </div>
          )}

          {routeInfo && (
            <div className="rounded-xl bg-navy-900 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold flex items-center gap-2">
                  <Navigation className="h-4 w-4 text-emerald-400" />
                  {routeInfo.parking.name}
                </p>
                <p className="text-xs text-slate-200 mt-1">
                  {t('card.routeShown')} Driving: <strong>{routeInfo.distanceKm} km</strong> (~{routeInfo.durationMin} min)
                  {routeInfo.parking.walkingMeters && (
                    <> • {t('card.walkingTime')}: <strong>~{routeInfo.parking.walkingMinutes} min ({routeInfo.parking.walkingMeters}m)</strong></>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={getExternalMapUrl(
                    routeInfo.parking.entranceLatitude || routeInfo.parking.latitude,
                    routeInfo.parking.entranceLongitude || routeInfo.parking.longitude
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {t('card.openExternalMap')}
                </a>
                <button
                  type="button"
                  onClick={clearRoute}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/25"
                >
                  <X className="h-3.5 w-3.5" />
                  {t('card.clearRoute')}
                </button>
              </div>
            </div>
          )}

          {routeFallback && selected && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950">
              <p className="text-sm">{t('card.routeFallback')}</p>
              <div className="flex gap-2 shrink-0">
                <a
                  href={getOsmDirectionsUrl(
                    referencePoint.lat,
                    referencePoint.lng,
                    selected.entranceLatitude || selected.latitude,
                    selected.entranceLongitude || selected.longitude
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white"
                >
                  OpenStreetMap
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={getExternalMapUrl(
                    selected.entranceLatitude || selected.latitude,
                    selected.entranceLongitude || selected.longitude
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-2 text-xs font-semibold"
                >
                  Google Maps
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Recommendation Cards Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy-900">
              {loading ? t('common.loading') : `${parkings.length} ${t('home.nearbyTitle')}`}
            </h2>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : parkings.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
              <p className="text-slate-700 font-medium">{t('discover.noResults')}</p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white"
              >
                {t('discover.clearFilters')}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {parkings.map((parking) => (
                <ParkingCard
                  key={parking._id}
                  parking={parking}
                  assistedMode={assistedMode}
                  selected={selected && String(selected._id) === String(parking._id)}
                  onSelect={(loc) => setSelected(loc)}
                  onGetDirections={handleGetDirections}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Verified Passenger Drop-off Points Section */}
      <section id="dropoffs" className="mt-10 pt-8 border-t border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold text-navy-900">{t('dropOff.title')}</h2>
            <p className="text-sm text-slate-600 mt-0.5">{t('dropOff.subtitle')}</p>
          </div>
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
            {t('dropOff.trafficNote')}
          </p>
        </div>

        {dropOffs.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-slate-600 text-sm">
            {t('dropOff.noDropOffs')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {dropOffs.map((dp) => (
              <DropOffCard
                key={dp._id}
                dropOff={dp}
                recommended={recommendedDropOff && String(dp._id) === String(recommendedDropOff._id)}
                selected={selectedDropOff && String(dp._id) === String(selectedDropOff._id)}
                onSelect={(item) => setSelectedDropOff(item)}
                onNavigate={handleNavigateDropOff}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default DiscoverPage;
