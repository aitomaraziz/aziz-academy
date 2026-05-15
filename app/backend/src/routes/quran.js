const express = require('express');
const { getDatabase } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

const SURAHS = [
  'الفاتحة', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'الأنعام',
  'الأعراف', 'الأنفال', 'التوبة', 'يونس', 'هود', 'يوسف',
  'الرعد', 'إبراهيم', 'الحجر', 'النحل', 'الإسراء', 'الكهف',
  'مريم', 'طه', 'الأنبياء', 'الحج', 'المؤمنون', 'النور',
  'الفرقان', 'الشعراء', 'النمل', 'القصص', 'العنكبوت', 'الروم',
  'لقمان', 'السجدة', 'الأحزاب', 'سبأ', 'فاطر', 'يس',
  'الصافات', 'ص', 'الزمر', 'غافر', 'فصلت', 'الشورى',
  'الزخرف', 'الدخان', 'الجاثية', 'الأحقاف', 'محمد', 'الفتح',
  'الحجرات', 'ق', 'الذاريات', 'الطور', 'النجم', 'القمر',
  'الرحمن', 'الواقعة', 'الحديد', 'المجادلة', 'الحشر', 'الممتحنة',
  'الصف', 'الجمعة', 'المنافقون', 'التغابن', 'الطلاق', 'التحريم',
  'الملك', 'القلم', 'الحاقة', 'المعارج', 'نوح', 'الجن',
  'المزمل', 'المدثر', 'القيامة', 'الإنسان', 'المرسلات', 'النبأ',
  'النازعات', 'عبس', 'التكوير', 'الانفطار', 'المطففين', 'الانشقاق',
  'البروج', 'الطارق', 'الأعلى', 'الغاشية', 'الفجر', 'البلد',
  'الشمس', 'الليل', 'الضحى', 'الشرح', 'التين', 'العلق',
  'القدر', 'البينة', 'الزلزلة', 'العاديات', 'القارعة', 'التكاثر',
  'العصر', 'الهمزة', 'الفيل', 'قريش', 'الماعون', 'الكوثر',
  'الكافرون', 'النصر', 'المسد', 'الإخلاص', 'الفلق', 'الناس'
];

router.get('/surahs', authenticateToken, (req, res) => {
  res.json(SURAHS.map((name, i) => ({ id: i + 1, name, ayahs: [] })));
});

router.get('/tracking', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();
    const { student_id } = req.query;
    const targetId = student_id || req.user.id;

    const records = db.prepare(`
      SELECT qt.*, u.full_name as student_name, t.full_name as teacher_name
      FROM quran_tracking qt
      JOIN users u ON qt.student_id = u.id
      LEFT JOIN users t ON qt.teacher_id = t.id
      WHERE qt.student_id = ?
      ORDER BY qt.recorded_at DESC
    `).all(targetId);

    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/tracking', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const { student_id, surah_name, ayah_start, ayah_end, juz_number, status, evaluation, recitation_score, teacher_notes } = req.body;

    db.prepare(`
      INSERT INTO quran_tracking (student_id, surah_name, ayah_start, ayah_end, juz_number, status, evaluation, recitation_score, teacher_notes, teacher_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(student_id, surah_name, ayah_start, ayah_end, juz_number, status || 'new', evaluation, recitation_score, teacher_notes, req.user.id);

    res.status(201).json({ message: 'تم تسجيل متابعة الحفظ' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/progress/:studentId', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();

    const memorized = db.prepare(`
      SELECT COUNT(DISTINCT surah_name) as surah_count,
        COALESCE(SUM(ayah_end - ayah_start + 1), 0) as ayah_count
      FROM quran_tracking WHERE student_id = ? AND status IN ('memorized', 'tested')
    `).get(req.params.studentId);

    const underReview = db.prepare(`
      SELECT COUNT(DISTINCT surah_name) as count
      FROM quran_tracking WHERE student_id = ? AND status = 'review'
    `).get(req.params.studentId);

    const recentEvaluation = db.prepare(`
      SELECT AVG(recitation_score) as avg_score
      FROM quran_tracking WHERE student_id = ? AND recitation_score IS NOT NULL
    `).get(req.params.studentId);

    res.json({
      memorizedSurahs: memorized.surah_count,
      memorizedAyahs: memorized.ayah_count,
      underReview: underReview.count,
      averageScore: recentEvaluation.avg_score || 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/sanad', authenticateToken, requireRole('admin'), (req, res) => {
  try {
    const db = getDatabase();
    const { student_id, teacher_id, sanad_type, certificate_url } = req.body;

    db.prepare('INSERT INTO quran_sanad (student_id, teacher_id, sanad_type, certificate_url) VALUES (?, ?, ?, ?)')
      .run(student_id, teacher_id, sanad_type, certificate_url);

    res.status(201).json({ message: 'تم تسجيل الإسناد' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/students', authenticateToken, requireRole('admin', 'teacher'), (req, res) => {
  try {
    const db = getDatabase();

    let students;
    if (req.user.role === 'teacher') {
      students = db.prepare(`
        SELECT DISTINCT u.id, u.full_name, u.phone, u.email
        FROM users u
        JOIN class_enrollments ce ON u.id = ce.student_id
        JOIN classes c ON ce.class_id = c.id
        WHERE c.teacher_id = ? AND u.role = 'student'
      `).all(req.user.id);
    } else {
      students = db.prepare(`
        SELECT u.id, u.full_name, u.phone, u.email
        FROM users u
        LEFT JOIN quran_tracking qt ON u.id = qt.student_id
        WHERE u.role = 'student'
        GROUP BY u.id
        ORDER BY u.full_name
      `).all();
    }

    res.json(students);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
