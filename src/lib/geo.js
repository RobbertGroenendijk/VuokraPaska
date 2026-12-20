export const HELSINKI = [60.1699, 24.9384];
// Helsinki with a little margin, used to keep the map and address search in the city.
export const BOUNDS = [
  [60.08, 24.75],
  [60.32, 25.27],
];

export function distanceMeters([lat1, lon1], [lat2, lon2]) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Address lookup with OpenStreetMap's free Nominatim service (max ~1 request per second).
const NOMINATIM = 'https://nominatim.openstreetmap.org';

function formatAddress(a = {}) {
  const street = [a.road ?? a.pedestrian ?? a.footway, a.house_number].filter(Boolean).join(' ');
  const area = [a.postcode, a.suburb ?? a.city_district ?? a.quarter].filter(Boolean).join(' ');
  return [street, area].filter(Boolean).join(', ');
}

export async function searchAddress(query, signal) {
  const [[south, west], [north, east]] = BOUNDS;
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
    viewbox: `${west},${north},${east},${south}`,
    bounded: '1',
    'accept-language': 'fi,en',
  });
  const res = await fetch(`${NOMINATIM}/search?${params}`, { signal });
  if (!res.ok) throw new Error('Address search is not available right now.');
  const rows = await res.json();
  return rows.map((r) => ({
    id: r.place_id,
    label: formatAddress(r.address) || r.display_name.split(',').slice(0, 2).join(','),
    detail: r.display_name,
    latlng: [Number(r.lat), Number(r.lon)],
  }));
}

export async function reverseGeocode([lat, lon]) {
  const params = new URLSearchParams({ lat, lon, format: 'jsonv2', zoom: '18', addressdetails: '1', 'accept-language': 'fi,en' });
  const res = await fetch(`${NOMINATIM}/reverse?${params}`);
  if (!res.ok) return '';
  const r = await res.json();
  return formatAddress(r.address);
}
