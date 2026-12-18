const { Router } = require('express');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const isMember = require('../middleware/isMember');
const controller = require('../controllers/group.controller');
const { idParams } = require('../validators/common');
const { createGroupSchema, updateGroupSchema, joinGroupSchema } = require('../validators/group.validators');
const { createExpenseSchema, listExpensesQuery } = require('../validators/expense.validators');
const { createSettlementSchema, activityQuery } = require('../validators/settlement.validators');

const router = Router();
router.use(requireAuth);

router.get('/', controller.list);
router.post('/', validate({ body: createGroupSchema }), controller.create);
router.post('/join', validate({ body: joinGroupSchema }), controller.join);

// Everything below acts on one group and requires membership.
const member = [validate({ params: idParams }), isMember];

router.get('/:id', member, controller.getOne);
router.patch('/:id', member, validate({ body: updateGroupSchema }), controller.update);
router.delete('/:id/leave', member, controller.leave);

router.get('/:id/expenses', member, validate({ query: listExpensesQuery }), controller.listExpenses);
router.post('/:id/expenses', member, validate({ body: createExpenseSchema }), controller.createExpense);

router.get('/:id/balances', member, controller.balances);
router.get('/:id/settlements/suggest', member, controller.suggestSettlements);
router.post('/:id/settlements', member, validate({ body: createSettlementSchema }), controller.createSettlement);

router.get('/:id/activity', member, validate({ query: activityQuery }), controller.activity);

module.exports = router;
