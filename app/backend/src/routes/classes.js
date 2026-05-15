const express = require('express');
const { getDatabase } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    let classes;

    if (req.user.role === 'admin') {
      classes = db.prepare(`
        SELECT c.*, d.name as department_name, u.full_name as teacher_name,
               (SELECT COUNT(*) FROM class_enrollments WHERE class_id = c.id) as student_count
        FROM classes c
        LEFT JOIN departments d ON c.department_id = d.id
        LEFT JOIN users u ON c.teacher_id = u.id
        ORDER BY c.created_at DESC
      `).all();
    } else if (req.user.role === 'teacher') {
      classes = db.prepare(`
        SELECT c.*, d.name as department_name, u.full_name as teacher_name,
               (SELECT COUNT(*) FROM class_enrollments WHERE class_id = c.id) as student_count
        FROM classes c
        LEFT JOIN departments d ON c.department_id = d.id
        LEFT JOIN users u ON c.teacher_id = u.id
        WHERE c.teacher_id = ?
        ORDER BY c.created_at DESC
      `).all(req.user.id);
    } else {
      classes = db.prepare(`
        SELECT c.*, d.name as department_name, u.full_name as teacher_name,
               (SELECT COUNT(*) FROM class_enrollments WHERE class_id = c.id) as student_count
        FROM classes c
        LEFT JOIN departments d ON c.department_id = d.id
        LEFT JOIN users u ON c.teacher_id = u.id
        JOIN class_enrollments ce ON c.id = ce.class_id
        WHERE ce.student_id = ?
        ORDER BY c.created_at DESC
      `).all(req.user.id);
    }

    res.json(classes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const classData = db.prepare(`
      SELECT c.*, d.name as department_name, u.full_name as teacher_name
      FROM classes c
      LEFT JOIN departments d ON c.department_id = d.id
      LEFT JOIN users u ON c.teacher_id = u.id
      WHERE c.id = ?
    `).get(req.params.id);

    if (!classData) return res.status(404).json({ error: 'الفصل غير موجود' });

    const students = db.prepare(`
      SELECT u.id, u.full_name, u.email, u.phone
      FROM users u JOIN class_enrollments ce ON u.id = ce.student_id
      WHERE ce.class_id = ?
    `).all(req.params.id);

    res.json({ ...classData, students });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { name, department_id, teacher_id, description, schedule } = req.body;

    const result = db.prepare(
      'INSERT INTO classes (name, department_id, teacher_id, description, schedule) VALUES (?, ?, ?, ?, ?)'
    ).run(name, department_id, teacher_id || req.user.id, description, schedule);

    res.status(201).json({ message: 'تم إنشاء الفصل بنجاح', id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const db = getDatabase();
    const { name, department_id, teacher_id, description, schedule } = req.body;

    db.prepare(`
      UPDATE classes SET name = COALESCE(?, name), department_id = COALESCE(?, department_id),
      teacher_id = COALESCE(?, teacher_id), description = COALESCE(?, description),
      schedule = COALESCE(?, schedule) WHERE id = ?
    `).run(name, department_id, teacher_id, description, schedule, req.params.id);

    res.json({ message: 'تم تحديث الفصل بنجاح' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const db = getDatabase();
    db.prepare('DELETE FROM classes WHERE id = ?').run(req.params.id);
    res.json({ message: 'تم حذف الفصل بنجاح' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/enroll', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { student_id } = req.body;

    db.prepare('INSERT OR IGNORE INTO class_enrollments (class_id, student_id) VALUES (?, ?)')
      .run(req.params.id, student_id);

    res.json({ message: 'تم تسجيل الطالب بنجاح' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id/enroll/:studentId', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    db.prepare('DELETE FROM class_enrollments WHERE class_id = ? AND student_id = ?')
      .run(req.params.id, req.params.studentId);
    res.json({ message: 'تم إلغاء تسجيل الطالب' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
