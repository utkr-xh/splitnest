const { Router } = require('express');
const mongoose = require('mongoose');

const router = Router();

router.get('/health', (req, res) => {
  res.json({
    success: true,
    data: { status: 'ok', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' },
  });
});

router.use('/auth', require('./auth.routes'));
router.use('/groups', require('./group.routes'));
router.use('/expenses', require('./expense.routes'));

module.exports = router;
