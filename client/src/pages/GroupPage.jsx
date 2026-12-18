import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useActivity, useBalances, useExpenses, useGroup, useLeaveGroup } from '../hooks/queries';
import { formatMoney } from '../utils/money';
import { Button, Card, EmptyState, ErrorState, Modal, Skeleton } from '../components/ui';
import ExpenseForm from '../components/ExpenseForm';
import BalanceList from '../components/BalanceList';
import ActivityFeed from '../components/ActivityFeed';

// Recharts is the largest dependency; load it only when a group page is opened.
const CategoryChart = lazy(() => import('../components/CategoryChart'));

export default function GroupPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const group = useGroup(id);
  const balances = useBalances(id);
  const activity = useActivity(id);
  const expenses = useExpenses(id);
  const leaveGroup = useLeaveGroup(id);
  // null = closed, {} = new expense, { expense } = editing
  const [editor, setEditor] = useState(null);

  if (group.isLoading) {
    return (
      <Card>
        <Skeleton lines={5} />
      </Card>
    );
  }
  if (group.error) {
    const forbidden = group.error.status === 403;
    const missing = group.error.status === 404 || group.error.status === 422;
    if (forbidden || missing) {
      return (
        <Card>
          <EmptyState
            icon={forbidden ? '🔒' : '🔍'}
            title={forbidden ? "You're not in this group" : 'Group not found'}
            message={forbidden ? 'Ask a member for the join code.' : 'It may have been deleted, or the link is wrong.'}
            action={
              <Link to="/">
                <Button variant="secondary">Back to dashboard</Button>
              </Link>
            }
          />
        </Card>
      );
    }
    return <ErrorState error={group.error} onRetry={group.refetch} />;
  }

  const g = group.data;
  const total = (expenses.data || []).reduce((sum, e) => sum + e.amountPaise, 0);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(g.joinCode);
      toast.success('Join code copied');
    } catch {
      toast(`Join code: ${g.joinCode}`);
    }
  };

  const onLeave = () => {
    if (!window.confirm(`Leave ${g.name}? You can rejoin later with the join code.`)) return;
    leaveGroup.mutate(undefined, {
      onSuccess: () => {
        toast.success(`You left ${g.name}`);
        navigate('/');
      },
      onError: (error) => toast.error(error.message),
    });
  };

  const openExpense = (expense, canEdit) => {
    if (!canEdit) {
      toast('Only the person who added or paid for this expense can edit it.', { icon: 'ℹ️' });
      return;
    }
    setEditor({ expense });
  };

  return (
    <div>
      <Link to="/" className="text-sm text-slate-500 hover:text-slate-800">
        ← All groups
      </Link>
      <div className="mb-5 mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">
            <span aria-hidden="true">{g.emoji}</span> {g.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {g.members.length} members · join code{' '}
            <button onClick={copyCode} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-700 hover:bg-slate-200" title="Copy join code">
              {g.joinCode}
            </button>
          </p>
        </div>
        <div className="flex gap-2">
          <Link to={`/groups/${id}/settle`}>
            <Button variant="secondary">Settle up</Button>
          </Link>
          <Button onClick={() => setEditor({})}>+ Add expense</Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <h2 className="mb-1 text-sm font-bold">Activity</h2>
          {activity.isLoading && <Skeleton lines={5} />}
          {activity.error && <ErrorState error={activity.error} onRetry={activity.refetch} />}
          {activity.data?.length === 0 && (
            <EmptyState
              icon="📭"
              title="No expenses yet"
              message="Add the first one to start tracking who owes whom."
              action={<Button onClick={() => setEditor({})}>+ Add expense</Button>}
            />
          )}
          {activity.data?.length > 0 && <ActivityFeed items={activity.data} currency={g.currency} onEditExpense={openExpense} />}
        </Card>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-1 text-sm font-bold">Balances</h2>
            {balances.isLoading && <Skeleton lines={4} />}
            {balances.error && <ErrorState error={balances.error} onRetry={balances.refetch} />}
            {balances.data && <BalanceList balances={balances.data} currency={g.currency} />}
          </Card>
          <Card>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-sm font-bold">Spending by category</h2>
              <span className="text-xs text-slate-500">total {formatMoney(total, g.currency)}</span>
            </div>
            {expenses.isLoading ? (
              <Skeleton lines={3} />
            ) : (
              <Suspense fallback={<Skeleton lines={3} />}>
                <CategoryChart expenses={expenses.data || []} currency={g.currency} />
              </Suspense>
            )}
          </Card>
          <Button variant="danger" className="w-full" onClick={onLeave} loading={leaveGroup.isPending}>
            Leave group
          </Button>
        </div>
      </div>

      <Modal open={Boolean(editor)} onClose={() => setEditor(null)} title={editor?.expense ? 'Edit expense' : 'Add expense'} wide>
        {editor && <ExpenseForm group={g} expense={editor.expense} onDone={() => setEditor(null)} />}
      </Modal>
    </div>
  );
}
