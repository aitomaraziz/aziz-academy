const express = require('express');
const { getDatabase } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();

    if (req.user.role === 'admin') {
      const payments = db.prepare(`
        SELECT p.*, u.full_name as user_name
        FROM payments p JOIN users u ON p.user_id = u.id
        ORDER BY p.created_at DESC
      `).all();
      return res.json(payments);
    }

    const payments = db.prepare(`
      SELECT * FROM payments WHERE user_id = ?
      ORDER BY created_at DESC
    `).all(req.user.id);

    res.json(payments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const db = getDatabase();
    const { user_id, amount, type, due_date, payment_method } = req.body;

    const result = db.prepare(
      'INSERT INTO payments (user_id, amount, type, status, due_date, payment_method) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(user_id, amount, type || 'subscription', 'pending', due_date, payment_method);

    res.status(201).json({ message: 'تم إنشاء الدفعة', id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/status', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const db = getDatabase();
    const { status } = req.body;

    db.prepare(`UPDATE payments SET status = ?, paid_at = CASE WHEN ? = 'completed' THEN datetime(?) ELSE paid_at END WHERE id = ?`)
      .run(status, status, 'now', req.params.id);

    res.json({ message: 'تم تحديث حالة الدفعة' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/summary', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const db = getDatabase();

    const totalRevenue = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE status = 'completed'").get();
    const monthlyRevenue = db.prepare(`
      SELECT strftime('%Y-%m', paid_at) as month, SUM(amount) as total
      FROM payments WHERE status = 'completed' AND paid_at >= date('now', '-6 months')
      GROUP BY month ORDER BY month
    `).all();
    const pendingPayments = db.prepare("SELECT COUNT(*) as count FROM payments WHERE status = 'pending'").get();

    res.json({
      totalRevenue: totalRevenue.total,
      monthlyRevenue,
      pendingPayments: pendingPayments.count,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
