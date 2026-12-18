import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ExpenseForm from '../src/components/ExpenseForm';
import { expenseApi } from '../src/api/endpoints';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { _id: 'u1', name: 'Utkarsh' } }),
}));
vi.mock('../src/api/endpoints', () => ({
  expenseApi: { create: vi.fn(), update: vi.fn(), remove: vi.fn() },
  groupApi: {},
}));

const group = {
  _id: 'g1',
  currency: 'INR',
  members: [
    { _id: 'u1', name: 'Utkarsh' },
    { _id: 'u2', name: 'Rohan' },
  ],
};

function renderForm() {
  const onDone = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ExpenseForm group={group} onDone={onDone} />
    </QueryClientProvider>,
  );
  return { onDone, user: userEvent.setup() };
}

describe('ExpenseForm', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows validation errors and does not call the API for an empty form', async () => {
    const { user } = renderForm();
    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(await screen.findByText('Description is required')).toBeInTheDocument();
    expect(screen.getByText('Enter an amount like 499 or 499.50')).toBeInTheDocument();
    expect(expenseApi.create).not.toHaveBeenCalled();
  });

  it('previews an equal split live', async () => {
    const { user } = renderForm();
    await user.type(screen.getByLabelText('Amount (INR)'), '100');
    expect(screen.getAllByText('₹50.00')).toHaveLength(2);
  });

  it('blocks an exact split that does not add up', async () => {
    const { user } = renderForm();
    await user.type(screen.getByLabelText('Description'), 'Wi-Fi');
    await user.type(screen.getByLabelText('Amount (INR)'), '999');
    await user.click(screen.getByRole('tab', { name: 'Exact amounts' }));
    await user.type(screen.getByLabelText('Amount for Utkarsh'), '500');
    await user.type(screen.getByLabelText('Amount for Rohan'), '400');

    expect(screen.getByText('₹99.00 left to assign')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(expenseApi.create).not.toHaveBeenCalled();
  });

  it('submits a valid shares split in paise', async () => {
    expenseApi.create.mockResolvedValue({ _id: 'e1' });
    const { user, onDone } = renderForm();
    await user.type(screen.getByLabelText('Description'), 'Electricity');
    await user.type(screen.getByLabelText('Amount (INR)'), '300');
    await user.click(screen.getByRole('tab', { name: 'By shares' }));
    const utkarshShares = screen.getByLabelText('Shares for Utkarsh');
    await user.clear(utkarshShares);
    await user.type(utkarshShares, '2');
    await user.click(screen.getByRole('button', { name: 'Add expense' }));

    expect(expenseApi.create).toHaveBeenCalledWith(
      'g1',
      expect.objectContaining({
        description: 'Electricity',
        amountPaise: 30000,
        paidBy: 'u1',
        splitType: 'shares',
        splits: [
          { user: 'u1', shares: 2 },
          { user: 'u2', shares: 1 },
        ],
      }),
    );
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled());
  });
});
