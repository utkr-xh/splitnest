import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/money';
import { categoryOf } from '../utils/splits';

const SPLIT_LABEL = { equal: 'split equally', exact: 'exact amounts', shares: 'by shares' };
const formatDate = (date) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

function yourShare(expense, userId) {
  return expense.splits.find((split) => split.user?._id === userId)?.amountPaise || 0;
}

export default function ActivityFeed({ items, currency, onEditExpense }) {
  const { user } = useAuth();

  return (
    <ul className="divide-y divide-slate-100">
      {items.map((item) => {
        if (item.type === 'settlement') {
          const { settlement } = item;
          return (
            <li key={item._id} className="flex items-center justify-between gap-3 py-3">
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-green-50 text-lg" aria-hidden="true">
                  ✅
                </span>
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-semibold">
                    {settlement.from.name} paid {settlement.to.name}
                  </span>
                  <span className="text-xs text-slate-500">settlement · {formatDate(settlement.date)}</span>
                </span>
              </span>
              <span className="text-sm font-bold text-green-600">{formatMoney(settlement.amountPaise, currency)}</span>
            </li>
          );
        }

        const { expense } = item;
        const category = categoryOf(expense.category);
        const canEdit = expense.paidBy?._id === user._id || String(expense.createdBy?._id || expense.createdBy) === user._id;
        const share = yourShare(expense, user._id);
        return (
          <li key={item._id}>
            <button
              type="button"
              onClick={() => onEditExpense(expense, canEdit)}
              className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-slate-50"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg" style={{ background: `${category.color}1a` }} aria-hidden="true">
                  {category.icon}
                </span>
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-semibold">{expense.description}</span>
                  <span className="text-xs text-slate-500">
                    {expense.paidBy?.name} paid · {SPLIT_LABEL[expense.splitType]} · {formatDate(expense.date)}
                  </span>
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm font-bold">{formatMoney(expense.amountPaise, currency)}</span>
                {share > 0 && <span className="text-xs text-slate-500">your share {formatMoney(share, currency)}</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
