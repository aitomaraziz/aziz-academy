import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { classesAPI, usersAPI } from '../utils/api';
import { Link } from 'react-router-dom';

function Classes() {
  const { user } = useSelector((state) => state.auth);
  const [classes, setClasses] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', department_id: '', teacher_id: '', description: '', schedule: '' });
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadClasses();
    if (user?.role === 'admin') loadTeachers();
  }, []);

  const loadClasses = async () => {
    try {
      const res = await classesAPI.getAll();
      setClasses(res.data);
    } catch (err) {
      toast.error('فشل تحميل الفصول');
    } finally {
      setLoading(false);
    }
  };

  const loadTeachers = async () => {
    try {
      const res = await usersAPI.getTeachers();
      setTeachers(res.data);
    } catch (err) {}
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await classesAPI.create(form);
      toast.success('تم إنشاء الفصل');
      setShowModal(false);
      setForm({ name: '', department_id: '', teacher_id: '', description: '', schedule: '' });
      loadClasses();
    } catch (err) {
      toast.error(err.response?.data?.error || 'حدث خطأ');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا الفصل؟')) return;
    try {
      await classesAPI.delete(id);
      toast.success('تم حذف الفصل');
      loadClasses();
    } catch (err) {
      toast.error('فشل الحذف');
    }
  };

  if (loading) return <div className="flex justify-center py-12"><i className="fas fa-spinner fa-spin text-3xl text-blue-600"></i></div>;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">الفصول الدراسية</h1>
          <p className="text-gray-500">إدارة الفصول والمجموعات التعليمية</p>
        </div>
        {(user?.role === 'admin' || user?.role === 'teacher') && (
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <i className="fas fa-plus"></i>
            فصل جديد
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {classes.map((cls) => (
          <div key={cls.id} className="card animate-fadeIn">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                  <i className="fas fa-school text-blue-600 text-xl"></i>
                </div>
                <div>
                  <h3 className="font-bold text-gray-800">{cls.name}</h3>
                  <p className="text-xs text-gray-500">{cls.department_name || 'بدون قسم'}</p>
                </div>
              </div>
              <span className="badge badge-info">{cls.student_count} طالب</span>
            </div>
            <p className="text-sm text-gray-600 mb-3 line-clamp-2">{cls.description || 'لا يوجد وصف'}</p>
            <div className="flex items-center gap-2 text-xs text-gray-500 mb-4">
              <i className="fas fa-chalkboard-teacher"></i>
              <span>{cls.teacher_name}</span>
              {cls.schedule && (
                <>
                  <i className="fas fa-clock mr-2"></i>
                  <span>{cls.schedule}</span>
                </>
              )}
            </div>
            <div className="flex gap-2">
              <Link to={`/classroom?class=${cls.id}`} className="btn-primary text-sm py-1.5 px-3 flex-1 text-center">
                <i className="fas fa-video ml-1"></i>
                فصل افتراضي
              </Link>
              {(user?.role === 'admin') && (
                <button onClick={() => handleDelete(cls.id)} className="btn-danger text-sm py-1.5 px-3">
                  <i className="fas fa-trash"></i>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {classes.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          <i className="fas fa-school text-5xl mb-4"></i>
          <p>لا توجد فصول دراسية بعد</p>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-gray-800 mb-4">إنشاء فصل جديد</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">اسم الفصل</label>
                <input type="text" required className="input-field" value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} placeholder="مثال: الفقه المستوى الأول" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">القسم</label>
                <select className="input-field" value={form.department_id} onChange={(e) => setForm({...form, department_id: e.target.value})}>
                  <option value="">اختر القسم</option>
                  <option value="1">العلوم الشرعية</option>
                  <option value="2">اللغة العربية</option>
                  <option value="3">العلوم العامة</option>
                  <option value="4">تحفيظ القرآن</option>
                </select>
              </div>
              {user?.role === 'admin' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">الأستاذ</label>
                  <select className="input-field" value={form.teacher_id} onChange={(e) => setForm({...form, teacher_id: e.target.value})}>
                    <option value="">اختر الأستاذ</option>
                    {teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الوصف</label>
                <textarea className="input-field" rows="3" value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} placeholder="وصف الفصل"></textarea>
              </div>
              <div className="flex gap-3">
                <button type="submit" className="btn-primary flex-1">إنشاء</button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Classes;
