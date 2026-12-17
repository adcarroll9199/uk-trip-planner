import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeCode, summarizeForecast, formatTemp, defaultUnit, distanceKm, placeLabelFromNominatim, placeLabelFromBigDataCloud, coordsLabel } from '../js/weather.js';

// A trimmed Open-Meteo response (timezone=auto, so times are local to the place)
const SAMPLE = {
  current: { time: '2027-06-03T10:15', temperature_2m: 17.6, weather_code: 2, is_day: 1, wind_speed_10m: 14.2 },
  hourly: {
    time: Array.from({ length: 48 }, (_, i) => `2027-06-0${3 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`),
    temperature_2m: Array.from({ length: 48 }, (_, i) => 10 + (i % 24) / 2),
    weather_code: Array.from({ length: 48 }, (_, i) => (i % 24 < 14 ? 2 : 61)),
    precipitation_probability: Array.from({ length: 48 }, (_, i) => (i % 24 < 14 ? 10 : 70)),
  },
  daily: {
    time: ['2027-06-03', '2027-06-04'],
    temperature_2m_max: [21.4, 19],
    temperature_2m_min: [11.2, 10],
    precipitation_probability_max: [70, 40],
    weather_code: [61, 3],
  },
};

test('describeCode maps WMO codes to a label and icon', () => {
  assert.equal(describeCode(0).label, 'Clear');
  assert.equal(describeCode(0, false).icon, '🌙');
  assert.equal(describeCode(2).label, 'Partly cloudy');
  assert.equal(describeCode(63).label, 'Rain');
  assert.equal(describeCode(95).label, 'Thunderstorm');
  assert.equal(describeCode(999).label, 'Unknown');
});

test('summarizeForecast picks current, today high/low and the next 8 hours from now', () => {
  const s = summarizeForecast(SAMPLE);
  assert.equal(s.current.temp, 17.6);
  assert.equal(s.current.label, 'Partly cloudy');
  assert.equal(s.current.wind, 14.2);
  assert.equal(s.today.hi, 21.4);
  assert.equal(s.today.lo, 11.2);
  assert.equal(s.today.rain, 70);
  assert.equal(s.today.label, 'Rain');
  assert.equal(s.hours.length, 8);
  assert.equal(s.hours[0].time, '10:00'); // starts at the current hour
  assert.equal(s.hours[4].time, '14:00');
  assert.equal(s.hours[4].rain, 70);
  assert.equal(s.hours[7].time, '17:00');
});

test('summarizeForecast copes with missing sections', () => {
  const s = summarizeForecast({ current: SAMPLE.current });
  assert.equal(s.current.temp, 17.6);
  assert.equal(s.today, null);
  assert.deepEqual(s.hours, []);
  assert.equal(summarizeForecast(null), null);
});

test('formatTemp rounds and converts', () => {
  assert.equal(formatTemp(17.6, 'C'), '18°C');
  assert.equal(formatTemp(17.6, 'F'), '64°F');
  assert.equal(formatTemp(-0.4, 'C'), '0°C');
  assert.equal(formatTemp(null, 'C'), '–');
});

test('defaultUnit uses °F for US English, °C otherwise', () => {
  assert.equal(defaultUnit('en-US'), 'F');
  assert.equal(defaultUnit('en-GB'), 'C');
  assert.equal(defaultUnit(undefined), 'C');
});

test('distanceKm measures roughly correct distances', () => {
  const d = distanceKm({ lat: 51.5074, lng: -0.1278 }, { lat: 51.4545, lng: -2.5879 }); // London → Bristol
  assert.ok(d > 165 && d < 175, String(d));
  assert.equal(Math.round(distanceKm({ lat: 1, lng: 1 }, { lat: 1, lng: 1 })), 0);
});

test('placeLabelFromNominatim names the town and region', () => {
  assert.equal(placeLabelFromNominatim({ city: 'Bath', state: 'England', country: 'United Kingdom' }), 'Bath, England');
  assert.equal(placeLabelFromNominatim({ village: 'Glenfinnan', county: 'Highland', state: 'Scotland' }), 'Glenfinnan, Scotland');
  assert.equal(placeLabelFromNominatim({ suburb: 'Covent Garden', city: 'London', state: 'England' }), 'London, England');
  assert.equal(placeLabelFromNominatim({ county: 'Wiltshire', state: 'England' }), 'Wiltshire, England');
  assert.equal(placeLabelFromNominatim({ city: 'Singapore', country: 'Singapore' }), 'Singapore');
  assert.equal(placeLabelFromNominatim({}), '');
  assert.equal(placeLabelFromNominatim(undefined), '');
});

test('placeLabelFromBigDataCloud names the town and region', () => {
  assert.equal(placeLabelFromBigDataCloud({ city: 'San Jose', locality: 'San Jose', principalSubdivision: 'California' }), 'San Jose, California');
  assert.equal(placeLabelFromBigDataCloud({ city: '', locality: 'Amesbury', principalSubdivision: 'England' }), 'Amesbury, England');
  assert.equal(placeLabelFromBigDataCloud({}), '');
});

test('coordsLabel is a readable fallback', () => {
  assert.equal(coordsLabel({ lat: 51.381, lng: -2.359 }), '51.38°N, 2.36°W');
  assert.equal(coordsLabel({ lat: -33.868, lng: 151.209 }), '33.87°S, 151.21°E');
});
