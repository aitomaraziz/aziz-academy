const express = require('express');
const { getDatabase } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/stats', authenticateToken, (req, res) => {
  try {
    const db = getDatabase();

    const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get();
    const totalStudents = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student'").get();
    const totalTeachers = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'teacher'").get();
    const totalClasses = db.prepare('SELECT COUNT(*) as count FROM classes').get();
    const totalRooms = db.prepare('SELECT COUNT(*) as count FROM virtual_rooms').get();
    const totalExams = db.prepare('SELECT COUNT(*) as count FROM exams').get();

    const todayAttendance = db.prepare(
      "SELECT COUNT(*) as count FROM attendance WHERE date = date('now') AND status = 'present'"
    ).get();

    const recentActivities = db.prepare(`
      SELECT al.*, u.full_name FROM activity_logs al
      JOIN users u ON al.user_id = u.id
      ORDER BY al.created_at DESC LIMIT 20
    `).all();

    const classDistribution = db.prepare(`
      SELECT c.name, COUNT(ce.student_id) as student_count
      FROM classes c LEFT JOIN class_enrollments ce ON c.id = ce.class_id
      GROUP BY c.id
    `).all();

    const monthlyRevenue = db.prepare(`
      SELECT strftime('%m', paid_at) as month, SUM(amount) as total
      FROM payments WHERE status = 'completed' AND paid_at >= date('now', '-12 months')
      GROUP BY month ORDER BY month
    `).all();

    res.json({
      totalUsers: totalUsers.count,
      totalStudents: totalStudents.count,
      totalTeachers: totalTeachers.count,
      totalClasses: totalClasses.count,
      totalRooms: totalRooms.count,
      totalExams: totalExams.count,
      todayAttendance: todayAttendance.count,
      recentActivities,
      classDistribution,
      monthlyRevenue,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/teacher-stats', authenticateToken, requireRole('teacher'), (req, res) => {
  try {
    const db = getDatabase();
    const teacherId = req.user.id;

    const myClasses = db.prepare('SELECT COUNT(*) as count FROM classes WHERE teacher_id = ?').get(teacherId);
    const myStudents = db.prepare(`
      SELECT COUNT(DISTINCT ce.student_id) as count
      FROM class_enrollments ce JOIN classes c ON ce.class_id = c.id
      WHERE c.teacher_id = ?
    `).get(teacherId);
    const totalLessons = db.prepare('SELECT COUNT(*) as count FROM lessons WHERE teacher_id = ?').get(teacherId);
    const totalExams = db.prepare('SELECT COUNT(*) as count FROM exams WHERE teacher_id = ?').get(teacherId);

    res.json({
      totalClasses: myClasses.count,
      totalStudents: myStudents.count,
      totalLessons: totalLessons.count,
      totalExams: totalExams.count,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/student-stats', authenticateToken, requireRole('student'), (req, res) => {
  try {
    const db = getDatabase();
    const studentId = req.user.id;

    const enrolledClasses = db.prepare('SELECT COUNT(*) as count FROM class_enrollments WHERE student_id = ?').get(studentId);
    const upcomingExams = db.prepare(`
      SELECT COUNT(*) as count FROM exams e
      JOIN class_enrollments ce ON e.class_id = ce.class_id
      WHERE ce.student_id = ? AND e.start_time > datetime('now')
    `).get(studentId);
    const pendingAssignments = db.prepare(`
      SELECT COUNT(*) as count FROM assignments a
      JOIN class_enrollments ce ON a.class_id = ce.class_id
      LEFT JOIN assignment_submissions sub ON a.id = sub.assignment_id AND sub.student_id = ?
      WHERE ce.student_id = ? AND sub.id IS NULL
    `).get(studentId, studentId);

    const attendanceRate = db.prepare(`
      SELECT ROUND(AVG(CASE WHEN status = 'present' THEN 100 ELSE 0 END), 1) as rate
      FROM attendance WHERE student_id = ?
    `).get(studentId);

    res.json({
      enrolledClasses: enrolledClasses.count,
      upcomingExams: upcomingExams.count,
      pendingAssignments: pendingAssignments.count,
      attendanceRate: attendanceRate.rate || 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
