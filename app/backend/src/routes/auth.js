const express = require('express');
const crypto = require('crypto');
const { getDatabase } = require('../database');
const { authenticateToken, generateToken } = require('../middleware/auth');

const router = express.Router();

router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body;
    const db = getDatabase();

    const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username);
    if (!user) {
      return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
    }

    const hash = crypto.createHash('sha256').update(password).digest('hex');
    const validPassword = hash === user.password_hash;
    if (!validPassword) {
      return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
    }

    if (!user.is_active) {
      return res.status(403).json({ error: 'الحساب معطل، يرجى التواصل مع الإدارة' });
    }

    const token = generateToken(user);

    db.prepare(`INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)`).run(
      user.id, 'login', 'تسجيل دخول'
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        phone: user.phone,
        avatar_url: user.avatar_url,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/register', (req, res) => {
  try {
    const { username, email, password, full_name, role, phone } = req.body;
    const db = getDatabase();

    const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
    if (existing) {
      return res.status(400).json({ error: 'اسم المستخدم أو البريد الإلكتروني موجود بالفعل' });
    }

    const hash = crypto.createHash('sha256').update(password).digest('hex');

    const result = db.prepare(
      'INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(username, email, hash, full_name, role || 'student', phone);

    const token = generateToken({ id: result.lastInsertRowid, role: role || 'student' });

    res.status(201).json({
      message: 'تم إنشاء الحساب بنجاح',
      token,
      user: { id: result.lastInsertRowid, username, email, full_name, role: role || 'student' },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/me', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

router.put('/profile', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const { full_name, phone, email } = req.body;

    db.prepare('UPDATE users SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone), email = COALESCE(?, email) WHERE id = ?')
      .run(full_name, phone, email, req.user.id);

    const user = db.prepare('SELECT id, username, email, full_name, role, phone, avatar_url FROM users WHERE id = ?').get(req.user.id);
    res.json({ message: 'تم تحديث الملف الشخصي', user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
