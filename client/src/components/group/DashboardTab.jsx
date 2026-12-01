import { useEffect, useRef, useState } from 'react';
import Papa from 'papaparse';
import { useTranslation } from 'react-i18next';
import useCheckRollCall from '../../api/useCheckRollCall';
import useCloseRollCall from '../../api/useCloseRollCall';
import useExportMembers from '../../api/useExportMembers';
import useGetDashboard from '../../api/useGetDashboard';
import useImportMembers from '../../api/useImportMembers';
import useSendAnnouncement from '../../api/useSendAnnouncement';
import useStartRollCall from '../../api/useStartRollCall';
import useUndoRollCall from '../../api/useUndoRollCall';
import useBusy from '../../hooks/useBusy';
import { previewImport } from '../../utils/memberImport';
import { getErrorMessage } from '../../utils/helpers';
import { Alert, Button, Field, Section } from '../ui';
import QrScanner from './QrScanner';

const queueKey = (groupId, rollId) => `umrah-roll:${groupId}:${rollId}`;

function readQueue(groupId, rollId) {
  try {
    const value = JSON.parse(localStorage.getItem(queueKey(groupId, rollId)) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeQueue(groupId, rollId, items) {
  localStorage.setItem(queueKey(groupId, rollId), JSON.stringify(items));
}

function Counts({ counts }) {
  const { t } = useTranslation();
  const items = [
    ['members', counts.members],
    ['withApp', counts.withApp],
    ['imported', counts.imported],
    ['sharingLocation', counts.sharingLocation],
    ['sharingProgress', counts.sharingProgress],
  ];
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {items.map(([key, value]) => (
        <li key={key} className="rounded-xl bg-brand-light p-3 text-center">
          <p className="text-2xl font-bold text-brand">{value}</p>
          <p className="text-xs text-ink-muted">{t(`groups.dashboard.counts.${key}`)}</p>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardTab({ group, setError }) {
  const { t } = useTranslation();
  const dash = useGetDashboard(group._id);
  const startRoll = useStartRollCall();
  const checkRoll = useCheckRollCall();
  const undoRoll = useUndoRollCall();
  const closeRoll = useCloseRollCall();
  const sendNote = useSendAnnouncement();
  const importMembers = useImportMembers();
  const exportMembers = useExportMembers();
  const { pending, run } = useBusy();
  const [title, setTitle] = useState('');
  const [scanning, setScanning] = useState(false);
  const [flash, setFlash] = useState('');
  const [scanError, setScanError] = useState('');
  const [queue, setQueue] = useState([]);
  const [text, setText] = useState('');
  const [preview, setPreview] = useState(null);
  const recent = useRef({ text: '', at: 0 });
  const data = dash.data;
  const roll = data?.openRollCall;

  useEffect(() => {
    if (roll?._id) setQueue(readQueue(group._id, roll._id));
  }, [group._id, roll?._id]);

  const remember = (items) => {
    if (!roll) return;
    setQueue(items);
    writeQueue(group._id, roll._id, items);
  };

  const sendCheck = async (body) => {
    const result = await checkRoll.mutateAsync({ id: group._id, rollId: roll._id, ...body });
    navigator.vibrate?.(80);
    setFlash(result.checkedName || '');
    setTimeout(() => setFlash(''), 1500);
    setScanError('');
    remember(readQueue(group._id, roll._id).filter((item) => item.scan !== body.scan && item.memberId !== body.memberId));
    return result;
  };

  const checkRef = useRef(checkRoll.mutateAsync);
  checkRef.current = checkRoll.mutateAsync;

  useEffect(() => {
    if (!roll?._id) return undefined;
    let stop = false;
    const flush = async () => {
      const items = readQueue(group._id, roll._id);
      if (!items.length) return;
      const left = [];
      for (const item of items) {
        if (stop) return;
        try {
          await checkRef.current({
            id: group._id,
            rollId: roll._id,
            ...(item.scan ? { scan: item.scan } : { memberId: item.memberId }),
          });
        } catch (err) {
          if (!err?.response) left.push(item);
        }
      }
      if (!stop) {
        writeQueue(group._id, roll._id, left);
        setQueue(left);
      }
    };
    window.addEventListener('online', flush);
    return () => {
      stop = true;
      window.removeEventListener('online', flush);
    };
  }, [group._id, roll?._id]);

  const onScan = (value) => {
    const now = Date.now();
    if (recent.current.text === value && now - recent.current.at < 3000) return;
    recent.current = { text: value, at: now };
    sendCheck({ scan: value }).catch((err) => {
      if (!err?.response) {
        const next = readQueue(group._id, roll._id);
        if (!next.some((item) => item.scan === value)) remember([...next, { scan: value, name: t('groups.dashboard.pending') }]);
        return;
      }
      setScanError(err.response.status === 404 ? t('groups.dashboard.wrongGroup') : getErrorMessage(err));
    });
  };

  const start = (event) => {
    event.preventDefault();
    run('start', async () => {
      try {
        await startRoll.mutateAsync({ id: group._id, title: title.trim() });
      } catch (err) {
        setError(getErrorMessage(err));
      }
    });
  };

  const manual = (memberId, on) => {
    const action = on
      ? checkRoll.mutateAsync({ id: group._id, rollId: roll._id, memberId })
      : undoRoll.mutateAsync({ id: group._id, rollId: roll._id, memberId });
    action.catch((err) => {
      if (!err?.response && on) remember([...queue, { memberId, name: t('groups.dashboard.pending') }]);
      else setError(getErrorMessage(err));
    });
  };

  const chooseFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => setPreview(previewImport(result.data, group.members)),
    });
  };

  const commitImport = () => run('import', async () => {
    try {
      const result = await importMembers.mutateAsync({ id: group._id, rows: preview.ready });
      setPreview({ ...preview, result });
    } catch (err) {
      setError(getErrorMessage(err));
    }
  });

  const announce = (event) => {
    event.preventDefault();
    run('announce', async () => {
      try {
        await sendNote.mutateAsync({ id: group._id, text: text.trim() });
        setText('');
      } catch (err) {
        setError(getErrorMessage(err));
      }
    });
  };

  if (dash.isPending) return <Section title={t('groups.tabs.dashboard')}><p className="text-sm text-ink-muted">{t('common.loading')}</p></Section>;
  if (dash.isError) return <Alert>{getErrorMessage(dash.error)}</Alert>;

  const pendingIds = new Set(queue.map((item) => item.memberId).filter(Boolean));

  return (
    <div className="space-y-5">
      <Counts counts={data.counts} />

      <Section title={t('groups.dashboard.rollCall')}>
        {!roll && (
          <form onSubmit={start} className="flex flex-wrap items-end gap-2">
            <Field id="roll-title" label={t('groups.dashboard.rollTitle')}>
              <input id="roll-title" className="input" maxLength={80} value={title} placeholder={t('groups.dashboard.rollExample')} onChange={(event) => setTitle(event.target.value)} required />
            </Field>
            <Button type="submit" busy={pending === 'start'}>{t('groups.dashboard.startRoll')}</Button>
          </form>
        )}
        {roll && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{roll.title}</p>
              <p className="text-sm text-ink-muted">{t('groups.dashboard.presentOf', { present: roll.presentCount, total: roll.total })}</p>
            </div>
            {flash && <Alert kind="success">{t('groups.dashboard.checked', { name: flash })}</Alert>}
            <Alert>{scanError}</Alert>
            {scanning ? <QrScanner onScan={onScan} onClose={() => setScanning(false)} /> : (
              <Button type="button" className="btn-gold" onClick={() => { setScanError(''); setScanning(true); }}>{t('groups.dashboard.scan')}</Button>
            )}
            <h3 className="font-semibold text-red-800">{t('groups.dashboard.missing')}</h3>
            <ul className="divide-y divide-black/5">
              {roll.missing.map((person) => (
                <li key={person.memberId} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                  <input type="checkbox" checked={pendingIds.has(String(person.memberId))} onChange={() => manual(person.memberId, true)} aria-label={person.name} />
                  <span className="min-w-0 flex-1 font-medium">{person.name}</span>
                  {(person.bus || person.room) && <span className="text-ink-muted">{[person.bus, person.room].filter(Boolean).join(' · ')}</span>}
                  {pendingIds.has(String(person.memberId)) && <span className="text-xs text-amber-800">{t('groups.dashboard.pending')}</span>}
                  {person.phone && <a className="btn-secondary !px-3 !py-1" dir="ltr" href={`tel:${person.phone.replace(/[^\d+]/g, '')}`}>{t('groups.callLabel')}</a>}
                </li>
              ))}
            </ul>
            <h3 className="font-semibold text-brand">{t('groups.dashboard.present')}</h3>
            <ul className="divide-y divide-black/5">
              {roll.present.map((person) => (
                <li key={person.memberId} className="flex items-center gap-2 py-2 text-sm">
                  <input type="checkbox" checked onChange={() => manual(person.memberId, false)} aria-label={person.name} />
                  <span>{person.name}</span>
                </li>
              ))}
            </ul>
            <Button type="button" className="btn-secondary" busy={pending === 'close'} onClick={() => run('close', () => closeRoll.mutateAsync({ id: group._id, rollId: roll._id }).catch((err) => setError(getErrorMessage(err))))}>
              {t('groups.dashboard.closeRoll')}
            </Button>
          </div>
        )}
      </Section>

      <Section title={t('groups.dashboard.announcements')}>
        {group.isLeader && (
          <form onSubmit={announce} className="mb-3 space-y-2">
            <Field id="announcement" label={t('groups.dashboard.announcement')}>
              <textarea id="announcement" className="input min-h-20" maxLength={280} value={text} onChange={(event) => setText(event.target.value)} />
            </Field>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-ink-muted">{text.trim().length}/280</span>
              <Button type="submit" busy={pending === 'announce'} disabled={text.trim().length < 2}>{t('groups.dashboard.send')}</Button>
            </div>
          </form>
        )}
        <ul className="space-y-2">
          {(data.announcements || []).map((item) => (
            <li key={item._id} className="rounded-xl bg-brand-light p-3 text-sm">
              <p>{item.text}</p>
              <p className="mt-1 text-xs text-ink-muted">{t('groups.dashboard.pushSent', { count: item.pushSent || 0 })}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t('groups.dashboard.progress')}>
        <ul className="divide-y divide-black/5">
          {(data.progress || []).map((row) => (
            <li key={row.memberId || row.name} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span className="font-medium">{row.name}</span>
              {row.status === 'hidden' ? (
                <span className="text-xs text-ink-muted">{t('groups.dashboard.notShared')}</span>
              ) : (
                <span className="flex flex-wrap items-center gap-2">
                  <span>{t('groups.dashboard.tawaf', { count: row.tawafRounds })}</span>
                  <span>{t('groups.dashboard.sai', { count: row.saiRounds })}</span>
                  <span className="rounded-full bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand">{t(`groups.dashboard.status.${row.status}`)}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </Section>

      {group.isLeader && (
        <Section title={t('groups.dashboard.import')}>
          <div className="mb-3 flex flex-wrap gap-2">
            <a className="btn-secondary" href="/samples/group-members.csv" download>{t('groups.dashboard.sample')}</a>
            <Button type="button" className="btn-secondary" busy={pending === 'export'} onClick={() => run('export', () => exportMembers.mutateAsync(group._id).catch((err) => setError(getErrorMessage(err))))}>
              {t('groups.dashboard.export')}
            </Button>
          </div>
          <input type="file" accept=".csv,text/csv" className="text-sm" onChange={chooseFile} />
          {preview && (
            <div className="mt-3 space-y-3">
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead>
                    <tr className="text-ink-muted">
                      <th className="py-1 pe-2">{t('groups.dashboard.colName')}</th>
                      <th className="py-1 pe-2">{t('groups.dashboard.colPhone')}</th>
                      <th className="py-1">{t('groups.dashboard.colStatus')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.table.map((row) => (
                      <tr key={row.row} className="border-t border-black/5">
                        <td className="py-1 pe-2">{row.name}</td>
                        <td className="py-1 pe-2" dir="ltr">{row.phone}</td>
                        <td className="py-1">
                          {row.code ? t(`groups.dashboard.importErrors.${row.code}`) : row.duplicate ? t('groups.dashboard.duplicate') : t('groups.dashboard.ready')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button type="button" busy={pending === 'import'} disabled={!preview.ready.length} onClick={commitImport}>
                {t('groups.dashboard.importN', { count: preview.ready.length })}
              </Button>
              {preview.result && (
                <Alert kind="success">{t('groups.dashboard.imported', { added: preview.result.added, skipped: preview.result.skipped, errors: preview.result.errors.length })}</Alert>
              )}
            </div>
          )}
        </Section>
      )}
    </div>
  );
}
