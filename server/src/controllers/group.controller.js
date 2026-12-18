const groupService = require('../services/group.service');
const balanceService = require('../services/balance.service');
const settlementService = require('../services/settlement.service');
const expenseService = require('../services/expense.service');

// Controllers only translate HTTP <-> service calls. req.group is set by the isMember middleware.

async function list(req, res) {
  const groups = await groupService.listGroupsForUser(req.user.id);
  res.json({ success: true, data: groups });
}

async function create(req, res) {
  const group = await groupService.createGroup(req.user.id, req.body);
  res.status(201).json({ success: true, data: await groupService.getGroupDetails(group) });
}

async function join(req, res) {
  const group = await groupService.joinGroup(req.user.id, req.body.joinCode);
  res.json({ success: true, data: group });
}

async function getOne(req, res) {
  res.json({ success: true, data: await groupService.getGroupDetails(req.group) });
}

async function update(req, res) {
  res.json({ success: true, data: await groupService.updateGroup(req.group, req.body) });
}

async function leave(req, res) {
  await groupService.leaveGroup(req.group, req.user.id);
  res.status(204).end();
}

async function balances(req, res) {
  res.json({ success: true, data: await balanceService.getGroupBalances(req.group) });
}

async function suggestSettlements(req, res) {
  res.json({ success: true, data: await settlementService.getSuggestions(req.group) });
}

async function createSettlement(req, res) {
  const settlement = await settlementService.createSettlement(req.group, req.user.id, req.body);
  res.status(201).json({ success: true, data: settlement });
}

async function activity(req, res) {
  res.json({ success: true, data: await settlementService.getActivity(req.group, req.validated.query) });
}

async function listExpenses(req, res) {
  res.json({ success: true, data: await expenseService.listExpenses(req.group, req.validated.query) });
}

async function createExpense(req, res) {
  const expense = await expenseService.createExpense(req.group, req.user.id, req.body);
  res.status(201).json({ success: true, data: expense });
}

module.exports = {
  list,
  create,
  join,
  getOne,
  update,
  leave,
  balances,
  suggestSettlements,
  createSettlement,
  activity,
  listExpenses,
  createExpense,
};
