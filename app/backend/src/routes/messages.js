const express = require('express');
const path = require('path');
const { getDatabase } = require('../database');
const { authenticateToken } = require('../middleware/auth');
const { createUploader } = require('../upload');

const upload = createUploader('messages', 50 * 1024 * 1024);

const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const { receiver_id, group_id } = req.query;

    let messages;
    if (receiver_id) {
      messages = db.prepare(`
        SELECT m.*, sender.full_name as sender_name, sender.avatar_url as sender_avatar
        FROM messages m
        JOIN users sender ON m.sender_id = sender.id
        WHERE (m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?)
        ORDER BY m.created_at ASC
      `).all(req.user.id, receiver_id, receiver_id, req.user.id);
    } else if (group_id) {
      messages = db.prepare(`
        SELECT m.*, u.full_name as sender_name
        FROM messages m JOIN users u ON m.sender_id = u.id
        WHERE m.group_id = ?
        ORDER BY m.created_at ASC
      `).all(group_id);
    } else {
      messages = db.prepare(`
        SELECT m.*, u.full_name as sender_name
        FROM messages m JOIN users u ON m.sender_id = u.id
        WHERE m.receiver_id = ? OR m.group_id IN (
          SELECT group_id FROM chat_group_members WHERE user_id = ?
        )
        ORDER BY m.created_at DESC LIMIT 50
      `).all(req.user.id, req.user.id);
    }

    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticateToken, upload.single('file'), (req, res) => {
  try {
    const db = getDatabase();
    const { receiver_id, group_id, content, message_type } = req.body;

    const fileUrl = req.file ? `/uploads/messages/${req.file.filename}` : null;

    const result = db.prepare(
      'INSERT INTO messages (sender_id, receiver_id, group_id, message_type, content, file_url) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(req.user.id, receiver_id || null, group_id || null, message_type || 'private', content, fileUrl);

    res.status(201).json({ message: 'تم إرسال الرسالة', id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/read', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    db.prepare('UPDATE messages SET is_read = 1 WHERE id = ? AND receiver_id = ?')
      .run(req.params.id, req.user.id);
    res.json({ message: 'تم تحديث حالة القراءة' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/conversations', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();

    const conversations = db.prepare(`
      SELECT u.id, u.full_name, u.avatar_url, u.role,
        (SELECT content FROM messages WHERE (sender_id = u.id OR receiver_id = u.id)
          AND (sender_id = ? OR receiver_id = ?)
          ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT created_at FROM messages WHERE (sender_id = u.id OR receiver_id = u.id)
          AND (sender_id = ? OR receiver_id = ?)
          ORDER BY created_at DESC LIMIT 1) as last_message_time,
        (SELECT COUNT(*) FROM messages WHERE sender_id = u.id AND receiver_id = ? AND is_read = 0) as unread_count
      FROM users u
      WHERE u.id != ? AND (u.id IN (
        SELECT DISTINCT CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END
        FROM messages WHERE sender_id = ? OR receiver_id = ?
      ))
    `).all(req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id);

    res.json(conversations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/groups', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const groups = db.prepare(`
      SELECT cg.*, (SELECT COUNT(*) FROM chat_group_members WHERE group_id = cg.id) as member_count
      FROM chat_groups cg
      JOIN chat_group_members cgm ON cg.id = cgm.group_id
      WHERE cgm.user_id = ?
    `).all(req.user.id);

    res.json(groups);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/groups', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const { name, type, member_ids } = req.body;

    const result = db.prepare(
      'INSERT INTO chat_groups (name, type, created_by) VALUES (?, ?, ?)'
    ).run(name, type || 'custom', req.user.id);

    const groupId = result.lastInsertRowid;
    const insertMember = db.prepare('INSERT OR IGNORE INTO chat_group_members (group_id, user_id) VALUES (?, ?)');
    insertMember.run(groupId, req.user.id);
    if (member_ids) {
      for (const uid of member_ids) insertMember.run(groupId, uid);
    }

    res.status(201).json({ message: 'تم إنشاء المجموعة', id: groupId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
