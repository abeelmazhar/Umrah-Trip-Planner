/**
 * Ziyarat route planner. Pure: no database, no network, and no clock of its own.
 * Pass `now` in. Distances and driving times are estimates, not a navigation engine.
 */
const PLACES = require('../data/ziyarat');
const { calendarDay, riyadhMinutes } = require('../utils/riyadh');

const EARTH_M = 6371000;
// Straight-line distance is shorter than the road. 1.4 is a rough city factor.
const ROAD_FACTOR = 1.4;
// A cautious city speed, including stops. Not a live traffic reading.
const SPEED_KMH = 30;
const MAX_STOPS = 8;
const MAX_PLANS = 10;
const SAUDI = { minLat: 16, maxLat: 32.5, minLng: 34, maxLng: 56 };

const rad = (d) => (d * Math.PI) / 180;

function distanceMeters(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function inSaudi(lat, lng) {
  return lat >= SAUDI.minLat && lat <= SAUDI.maxLat && lng >= SAUDI.minLng && lng <= SAUDI.maxLng;
}

function listPlaces(city) {
  if (city !== 'Makkah' && city !== 'Madinah') throw new Error('City must be Makkah or Madinah');
  return PLACES.filter((place) => place.city === city && !place.startOnly);
}

function startPoint(city) {
  const point = PLACES.find((place) => place.city === city && place.startOnly);
  if (!point) throw new Error('City must be Makkah or Madinah');
  return point;
}

function clockMinutes(value) {
  if (typeof value === 'number') return value;
  const [h, m] = String(value || '').split(':').map(Number);
  return h * 60 + m;
}

/** Mosque hours follow that day's Fajr and Isha. `prayerTimesForDay` is prayerTimes(). */
function openStatus(place, now, prayerTimesForDay) {
  const type = place.hours?.type;
  const minutes = now instanceof Date ? riyadhMinutes(now) : now;
  if (type === 'always' && place.hours.outdoor) {
    const hot = minutes >= 11 * 60 && minutes < 16 * 60;
    return { status: 'outdoor', label: hot ? 'Outdoor – hot at midday' : 'Outdoor', hot };
  }
  if (type === 'always') return { status: 'open', label: 'Open now', hot: false };
  if (type === 'fixed') return { status: 'check', label: 'Check hours', hot: false };
  if (type === 'prayer') {
    const fajr = clockMinutes(prayerTimesForDay?.minutes?.fajr ?? prayerTimesForDay?.fajr);
    const isha = clockMinutes(prayerTimesForDay?.minutes?.isha ?? prayerTimesForDay?.isha);
    const close = isha + 60;
    const open = close >= 24 * 60
      ? minutes >= fajr || minutes < close - 24 * 60
      : minutes >= fajr && minutes < close;
    return { status: open ? 'open' : 'closed', label: open ? 'Open now' : 'Closed', hot: false };
  }
  throw new Error('Unknown hours type');
}

/** Nearest neighbour from `start`. Kept separate so a better order can replace it. */
function nearestNeighbour(start, places) {
  const left = places.slice();
  const order = [];
  let current = start;
  while (left.length) {
    let best = 0;
    let bestDistance = Infinity;
    left.forEach((place, index) => {
      const distance = distanceMeters(current, place);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    current = left.splice(best, 1)[0];
    order.push(current);
  }
  return order;
}

function planRoute({ city, start, placeIds }) {
  if (!Array.isArray(placeIds) || placeIds.length > MAX_STOPS) throw new Error('At most 8 stops');
  if (new Set(placeIds).size !== placeIds.length) throw new Error('Duplicate place');
  const chosen = placeIds.map((id) => {
    const place = PLACES.find((item) => item.id === id && item.city === city && !item.startOnly);
    if (!place) throw new Error(`Unknown place: ${id}`);
    return place;
  });
  const origin = start || startPoint(city);
  const ordered = nearestNeighbour(origin, chosen);
  let cursor = origin;
  let elapsed = 0;
  let totalMeters = 0;
  const stops = ordered.map((place) => {
    const roadMeters = Math.round(distanceMeters(cursor, place) * ROAD_FACTOR);
    const legMinutes = Math.round((roadMeters / 1000 / SPEED_KMH) * 60);
    elapsed += legMinutes;
    totalMeters += roadMeters;
    const stop = {
      place,
      legMeters: roadMeters,
      legMinutes,
      arriveOffsetMin: elapsed,
    };
    elapsed += place.visitMinutes;
    cursor = place;
    return stop;
  });
  const driveMinutes = stops.reduce((sum, stop) => sum + stop.legMinutes, 0);
  const visitMinutes = stops.reduce((sum, stop) => sum + stop.place.visitMinutes, 0);
  return {
    start: origin,
    stops,
    totalMeters,
    driveMinutes,
    visitMinutes,
    totalMinutes: driveMinutes + visitMinutes,
  };
}

function googleMapsDirectionsUrl(start, stops) {
  const coord = (point) => `${point.lat},${point.lng}`;
  const last = stops[stops.length - 1];
  const params = new URLSearchParams({
    api: '1',
    origin: coord(start),
    destination: coord(last),
    travelmode: 'driving',
  });
  const middle = stops.slice(0, -1).map(coord).join('|');
  if (middle) params.set('waypoints', middle);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function cityOnDay(stays, day) {
  const match = (stays || []).filter((stay) => {
    const start = calendarDay(stay.checkIn);
    const end = calendarDay(stay.checkOut);
    return start && end && start <= day && day < end;
  });
  return match.length ? match[match.length - 1].city : null;
}

function validatePlans(trip, plans, now = new Date()) {
  if (!Array.isArray(plans) || plans.length > MAX_PLANS) throw new Error('At most 10 ziyarat plans');
  const days = new Set();
  return plans.map((plan) => {
    const day = calendarDay(plan?.day);
    if (!day) throw new Error('Each plan needs a day');
    if (days.has(day)) throw new Error('One plan per day');
    days.add(day);
    const city = cityOnDay(trip.stays, day);
    if (!city) throw new Error('Day is outside the trip');
    if (plan.city !== city) throw new Error('City does not match the stay on that day');
    const placeIds = plan.placeIds || [];
    if (!Array.isArray(placeIds) || placeIds.length > MAX_STOPS) throw new Error('At most 8 stops');
    if (new Set(placeIds).size !== placeIds.length) throw new Error('Duplicate place');
    placeIds.forEach((id) => {
      const place = PLACES.find((item) => item.id === id && item.city === city && !item.startOnly);
      if (!place) throw new Error(`Unknown place: ${id}`);
    });
    return {
      day: new Date(`${day}T00:00:00.000Z`),
      city,
      placeIds,
      createdAt: plan.createdAt ? new Date(plan.createdAt) : now,
    };
  });
}

module.exports = {
  PLACES,
  ROAD_FACTOR,
  SPEED_KMH,
  distanceMeters,
  inSaudi,
  listPlaces,
  startPoint,
  openStatus,
  nearestNeighbour,
  planRoute,
  googleMapsDirectionsUrl,
  cityOnDay,
  validatePlans,
};
