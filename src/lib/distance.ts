interface LatLon {
  lat: number;
  lon: number;
}

const CITY_COORDS: Record<string, LatLon> = {
  київ: { lat: 50.4501, lon: 30.5234 },
  kyiv: { lat: 50.4501, lon: 30.5234 },
  kiev: { lat: 50.4501, lon: 30.5234 },
  львів: { lat: 49.8397, lon: 24.0297 },
  lviv: { lat: 49.8397, lon: 24.0297 },
  одеса: { lat: 46.4825, lon: 30.7233 },
  odesa: { lat: 46.4825, lon: 30.7233 },
  odessa: { lat: 46.4825, lon: 30.7233 },
  харків: { lat: 49.9935, lon: 36.2304 },
  kharkiv: { lat: 49.9935, lon: 36.2304 },
  дніпро: { lat: 48.4647, lon: 35.0462 },
  dnipro: { lat: 48.4647, lon: 35.0462 },
  запоріжжя: { lat: 47.8388, lon: 35.1396 },
  вінниця: { lat: 49.2331, lon: 28.4682 },
  полтава: { lat: 49.5883, lon: 34.5514 },
  чернівці: { lat: 48.2921, lon: 25.9358 },
  'івано-франківськ': { lat: 48.9226, lon: 24.7111 },
  тернопіль: { lat: 49.5535, lon: 25.5948 },
  луцьк: { lat: 50.7472, lon: 25.3254 },
  рівне: { lat: 50.6199, lon: 26.2516 },
  чернігів: { lat: 51.4982, lon: 31.2893 },
  черкаси: { lat: 49.4444, lon: 32.0598 },
  житомир: { lat: 50.2547, lon: 28.6587 },
  ужгород: { lat: 48.6208, lon: 22.2879 },
  миколаїв: { lat: 46.975, lon: 31.9946 },
  херсон: { lat: 46.6354, lon: 32.6169 },
  суми: { lat: 50.9077, lon: 34.7981 },
  варшава: { lat: 52.2297, lon: 21.0122 },
  warsaw: { lat: 52.2297, lon: 21.0122 },
  warszawa: { lat: 52.2297, lon: 21.0122 },
  краків: { lat: 50.0647, lon: 19.945 },
  krakow: { lat: 50.0647, lon: 19.945 },
  kraków: { lat: 50.0647, lon: 19.945 },
  вроцлав: { lat: 51.1079, lon: 17.0385 },
  wroclaw: { lat: 51.1079, lon: 17.0385 },
  wrocław: { lat: 51.1079, lon: 17.0385 },
  гданськ: { lat: 54.352, lon: 18.6466 },
  gdansk: { lat: 54.352, lon: 18.6466 },
  gdańsk: { lat: 54.352, lon: 18.6466 },
  познань: { lat: 52.4064, lon: 16.9252 },
  poznan: { lat: 52.4064, lon: 16.9252 },
  лодзь: { lat: 51.7592, lon: 19.456 },
  люблін: { lat: 51.2465, lon: 22.5684 },
  прага: { lat: 50.0755, lon: 14.4378 },
  prague: { lat: 50.0755, lon: 14.4378 },
  відень: { lat: 48.2082, lon: 16.3738 },
  vienna: { lat: 48.2082, lon: 16.3738 },
  берлін: { lat: 52.52, lon: 13.405 },
  berlin: { lat: 52.52, lon: 13.405 },
  мюнхен: { lat: 48.1351, lon: 11.582 },
  лондон: { lat: 51.5072, lon: -0.1276 },
  london: { lat: 51.5072, lon: -0.1276 },
  париж: { lat: 48.8566, lon: 2.3522 },
  paris: { lat: 48.8566, lon: 2.3522 },
  мадрид: { lat: 40.4168, lon: -3.7038 },
  рим: { lat: 41.9028, lon: 12.4964 },
  амстердам: { lat: 52.3676, lon: 4.9041 },
  будапешт: { lat: 47.4979, lon: 19.0402 },
  братислава: { lat: 48.1486, lon: 17.1077 },
  бухарест: { lat: 44.4268, lon: 26.1025 },
  ньюйорк: { lat: 40.7128, lon: -74.006 },
  'нью-йорк': { lat: 40.7128, lon: -74.006 },
  торонто: { lat: 43.6532, lon: -79.3832 },
  кишинів: { lat: 47.0105, lon: 28.8638 },
  вільнюс: { lat: 54.6872, lon: 25.2797 },
  рига: { lat: 56.9496, lon: 24.1052 },
  таллінн: { lat: 59.437, lon: 24.7536 },
};

const geoCache = new Map<string, LatLon | null>();

function haversineKm(a: LatLon, b: LatLon): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

async function resolveCityCoords(city: string): Promise<LatLon | null> {
  const normalized = city.trim().toLowerCase();
  if (!normalized) return null;
  if (CITY_COORDS[normalized]) return CITY_COORDS[normalized];
  if (geoCache.has(normalized)) return geoCache.get(normalized) ?? null;

  try {
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city.trim())}&count=1&language=uk&format=json`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: Array<{ latitude: number; longitude: number }> };
    const first = data.results?.[0];
    if (!first) {
      geoCache.set(normalized, null);
      return null;
    }
    const coords = { lat: first.latitude, lon: first.longitude };
    geoCache.set(normalized, coords);
    return coords;
  } catch {
    return null;
  }
}

export async function calculateCityDistanceKm(cityA: string, cityB: string): Promise<number> {
  if (!cityA.trim() || !cityB.trim()) return 0;
  if (cityA.trim().toLowerCase() === cityB.trim().toLowerCase()) return 0;
  const [coordsA, coordsB] = await Promise.all([resolveCityCoords(cityA), resolveCityCoords(cityB)]);
  if (!coordsA || !coordsB) return 0;
  return haversineKm(coordsA, coordsB);
}

export function generateFriendCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = () => alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}`;
}

export function normalizeInviteCode(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').trim();
  const compact = cleaned.replace(/-/g, '');
  if (compact.length === 6) {
    return `${compact.slice(0, 3)}-${compact.slice(3)}`;
  }
  return cleaned;
}
