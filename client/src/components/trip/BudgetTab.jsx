import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useAddExpense from '../../api/useAddExpense';
import useDeleteExpense from '../../api/useDeleteExpense';
import useGetMeta from '../../api/useGetMeta';
import useUpdateTrip from '../../api/useUpdateTrip';
import { getErrorMessage } from '../../utils/helpers';
import { formatDate, formatMoney, formatSAR } from '../../utils/format';
import Icon from '../Icon';
import { Button } from '../ui';
import useBusy from '../../hooks/useBusy';

const ESTIMATE_KEYS = ['flightsPerPersonSAR', 'visaPerPersonSAR', 'foodPerPersonPerDaySAR', 'ziyaratSAR', 'shoppingSAR', 'otherSAR'];

function Bar({ planned, spent }) {
  const pct = planned > 0 ? Math.min(100, (spent / planned) * 100) : spent > 0 ? 100 : 0;
  const over = spent > planned;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-brand-light">
      <div className={`h-full rounded-full ${over ? 'bg-red-600' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function BudgetTab({ trip, setTrip, setError }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { data: meta } = useGetMeta();
  const updateTrip = useUpdateTrip();
  const addExpenseRequest = useAddExpense();
  const deleteExpense = useDeleteExpense();
  const { budget, spending, homeCurrency: hc } = trip.insights;
  const [estimates, setEstimates] = useState(() => Object.fromEntries(ESTIMATE_KEYS.map((k) => [k, trip.budget?.[k] ?? 0])));
  const [expense, setExpense] = useState({ category: 'food', amount: '', inCurrency: 'SAR', note: '' });
  const { pending, run } = useBusy();
  const toHome = (sar) => formatMoney(sar * hc.rate, hc.code, lang);

  const saveEstimates = (e) => {
    e.preventDefault();
    run('estimates', async () => {
      try {
        const saved = await updateTrip.mutateAsync({
          id: trip._id,
          body: { budget: Object.fromEntries(Object.entries(estimates).map(([k, v]) => [k, Number(v) || 0])) },
        });
        setTrip(saved);
      } catch (err) {
        setError(getErrorMessage(err));
      }
    });
  };

  const addExpense = (e) => {
    e.preventDefault();
    const amount = Number(expense.amount);
    if (!(amount > 0)) return;
    // Amounts entered in the home currency are stored in SAR.
    const amountSAR = expense.inCurrency === 'SAR' ? amount : Math.round((amount / hc.rate) * 100) / 100;
    run('expense', async () => {
      try {
        const saved = await addExpenseRequest.mutateAsync({
          id: trip._id,
          body: { category: expense.category, amountSAR, note: expense.note },
        });
        setTrip(saved);
        setExpense({ ...expense, amount: '', note: '' });
      } catch (err) {
        setError(getErrorMessage(err));
      }
    });
  };

  const removeExpense = (id) => run(id, async () => {
    try {
      const saved = await deleteExpense.mutateAsync({ id: trip._id, expenseId: id });
      setTrip(saved);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  });

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <section className="card">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-lg font-bold">{t('budget.title')}</h2>
            <div className="text-end">
              <p className="text-xl font-bold text-brand">{formatSAR(budget.totalSAR, lang)}</p>
              <p className="text-xs text-ink-muted">
                {t('budget.perPerson', { amount: formatSAR(budget.perPersonSAR, lang) })}
                {hc.code !== 'SAR' && ` · ${t('budget.inCurrency', { amount: toHome(budget.totalSAR) })}`}
              </p>
            </div>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-ink-muted">
                <th className="py-1 text-start font-medium">{t('budget.category')}</th>
                <th className="py-1 text-end font-medium">{t('budget.planned')}</th>
                <th className="py-1 text-end font-medium">{t('budget.spent')}</th>
              </tr>
            </thead>
            <tbody>
              {spending.categories.map((c) => (
                <tr key={c.category} className="align-top">
                  <td className="py-2 pe-2">
                    {t(`budget.categories.${c.category}`)}
                    <Bar planned={c.plannedSAR} spent={c.spentSAR} />
                  </td>
                  <td className="py-2 text-end">{formatSAR(c.plannedSAR, lang)}</td>
                  <td className={`py-2 text-end ${c.over ? 'font-semibold text-red-700' : ''}`}>
                    {formatSAR(c.spentSAR, lang)}
                    {c.over && <span className="block text-[11px]">{t('budget.over')}</span>}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-black/10 font-bold">
                <td className="py-2">{t('budget.total')}</td>
                <td className="py-2 text-end">{formatSAR(spending.totalPlannedSAR, lang)}</td>
                <td className="py-2 text-end">{formatSAR(spending.totalSpentSAR, lang)}</td>
              </tr>
              <tr>
                <td className="text-ink-muted">{t('budget.remaining')}</td>
                <td colSpan={2} className={`text-end font-semibold ${spending.remainingSAR < 0 ? 'text-red-700' : 'text-brand'}`}>
                  {formatSAR(spending.remainingSAR, lang)}
                  {hc.code !== 'SAR' && <span className="ms-1 text-xs font-normal text-ink-muted">({toHome(spending.remainingSAR)})</span>}
                </td>
              </tr>
            </tbody>
          </table>
          {meta && hc.code !== 'SAR' && (
            <p className="mt-3 text-xs text-ink-muted">{t('budget.ratesNote', { asOf: meta.ratesAsOf, rate: hc.rate, code: hc.code })}</p>
          )}
        </section>

        <section className="card">
          <h2 className="mb-3 text-lg font-bold">{t('budget.expenses')}</h2>
          {trip.expenses.length === 0 && <p className="text-sm text-ink-muted">{t('budget.noExpenses')}</p>}
          <ul className="divide-y divide-black/5">
            {[...trip.expenses].reverse().map((x) => (
              <li key={x._id} className="flex items-center gap-3 py-2 text-sm">
                <span className="rounded-full bg-brand-light px-2 py-0.5 text-xs text-brand">{t(`budget.categories.${x.category}`)}</span>
                <span className="flex-1 truncate">{x.note || '—'}</span>
                <span className="text-xs text-ink-muted">{formatDate(x.date, lang, { day: 'numeric', month: 'short' })}</span>
                <span className="font-semibold">{formatSAR(x.amountSAR, lang)}</span>
                <Button type="button" busy={pending === x._id} onClick={() => removeExpense(x._id)} className="rounded-lg p-1.5 text-red-700 hover:bg-red-50" aria-label={t('common.delete')} title={t('common.delete')}>
                  <Icon name="trash" className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="space-y-5 lg:col-span-2">
        <form onSubmit={addExpense} className="card space-y-3">
          <h2 className="text-lg font-bold">{t('budget.addExpense')}</h2>
          <div>
            <label className="label" htmlFor="ex-cat">{t('budget.category')}</label>
            <select id="ex-cat" className="input" value={expense.category} onChange={(e) => setExpense({ ...expense, category: e.target.value })}>
              {(meta?.expenseCategories || ['food']).map((c) => <option key={c} value={c}>{t(`budget.categories.${c}`)}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ex-amount">{t('budget.amount')}</label>
            <div className="flex gap-2">
              <input id="ex-amount" type="number" min="0.01" step="0.01" required className="input" value={expense.amount} onChange={(e) => setExpense({ ...expense, amount: e.target.value })} />
              <select aria-label="currency" className="input !w-28" value={expense.inCurrency} onChange={(e) => setExpense({ ...expense, inCurrency: e.target.value })}>
                <option value="SAR">SAR</option>
                {hc.code !== 'SAR' && <option value={hc.code}>{hc.code}</option>}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="ex-note">{t('budget.note')} <span className="font-normal text-ink-muted">({t('common.optional')})</span></label>
            <input id="ex-note" maxLength={120} className="input" value={expense.note} onChange={(e) => setExpense({ ...expense, note: e.target.value })} />
          </div>
          <Button type="submit" busy={pending === 'expense'} className="btn-primary w-full">{t('common.add')}</Button>
        </form>

        <form onSubmit={saveEstimates} className="card space-y-3">
          <h2 className="text-lg font-bold">{t('budget.estimates')}</h2>
          {ESTIMATE_KEYS.map((k) => (
            <div key={k} className="flex items-center gap-2">
              <label className="flex-1 text-sm" htmlFor={k}>{t(`budget.${k}`)}</label>
              <input id={k} type="number" min="0" step="1" className="input !w-32" value={estimates[k]} onChange={(e) => setEstimates({ ...estimates, [k]: e.target.value })} />
            </div>
          ))}
          <Button type="submit" busy={pending === 'estimates'} className="btn-secondary w-full">{t('common.save')}</Button>
        </form>
      </div>
    </div>
  );
}
