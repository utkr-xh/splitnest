import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useGroups } from '../hooks/queries';
import { formatMoney } from '../utils/money';
import { Button, Card, EmptyState, ErrorState, Skeleton } from '../components/ui';
import { CreateGroupModal, JoinGroupModal } from '../components/GroupModals';

function BalancePill({ paise, currency }) {
  if (paise === 0) return <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">settled up</span>;
  const owed = paise > 0;
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${owed ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
      {owed ? 'you are owed' : 'you owe'} {formatMoney(Math.abs(paise), currency)}
    </span>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: groups, isLoading, error, refetch } = useGroups();
  const [modal, setModal] = useState(null);

  const owed = (groups || []).filter((g) => g.myBalancePaise > 0).reduce((s, g) => s + g.myBalancePaise, 0);
  const owe = (groups || []).filter((g) => g.myBalancePaise < 0).reduce((s, g) => s - g.myBalancePaise, 0);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Hi {user?.name?.split(' ')[0]} 👋</h1>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setModal('join')}>
            Join group
          </Button>
          <Button onClick={() => setModal('create')}>+ New group</Button>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">You are owed</p>
          <p className="mt-1 text-2xl font-bold text-green-600">{formatMoney(owed)}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">You owe</p>
          <p className="mt-1 text-2xl font-bold text-red-600">{formatMoney(owe)}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Net</p>
          <p className="mt-1 text-2xl font-bold">
            {owed - owe > 0 ? '+' : ''}
            {formatMoney(owed - owe)}
          </p>
        </Card>
      </div>

      <Card className="p-0">
        <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-bold">Your groups</h2>
        {isLoading && (
          <div className="p-4">
            <Skeleton lines={4} />
          </div>
        )}
        {error && (
          <div className="p-4">
            <ErrorState error={error} onRetry={refetch} />
          </div>
        )}
        {groups?.length === 0 && (
          <EmptyState
            icon="👥"
            title="No groups yet"
            message="Create a group for your flat, trip or friends — or join one with a code."
            action={<Button onClick={() => setModal('create')}>+ Create your first group</Button>}
          />
        )}
        <ul>
          {groups?.map((group) => (
            <li key={group._id} className="border-b border-slate-100 last:border-0">
              <Link to={`/groups/${group._id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="text-2xl" aria-hidden="true">
                    {group.emoji}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{group.name}</span>
                    <span className="text-xs text-slate-500">{group.memberCount} members</span>
                  </span>
                </span>
                <BalancePill paise={group.myBalancePaise} currency={group.currency} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <CreateGroupModal open={modal === 'create'} onClose={() => setModal(null)} />
      <JoinGroupModal open={modal === 'join'} onClose={() => setModal(null)} />
    </div>
  );
}
