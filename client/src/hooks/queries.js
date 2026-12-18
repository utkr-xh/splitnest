import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { expenseApi, groupApi } from '../api/endpoints';

/** Query keys in one place so invalidation can't drift out of sync. */
export const keys = {
  groups: ['groups'],
  group: (id) => ['groups', id],
  balances: (id) => ['groups', id, 'balances'],
  activity: (id) => ['groups', id, 'activity'],
  suggestions: (id) => ['groups', id, 'suggestions'],
  expenses: (id) => ['groups', id, 'expenses'],
};

export const useExpenses = (id) =>
  useQuery({ queryKey: keys.expenses(id), queryFn: () => groupApi.expenses(id, { limit: 100 }) });

export const useGroups = () => useQuery({ queryKey: keys.groups, queryFn: groupApi.list });
export const useGroup = (id) => useQuery({ queryKey: keys.group(id), queryFn: () => groupApi.get(id) });
export const useBalances = (id) => useQuery({ queryKey: keys.balances(id), queryFn: () => groupApi.balances(id) });
export const useActivity = (id) => useQuery({ queryKey: keys.activity(id), queryFn: () => groupApi.activity(id) });
export const useSuggestions = (id) =>
  useQuery({ queryKey: keys.suggestions(id), queryFn: () => groupApi.suggestSettlements(id) });

/** Anything that changes money changes balances, activity, suggestions and dashboard totals. */
function useInvalidateGroupMoney(groupId) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.balances(groupId) }),
      queryClient.invalidateQueries({ queryKey: keys.activity(groupId) }),
      queryClient.invalidateQueries({ queryKey: keys.suggestions(groupId) }),
      queryClient.invalidateQueries({ queryKey: keys.expenses(groupId) }),
      queryClient.invalidateQueries({ queryKey: keys.groups, exact: true }),
    ]);
}

export function useCreateGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: groupApi.create,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.groups, exact: true }),
  });
}

export function useJoinGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: groupApi.join,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.groups, exact: true }),
  });
}

export function useLeaveGroup(groupId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => groupApi.leave(groupId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: keys.group(groupId) });
      return queryClient.invalidateQueries({ queryKey: keys.groups, exact: true });
    },
  });
}

export function useSaveExpense(groupId) {
  const invalidate = useInvalidateGroupMoney(groupId);
  return useMutation({
    mutationFn: ({ id, body }) => (id ? expenseApi.update(id, body) : expenseApi.create(groupId, body)),
    onSuccess: invalidate,
  });
}

export function useDeleteExpense(groupId) {
  const invalidate = useInvalidateGroupMoney(groupId);
  return useMutation({ mutationFn: expenseApi.remove, onSuccess: invalidate });
}

export function useCreateSettlement(groupId) {
  const invalidate = useInvalidateGroupMoney(groupId);
  return useMutation({ mutationFn: (body) => groupApi.createSettlement(groupId, body), onSuccess: invalidate });
}
