const expenseService = require('../services/expense.service');

async function getOne(req, res) {
  res.json({ success: true, data: await expenseService.getExpense(req.params.id, req.user.id) });
}

async function update(req, res) {
  res.json({ success: true, data: await expenseService.updateExpense(req.params.id, req.user.id, req.body) });
}

async function remove(req, res) {
  await expenseService.deleteExpense(req.params.id, req.user.id);
  res.status(204).end();
}

module.exports = { getOne, update, remove };
