const express = require('express');
const { getDatabase } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const { class_id, date, student_id } = req.query;

    let query = `SELECT a.*, u.full_name as student_name, c.name as class_name
                 FROM attendance a JOIN users u ON a.student_id = u.id
                 JOIN classes c ON a.class_id = c.id WHERE 1=1`;
    const params = [];

    if (class_id) { query += ' AND a.class_id = ?'; params.push(class_id); }
    if (date) { query += ' AND a.date = ?'; params.push(date); }
    if (student_id) { query += ' AND a.student_id = ?'; params.push(student_id); }
    if (req.user.role === 'student') { query += ' AND a.student_id = ?'; params.push(req.user.id); }
    if (req.user.role === 'teacher') { query += ' AND a.class_id IN (SELECT id FROM classes WHERE teacher_id = ?)'; params.push(req.user.id); }

    query += ' ORDER BY a.date DESC, a.created_at DESC';
    const records = db.prepare(query).all(...params);
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { class_id, student_id, status, date, method, notes } = req.body;

    const existing = db.prepare('SELECT id FROM attendance WHERE class_id = ? AND student_id = ? AND date = ?')
      .get(class_id, student_id, date || new Date().toISOString().split('T')[0]);

    if (existing) {
      db.prepare('UPDATE attendance SET status = ?, method = COALESCE(?, method), notes = COALESCE(?, notes) WHERE id = ?')
        .run(status, method, notes, existing.id);
      return res.json({ message: 'تم تحديث الحضور' });
    }

    db.prepare(
      'INSERT INTO attendance (class_id, student_id, date, status, check_in_time, method, notes) VALUES (?, ?, ?, ?, datetime(?), ?, ?)'
    ).run(class_id, student_id, date || new Date().toISOString().split('T')[0], status, 'now', method || 'manual', notes);

    res.status(201).json({ message: 'تم تسجيل الحضور' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/auto', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const { class_id, room_id } = req.body;
    const today = new Date().toISOString().split('T')[0];

    const students = db.prepare(`
      SELECT student_id FROM class_enrollments WHERE class_id = ?
    `).all(class_id);

    const insert = db.prepare(`
      INSERT OR IGNORE INTO attendance (class_id, student_id, date, status, check_in_time, method)
      VALUES (?, ?, ?, 'present', datetime(?), 'auto')
    `);

    for (const s of students) {
      insert.run(class_id, s.student_id, today, 'now');
    }

    res.json({ message: 'تم تسجيل الحضور تلقائياً', count: students.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/report/:classId', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { startDate, endDate } = req.query;

    const report = db.prepare(`
      SELECT u.id, u.full_name,
        COUNT(CASE WHEN a.status = 'present' THEN 1 END) as present_count,
        COUNT(CASE WHEN a.status = 'absent' THEN 1 END) as absent_count,
        COUNT(CASE WHEN a.status = 'late' THEN 1 END) as late_count,
        COUNT(CASE WHEN a.status = 'excused' THEN 1 END) as excused_count,
        ROUND(AVG(CASE WHEN a.status = 'present' THEN 100.0 ELSE 0.0 END), 1) as attendance_rate
      FROM users u
      JOIN class_enrollments ce ON u.id = ce.student_id
      LEFT JOIN attendance a ON u.id = a.student_id AND a.class_id = ce.class_id
        AND (a.date >= ? OR ? IS NULL) AND (a.date <= ? OR ? IS NULL)
      WHERE ce.class_id = ? AND u.role = 'student'
      GROUP BY u.id, u.full_name
    `).all(startDate || '1970-01-01', startDate, endDate || '2099-12-31', endDate, req.params.classId);

    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
