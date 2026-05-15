const express = require('express');
const path = require('path');
const { getDatabase } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { createUploader } = require('../upload');

const allowed = ['.mp4', '.pdf', '.mp3', '.ppt', '.pptx', '.doc', '.docx', '.zip'];
const upload = createUploader('lessons', 500 * 1024 * 1024, allowed);

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const { class_id } = req.query;

    let lessons;
    if (class_id) {
      lessons = db.prepare(`
        SELECT l.*, u.full_name as teacher_name
        FROM lessons l JOIN users u ON l.teacher_id = u.id
        WHERE l.class_id = ?
        ORDER BY l.created_at DESC
      `).all(class_id);
    } else if (req.user.role === 'teacher') {
      lessons = db.prepare(`
        SELECT l.*, u.full_name as teacher_name, c.name as class_name
        FROM lessons l JOIN users u ON l.teacher_id = u.id
        LEFT JOIN classes c ON l.class_id = c.id
        WHERE l.teacher_id = ?
        ORDER BY l.created_at DESC
      `).all(req.user.id);
    } else {
      lessons = db.prepare(`
        SELECT l.*, u.full_name as teacher_name, c.name as class_name
        FROM lessons l JOIN users u ON l.teacher_id = u.id
        LEFT JOIN classes c ON l.class_id = c.id
        JOIN class_enrollments ce ON l.class_id = ce.class_id
        WHERE ce.student_id = ?
        ORDER BY l.created_at DESC
      `).all(req.user.id);
    }

    res.json(lessons);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticateToken, requireRole('admin', 'teacher'), upload.single('file'), (req, res) => {
  try {
    const db = getDatabase();
    const { title, description, class_id, content_type, duration } = req.body;

    const fileUrl = req.file ? `/uploads/lessons/${req.file.filename}` : null;

    const result = db.prepare(
      'INSERT INTO lessons (title, description, class_id, teacher_id, content_type, content_url, duration, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
    ).run(title, description, class_id, req.user.id, content_type || (req.file ? 'video' : 'document'), fileUrl, duration);

    res.status(201).json({ message: 'تم رفع الدرس بنجاح', id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { title, description, is_published } = req.body;

    db.prepare('UPDATE lessons SET title = COALESCE(?, title), description = COALESCE(?, description), is_published = COALESCE(?, is_published) WHERE id = ? AND teacher_id = ?')
      .run(title, description, is_published, req.params.id, req.user.id);

    res.json({ message: 'تم تحديث الدرس' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    db.prepare('DELETE FROM lessons WHERE id = ? AND (teacher_id = ? OR ? = (SELECT role FROM users WHERE id = ?))')
      .run(req.params.id, req.user.id, req.user.role === 'admin' ? 1 : 0, req.user.id);
    res.json({ message: 'تم حذف الدرس' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
