import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatMoney } from '../utils/money';
import { categoryOf } from '../utils/splits';

/** Donut of total spend per category. */
export default function CategoryChart({ expenses, currency }) {
  const totals = new Map();
  for (const expense of expenses) {
    totals.set(expense.category, (totals.get(expense.category) || 0) + expense.amountPaise);
  }
  const data = [...totals]
    .map(([category, paise]) => ({ ...categoryOf(category), paise }))
    .sort((a, b) => b.paise - a.paise);
  const total = data.reduce((sum, d) => sum + d.paise, 0);

  if (total === 0) return <p className="py-6 text-center text-sm text-slate-500">No spending yet.</p>;

  return (
    <div className="flex items-center gap-4">
      <div className="h-36 w-36 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="paise" nameKey="label" innerRadius="60%" outerRadius="100%" paddingAngle={2} stroke="none">
              {data.map((d) => (
                <Cell key={d.value} fill={d.color} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => formatMoney(value, currency)} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="min-w-0 flex-1 space-y-1 text-xs">
        {data.map((d) => (
          <li key={d.value} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
              <span className="truncate">{d.label}</span>
            </span>
            <span className="text-slate-500">{Math.round((d.paise / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
