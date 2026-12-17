// Weather: free Open-Meteo forecast (no account or key needed) plus small pure helpers.
// Pure functions here are unit-tested in tests/weather.test.js.

// WMO weather codes used by Open-Meteo → readable label + emoji icon
const CODES = [
  [[0], 'Clear', '☀️', '🌙'],
  [[1], 'Mostly clear', '🌤️', '🌙'],
  [[2], 'Partly cloudy', '⛅', '☁️'],
  [[3], 'Overcast', '☁️'],
  [[45, 48], 'Fog', '🌫️'],
  [[51, 53, 55, 56, 57], 'Drizzle', '🌦️'],
  [[61, 63, 65, 66, 67], 'Rain', '🌧️'],
  [[71, 73, 75, 77], 'Snow', '🌨️'],
  [[80, 81, 82], 'Showers', '🌦️'],
  [[85, 86], 'Snow showers', '🌨️'],
  [[95, 96, 99], 'Thunderstorm', '⛈️'],
];

export function describeCode(code, isDay = true) {
  const row = CODES.find(([codes]) => codes.includes(code));
  if (!row) return { label: 'Unknown', icon: '🌡️' };
  const [, label, dayIcon, nightIcon] = row;
  return { label, icon: !isDay && nightIcon ? nightIcon : dayIcon };
}

// Turns an Open-Meteo response into what the card shows: now, today's range, next 8 hours.
export function summarizeForecast(json) {
  if (!json || !json.current) return null;
  const c = json.current;
  const current = { temp: c.temperature_2m, wind: c.wind_speed_10m, isDay: c.is_day !== 0, ...describeCode(c.weather_code, c.is_day !== 0) };
  const day = (c.time || '').slice(0, 10);

  let today = null;
  const d = json.daily;
  const di = d && d.time ? d.time.indexOf(day) : -1;
  if (di >= 0) {
    today = { hi: d.temperature_2m_max[di], lo: d.temperature_2m_min[di], rain: d.precipitation_probability_max?.[di] ?? null, ...describeCode(d.weather_code?.[di]) };
  }

  let hours = [];
  const h = json.hourly;
  if (h && h.time) {
    const start = h.time.indexOf((c.time || '').slice(0, 13) + ':00'); // the current hour
    if (start >= 0) {
      hours = h.time.slice(start, start + 8).map((t, k) => ({
        time: t.slice(11, 16),
        temp: h.temperature_2m[start + k],
        rain: h.precipitation_probability?.[start + k] ?? null,
        ...describeCode(h.weather_code?.[start + k]),
      }));
    }
  }
  return { current, today, hours };
}

export function formatTemp(celsius, unit) {
  if (typeof celsius !== 'number' || Number.isNaN(celsius)) return '–';
  const v = unit === 'F' ? celsius * 9 / 5 + 32 : celsius;
  return `${Math.round(v) || 0}°${unit}`; // `|| 0` avoids showing "-0"
}

export function defaultUnit(locale) {
  return /^en-US$/i.test(locale || '') ? 'F' : 'C';
}

// Great-circle distance, used to decide whether we've moved far enough to refetch
export function distanceKm(a, b) {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export async function fetchForecast({ lat, lng }) {
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(3) + '&longitude=' + lng.toFixed(3)
    + '&current=temperature_2m,weather_code,is_day,wind_speed_10m'
    + '&hourly=temperature_2m,weather_code,precipitation_probability'
    + '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code'
    + '&timezone=auto&forecast_days=2';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Forecast unavailable');
  return res.json();
}

// "Town, Region" from a Nominatim reverse-lookup address, e.g. "Bath, England". '' if nothing usable.
export function placeLabelFromNominatim(a) {
  if (!a) return '';
  const town = a.city || a.town || a.village || a.hamlet || a.municipality || a.suburb || a.city_district || a.county || '';
  const region = a.state || a.region || a.country || '';
  return joinPlace(town, region);
}

// Same idea for BigDataCloud's free reverse lookup (the backup service)
export function placeLabelFromBigDataCloud(j) {
  if (!j) return '';
  return joinPlace(j.city || j.locality || '', j.principalSubdivision || j.countryName || '');
}

function joinPlace(town, region) {
  if (!town) return ''; // a region alone ("England") is too vague to be useful
  return region && region !== town ? `${town}, ${region}` : town;
}

// Last resort when no lookup service answers: "51.38°N, 2.36°W"
export function coordsLabel({ lat, lng }) {
  const f = (v, pos, neg) => `${Math.abs(v).toFixed(2)}°${v >= 0 ? pos : neg}`;
  return `${f(lat, 'N', 'S')}, ${f(lng, 'E', 'W')}`;
}
