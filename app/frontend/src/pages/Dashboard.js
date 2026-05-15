import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { dashboardAPI, attendanceAPI } from '../utils/api';
import { Link } from 'react-router-dom';

function Dashboard() {
  const { user } = useSelector((state) => state.auth);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      let res;
      if (user?.role === 'admin') res = await dashboardAPI.getStats();
      else if (user?.role === 'teacher') res = await dashboardAPI.getTeacherStats();
      else res = await dashboardAPI.getStudentStats();
      setStats(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <i className="fas fa-spinner fa-spin text-3xl text-blue-600"></i>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">لوحة التحكم</h1>
          <p className="text-gray-500">مرحباً بك {user?.full_name} في أكاديمية عزيز الذكية</p>
        </div>
        <div className="flex gap-3">
          {user?.role === 'admin' && (
            <Link to="/users" className="btn-primary flex items-center gap-2">
              <i className="fas fa-user-plus"></i>
              مستخدم جديد
            </Link>
          )}
          <Link to="/classroom" className="btn-secondary flex items-center gap-2">
            <i className="fas fa-video"></i>
            فصل افتراضي
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {user?.role === 'admin' && (
          <>
            <StatCard icon="fa-users" label="إجمالي المستخدمين" value={stats?.totalUsers} color="blue" />
            <StatCard icon="fa-chalkboard-teacher" label="الأساتذة" value={stats?.totalTeachers} color="green" />
            <StatCard icon="fa-user-graduate" label="الطلاب" value={stats?.totalStudents} color="purple" />
            <StatCard icon="fa-school" label="الفصول" value={stats?.totalClasses} color="orange" />
            <StatCard icon="fa-video" label="الغرف الافتراضية" value={stats?.totalRooms} color="indigo" />
            <StatCard icon="fa-file-alt" label="الامتحانات" value={stats?.totalExams} color="pink" />
            <StatCard icon="fa-calendar-check" label="الحضور اليوم" value={stats?.todayAttendance} color="teal" />
            <StatCard icon="fa-money-bill" label="الإيرادات" value={`${stats?.monthlyRevenue?.[0]?.total || 0} ريال`} color="emerald" />
          </>
        )}
        {user?.role === 'teacher' && (
          <>
            <StatCard icon="fa-school" label="فصولي" value={stats?.totalClasses} color="blue" />
            <StatCard icon="fa-users" label="طلابي" value={stats?.totalStudents} color="green" />
            <StatCard icon="fa-book-open" label="الدروس" value={stats?.totalLessons} color="purple" />
            <StatCard icon="fa-file-alt" label="الامتحانات" value={stats?.totalExams} color="orange" />
          </>
        )}
        {user?.role === 'student' && (
          <>
            <StatCard icon="fa-school" label="الفصول المسجل فيها" value={stats?.enrolledClasses} color="blue" />
            <StatCard icon="fa-calendar-check" label="نسبة الحضور" value={`${stats?.attendanceRate || 0}%`} color="green" />
            <StatCard icon="fa-file-alt" label="الامتحانات القادمة" value={stats?.upcomingExams} color="purple" />
            <StatCard icon="fa-tasks" label="الواجبات المتبقية" value={stats?.pendingAssignments} color="orange" />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-bold text-gray-800 mb-4">النشاطات الأخيرة</h3>
          <div className="space-y-3">
            {stats?.recentActivities?.slice(0, 8).map((activity, i) => (
              <div key={i} className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded-lg">
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <i className="fas fa-circle text-blue-500 text-xs"></i>
                </div>
                <div>
                  <p className="text-sm text-gray-700">{activity.details}</p>
                  <p className="text-xs text-gray-400">{activity.full_name} • {new Date(activity.created_at).toLocaleString('ar-SA')}</p>
                </div>
              </div>
            ))}
            {(!stats?.recentActivities || stats.recentActivities.length === 0) && (
              <p className="text-gray-400 text-sm text-center py-4">لا توجد نشاطات حديثة</p>
            )}
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-bold text-gray-800 mb-4">توزيع الفصول</h3>
          <div className="space-y-4">
            {stats?.classDistribution?.map((cls, i) => (
              <div key={i}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-700">{cls.name}</span>
                  <span className="text-gray-500">{cls.student_count} طالب</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min((cls.student_count / 30) * 100, 100)}%` }}
                  ></div>
                </div>
              </div>
            ))}
            {(!stats?.classDistribution || stats.classDistribution.length === 0) && (
              <p className="text-gray-400 text-sm text-center py-4">لا توجد فصول بعد</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    purple: 'bg-purple-50 text-purple-600',
    orange: 'bg-orange-50 text-orange-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    pink: 'bg-pink-50 text-pink-600',
    teal: 'bg-teal-50 text-teal-600',
    emerald: 'bg-emerald-50 text-emerald-600',
  };

  return (
    <div className="card flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl ${colors[color] || colors.blue} flex items-center justify-center`}>
        <i className={`fas ${icon} text-xl`}></i>
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-800">{value ?? 0}</p>
        <p className="text-sm text-gray-500">{label}</p>
      </div>
    </div>
  );
}

export default Dashboard;
