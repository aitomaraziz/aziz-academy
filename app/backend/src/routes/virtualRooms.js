const express = require('express');
const { getDatabase } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    let rooms;

    if (req.user.role === 'admin') {
      rooms = db.prepare(`
        SELECT vr.*, c.name as class_name, u.full_name as teacher_name
        FROM virtual_rooms vr
        LEFT JOIN classes c ON vr.class_id = c.id
        LEFT JOIN users u ON vr.teacher_id = u.id
        ORDER BY vr.created_at DESC
      `).all();
    } else if (req.user.role === 'teacher') {
      rooms = db.prepare(`
        SELECT vr.*, c.name as class_name, u.full_name as teacher_name
        FROM virtual_rooms vr
        LEFT JOIN classes c ON vr.class_id = c.id
        LEFT JOIN users u ON vr.teacher_id = u.id
        WHERE vr.teacher_id = ?
        ORDER BY vr.created_at DESC
      `).all(req.user.id);
    } else {
      rooms = db.prepare(`
        SELECT vr.*, c.name as class_name, u.full_name as teacher_name
        FROM virtual_rooms vr
        LEFT JOIN classes c ON vr.class_id = c.id
        LEFT JOIN users u ON vr.teacher_id = u.id
        JOIN class_enrollments ce ON vr.class_id = ce.class_id
        WHERE ce.student_id = ?
        ORDER BY vr.created_at DESC
      `).all(req.user.id);
    }

    res.json(rooms);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { name, class_id, room_type } = req.body;

    const result = db.prepare(
      'INSERT INTO virtual_rooms (name, class_id, teacher_id, room_type, is_active) VALUES (?, ?, ?, ?, 1)'
    ).run(name, class_id, req.user.id, room_type || 'class');

    res.status(201).json({ message: 'تم إنشاء الغرفة', id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/start', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    db.prepare('UPDATE virtual_rooms SET is_active = 1, started_at = datetime(?) WHERE id = ?')
      .run('now', req.params.id);

    const room = db.prepare('SELECT * FROM virtual_rooms WHERE id = ?').get(req.params.id);
    res.json({ message: 'تم بدء الغرفة', room });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/end', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { recording_url } = req.body;

    db.prepare('UPDATE virtual_rooms SET is_active = 0, ended_at = datetime(?), recording_url = COALESCE(?, recording_url) WHERE id = ?')
      .run('now', recording_url, req.params.id);

    res.json({ message: 'تم إنهاء الغرفة' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const room = db.prepare(`
      SELECT vr.*, c.name as class_name, u.full_name as teacher_name
      FROM virtual_rooms vr
      LEFT JOIN classes c ON vr.class_id = c.id
      LEFT JOIN users u ON vr.teacher_id = u.id
      WHERE vr.id = ?
    `).get(req.params.id);

    if (!room) return res.status(404).json({ error: 'الغرفة غير موجودة' });

    const participants = db.prepare(`
      SELECT u.id, u.full_name, u.role
      FROM class_enrollments ce
      JOIN users u ON ce.student_id = u.id
      WHERE ce.class_id = ?
    `).all(room.class_id);

    if (room.teacher_id) {
      const teacher = db.prepare('SELECT id, full_name FROM users WHERE id = ?').get(room.teacher_id);
      if (teacher) participants.unshift({ ...teacher, role: 'teacher' });
    }

    res.json({ ...room, participants });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
