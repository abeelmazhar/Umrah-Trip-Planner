import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useDeleteGroup from '../../api/useDeleteGroup';
import useGetTrips from '../../api/useGetTrips';
import useRemoveGroupMember from '../../api/useRemoveGroupMember';
import useUpdateMember from '../../api/useUpdateMember';
import useUpdateGroup from '../../api/useUpdateGroup';
import useUpdateGroupMember from '../../api/useUpdateGroupMember';
import { getErrorMessage } from '../../utils/helpers';
import { Button, Field, Section } from '../ui';
import Icon from '../Icon';
import useBusy from '../../hooks/useBusy';

function LeaderSettings({ group, setGroup, setError }) {
  const { t } = useTranslation();
  const tripsQuery = useGetTrips();
  const updateGroup = useUpdateGroup();
  const trips = tripsQuery.data;
  const tripsLoading = tripsQuery.isPending;
  const [form, setForm] = useState({ name: group.name, leaderPhone: group.leaderPhone, tripId: group.tripId || '' });
  const { pending, run } = useBusy();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = (e) => {
    e.preventDefault();
    run('group', async () => {
      try {
        setGroup(await updateGroup.mutateAsync({ id: group._id, body: { ...form, tripId: form.tripId || null } }));
      } catch (err) {
        setError(getErrorMessage(err));
      }
    });
  };

  return (
    <Section title={t('groups.settings.saveGroup')}>
      <form onSubmit={save} className="space-y-3">
        <Field id="s-name" label={t('groups.name')}>
          <input id="s-name" required maxLength={80} className="input" value={form.name} onChange={set('name')} />
        </Field>
        <Field id="s-phone" label={t('groups.leaderPhone')}>
          <input id="s-phone" type="tel" dir="ltr" className="input" value={form.leaderPhone} onChange={set('leaderPhone')} />
        </Field>
        <Field id="s-trip" label={t('groups.linkTrip')}>
          <select id="s-trip" className="input" value={form.tripId} onChange={set('tripId')} disabled={tripsLoading}>
            <option value="">{t('groups.noTrip')}</option>
            {trips?.map((trip) => (
              <option key={trip._id} value={trip._id}>
                {trip.title || trip.insights.route.map((c) => t(`cities.${c}`)).join(' → ')}
              </option>
            ))}
          </select>
        </Field>
        <Button type="submit" busy={pending === 'group'} className="btn-primary w-full">{t('common.save')}</Button>
      </form>
    </Section>
  );
}

function MyDetails({ group, setGroup, setError }) {
  const { t } = useTranslation();
  const me = group.members.find((m) => m.isMe);
  const updateMember = useUpdateGroupMember();
  const [form, setForm] = useState({ displayName: me.displayName, phone: me.phone });
  const { pending, run } = useBusy();
  const save = (e) => {
    e.preventDefault();
    run('me', async () => {
      try {
        setGroup(await updateMember.mutateAsync({ id: group._id, body: form }));
      } catch (err) {
        setError(getErrorMessage(err));
      }
    });
  };
  return (
    <Section title={t('groups.settings.myDetails')}>
      <form onSubmit={save} className="space-y-3">
        <Field id="me-name" label={t('auth.name')}>
          <input id="me-name" required maxLength={80} className="input" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
        </Field>
        <Field id="me-phone" label={t('groups.phone')} optional>
          <input id="me-phone" type="tel" dir="ltr" className="input" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Button type="submit" busy={pending === 'me'} className="btn-primary w-full">{t('groups.settings.saveMe')}</Button>
      </form>
      <label className="mt-4 flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={Boolean(me.shareProgress)}
          disabled={pending === 'share'}
          onChange={(event) => {
            const shareProgress = event.target.checked;
            run('share', async () => {
              try {
                setGroup(await updateMember.mutateAsync({ id: group._id, body: { shareProgress } }));
              } catch (err) {
                setError(getErrorMessage(err));
              }
            });
          }}
        />
        <span>
          {t('groups.settings.shareProgress')}
          <span className="mt-0.5 block text-xs text-ink-muted">{t('groups.settings.shareProgressHint')}</span>
        </span>
      </label>
    </Section>
  );
}

export default function SettingsTab({ group, setGroup, setError, reload }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const me = group.members.find((m) => m.isMe);
  const removeMember = useRemoveGroupMember();
  const updateMember = useUpdateMember();
  const deleteGroup = useDeleteGroup();
  const { pending, run } = useBusy();

  const act = (id, confirmText, request, after) => {
    if (!window.confirm(confirmText)) return;
    run(id, async () => {
      try {
        await request();
        after?.();
      } catch (err) {
        setError(getErrorMessage(err));
      }
    });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        {group.isLeader && <LeaderSettings group={group} setGroup={setGroup} setError={setError} />}
        <MyDetails group={group} setGroup={setGroup} setError={setError} />
      </div>
      <div className="space-y-5">
        {group.isLeader && (
          <Section title={t('groups.members', { count: group.members.length })}>
            <ul className="divide-y divide-black/5">
              {group.members.filter((m) => !m.isMe).map((m) => (
                <li key={m._id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0 flex-1">{m.displayName}</span>
                  {m.role !== 'leader' && (
                    <select
                      className="input !w-auto !py-1"
                      aria-label={t('groups.settings.role')}
                      value={m.role === 'assistant' ? 'assistant' : 'member'}
                      onChange={(event) => {
                        const role = event.target.value;
                        run(m._id, async () => {
                          try {
                            setGroup(await updateMember.mutateAsync({ id: group._id, memberId: m._id, body: { role } }));
                          } catch (err) {
                            setError(getErrorMessage(err));
                          }
                        });
                      }}
                    >
                      <option value="member">{t('groups.member')}</option>
                      <option value="assistant">{t('groups.assistant')}</option>
                    </select>
                  )}
                  <Button type="button" className="rounded-lg p-1.5 text-red-700 hover:bg-red-50" aria-label={t('groups.settings.remove')} title={t('groups.settings.remove')}
                    busy={pending === m._id}
                    onClick={() => act(m._id, t('groups.settings.removeConfirm', { name: m.displayName }), () => removeMember.mutateAsync({ id: group._id, memberId: m._id }))}>
                    <Icon name="trash" className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </Section>
        )}
        <div className="card">
          {group.isLeader ? (
            <Button type="button" className="btn-danger w-full" busy={pending === 'delete'}
              onClick={() => act('delete', t('groups.settings.deleteConfirm'), () => deleteGroup.mutateAsync(group._id), () => navigate('/groups'))}>
              {t('groups.settings.deleteGroup')}
            </Button>
          ) : (
            <Button type="button" className="btn-danger w-full" busy={pending === 'leave'}
              onClick={() => act('leave', t('groups.settings.leaveConfirm'), () => removeMember.mutateAsync({ id: group._id, memberId: me._id }), () => navigate('/groups'))}>
              {t('groups.settings.leave')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
