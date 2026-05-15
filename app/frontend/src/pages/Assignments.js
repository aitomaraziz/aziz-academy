import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { assignmentsAPI, classesAPI } from '../utils/api';

function Assignments() {
  const { user } = useSelector((state) => state.auth);
  const [assignments, setAssignments] = useState([]);
  const [classes, setClasses] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', class_id: '', due_date: '', file: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [aRes, cRes] = await Promise.all([assignmentsAPI.getAll(), classesAPI.getAll()]);
      setAssignments(aRes.data);
      setClasses(cRes.data);
    } catch (err) {
      toast.error('فشل التحميل');
    } finally { setLoading(false); }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('class_id', form.class_id);
      fd.append('due_date', form.due_date);
      if (form.file) fd.append('file', form.file);
      await assignmentsAPI.create(fd);
      toast.success('تم إنشاء الواجب');
      setShowModal(false);
      setForm({ title: '', description: '', class_id: '', due_date: '', file: null });
      loadData();
    } catch (err) {
      toast.error('فشل إنشاء الواجب');
    }
  };

  const handleSubmit = async (id) => {
    try {
      const fd = new FormData();
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.click();
      fileInput.onchange = async () => {
        fd.append('file', fileInput.files[0]);
        await assignmentsAPI.submit(id, fd);
        toast.success('تم تسليم الواجب');
        loadData();
      };
    } catch (err) {
      toast.error('فشل تسليم الواجب');
    }
  };

  if (loading) return <div className="flex justify-center py-12"><i className="fas fa-spinner fa-spin text-3xl text-blue-600"></i></div>;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">الواجبات</h1>
          <p className="text-gray-500">إدارة وتسليم الواجبات الدراسية</p>
        </div>
        {(user?.role === 'admin' || user?.role === 'teacher') && (
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <i className="fas fa-plus"></i>
            واجب جديد
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {assignments.map((a) => (
          <div key={a.id} className="card animate-fadeIn">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-12 h-12 bg-orange-50 rounded-xl flex items-center justify-center">
                <i className="fas fa-tasks text-orange-500 text-xl"></i>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-gray-800">{a.title}</h3>
                <p className="text-xs text-gray-500">{a.class_name || ''}</p>
              </div>
              {a.submitted ? (
                <span className="badge badge-success">تم التسليم</span>
              ) : new Date(a.due_date) < new Date() ? (
                <span className="badge badge-danger">متأخر</span>
              ) : (
                <span className="badge badge-warning">معلق</span>
              )}
            </div>
            <p className="text-sm text-gray-600 mb-3">{a.description || 'لا يوجد وصف'}</p>
            <div className="flex items-center justify-between text-xs text-gray-500 mb-3">
              <span><i className="fas fa-clock ml-1"></i>{a.due_date ? new Date(a.due_date).toLocaleDateString('ar-SA') : 'بدون موعد'}</span>
              <span><i className="fas fa-chalkboard-teacher ml-1"></i>{a.teacher_name}</span>
            </div>
            <div className="flex gap-2">
              {user?.role === 'student' && !a.submitted && (
                <button onClick={() => handleSubmit(a.id)} className="btn-primary text-sm py-1.5 px-3 flex-1">
                  <i className="fas fa-upload ml-1"></i>
                  تسليم الواجب
                </button>
              )}
              {user?.role === 'teacher' && (
                <button className="btn-secondary text-sm py-1.5 px-3 flex-1">
                  <i className="fas fa-chart-bar ml-1"></i>
                  {a.submission_count || 0} تسليم
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {assignments.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          <i className="fas fa-tasks text-5xl mb-4"></i>
          <p>لا توجد واجبات بعد</p>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-gray-800 mb-4">إنشاء واجب جديد</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">عنوان الواجب</label>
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
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">تاريخ التسليم</label>
                <input type="date" className="input-field" value={form.due_date} onChange={(e) => setForm({...form, due_date: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ملف (اختياري)</label>
                <input type="file" className="input-field" onChange={(e) => setForm({...form, file: e.target.files[0]})} />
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

export default Assignments;
