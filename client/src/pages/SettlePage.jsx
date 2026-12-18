import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useBalances, useCreateSettlement, useGroup, useSuggestions } from '../hooks/queries';
import { formatMoney, toPaise } from '../utils/money';
import { Avatar, Button, Card, EmptyState, ErrorState, Input, Select, Skeleton } from '../components/ui';

/** Count how many payments people would make without simplification: one per (debtor, creditor) pair with money between them. */
function naivePaymentCount(balances) {
  const debtors = balances.filter((b) => b.netPaise < 0).length;
  const creditors = balances.filter((b) => b.netPaise > 0).length;
  return debtors * creditors;
}

function RecordPaymentForm({ group, onRecorded }) {
  const createSettlement = useCreateSettlement(group._id);
  const [form, setForm] = useState({ from: '', to: '', amount: '' });
  const [error, setError] = useState('');

  const submit = (event) => {
    event.preventDefault();
    const amountPaise = toPaise(form.amount);
    if (!form.from || !form.to) return setError('Choose who paid and who received');
    if (form.from === form.to) return setError('Payer and receiver must be different people');
    if (!amountPaise) return setError('Enter an amount like 500 or 500.50');
    setError('');
    createSettlement.mutate(
      { from: form.from, to: form.to, amountPaise },
      {
        onSuccess: () => {
          toast.success('Payment recorded');
          setForm({ from: '', to: '', amount: '' });
          onRecorded?.();
        },
        onError: (err) => setError(err.message),
      },
    );
  };

  const set = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_120px_auto] sm:items-end" noValidate>
      <Select label="Who paid" value={form.from} onChange={set('from')} name="from">
        <option value="">Select…</option>
        {group.members.map((m) => (
          <option key={m._id} value={m._id}>
            {m.name}
          </option>
        ))}
      </Select>
      <Select label="Who received" value={form.to} onChange={set('to')} name="to">
        <option value="">Select…</option>
        {group.members.map((m) => (
          <option key={m._id} value={m._id}>
            {m.name}
          </option>
        ))}
      </Select>
      <Input label="Amount" name="amount" inputMode="decimal" placeholder="0.00" value={form.amount} onChange={set('amount')} />
      <Button type="submit" loading={createSettlement.isPending}>
        Record
      </Button>
      {error && (
        <p role="alert" className="text-xs text-red-600 sm:col-span-4">
          {error}
        </p>
      )}
    </form>
  );
}

export default function SettlePage() {
  const { id } = useParams();
  const group = useGroup(id);
  const balances = useBalances(id);
  const suggestions = useSuggestions(id);
  const createSettlement = useCreateSettlement(id);
  const [payingKey, setPayingKey] = useState(null);

  if (group.isLoading || suggestions.isLoading) {
    return (
      <Card>
        <Skeleton lines={4} />
      </Card>
    );
  }
  if (group.error || suggestions.error) {
    return <ErrorState error={group.error || suggestions.error} onRetry={() => (group.refetch(), suggestions.refetch())} />;
  }

  const g = group.data;
  const transfers = suggestions.data;
  const naive = naivePaymentCount(balances.data || []);

  const markPaid = (transfer, key) => {
    setPayingKey(key);
    createSettlement.mutate(
      { from: transfer.from._id, to: transfer.to._id, amountPaise: transfer.amountPaise },
      {
        onSuccess: () => toast.success(`${transfer.from.name} → ${transfer.to.name} recorded`),
        onError: (error) => toast.error(error.message),
        onSettled: () => setPayingKey(null),
      },
    );
  };

  return (
    <div className="mx-auto max-w-2xl">
      <Link to={`/groups/${id}`} className="text-sm text-slate-500 hover:text-slate-800">
        ← {g.name}
      </Link>
      <div className="mb-4 mt-2 flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Settle up</h1>
        {transfers.length > 0 && naive > transfers.length && (
          <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold text-violet-800">
            {transfers.length} payments instead of up to {naive}
          </span>
        )}
      </div>

      <Card className="mb-4">
        {transfers.length === 0 ? (
          <EmptyState icon="🎉" title="Everyone is settled up" message="No one owes anything in this group." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {transfers.map((t) => {
              const key = `${t.from._id}-${t.to._id}`;
              return (
                <li key={key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="flex items-center gap-2 text-sm">
                    <Avatar name={t.from.name} />
                    <span className="font-semibold">{t.from.name}</span>
                    <span className="text-slate-400">pays</span>
                    <Avatar name={t.to.name} />
                    <span className="font-semibold">{t.to.name}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-bold">{formatMoney(t.amountPaise, g.currency)}</span>
                    <Button className="px-3 py-1.5" onClick={() => markPaid(t, key)} loading={payingKey === key} disabled={Boolean(payingKey)}>
                      Mark paid
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-bold">Record a different payment</h2>
        <RecordPaymentForm group={g} />
        <p className="mt-3 text-xs text-slate-500">
          Suggestions use a greedy algorithm: the person who owes the most pays the person owed the most, repeated until
          everyone is at zero. It never needs more than (members − 1) payments.
        </p>
      </Card>
    </div>
  );
}
