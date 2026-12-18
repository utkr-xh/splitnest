import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/money';
import { Avatar } from './ui';

export default function BalanceList({ balances, currency }) {
  const { user } = useAuth();
  return (
    <ul className="divide-y divide-slate-100">
      {balances.map(({ user: member, netPaise }) => (
        <li key={member._id} className="flex items-center justify-between gap-2 py-2.5">
          <span className="flex min-w-0 items-center gap-2 text-sm">
            <Avatar name={member.name} size="h-7 w-7 text-[10px]" />
            <span className="truncate">
              {member.name}
              {member._id === user._id && <span className="text-slate-400"> (you)</span>}
            </span>
          </span>
          <span className={`text-sm font-bold ${netPaise > 0 ? 'text-green-600' : netPaise < 0 ? 'text-red-600' : 'text-slate-400'}`}>
            {netPaise > 0 ? '+' : netPaise < 0 ? '−' : ''}
            {formatMoney(Math.abs(netPaise), currency)}
          </span>
        </li>
      ))}
    </ul>
  );
}
