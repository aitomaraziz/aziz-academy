const express = require('express');
const path = require('path');
const { getDatabase } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { createUploader } = require('../upload');

const upload = createUploader('assignments', 100 * 1024 * 1024);

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const { class_id } = req.query;

    if (req.user.role === 'teacher') {
      const assignments = db.prepare(`
        SELECT a.*, c.name as class_name,
          (SELECT COUNT(*) FROM assignment_submissions WHERE assignment_id = a.id) as submission_count
        FROM assignments a LEFT JOIN classes c ON a.class_id = c.id
        WHERE a.teacher_id = ?
        ORDER BY a.created_at DESC
      `).all(req.user.id);
      return res.json(assignments);
    }

    let assignments;
    if (class_id) {
      assignments = db.prepare(`
        SELECT a.*, u.full_name as teacher_name,
          (SELECT id FROM assignment_submissions WHERE assignment_id = a.id AND student_id = ?) as submitted
        FROM assignments a JOIN users u ON a.teacher_id = u.id
        WHERE a.class_id = ?
        ORDER BY a.created_at DESC
      `).all(req.user.id, class_id);
    } else {
      assignments = db.prepare(`
        SELECT a.*, u.full_name as teacher_name, c.name as class_name,
          (SELECT id FROM assignment_submissions WHERE assignment_id = a.id AND student_id = ?) as submitted
        FROM assignments a JOIN users u ON a.teacher_id = u.id
        LEFT JOIN classes c ON a.class_id = c.id
        JOIN class_enrollments ce ON a.class_id = ce.class_id
        WHERE ce.student_id = ?
        ORDER BY a.due_date ASC
      `).all(req.user.id, req.user.id);
    }

    res.json(assignments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticateToken, requireRole('admin', 'teacher'), upload.single('file'), (req, res) => {
  try {
    const db = getDatabase();
    const { title, description, class_id, due_date } = req.body;

    const fileUrl = req.file ? `/uploads/assignments/${req.file.filename}` : null;

    const result = db.prepare(
      'INSERT INTO assignments (title, description, class_id, teacher_id, due_date, file_url) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(title, description, class_id, req.user.id, due_date, fileUrl);

    res.status(201).json({ message: 'تم إنشاء الواجب', id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/submit', authenticateToken, requireRole('student'), upload.single('file'), (req, res) => {
  try {
    const db = getDatabase();
    const fileUrl = req.file ? `/uploads/assignments/${req.file.filename}` : null;

    db.prepare('INSERT INTO assignment_submissions (assignment_id, student_id, file_url) VALUES (?, ?, ?)')
      .run(req.params.id, req.user.id, fileUrl);

    res.json({ message: 'تم تسليم الواجب' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/submissions/:id/grade', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { grade, feedback } = req.body;

    db.prepare("UPDATE assignment_submissions SET grade = ?, feedback = ?, graded_at = datetime('now') WHERE id = ?")
      .run(grade, feedback, req.params.id);

    res.json({ message: 'تم تصحيح الواجب' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/submissions', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const submissions = db.prepare(`
      SELECT sub.*, u.full_name as student_name, u.email
      FROM assignment_submissions sub JOIN users u ON sub.student_id = u.id
      WHERE sub.assignment_id = ?
      ORDER BY sub.submitted_at DESC
    `).all(req.params.id);

    res.json(submissions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
