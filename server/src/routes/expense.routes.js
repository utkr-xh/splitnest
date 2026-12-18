const { Router } = require('express');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const controller = require('../controllers/expense.controller');
const { idParams } = require('../validators/common');
const { updateExpenseSchema } = require('../validators/expense.validators');

const router = Router();
router.use(requireAuth);

// Membership and edit permissions are checked in the expense service,
// because the group is only known after loading the expense.
router.get('/:id', validate({ params: idParams }), controller.getOne);
router.patch('/:id', validate({ params: idParams, body: updateExpenseSchema }), controller.update);
router.delete('/:id', validate({ params: idParams }), controller.remove);

module.exports = router;
