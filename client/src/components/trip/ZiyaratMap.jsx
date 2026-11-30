import { useEffect } from 'react';
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function markerIcon(label, tone) {
  const background = tone === 'start' ? '#0f766e' : tone === 'stop' ? '#1d4ed8' : '#78716c';
  return L.divIcon({
    className: '',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:999px;background:${background};color:#fff;font:600 12px/1 sans-serif;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.35)">${label}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function Fit({ points }) {
  const map = useMap();
  const key = points.map((point) => point.join(',')).join(';');
  useEffect(() => {
    if (points.length) map.fitBounds(points, { padding: [24, 24], maxZoom: 14 });
  }, [map, key]);
  return null;
}

/** OpenStreetMap view. Loaded only when the Ziyarat tab is open. The map stays left-to-right. */
export default function ZiyaratMap({ places, start, stops }) {
  const numbered = new Map((stops || []).map((stop, index) => [stop.place.id, String(index + 1)]));
  const points = [[start.lat, start.lng], ...places.map((place) => [place.lat, place.lng])];
  const line = stops?.length ? [start, ...stops.map((stop) => stop.place)].map((point) => [point.lat, point.lng]) : [];

  return (
    <div className="h-[360px] overflow-hidden rounded-xl" dir="ltr">
      <MapContainer center={[start.lat, start.lng]} zoom={12} className="h-full w-full" scrollWheelZoom={false}>
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Fit points={points} />
        <Marker position={[start.lat, start.lng]} icon={markerIcon('S', 'start')} />
        {places.map((place) => (
          <Marker
            key={place.id}
            position={[place.lat, place.lng]}
            icon={markerIcon(numbered.get(place.id) || '·', numbered.has(place.id) ? 'stop' : 'idle')}
          />
        ))}
        {line.length > 1 && <Polyline positions={line} pathOptions={{ color: '#1d4ed8', weight: 4 }} />}
      </MapContainer>
    </div>
  );
}
