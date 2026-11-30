import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useJoinGroup from '../api/useJoinGroup';
import { getErrorMessage } from '../utils/helpers';
import { Alert, Button, Field } from '../components/ui';

/** Opened from an invite link or QR code: /join/K7P2QM */
export default function JoinGroup() {
  const { code } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const joinGroup = useJoinGroup();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const display = code.toUpperCase();

  const join = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const group = await joinGroup.mutateAsync({ code, phone });
      navigate(`/groups/${group._id}?tab=card`, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={join} className="card mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold text-brand">{t('groups.joinTitle', { code: display })}</h1>
      <p className="text-sm text-ink-muted">{t('groups.joinDesc')}</p>
      <Field id="j-phone" label={t('groups.phone')} optional>
        <input id="j-phone" type="tel" dir="ltr" className="input" placeholder={t('groups.phonePlaceholder')} value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <p className="text-xs text-ink-muted">🔒 {t('groups.privacy')}</p>
      <Alert>{error}</Alert>
      <Button type="submit" busy={busy} className="btn-primary w-full">{t('groups.joinButton')}</Button>
    </form>
  );
}
