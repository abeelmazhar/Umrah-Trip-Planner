const {
  PLACES,
  listPlaces,
  startPoint,
  openStatus,
  nearestNeighbour,
  planRoute,
  googleMapsDirectionsUrl,
  validatePlans,
} = require('../src/services/ziyaratService');
const { prayerTimes } = require('../src/services/prayerTimesService');
const { atRiyadh } = require('../src/utils/riyadh');

const DAY = '2026-06-15';
const BOX = {
  Madinah: { lat: [24.3, 24.6], lng: [39.4, 39.8] },
  Makkah: { lat: [21.3, 21.6], lng: [39.7, 40.1] },
};

describe('ziyarat places', () => {
  test('every place is complete, unique, and inside its city', () => {
    const ids = PLACES.map((place) => place.id);
    expect(new Set(ids).size).toBe(ids.length);
    PLACES.forEach((place) => {
      expect(place.id).toBeTruthy();
      expect(place.name).toBeTruthy();
      expect(place.nameAr).toBeTruthy();
      expect(['Makkah', 'Madinah']).toContain(place.city);
      expect(['mosque', 'mountain', 'cemetery', 'historic', 'museum', 'holy-site']).toContain(place.category);
      const box = BOX[place.city];
      expect(place.lat).toBeGreaterThanOrEqual(box.lat[0]);
      expect(place.lat).toBeLessThanOrEqual(box.lat[1]);
      expect(place.lng).toBeGreaterThanOrEqual(box.lng[0]);
      expect(place.lng).toBeLessThanOrEqual(box.lng[1]);
    });
  });

  test('listPlaces skips the Haram start point and rejects an unknown city', () => {
    expect(listPlaces('Madinah').map((place) => place.id)).not.toContain('nabawi');
    expect(startPoint('Madinah').id).toBe('nabawi');
    expect(startPoint('Makkah').id).toBe('haram');
    expect(() => listPlaces('Jeddah')).toThrow(/Makkah or Madinah/);
  });
});

describe('openStatus', () => {
  const times = prayerTimes('Madinah', DAY);
  const quba = PLACES.find((place) => place.id === 'quba');
  const uhud = PLACES.find((place) => place.id === 'uhud');
  const baqi = PLACES.find((place) => place.id === 'baqi');

  test('a mosque is closed at 02:00 and open at 10:00 Saudi time', () => {
    expect(openStatus(quba, atRiyadh(DAY, 2), times).status).toBe('closed');
    expect(openStatus(quba, atRiyadh(DAY, 10), times).status).toBe('open');
  });

  test('an open area warns about heat at 13:00', () => {
    const noon = openStatus(uhud, atRiyadh(DAY, 13), times);
    expect(noon.status).toBe('outdoor');
    expect(noon.hot).toBe(true);
    expect(openStatus(uhud, atRiyadh(DAY, 10), times).hot).toBe(false);
  });

  test('a place with changing hours asks the user to check', () => {
    expect(openStatus(baqi, atRiyadh(DAY, 10), times).status).toBe('check');
  });
});

describe('planRoute', () => {
  test('nearest neighbour visits the closest place first', () => {
    const start = { lat: 24.45, lng: 39.6 };
    const places = [
      { id: 'far', lat: 24.5, lng: 39.6 },
      { id: 'near', lat: 24.46, lng: 39.6 },
      { id: 'east', lat: 24.46, lng: 39.62 },
    ];
    expect(nearestNeighbour(start, places).map((place) => place.id)).toEqual(['near', 'east', 'far']);
  });

  test('totals add up and the order follows the nearest stop', () => {
    const route = planRoute({ city: 'Madinah', placeIds: ['uhud', 'quba', 'qiblatayn'] });
    const order = nearestNeighbour(startPoint('Madinah'), ['uhud', 'quba', 'qiblatayn'].map((id) => PLACES.find((place) => place.id === id)));
    expect(route.stops.map((stop) => stop.place.id)).toEqual(order.map((place) => place.id));
    expect(route.totalMeters).toBe(route.stops.reduce((sum, stop) => sum + stop.legMeters, 0));
    expect(route.driveMinutes).toBe(route.stops.reduce((sum, stop) => sum + stop.legMinutes, 0));
    expect(route.visitMinutes).toBe(route.stops.reduce((sum, stop) => sum + stop.place.visitMinutes, 0));
    expect(route.totalMinutes).toBe(route.driveMinutes + route.visitMinutes);
  });

  test('unknown, duplicate, and too many places are rejected', () => {
    expect(() => planRoute({ city: 'Madinah', placeIds: ['jeddah'] })).toThrow(/Unknown place/);
    expect(() => planRoute({ city: 'Madinah', placeIds: ['quba', 'quba'] })).toThrow(/Duplicate/);
    expect(() => planRoute({ city: 'Madinah', placeIds: Array(9).fill('quba') })).toThrow(/8 stops/);
  });

  test('google maps puts the start first, the last stop last, and the rest as waypoints', () => {
    const start = startPoint('Madinah');
    const stops = ['quba', 'uhud', 'qiblatayn'].map((id) => PLACES.find((place) => place.id === id));
    const url = new URL(googleMapsDirectionsUrl(start, stops));
    expect(url.searchParams.get('origin')).toBe(`${start.lat},${start.lng}`);
    expect(url.searchParams.get('destination')).toBe(`${stops[2].lat},${stops[2].lng}`);
    expect(url.searchParams.get('waypoints')).toBe(`${stops[0].lat},${stops[0].lng}|${stops[1].lat},${stops[1].lng}`);
    expect(url.searchParams.get('travelmode')).toBe('driving');
  });
});

describe('validatePlans', () => {
  const trip = {
    stays: [{ city: 'Madinah', checkIn: '2027-01-10', checkOut: '2027-01-13' }],
  };

  test('keeps a plan on a matching stay day', () => {
    const plans = validatePlans(trip, [{ day: '2027-01-11', city: 'Madinah', placeIds: ['quba'] }], new Date('2027-01-01'));
    expect(plans).toHaveLength(1);
    expect(plans[0].placeIds).toEqual(['quba']);
  });

  test('rejects a day outside the trip or the wrong city', () => {
    expect(() => validatePlans(trip, [{ day: '2027-02-01', city: 'Madinah', placeIds: [] }])).toThrow(/outside/);
    expect(() => validatePlans(trip, [{ day: '2027-01-11', city: 'Makkah', placeIds: [] }])).toThrow(/does not match/);
  });
});
