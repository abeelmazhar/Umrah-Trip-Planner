import { lazy, Suspense, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { queryKeys } from '../api/apiConstants';
import useGetGroup from '../api/useGetGroup';
import useRegenerateGroupCode from '../api/useRegenerateGroupCode';
import { getErrorMessage } from '../utils/helpers';
import { Alert, Button, Loading, Section } from '../components/ui';
import useBusy from '../hooks/useBusy';
import Tabs from '../components/Tabs';
import Icon from '../components/Icon';
import QrCode from '../components/group/QrCode';
import LostCardView from '../components/group/LostCardView';
import MembersTab from '../components/group/MembersTab';
import MeetingTab from '../components/group/MeetingTab';
import SettingsTab from '../components/group/SettingsTab';
import useMeetingAlarm from '../hooks/useMeetingAlarm';

const DashboardTab = lazy(() => import('../components/group/DashboardTab'));

function InviteCard({ group, setGroup, setError }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const { pending, run } = useBusy();
  const regenerateCode = useRegenerateGroupCode();
  const link = `${window.location.origin}/join/${group.code}`;

  const copy = async () => {
    await navigator.clipboard?.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const newCode = () => {
    if (!window.confirm(t('groups.newCodeConfirm'))) return;
    run('code', async () => {
      try {
        const data = await regenerateCode.mutateAsync(group._id);
        setGroup((g) => ({ ...g, code: data.code }));
      } catch (err) {
        setError(getErrorMessage(err));
      }
    });
  };

  return (
    <Section title={t('groups.invite')}>
      <div className="flex flex-wrap items-center gap-4">
        <QrCode value={link} size={112} label={t('groups.invite')} />
        <div className="space-y-2">
          <p className="text-xs text-ink-muted">{t('groups.inviteDesc')}</p>
          <p dir="ltr" className="break-all font-mono text-2xl font-bold tracking-[0.15em] text-brand sm:text-3xl sm:tracking-[0.3em]">{group.code}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary !px-3 !py-1" onClick={copy} aria-label={copied ? t('common.copied') : t('groups.copyLink')} title={copied ? t('common.copied') : t('groups.copyLink')}>
              <Icon name={copied ? 'check' : 'copy'} className="h-4 w-4" />
            </button>
            {group.isLeader && <Button type="button" className="btn-secondary !py-1" onClick={newCode} busy={pending === 'code'}>{t('groups.newCode')}</Button>}
          </div>
        </div>
      </div>
    </Section>
  );
}

function CardTab({ group }) {
  const { t } = useTranslation();
  const url = `${window.location.origin}/lost/${group.myCard.cardToken}`;
  return (
    <div className="space-y-4">
      <p className="no-print text-center text-sm text-ink-muted">{t('groups.card.desc')}</p>
      <LostCardView card={group.myCard} qrUrl={url} />
      <div className="no-print flex justify-center gap-2">
        <button type="button" className="btn-gold" onClick={() => window.print()} aria-label={t('groups.card.print')} title={t('groups.card.print')}>
          <Icon name="print" className="h-4 w-4" />
        </button>
        <a className="btn-secondary" href={url} target="_blank" rel="noreferrer">{t('groups.card.open')}</a>
      </div>
    </div>
  );
}

const TAB_ICONS = { dashboard: 'bus', members: 'users', meeting: 'pin', card: 'card', settings: 'sliders' };
const TABS = { dashboard: DashboardTab, members: MembersTab, meeting: MeetingTab, card: CardTab, settings: SettingsTab };

export default function GroupDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const groupQuery = useGetGroup(id);
  const queryClient = useQueryClient();
  const [actionError, setError] = useState('');
  const group = groupQuery.data;
  const error = actionError || (groupQuery.isError ? getErrorMessage(groupQuery.error) : '');
  const setGroup = (value) => {
    queryClient.setQueryData(queryKeys.group(id), (current) => (typeof value === 'function' ? value(current) : value));
  };
  const alarm = useMeetingAlarm(group);

  if (groupQuery.isPending) return <Loading />;
  if (!group) {
    return (
      <div className="card text-center">
        <p className="mb-4">{error}</p>
        <Link to="/groups" className="btn-secondary">{t('common.back')}</Link>
      </div>
    );
  }

  const staff = group.isLeader || group.isAssistant;
  const tab = asked === 'dashboard' && !staff ? 'members' : (TABS[asked] ? asked : 'members');
  const Panel = TABS[tab];
  const hotel = group.hotel;
  const tabKeys = Object.keys(TABS).filter((key) => key !== 'dashboard' || staff);

  return (
    <div className="space-y-5">
      <div className="no-print grid gap-5 lg:grid-cols-5">
        <header className="card border-s-4 border-accent lg:col-span-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-dark">
            {(group.isLeader ? t('groups.leader') : group.isAssistant ? t('groups.assistant') : t('groups.member'))} · {t('groups.members', { count: group.members.length })}
          </p>
          <h1 className="text-2xl font-bold text-brand">{group.name}</h1>
          <p className="mt-2 text-sm">
            🏨 {t('groups.hotelToday')}:{' '}
            {hotel ? (
              <b>
                {i18n.language === 'ar' ? hotel.nameAr : hotel.name} · {t(`cities.${hotel.city}`)}
              </b>
            ) : (
              <span className="text-ink-muted">{t('groups.noHotel')}</span>
            )}
          </p>
          {group.meetingPoints[0] && (
            <p className="mt-1 text-sm">
              📌 {t('groups.next')}: <b>{group.meetingPoints[0].place}</b> · {group.meetingPoints[0].title}
            </p>
          )}
        </header>
        <div className="lg:col-span-2">
          <InviteCard group={group} setGroup={setGroup} setError={setError} />
        </div>
      </div>

      <Alert className="no-print">{error}</Alert>
      <Alert kind="warning" className="no-print">{alarm}</Alert>
      {(group.announcements || []).length > 0 && (
        <Section title={t('groups.dashboard.announcements')} className="no-print">
          <ul className="space-y-2">
            {group.announcements.map((item) => (
              <li key={item._id} className="text-sm">{item.text}</li>
            ))}
          </ul>
        </Section>
      )}

      <div className="no-print">
        <Tabs
          tabs={tabKeys.map((key) => ({ key, label: t(`groups.tabs.${key}`), icon: TAB_ICONS[key] }))}
          active={tab}
          onChange={(key) => setParams({ tab: key }, { replace: true })}
        />
      </div>
      <div role="tabpanel">
        <Suspense fallback={<Loading />}>
          <Panel group={group} setGroup={setGroup} setError={setError} reload={groupQuery.refetch} />
        </Suspense>
      </div>
    </div>
  );
}
