const express = require('express');
const crypto = require('crypto');
const { getDatabase } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const db = getDatabase();
    const { role, search } = req.query;

    let query = 'SELECT id, username, email, full_name, role, phone, avatar_url, is_active, created_at FROM users WHERE 1=1';
    const params = [];

    if (role) {
      query += ' AND role = ?';
      params.push(role);
    }
    if (search) {
      query += ' AND (full_name LIKE ? OR username LIKE ? OR email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY created_at DESC';

    const users = db.prepare(query).all(...params);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/teachers', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const teachers = db.prepare(
      "SELECT id, full_name, email, phone FROM users WHERE role = 'teacher' AND is_active = 1"
    ).all();
    res.json(teachers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/students', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const students = db.prepare(
      "SELECT id, full_name, email, phone FROM users WHERE role = 'student' AND is_active = 1"
    ).all();
    res.json(students);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const db = getDatabase();
    const { username, email, password, full_name, role, phone } = req.body;

    const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
    if (existing) {
      return res.status(400).json({ error: 'اسم المستخدم أو البريد الإلكتروني موجود بالفعل' });
    }

    const hash = crypto.createHash('sha256').update(password).digest('hex');

    const result = db.prepare(
      'INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(username, email, hash, full_name, role, phone);

    res.status(201).json({ message: 'تم إنشاء المستخدم بنجاح', id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const db = getDatabase();
    const { full_name, email, phone, role, is_active } = req.body;

    db.prepare(`
      UPDATE users SET full_name = COALESCE(?, full_name), email = COALESCE(?, email),
      phone = COALESCE(?, phone), role = COALESCE(?, role), is_active = COALESCE(?, is_active)
      WHERE id = ?
    `).run(full_name, email, phone, role, is_active, req.params.id);

    res.json({ message: 'تم تحديث المستخدم بنجاح' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const db = getDatabase();
    db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
    res.json({ message: 'تم حذف المستخدم بنجاح' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
