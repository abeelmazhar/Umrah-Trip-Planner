import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useGetZiyarat from '../../api/useGetZiyarat';
import useGetZiyaratRoute from '../../api/useGetZiyaratRoute';
import useSaveZiyarat from '../../api/useSaveZiyarat';
import { getErrorMessage } from '../../utils/helpers';
import Icon from '../Icon';
import { Alert, Button, CardSkeleton, Skeleton } from '../ui';
import useBusy from '../../hooks/useBusy';
import { addDaysISO, daysBetween, formatDate, isoDay } from '../../utils/format';
import { formatDistance, getPosition, mapsUrl } from '../../utils/geo';

const ZiyaratMap = lazy(() => import('./ZiyaratMap'));

const CATEGORY_ICON = {
  mosque: 'moon',
  mountain: 'pin',
  cemetery: 'pin',
  historic: 'book',
  museum: 'book',
  'holy-site': 'map',
};

function stayDays(stays) {
  const days = [];
  (stays || []).forEach((stay) => {
    const start = isoDay(stay.checkIn);
    const lastNight = addDaysISO(isoDay(stay.checkOut), -1);
    daysBetween(start, lastNight).forEach((day) => days.push({ day, city: stay.city }));
  });
  return days;
}

function minutes(value, lang) {
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en', { maximumFractionDigits: 0 }).format(value);
}

export default function ZiyaratTab({ trip, setTrip, setError }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('ar') ? 'ar' : 'en';
  const days = useMemo(() => stayDays(trip.stays), [trip.stays]);
  const [day, setDay] = useState(days[0]?.day || '');
  const [city, setCity] = useState(days[0]?.city || 'Madinah');
  const [selected, setSelected] = useState([]);
  const [from, setFrom] = useState(null);
  const [locError, setLocError] = useState('');
  const [notice, setNotice] = useState('');
  const [locating, setLocating] = useState(false);
  const { pending, run } = useBusy();
  const saveZiyarat = useSaveZiyarat();

  const dayCity = days.find((item) => item.day === day)?.city;
  const placesQuery = useGetZiyarat(city, day, Boolean(day));
  const routeQuery = useGetZiyaratRoute({
    city,
    places: selected,
    fromLat: from?.lat,
    fromLng: from?.lng,
    enabled: selected.length > 0,
  });
  const data = placesQuery.data;
  const route = routeQuery.data;
  const loading = placesQuery.isPending && Boolean(day);
  const routeLoading = routeQuery.isFetching;
  const placesError = placesQuery.isError ? getErrorMessage(placesQuery.error) : '';

  useEffect(() => {
    const plan = (trip.ziyarat || []).find((item) => isoDay(item.day) === day && item.city === city);
    setSelected(plan?.placeIds || []);
  }, [day, city, trip.ziyarat]);

  const label = (place, field) => (lang === 'ar' ? place[`${field}Ar`] : place[field]);
  const statusLabel = (open) => (open?.hot ? t('ziyarat.outdoorHot') : t(`ziyarat.status.${open?.status || 'check'}`));

  const pickDay = (next) => {
    setDay(next);
    const stay = days.find((item) => item.day === next);
    if (stay) setCity(stay.city);
    setNotice('');
  };

  const toggle = (id) => {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 8) {
        setNotice(t('ziyarat.max'));
        return current;
      }
      setNotice('');
      return [...current, id];
    });
  };

  const locate = async () => {
    setLocError('');
    setLocating(true);
    try {
      setFrom(await getPosition());
    } catch (err) {
      setFrom(null);
      setLocError(t(err.code === 'denied' ? 'ziyarat.denied' : 'ziyarat.noLocation'));
    } finally {
      setLocating(false);
    }
  };

  const persist = (placeIds, planDay = day) => run(placeIds ? 'save' : planDay, async () => {
    try {
      const plans = (trip.ziyarat || [])
        .filter((plan) => isoDay(plan.day) !== planDay)
        .map((plan) => ({
          day: isoDay(plan.day),
          city: plan.city,
          placeIds: plan.placeIds,
          createdAt: plan.createdAt,
        }));
      if (placeIds) plans.push({ day: planDay, city, placeIds });
      const saved = await saveZiyarat.mutateAsync({ id: trip._id, plans });
      setTrip(saved);
      setNotice('');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  });

  const hot = (route?.stops || []).some((stop) => data?.places?.find((place) => place.id === stop.place.id)?.open?.hot);

  return (
    <div className="space-y-4">
      <Alert kind="info">{t('ziyarat.notUmrah')}</Alert>
      {!days.length && <p className="text-sm text-ink-muted">{t('ziyarat.noDays')}</p>}

      <div className="flex flex-wrap items-end gap-3">
        <label className="block text-sm">
          <span className="label">{t('ziyarat.day')}</span>
          <select className="input" value={day} onChange={(e) => pickDay(e.target.value)}>
            {days.map((item) => (
              <option key={item.day} value={item.day}>{formatDate(item.day, lang, { day: 'numeric', month: 'short' })}</option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          {['Madinah', 'Makkah'].map((item) => (
            <button
              key={item}
              type="button"
              className={item === city ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setCity(item)}
            >
              {t(`cities.${item}`)}
            </button>
          ))}
        </div>
      </div>

      {dayCity && city !== dayCity && (
        <Alert kind="warning">{t('ziyarat.wrongCity', { city: t(`cities.${dayCity}`) })}</Alert>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-ink-muted">{from ? t('ziyarat.fromHere') : t('ziyarat.fromHaram')}</span>
        {from ? (
          <Button type="button" className="btn-secondary" onClick={() => setFrom(null)}>{t('ziyarat.useHaram')}</Button>
        ) : (
          <Button type="button" className="btn-secondary" onClick={locate} busy={locating}>{t('ziyarat.useHere')}</Button>
        )}
      </div>
      <Alert kind="warning">{locError}</Alert>
      <Alert>{placesError}</Alert>

      {loading && !data && <Skeleton className="h-[360px] w-full" />}
      {data?.start && (
        <Suspense fallback={<Skeleton className="h-[360px] w-full" />}>
          <ZiyaratMap places={data.places} start={from || data.start} stops={route?.stops || []} />
        </Suspense>
      )}

      {loading && !data && (
        <div className="grid gap-3">
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
        </div>
      )}
      {selected.length > 0 && routeLoading && !route && <Skeleton className="h-24 w-full" />}

      <div className="grid gap-3">
        {(data?.places || []).map((place) => {
          const on = selected.includes(place.id);
          return (
            <article key={place.id} className="card space-y-2">
              <div className="flex items-start gap-3">
                <Icon name={CATEGORY_ICON[place.category] || 'pin'} className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-brand">{label(place, 'name')}</h3>
                  <p className="text-sm text-ink-muted" dir="auto">{lang === 'ar' ? place.name : place.nameAr}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${place.open?.status === 'closed' ? 'bg-red-100 text-red-800' : place.open?.hot ? 'bg-orange-100 text-orange-900' : 'bg-brand-light text-brand'}`}>
                  {statusLabel(place.open)}
                </span>
              </div>
              <p className="text-sm">{t('ziyarat.best')}: {label(place, 'bestTime')}</p>
              <p className="text-sm text-ink-muted">{label(place, 'note')}</p>
              <p className="text-sm text-ink-muted">{t('ziyarat.minutes', { count: place.visitMinutes })}</p>
              {place.hours?.varies && <p className="text-sm text-amber-800">{t('ziyarat.hoursChange')}</p>}
              <div className="flex flex-wrap items-center gap-2">
                {place.menOnly && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">{t('ziyarat.menOnly')}</span>}
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={on} onChange={() => toggle(place.id)} />
                  {t('ziyarat.add')}
                </label>
                <a className="ms-auto text-sm font-medium text-brand" href={mapsUrl(place)} target="_blank" rel="noreferrer">
                  {t('ziyarat.directions')}
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <Alert kind="warning">{notice}</Alert>

      {route?.stops?.length > 0 && (
        <section className="card space-y-3">
          <h3 className="font-semibold text-brand">{t('ziyarat.summary')}</h3>
          <ol className="space-y-2 text-sm">
            {route.stops.map((stop, index) => (
              <li key={stop.place.id} className="flex items-baseline justify-between gap-3">
                <span>{index + 1}. {label(stop.place, 'name')}</span>
                <span className="text-ink-muted">
                  {formatDistance(stop.legMeters, lang)} · {t('ziyarat.minutes', { count: stop.legMinutes })}
                </span>
              </li>
            ))}
          </ol>
          <p className="text-sm">
            {formatDistance(route.totalMeters, lang)} · {t('ziyarat.drive')} {minutes(route.driveMinutes, lang)} · {t('ziyarat.visit')} {minutes(route.visitMinutes, lang)} · {t('ziyarat.total')} {minutes(route.totalMinutes, lang)}
          </p>
          {hot && <Alert kind="warning">{t('ziyarat.heat')}</Alert>}
          <p className="text-xs text-ink-muted">{t('ziyarat.estimates')}</p>
          {route.mapsUrl && (
            <a className="btn-primary" href={route.mapsUrl} target="_blank" rel="noreferrer">{t('ziyarat.maps')}</a>
          )}
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          className="btn-primary"
          disabled={!day || city !== dayCity}
          busy={pending === 'save'}
          onClick={() => persist(selected)}
        >
          {t('ziyarat.save')}
        </Button>
      </div>

      {(trip.ziyarat || []).length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold text-brand">{t('ziyarat.saved')}</h3>
          {(trip.ziyarat || []).map((plan) => (
            <div key={isoDay(plan.day)} className="card flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 text-sm">
                {formatDate(plan.day, lang, { day: 'numeric', month: 'short' })} · {t(`cities.${plan.city}`)} · {plan.placeIds.length}
              </p>
              <button type="button" className="btn-secondary" onClick={() => pickDay(isoDay(plan.day))}>{t('ziyarat.load')}</button>
              <Button
                type="button"
                className="btn-danger"
                aria-label={t('ziyarat.delete')}
                busy={pending === isoDay(plan.day)}
                onClick={() => persist(null, isoDay(plan.day))}
              >
                <Icon name="trash" className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
