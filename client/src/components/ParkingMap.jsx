import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { getMarkerColor, NAGPUR_CENTER } from '../utils/formatters';

const ParkingMap = ({
  locations = [],
  dropOffPoints = [],
  recommendedDropOffId = null,
  selectedId = null,
  selectedDropOffId = null,
  onSelectLocation = () => {},
  onSelectDropOff = () => {},
  referencePoint = null,
  routeCoords = null,
  heightClass = 'h-[420px] lg:h-[600px]',
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const dropOffLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const refMarkerRef = useRef(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const center = referencePoint || NAGPUR_CENTER;
    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    dropOffLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update markers whenever locations or selection changes
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    locations.forEach((loc) => {
      const color = getMarkerColor(loc.availabilityStatus);
      const isSelected = selectedId && String(selectedId) === String(loc._id);
      const label = loc.availabilityStatus === 'unknown' ? '?' : String(loc.availableSpaces);

      const icon = L.divIcon({
        className: 'custom-parkease-icon',
        html: `<div class="parkease-marker ${isSelected ? 'parkease-marker-selected' : ''}" style="background:${color};width:${isSelected ? 44 : 36}px;height:${isSelected ? 44 : 36}px;">${label}</div>`,
        iconSize: isSelected ? [44, 44] : [36, 36],
        iconAnchor: isSelected ? [22, 22] : [18, 18],
      });

      const marker = L.marker([loc.latitude, loc.longitude], { icon });
      marker.bindTooltip(
        `<div style="font-size:12px;line-height:1.3;"><strong>${loc.name}</strong><br/>${
          loc.availabilityStatus === 'unknown'
            ? 'Unknown / Closed'
            : `${loc.availableSpaces} / ${loc.totalCapacity} free`
        }</div>`,
        { direction: 'top', offset: [0, -18] }
      );
      marker.on('click', () => onSelectLocation(loc));
      marker.addTo(layer);
    });
  }, [locations, selectedId, onSelectLocation]);

  // Render distinct square/diamond markers for drop-off points
  useEffect(() => {
    const map = mapRef.current;
    const layer = dropOffLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    dropOffPoints.forEach((dp) => {
      const isRec = recommendedDropOffId && String(recommendedDropOffId) === String(dp._id);
      const isSel = selectedDropOffId && String(selectedDropOffId) === String(dp._id);
      const bg =
        dp.status === 'Unavailable'
          ? '#64748B'
          : dp.status === 'Occupied'
          ? '#D97706'
          : isRec
          ? '#0D9488'
          : '#0284C7';
      const border = isRec ? '3px solid #FDE047' : '3px solid #FFFFFF';
      const size = isRec || isSel ? 40 : 32;
      const label = isRec ? '★D' : 'D';

      const icon = L.divIcon({
        className: 'custom-dropoff-icon',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;background:${bg};color:#ffffff;font-weight:800;font-size:${isRec ? 13 : 12}px;border:${border};border-radius:10px;box-shadow:0 3px 10px rgba(15,41,66,0.35);">${label}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([dp.latitude, dp.longitude], { icon });
      marker.bindTooltip(
        `<div style="font-size:12px;line-height:1.3;"><strong>${isRec ? '★ Recommended Drop-off' : 'Drop-off Point'}</strong><br/>${dp.name}<br/>${dp.status} • Traffic: ${dp.trafficLevel || 'Unknown'}</div>`,
        { direction: 'top', offset: [0, -16] }
      );
      marker.on('click', () => onSelectDropOff(dp));
      marker.addTo(layer);
    });
  }, [dropOffPoints, recommendedDropOffId, selectedDropOffId, onSelectDropOff]);

  // Update reference point marker (user location / searched destination)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (refMarkerRef.current) {
      map.removeLayer(refMarkerRef.current);
      refMarkerRef.current = null;
    }

    if (referencePoint?.lat && referencePoint?.lng) {
      const refIcon = L.divIcon({
        className: 'ref-pin',
        html: `<div style="width:18px;height:18px;background:#0F2942;border:3px solid #FFFFFF;border-radius:9999px;box-shadow:0 0 0 6px rgba(15,41,66,0.2);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      refMarkerRef.current = L.marker([referencePoint.lat, referencePoint.lng], { icon: refIcon })
        .bindTooltip('Selected Destination / You', { direction: 'top' })
        .addTo(map);
    }
  }, [referencePoint]);

  // Pan to selected location or fit locations
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (routeCoords && routeCoords.length > 1) return;

    if (selectedId) {
      const loc = locations.find((l) => String(l._id) === String(selectedId));
      if (loc) {
        map.setView([loc.latitude, loc.longitude], Math.max(map.getZoom(), 15), { animate: true });
      }
      return;
    }

    if (selectedDropOffId) {
      const dp = dropOffPoints.find((d) => String(d._id) === String(selectedDropOffId));
      if (dp) {
        map.setView([dp.latitude, dp.longitude], Math.max(map.getZoom(), 16), { animate: true });
      }
      return;
    }

    const allCoords = [
      ...locations.map((l) => [l.latitude, l.longitude]),
      ...dropOffPoints.map((d) => [d.latitude, d.longitude]),
    ];

    if (allCoords.length > 0) {
      const bounds = L.latLngBounds(allCoords);
      if (referencePoint?.lat && referencePoint?.lng) {
        bounds.extend([referencePoint.lat, referencePoint.lng]);
      }
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    } else if (referencePoint?.lat && referencePoint?.lng) {
      map.setView([referencePoint.lat, referencePoint.lng], 14);
    }
  }, [locations, dropOffPoints, selectedId, selectedDropOffId, referencePoint, routeCoords]);

  // Draw driving route polyline
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (routeCoords && routeCoords.length > 1) {
      const line = L.polyline(routeCoords, {
        color: '#0F2942',
        weight: 5,
        opacity: 0.85,
      }).addTo(layer);
      map.fitBounds(line.getBounds(), { padding: [45, 45] });
    }
  }, [routeCoords]);

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm`}>
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};

export default ParkingMap;
