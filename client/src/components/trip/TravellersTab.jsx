import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useUpdateTrip from '../../api/useUpdateTrip';
import { getErrorMessage } from '../../utils/helpers';
import { isoDay } from '../../utils/format';
import Icon from '../Icon';
import { Button } from '../ui';

const blank = () => ({ name: '', gender: 'male', passportExpiry: '', meningitisVaccine: false });

function Issue({ issue }) {
  const { t } = useTranslation();
  const error = issue.severity === 'error';
  return (
    <p className={`rounded-lg px-3 py-1.5 text-sm ${error ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900'}`}>
      {error ? '⛔' : '⚠️'} {t(`travellers.issues.${issue.code}`, { count: issue.count })}
    </p>
  );
}

export default function TravellersTab({ trip, setTrip, setError }) {
  const { t } = useTranslation();
  const [list, setList] = useState(() =>
    trip.travellers.length
      ? trip.travellers.map((x) => ({ ...x, passportExpiry: x.passportExpiry ? isoDay(x.passportExpiry) : '' }))
      : [blank()]
  );
  const updateTrip = useUpdateTrip();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const { issues, ok } = trip.insights.documents;

  const set = (i, patch) => {
    setSaved(false);
    setList(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const travellers = list.filter((x) => x.name.trim());
      const saved = await updateTrip.mutateAsync({ id: trip._id, body: { travellers } });
      setTrip(saved);
      setSaved(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const general = issues.filter((x) => x.traveller === null);

  return (
    <form onSubmit={save} className="card space-y-4">
      <div>
        <h2 className="text-lg font-bold">{t('travellers.title')}</h2>
        <p className="text-xs text-ink-muted">🔒 {t('travellers.privacy')}</p>
      </div>

      {ok && issues.length === 0 && <p className="rounded-lg bg-brand-light p-3 text-sm text-brand">✅ {t('travellers.allGood')}</p>}
      {general.map((x) => <Issue key={x.code} issue={x} />)}

      {list.map((x, i) => {
        const mine = issues.filter((is) => is.traveller === i);
        return (
          <fieldset key={i} className="space-y-3 rounded-xl p-3 ring-1 ring-brand/15">
            <div className="flex items-start gap-2">
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <input aria-label={t('travellers.name')} placeholder={t('travellers.name')} maxLength={80} className="input min-w-0" value={x.name} onChange={(e) => set(i, { name: e.target.value })} />
                <select aria-label={t('travellers.gender')} className="input min-w-0" value={x.gender} onChange={(e) => set(i, { gender: e.target.value })}>
                  <option value="male">{t('travellers.male')}</option>
                  <option value="female">{t('travellers.female')}</option>
                </select>
              </div>
              <button type="button" className="shrink-0 rounded-lg p-1.5 text-red-700 hover:bg-red-50" onClick={() => setList(list.filter((_, j) => j !== i))} aria-label={t('common.remove')} title={t('common.remove')}>
                <Icon name="trash" className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block min-w-0 text-sm">
                <span className="label">{t('travellers.passportExpiry')}</span>
                <input type="date" className="input min-w-0 max-w-full" value={x.passportExpiry} onChange={(e) => set(i, { passportExpiry: e.target.value })} />
              </label>
              <label className="flex min-w-0 items-center gap-2 self-end pb-2 text-sm">
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-brand" checked={x.meningitisVaccine} onChange={(e) => set(i, { meningitisVaccine: e.target.checked })} />
                <span>{t('travellers.vaccine')}</span>
              </label>
            </div>
            {mine.map((is) => <Issue key={is.code} issue={is} />)}
          </fieldset>
        );
      })}

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" disabled={list.length >= 50 || saving} onClick={() => setList([...list, blank()])}><Icon name="plus" className="h-4 w-4" />{t('travellers.add')}</button>
        <Button type="submit" busy={saving} className="btn-primary">{saved && !saving ? `✓ ${t('common.saved')}` : t('common.save')}</Button>
      </div>
    </form>
  );
}
