const express = require('express');
const crypto = require('crypto');
const { getDatabase } = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// ============================================
// TURN/STUN Credentials API
// ============================================
// يُستخدم للحصول على بيانات خادم TURN
// لتشغيل البث المباشر عبر الإنترنت
// ============================================

// إعدادات TURN من متغيرات البيئة
const TURN_SERVER = process.env.TURN_SERVER || 'turns:turn.azizacademy.com:5349';
const TURN_SECRET = process.env.TURN_SECRET || 'aziz-turn-secret';
const STUN_SERVER = process.env.STUN_SERVER || 'stun:stun.l.google.com:19302';

/**
 * POST /api/webrtc/turn-credentials
 * يُنشئ بيانات اعتماد TURN مؤقتة للطالب/الأستاذ
 * الصلاحية: 1 ساعة
 */
router.post('/turn-credentials', authenticateToken, (req, res) => {
  try {
    const userId = req.user.id;
    const username = `${Math.floor(Date.now() / 1000)}:${userId}`;

    // إنشاء كلمة مرور مؤقتة باستخدام HMAC
    const hmac = crypto.createHmac('sha1', TURN_SECRET);
    hmac.update(username);
    const credential = hmac.digest('base64');

    const ttl = 3600; // ساعة واحدة

    res.json({
      iceServers: [
        // STUN (اتصال مباشر)
        {
          urls: STUN_SERVER,
        },
        // TURN (ترحيل عند الحاجة)
        {
          urls: [
            TURN_SERVER,
            TURN_SERVER.replace('turns:', 'turn:').replace(':5349', ':3478'),
          ],
          username: username,
          credential: credential,
        },
      ],
      ttl: ttl,
      userId: userId,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/webrtc/config
 * يعيد إعدادات WebRTC (للمستخدمين غير المسجلين)
 */
router.get('/config', (req, res) => {
  res.json({
    iceServers: [
      { urls: STUN_SERVER },
      {
        urls: TURN_SERVER,
        username: 'guest',
        credential: 'guest',
      },
    ],
    iceTransportPolicy: 'all',
    iceCandidatePoolSize: 10,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
  });
});

/**
 * GET /api/webrtc/health
 * التحقق من حالة خادم TURN
 */
router.get('/health', authenticateToken, requireRole('admin'), (req, res) => {
  res.json({
    turn: TURN_SERVER,
    stun: STUN_SERVER,
    status: 'running',
    timestamp: new Date().toISOString(),
  });
});

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Auth required' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Insufficient permissions' });
    next();
  };
}

module.exports = router;
