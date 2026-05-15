import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { examsAPI, classesAPI } from '../utils/api';
import { useNavigate } from 'react-router-dom';

function Exams() {
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', class_id: '', duration_minutes: 60, passing_score: 50 });
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [examsRes, classesRes] = await Promise.all([examsAPI.getAll(), classesAPI.getAll()]);
      setExams(examsRes.data);
      setClasses(classesRes.data);
    } catch (err) {
      toast.error('فشل التحميل');
    } finally { setLoading(false); }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await examsAPI.create(form);
      toast.success('تم إنشاء الامتحان');
      setShowModal(false);
      setForm({ title: '', description: '', class_id: '', duration_minutes: 60, passing_score: 50 });
      loadData();
    } catch (err) {
      toast.error('فشل إنشاء الامتحان');
    }
  };

  const isExpired = (exam) => {
    if (!exam.end_time) return false;
    return new Date(exam.end_time) < new Date();
  };

  if (loading) return <div className="flex justify-center py-12"><i className="fas fa-spinner fa-spin text-3xl text-blue-600"></i></div>;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">الامتحانات</h1>
          <p className="text-gray-500">إنشاء وإدارة الامتحانات الإلكترونية</p>
        </div>
        {(user?.role === 'admin' || user?.role === 'teacher') && (
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <i className="fas fa-plus"></i>
            امتحان جديد
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {exams.map((exam) => (
          <div key={exam.id} className="card animate-fadeIn">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isExpired(exam) ? 'bg-gray-100 text-gray-400' : 'bg-amber-50 text-amber-600'}`}>
                  <i className="fas fa-file-alt text-xl"></i>
                </div>
                <div>
                  <h3 className="font-bold text-gray-800">{exam.title}</h3>
                  <p className="text-xs text-gray-500">{exam.class_name}</p>
                </div>
              </div>
              {isExpired(exam) ? (
                <span className="badge badge-danger">منتهي</span>
              ) : exam.is_active ? (
                <span className="badge badge-success">نشط</span>
              ) : (
                <span className="badge badge-warning">معلق</span>
              )}
            </div>
            <p className="text-sm text-gray-600 mb-3">{exam.description || 'لا يوجد وصف'}</p>
            <div className="flex items-center gap-4 text-xs text-gray-500 mb-4">
              <span><i className="fas fa-clock ml-1"></i>{exam.duration_minutes} دقيقة</span>
              <span><i className="fas fa-star ml-1"></i>نجاح: {exam.passing_score}%</span>
              <span><i className="fas fa-chalkboard-teacher ml-1"></i>{exam.teacher_name}</span>
            </div>
            <div className="flex gap-2">
              {user?.role === 'student' && !isExpired(exam) && (
                <button onClick={() => navigate(`/exams/${exam.id}/take`)} className="btn-primary text-sm py-1.5 px-3 flex-1">
                  <i className="fas fa-play ml-1"></i>
                  بدء الامتحان
                </button>
              )}
              {user?.role === 'teacher' && (
                <button onClick={() => navigate(`/exams/${exam.id}/take`)} className="btn-secondary text-sm py-1.5 px-3 flex-1">
                  <i className="fas fa-chart-bar ml-1"></i>
                  النتائج
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {exams.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          <i className="fas fa-file-alt text-5xl mb-4"></i>
          <p>لا توجد امتحانات بعد</p>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-gray-800 mb-4">إنشاء امتحان جديد</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">عنوان الامتحان</label>
                <input type="text" required className="input-field" value={form.title} onChange={(e) => setForm({...form, title: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الوصف</label>
                <textarea className="input-field" rows="2" value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الفصل</label>
                <select required className="input-field" value={form.class_id} onChange={(e) => setForm({...form, class_id: e.target.value})}>
                  <option value="">اختر الفصل</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">المدة (دقائق)</label>
                  <input type="number" required className="input-field" value={form.duration_minutes} onChange={(e) => setForm({...form, duration_minutes: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">نسبة النجاح</label>
                  <input type="number" className="input-field" value={form.passing_score} onChange={(e) => setForm({...form, passing_score: e.target.value})} />
                </div>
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

export default Exams;
