const express = require('express');
const { getDatabase } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const { class_id } = req.query;

    let exams;
    if (class_id) {
      exams = db.prepare(`
        SELECT e.*, u.full_name as teacher_name
        FROM exams e JOIN users u ON e.teacher_id = u.id
        WHERE e.class_id = ?
        ORDER BY e.created_at DESC
      `).all(class_id);
    } else if (req.user.role === 'teacher') {
      exams = db.prepare(`
        SELECT e.*, c.name as class_name
        FROM exams e LEFT JOIN classes c ON e.class_id = c.id
        WHERE e.teacher_id = ?
        ORDER BY e.created_at DESC
      `).all(req.user.id);
    } else {
      exams = db.prepare(`
        SELECT e.*, u.full_name as teacher_name, c.name as class_name
        FROM exams e JOIN users u ON e.teacher_id = u.id
        LEFT JOIN classes c ON e.class_id = c.id
        JOIN class_enrollments ce ON e.class_id = ce.class_id
        WHERE ce.student_id = ?
        ORDER BY e.created_at DESC
      `).all(req.user.id);
    }

    res.json(exams);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { title, description, class_id, duration_minutes, passing_score, start_time, end_time } = req.body;

    const result = db.prepare(
      'INSERT INTO exams (title, description, class_id, teacher_id, duration_minutes, passing_score, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(title, description, class_id, req.user.id, duration_minutes, passing_score, start_time, end_time);

    res.status(201).json({ message: 'تم إنشاء الامتحان', id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();

    if (req.user.role === 'teacher' || req.user.role === 'admin') {
      const exam = db.prepare(`
        SELECT e.*, u.full_name as teacher_name, c.name as class_name
        FROM exams e JOIN users u ON e.teacher_id = u.id
        LEFT JOIN classes c ON e.class_id = c.id
        WHERE e.id = ?
      `).get(req.params.id);

      if (!exam) return res.status(404).json({ error: 'الامتحان غير موجود' });

      const questions = db.prepare('SELECT * FROM exam_questions WHERE exam_id = ? ORDER BY order_num').all(req.params.id);
      res.json({ ...exam, questions });
    } else {
      const exam = db.prepare(`
        SELECT e.id, e.title, e.description, e.duration_minutes, e.passing_score, e.start_time, e.end_time,
               e.is_active, u.full_name as teacher_name, c.name as class_name
        FROM exams e JOIN users u ON e.teacher_id = u.id
        LEFT JOIN classes c ON e.class_id = c.id
        WHERE e.id = ?
      `).get(req.params.id);

      if (!exam) return res.status(404).json({ error: 'الامتحان غير موجود' });

      const questions = db.prepare('SELECT id, question_text, question_type, options, points, order_num FROM exam_questions WHERE exam_id = ? ORDER BY order_num').all(req.params.id);
      res.json({ ...exam, questions });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/questions', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { questions } = req.body;

    const insert = db.prepare(
      'INSERT INTO exam_questions (exam_id, question_text, question_type, options, correct_answer, points, order_num) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );

    const insertMany = db.transaction((qs) => {
      for (const q of qs) {
        insert.run(req.params.id, q.question_text, q.question_type,
          JSON.stringify(q.options), q.correct_answer, q.points || 1, q.order_num);
      }
    });

    insertMany(questions);
    res.status(201).json({ message: 'تم إضافة الأسئلة' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/submit', authenticateToken, requireRole('student'), (req, res) => {
  try {
    const db = getDatabase();
    const { answers } = req.body;

    const existing = db.prepare('SELECT id FROM exam_submissions WHERE exam_id = ? AND student_id = ?').get(req.params.id, req.user.id);
    if (existing) {
      return res.status(400).json({ error: 'لقد قمت بتقديم هذا الامتحان مسبقاً' });
    }

    const questions = db.prepare('SELECT * FROM exam_questions WHERE exam_id = ?').all(req.params.id);
    let score = 0;

    for (const q of questions) {
      const studentAnswer = answers[q.id];
      if (q.question_type === 'multiple_choice' || q.question_type === 'true_false') {
        if (studentAnswer === q.correct_answer) {
          score += q.points;
        }
      }
    }

    db.prepare(
      'INSERT INTO exam_submissions (exam_id, student_id, answers, score, is_graded, submitted_at) VALUES (?, ?, ?, ?, 1, datetime(?))'
    ).run(req.params.id, req.user.id, JSON.stringify(answers), score, 'now');

    res.json({ message: 'تم تقديم الامتحان', score });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/results', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();

    if (req.user.role === 'student') {
      const submission = db.prepare(`
        SELECT es.*, e.title, e.passing_score
        FROM exam_submissions es JOIN exams e ON es.exam_id = e.id
        WHERE es.exam_id = ? AND es.student_id = ?
      `).get(req.params.id, req.user.id);

      return res.json(submission || { message: 'لم يتم تقديم الامتحان بعد' });
    }

    const results = db.prepare(`
      SELECT es.*, u.full_name as student_name
      FROM exam_submissions es JOIN users u ON es.student_id = u.id
      WHERE es.exam_id = ?
      ORDER BY es.score DESC
    `).all(req.params.id);

    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
