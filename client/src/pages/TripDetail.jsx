import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAssistantDrawer } from '../context/AssistantDrawerContext';
import { useTranslation } from 'react-i18next';
import { queryKeys } from '../api/apiConstants';
import useDeleteTrip from '../api/useDeleteTrip';
import useGetTrip from '../api/useGetTrip';
import { getErrorMessage } from '../utils/helpers';
import { Alert, Button, Loading } from '../components/ui';
import useBusy from '../hooks/useBusy';
import Tabs from '../components/Tabs';
import OverviewTab from '../components/trip/OverviewTab';
import PrayerTab from '../components/trip/PrayerTab';
import GuideTab from '../components/trip/GuideTab';
import BudgetTab from '../components/trip/BudgetTab';
import TravellersTab from '../components/trip/TravellersTab';
import ChecklistTab from '../components/trip/ChecklistTab';
import ZiyaratTab from '../components/trip/ZiyaratTab';
import { formatDate, formatMoney, formatSAR } from '../utils/format';

const TAB_ICONS = {
  overview: 'map',
  prayer: 'moon',
  guide: 'book',
  budget: 'wallet',
  travellers: 'users',
  checklist: 'check',
  ziyarat: 'pin',
};

const TABS = {
  overview: OverviewTab,
  prayer: PrayerTab,
  guide: GuideTab,
  budget: BudgetTab,
  travellers: TravellersTab,
  checklist: ChecklistTab,
  ziyarat: ZiyaratTab,
};

export default function TripDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const navigate = useNavigate();
  const { openDrawer } = useAssistantDrawer();
  const [params, setParams] = useSearchParams();
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'overview';
  const tripQuery = useGetTrip(id);
  const deleteTrip = useDeleteTrip();
  const queryClient = useQueryClient();
  const [actionError, setError] = useState('');
  const trip = tripQuery.data;
  const error = actionError || (tripQuery.isError ? getErrorMessage(tripQuery.error, t('common.error')) : '');
  const setTrip = (value) => {
    queryClient.setQueryData(queryKeys.trip(id), (current) => (typeof value === 'function' ? value(current) : value));
  };
  const { pending, run } = useBusy();

  const remove = () => {
    if (!window.confirm(t('dashboard.confirmDelete'))) return;
    run('delete', async () => {
      try {
        await deleteTrip.mutateAsync(id);
        navigate('/');
      } catch (err) {
        setError(getErrorMessage(err, t('common.error')));
      }
    });
  };

  if (tripQuery.isPending) return <Loading />;
  if (!trip) {
    return (
      <div className="card text-center">
        <p className="mb-4">{tripQuery.error?.response?.status === 404 ? t('trip.notFound') : error}</p>
        <Link to="/" className="btn-secondary">{t('common.back')}</Link>
      </div>
    );
  }

  const { insights } = trip;
  const route = insights.route.map((c) => t(`cities.${c}`)).join(' → ');
  const docErrors = insights.documents.issues.filter((i) => i.severity === 'error').length;
  const TabPanel = TABS[tab];

  return (
    <div className="space-y-5">
      <header className="card flex flex-wrap items-start gap-4 border-s-4 border-accent">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-dark">{route}</p>
          <h1 className="break-words text-xl font-bold text-brand sm:text-2xl">{trip.title || route}</h1>
          <p className="text-sm text-ink-muted">
            {formatDate(trip.startDate, lang)} – {formatDate(trip.endDate, lang)} · {t('dashboard.nights', { count: insights.nights })} ·{' '}
            {t('dashboard.people', { count: trip.people })}
          </p>
        </div>
        <div className="text-end">
          <p className="text-xs text-ink-muted">{t('trip.totalCost')}</p>
          <p className="text-xl font-bold text-brand sm:text-2xl">{formatSAR(trip.totalCostSAR, lang)}</p>
          {insights.homeCurrency.code !== 'SAR' && (
            <p className="text-sm text-ink-muted">≈ {formatMoney(insights.homeCurrency.totalCost, insights.homeCurrency.code, lang)}</p>
          )}
        </div>
      </header>

      <button type="button" className="btn-primary" onClick={() => openDrawer(id)}>{t('assistant.ask')}</button>

      <Alert>{error}</Alert>

      <Tabs
        tabs={Object.keys(TABS).map((key) => ({ key, label: t(`trip.tabs.${key}`), icon: TAB_ICONS[key], badge: key === 'travellers' ? docErrors : 0 }))}
        active={tab}
        onChange={(key) => setParams({ tab: key }, { replace: true })}
      />
      <div role="tabpanel">
        <TabPanel trip={trip} setTrip={setTrip} setError={setError} />
      </div>

      <div className="flex flex-wrap justify-between gap-2">
        <Link to="/" className="btn-secondary">{t('common.back')}</Link>
        <Button type="button" onClick={remove} busy={pending === 'delete'} className="btn-danger">{t('trip.delete')}</Button>
      </div>
    </div>
  );
}
