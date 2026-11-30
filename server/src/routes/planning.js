// Public planning endpoints that need no login and no database.
const router = require('express').Router();
const { crowdLevel, PRAYERS } = require('../services/crowdService');
const { prayerTimes } = require('../services/prayerTimesService');
const { bestTimes } = require('../services/bestTimesService');
const { miqatFor, ORIGIN_REGIONS, MIQATS } = require('../services/miqatService');
const { TRANSPORT, CITIES } = require('../services/costService');
const { RATES, RATES_AS_OF } = require('../services/currencyService');
const { EXPENSE_CATEGORIES, DEFAULT_BUDGET } = require('../services/budgetService');
const { atRiyadh, riyadhDay } = require('../utils/riyadh');
const ziyarat = require('../services/ziyaratService');

const MAX_DAYS = 31;
const bad = (res, err) => res.status(400).json({ message: err.message });

function dateRange(start, days) {
  const n = days === undefined ? 1 : Number(days);
  if (!Number.isInteger(n) || n < 1 || n > MAX_DAYS) throw new Error(`days must be between 1 and ${MAX_DAYS}`);
  const d = new Date(`${start}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(start)) || Number.isNaN(d.getTime())) throw new Error('date must be YYYY-MM-DD');
  return Array.from({ length: n }, (_, i) => new Date(d.getTime() + i * 86400000).toISOString().slice(0, 10));
}

// GET /api/crowd?date=YYYY-MM-DD&prayer=fajr
router.get('/crowd', (req, res) => {
  const { date, prayer } = req.query;
  if (!date) return res.status(400).json({ message: 'date query parameter is required (YYYY-MM-DD)' });
  try {
    const result = crowdLevel(date, prayer);
    if (!prayer) result.prayers = Object.fromEntries(PRAYERS.map((p) => [p, crowdLevel(date, p).level]));
    return res.json(result);
  } catch (err) {
    return bad(res, err);
  }
});

// GET /api/prayer-times?city=Makkah&date=YYYY-MM-DD&days=7
router.get('/prayer-times', (req, res) => {
  try {
    const days = dateRange(req.query.date, req.query.days);
    res.json(days.map((d) => prayerTimes(req.query.city, d)));
  } catch (err) {
    bad(res, err);
  }
});

// GET /api/best-times?city=Makkah&date=YYYY-MM-DD&days=7
router.get('/best-times', (req, res) => {
  try {
    const days = dateRange(req.query.date, req.query.days);
    res.json(days.map((d) => bestTimes(req.query.city, d)));
  } catch (err) {
    bad(res, err);
  }
});

// GET /api/miqat?origin=south-asia&firstCity=Makkah
router.get('/miqat', (req, res) => {
  try {
    res.json(miqatFor(req.query.origin, req.query.firstCity || 'Makkah'));
  } catch (err) {
    bad(res, err);
  }
});

// GET /api/meta — options the client needs to build forms
router.get('/meta', (req, res) => {
  res.json({
    cities: CITIES,
    transport: TRANSPORT,
    originRegions: ORIGIN_REGIONS,
    miqats: MIQATS,
    currencies: RATES,
    ratesAsOf: RATES_AS_OF,
    expenseCategories: EXPENSE_CATEGORIES,
    defaultBudget: DEFAULT_BUDGET,
  });
});

function publicPlace(place) {
  return {
    id: place.id,
    city: place.city,
    name: place.name,
    nameAr: place.nameAr,
    category: place.category,
    lat: place.lat,
    lng: place.lng,
    hours: place.hours,
    visitMinutes: place.visitMinutes,
    bestTime: place.bestTime,
    bestTimeAr: place.bestTimeAr,
    note: place.note,
    noteAr: place.noteAr,
    menOnly: Boolean(place.menOnly),
  };
}

function momentFor(date, now) {
  return date === riyadhDay(now) ? now : atRiyadh(date, 9, 0);
}

// GET /api/ziyarat?city=Madinah&date=YYYY-MM-DD
router.get('/ziyarat', (req, res) => {
  const date = String(req.query.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ message: 'date must be YYYY-MM-DD' });
  try {
    const city = req.query.city;
    const now = momentFor(date, new Date());
    const times = prayerTimes(city, date);
    res.json({
      city,
      date,
      start: publicPlace(ziyarat.startPoint(city)),
      places: ziyarat.listPlaces(city).map((place) => ({
        ...publicPlace(place),
        open: ziyarat.openStatus(place, now, times),
      })),
    });
  } catch (err) {
    bad(res, err);
  }
});

// GET /api/ziyarat/route?city=Madinah&places=quba,uhud&fromLat=&fromLng=
router.get('/ziyarat/route', (req, res) => {
  try {
    const city = req.query.city;
    const placeIds = String(req.query.places || '').split(',').map((id) => id.trim()).filter(Boolean);
    let start = null;
    if (req.query.fromLat != null || req.query.fromLng != null) {
      const lat = Number(req.query.fromLat);
      const lng = Number(req.query.fromLng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !ziyarat.inSaudi(lat, lng)) {
        throw new Error('Location must be inside Saudi Arabia');
      }
      start = { lat, lng, name: 'Current location', nameAr: 'موقعي الحالي' };
    }
    const route = ziyarat.planRoute({ city, start, placeIds });
    res.json({
      ...route,
      start: publicPlace(route.start),
      stops: route.stops.map((stop) => ({ ...stop, place: publicPlace(stop.place) })),
      mapsUrl: route.stops.length ? ziyarat.googleMapsDirectionsUrl(route.start, route.stops.map((stop) => stop.place)) : null,
    });
  } catch (err) {
    bad(res, err);
  }
});

module.exports = router;
