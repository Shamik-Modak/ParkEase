import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, Crosshair, MapPin, QrCode, CheckCircle2, ArrowRight, Radio } from 'lucide-react';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useSocket } from '../context/SocketContext';
import { useAssistedMode } from '../context/AssistedModeContext';
import { NAGPUR_PRESET_AREAS } from '../utils/formatters';
import ParkingCard from '../components/ParkingCard';
import AssistedModeToggle from '../components/AssistedModeToggle';
import DropOffCard from '../components/DropOffCard';

const HomePage = () => {
  const { t } = useLanguage();
  const { socket } = useSocket();
  const { assistedMode } = useAssistedMode();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [nearby, setNearby] = useState([]);
  const [dropOffs, setDropOffs] = useState([]);
  const [recommendedDropOffId, setRecommendedDropOffId] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchNearby = async () => {
    try {
      const { data } = await api.get(assistedMode ? '/parkings?assisted=true' : '/parkings?sortBy=available');
      setNearby((data.data || []).slice(0, 6));
    } catch {
      setNearby([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNearby();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistedMode]);

  useEffect(() => {
    if (!assistedMode) {
      setDropOffs([]);
      setRecommendedDropOffId(null);
      return;
    }
    api
      .get('/dropoffs')
      .then((res) => {
        setDropOffs((res.data.data || []).slice(0, 3));
        setRecommendedDropOffId(res.data.recommendedId || null);
      })
      .catch(() => setDropOffs([]));
  }, [assistedMode]);

  // Live availability updates
  useEffect(() => {
    if (!socket) return;
    const handleUpdate = (updated) => {
      setNearby((prev) => prev.map((p) => (String(p._id) === String(updated._id) ? { ...p, ...updated } : p)));
    };
    socket.on('parking:updated', handleUpdate);
    return () => socket.off('parking:updated', handleUpdate);
  }, [socket]);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('search', query.trim());
    navigate(`/discover?${params.toString()}`);
  };

  const handleUseLocation = () => {
    setLocError('');
    if (!navigator.geolocation) {
      setLocError('Location service is not supported on this browser. Please select an area below.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        navigate(`/discover?lat=${pos.coords.latitude.toFixed(5)}&lng=${pos.coords.longitude.toFixed(5)}`);
      },
      () => {
        setLocating(false);
        setLocError('Could not access current location. Showing Nagpur preset areas below.');
      },
      { timeout: 8000 }
    );
  };

  const handleQuickArea = (area) => {
    navigate(`/discover?area=${encodeURIComponent(area.id)}&lat=${area.lat}&lng=${area.lng}`);
  };

  return (
    <div>
      {/* Hero section — calm, high-contrast navy blue */}
      <section className="bg-navy-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-emerald-300 mb-5">
              <Radio className="h-4 w-4" />
              <span>{t('tagline')}</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {t('home.heroTitle')}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
              {t('home.heroSubtitle')}
            </p>

            {/* Search bar */}
            <form onSubmit={handleSearch} className="mt-8 bg-white rounded-2xl p-2 shadow-xl flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="h-5 w-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('home.searchPlaceholder')}
                  className="w-full h-12 pl-11 pr-4 rounded-xl text-slate-900 placeholder:text-slate-400 text-base border-0 bg-transparent focus:ring-0"
                />
              </div>
              <button
                type="button"
                onClick={handleUseLocation}
                disabled={locating}
                className="h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 text-navy-900 font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-slate-100 whitespace-nowrap disabled:opacity-60"
              >
                <Crosshair className="h-4 w-4" />
                {locating ? t('home.locating') : t('home.useMyLocation')}
              </button>
              <button
                type="submit"
                className="h-12 px-6 rounded-xl bg-emerald-600 text-white font-bold text-base inline-flex items-center justify-center gap-2 hover:bg-emerald-700 whitespace-nowrap transition-colors"
              >
                {t('home.findParkingBtn')}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {locError && (
              <p className="mt-2.5 text-sm text-amber-200">{locError}</p>
            )}

            {/* Assisted Mode Toggle (no medical disclosure asked) */}
            <div className="mt-6 max-w-2xl">
              <AssistedModeToggle dark />
            </div>

            {/* Quick area chips */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 mr-1">
                {t('home.quickAreas')}:
              </span>
              {NAGPUR_PRESET_AREAS.map((area) => (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => handleQuickArea(area)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 px-4 py-1.5 text-sm font-semibold text-white transition-colors"
                >
                  <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                  {area.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How ParkEase works */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:py-12">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 text-center">
          {t('home.howItWorksTitle')}
        </h2>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <div className="h-12 w-12 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center mb-4">
              <Search className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-navy-900">{t('home.step1Title')}</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t('home.step1Desc')}</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-navy-900">{t('home.step2Title')}</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t('home.step2Desc')}</p>
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <div className="h-12 w-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-4">
              <QrCode className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-navy-900">{t('home.step3Title')}</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t('home.step3Desc')}</p>
          </div>
        </div>
      </section>

      {/* Verified Drop-off Points preview when Assisted Mode is ON */}
      {assistedMode && dropOffs.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-2xl font-extrabold text-teal-900">{t('dropOff.title')}</h2>
              <p className="text-sm text-slate-600">{t('dropOff.subtitle')}</p>
            </div>
            <Link
              to="/discover#dropoffs"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-700 hover:text-teal-800"
            >
              {t('home.viewAllMap')}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {dropOffs.map((dp) => (
              <DropOffCard
                key={dp._id}
                dropOff={dp}
                recommended={String(dp._id) === String(recommendedDropOffId)}
                onNavigate={() => navigate(`/discover?dropoff=${dp._id}#dropoffs`)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Nearby parking locations */}
      <section className="mx-auto max-w-7xl px-4 pb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <h2 className="text-2xl font-extrabold text-navy-900">{t('home.nearbyTitle')}</h2>
          <Link
            to="/discover"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 hover:text-emerald-800"
          >
            {t('home.viewAllMap')}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-56 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {nearby.map((parking) => (
              <ParkingCard
                key={parking._id}
                parking={parking}
                compact
                assistedMode={assistedMode}
                onGetDirections={() => navigate(`/discover?selected=${parking._id}`)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default HomePage;
