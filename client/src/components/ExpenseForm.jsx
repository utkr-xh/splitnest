import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useDeleteExpense, useSaveExpense } from '../hooks/queries';
import { formatMoney, paiseToInput, toPaise } from '../utils/money';
import { CATEGORIES } from '../utils/splits';
import { buildSplits } from '../utils/buildSplits';
import { applyServerErrors } from '../utils/forms';
import { Avatar, Button, Input, Select } from './ui';

const SPLIT_MODES = [
  { value: 'equal', label: 'Equally' },
  { value: 'exact', label: 'Exact amounts' },
  { value: 'shares', label: 'By shares' },
];

const schema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(100),
  amount: z.string().refine((value) => (toPaise(value) ?? 0) > 0, 'Enter an amount like 499 or 499.50'),
  paidBy: z.string().min(1, 'Choose who paid'),
  category: z.string(),
  date: z.string().min(1, 'Pick a date'),
});

const today = () => new Date().toISOString().slice(0, 10);

/** Initial split rows: everyone included for a new expense; the stored split for an edit. */
function initialRows(members, expense) {
  return members.map((member) => {
    const split = expense?.splits.find((s) => (s.user._id || s.user) === member._id);
    return {
      userId: member._id,
      name: member.name,
      included: expense ? Boolean(split) : true,
      exact: split && expense.splitType === 'exact' ? paiseToInput(split.amountPaise) : '',
      shares: split?.shares ?? 1,
    };
  });
}

export function SplitModeTabs({ value, onChange }) {
  return (
    <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Split mode">
      {SPLIT_MODES.map((mode) => (
        <button
          key={mode.value}
          type="button"
          role="tab"
          aria-selected={value === mode.value}
          onClick={() => onChange(mode.value)}
          className={`rounded-md px-2 py-1.5 text-xs font-semibold transition ${
            value === mode.value ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}

function SplitRows({ splitType, rows, previews, currency, onChange }) {
  return (
    <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
      {rows.map((row) => (
        <li key={row.userId} className="flex items-center gap-3 px-3 py-2">
          <input
            type="checkbox"
            aria-label={`Include ${row.name}`}
            checked={row.included}
            onChange={(event) => onChange(row.userId, { included: event.target.checked })}
            className="h-4 w-4 accent-brand-700"
          />
          <Avatar name={row.name} size="h-7 w-7 text-[10px]" />
          <span className={`flex-1 truncate text-sm ${row.included ? '' : 'text-slate-400 line-through'}`}>{row.name}</span>
          {row.included && splitType === 'exact' && (
            <input
              aria-label={`Amount for ${row.name}`}
              inputMode="decimal"
              placeholder="0.00"
              value={row.exact}
              onChange={(event) => onChange(row.userId, { exact: event.target.value })}
              className="w-24 rounded-md border border-slate-300 px-2 py-1 text-right text-sm"
            />
          )}
          {row.included && splitType === 'shares' && (
            <input
              aria-label={`Shares for ${row.name}`}
              type="number"
              min="1"
              step="1"
              value={row.shares}
              onChange={(event) => onChange(row.userId, { shares: event.target.value })}
              className="w-16 rounded-md border border-slate-300 px-2 py-1 text-right text-sm"
            />
          )}
          {row.included && splitType !== 'exact' && (
            <span className="w-24 text-right text-xs text-slate-500">{formatMoney(previews[row.userId] || 0, currency)}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Add or edit an expense. Base fields use react-hook-form + zod; the split rows are local state
 * validated by buildSplits(), which also drives the live "left to assign" indicator.
 */
export default function ExpenseForm({ group, expense, onDone }) {
  const { user } = useAuth();
  const isEdit = Boolean(expense);
  const saveExpense = useSaveExpense(group._id);
  const deleteExpense = useDeleteExpense(group._id);

  const [splitType, setSplitType] = useState(expense?.splitType || 'equal');
  const [rows, setRows] = useState(() => initialRows(group.members, expense));
  const [splitError, setSplitError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      description: expense?.description || '',
      amount: expense ? paiseToInput(expense.amountPaise) : '',
      paidBy: expense?.paidBy?._id || user._id,
      category: expense?.category || 'other',
      date: expense ? expense.date.slice(0, 10) : today(),
    },
  });

  const totalPaise = toPaise(watch('amount'));
  const split = useMemo(() => buildSplits(splitType, totalPaise, rows), [splitType, totalPaise, rows]);

  const updateRow = (userId, changes) => {
    setSplitError('');
    setRows((current) => current.map((row) => (row.userId === userId ? { ...row, ...changes } : row)));
  };

  const onSubmit = (values) => {
    if (split.error) {
      setSplitError(split.error);
      return;
    }
    const body = {
      description: values.description,
      amountPaise: toPaise(values.amount),
      paidBy: values.paidBy,
      category: values.category,
      date: values.date,
      splitType,
      splits: split.splits,
    };
    saveExpense.mutate(
      { id: expense?._id, body },
      {
        onSuccess: () => {
          toast.success(isEdit ? 'Expense updated' : 'Expense added');
          onDone();
        },
        onError: (error) => {
          const fieldMap = { amountPaise: 'amount' };
          const splitDetail = error.details.find((d) => d.field.startsWith('splits'));
          if (splitDetail) setSplitError(splitDetail.message);
          if (!applyServerErrors({ details: error.details.filter((d) => !d.field.startsWith('splits')) }, setError, fieldMap) && !splitDetail) {
            toast.error(error.message);
          }
        },
      },
    );
  };

  const onDelete = () => {
    if (!window.confirm(`Delete "${expense.description}"? Balances will be recalculated.`)) return;
    deleteExpense.mutate(expense._id, {
      onSuccess: () => {
        toast.success('Expense deleted');
        onDone();
      },
      onError: (error) => toast.error(error.message),
    });
  };

  const shownError = splitError || (totalPaise && split.error && splitType === 'exact' ? split.error : '');

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
      <Input label="Description" placeholder="Groceries, electricity bill…" autoFocus={!isEdit} {...register('description')} error={errors.description?.message} />
      <div className="grid grid-cols-2 gap-3">
        <Input label={`Amount (${group.currency})`} inputMode="decimal" placeholder="0.00" {...register('amount')} error={errors.amount?.message} />
        <Select label="Paid by" {...register('paidBy')} error={errors.paidBy?.message}>
          {group.members.map((member) => (
            <option key={member._id} value={member._id}>
              {member._id === user._id ? `${member.name} (you)` : member.name}
            </option>
          ))}
        </Select>
        <Select label="Category" {...register('category')}>
          {CATEGORIES.map((category) => (
            <option key={category.value} value={category.value}>
              {category.icon} {category.label}
            </option>
          ))}
        </Select>
        <Input label="Date" type="date" max={today()} {...register('date')} error={errors.date?.message} />
      </div>

      <div>
        <p className="mb-1 text-xs font-semibold text-slate-600">Split</p>
        <SplitModeTabs
          value={splitType}
          onChange={(mode) => {
            setSplitType(mode);
            setSplitError('');
          }}
        />
        <SplitRows splitType={splitType} rows={rows} previews={split.previews} currency={group.currency} onChange={updateRow} />
        {splitType === 'exact' && totalPaise > 0 && (
          <p className={`mt-2 text-xs font-semibold ${split.remainingPaise === 0 ? 'text-green-700' : 'text-amber-700'}`}>
            {split.remainingPaise === 0
              ? '✓ Fully assigned'
              : `${formatMoney(Math.abs(split.remainingPaise), group.currency)} ${split.remainingPaise > 0 ? 'left to assign' : 'over the total'}`}
          </p>
        )}
        {shownError && (
          <p role="alert" className="mt-2 text-xs text-red-600">
            {shownError}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2">
        {isEdit ? (
          <Button type="button" variant="danger" onClick={onDelete} loading={deleteExpense.isPending}>
            Delete
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" loading={saveExpense.isPending}>
          {isEdit ? 'Save changes' : 'Add expense'}
        </Button>
      </div>
    </form>
  );
}
