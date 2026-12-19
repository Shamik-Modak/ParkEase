export const NAGPUR_CENTER = { lat: 21.1458, lng: 79.0882 };

export const DURATION_OPTIONS = [
  { minutes: 5, label: '5 min' },
  { minutes: 10, label: '10 min' },
  { minutes: 15, label: '15 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 45, label: '45 min' },
  { minutes: 60, label: '1 hr' },
];

export const formatCountdown = (remainingMs) => {
  const absSecs = Math.max(0, Math.floor(Math.abs(remainingMs) / 1000));
  const hrs = Math.floor(absSecs / 3600);
  const mins = Math.floor((absSecs % 3600) / 60);
  const secs = absSecs % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
};

export const notifySessionChanged = () => {
  window.dispatchEvent(new Event('parkease:session-changed'));
};

export const NAGPUR_PRESET_AREAS = [
  { id: 'Sitabuldi', label: 'Sitabuldi', lat: 21.1430, lng: 79.0825 },
  { id: 'Dharampeth', label: 'Dharampeth', lat: 21.1436, lng: 79.0600 },
  { id: 'Sadar', label: 'Sadar', lat: 21.1610, lng: 79.0785 },
];

export const getOrCreateGuestToken = () => {
  const key = 'parkease_guest_token';
  let token = localStorage.getItem(key);
  if (!token || token.length < 8) {
    token = `GST-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`.toUpperCase();
    localStorage.setItem(key, token);
  }
  return token;
};

export const formatTimeAgo = (dateInput, justNowText = 'just now') => {
  if (!dateInput) return '—';
  const diffMs = Date.now() - new Date(dateInput).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return justNowText;
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
};

export const formatDuration = (startTime, endTime = null) => {
  const start = new Date(startTime).getTime();
  const end = endTime ? new Date(endTime).getTime() : Date.now();
  const totalMins = Math.max(0, Math.floor((end - start) / 60000));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins} min`;
  return `${hrs}h ${mins}m`;
};

export const getMarkerColor = (status) => {
  switch (status) {
    case 'available':
      return '#16A34A'; // green
    case 'limited':
      return '#D97706'; // amber/yellow
    case 'full':
      return '#DC2626'; // red
    default:
      return '#64748B'; // slate grey
  }
};

export const getStatusBadgeClasses = (status) => {
  switch (status) {
    case 'available':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'limited':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'full':
      return 'bg-red-50 text-red-800 border-red-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
};

export const getExternalMapUrl = (lat, lng, label = 'Parking Entrance') =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}&travelmode=driving`;

export const getOsmDirectionsUrl = (fromLat, fromLng, toLat, toLng) =>
  `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${fromLat}%2C${fromLng}%3B${toLat}%2C${toLng}`;

/**
 * Fetch driving route polyline from public OSRM server (OpenStreetMap based, free).
 * Falls back gracefully if the public router is unreachable.
 */
export const fetchOsrmRoute = async (fromLat, fromLng, toLat, toLng) => {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes?.length) return null;
    const route = data.routes[0];
    return {
      coordinates: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      distanceKm: Number((route.distance / 1000).toFixed(2)),
      durationMin: Math.max(1, Math.round(route.duration / 60)),
    };
  } catch {
    return null;
  }
};
