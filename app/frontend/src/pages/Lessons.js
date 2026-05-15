import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { lessonsAPI, classesAPI } from '../utils/api';

function Lessons() {
  const { user } = useSelector((state) => state.auth);
  const [lessons, setLessons] = useState([]);
  const [classes, setClasses] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', class_id: '', file: null, content_type: 'video' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [lessonsRes, classesRes] = await Promise.all([lessonsAPI.getAll(), classesAPI.getAll()]);
      setLessons(lessonsRes.data);
      setClasses(classesRes.data);
    } catch (err) {
      toast.error('فشل التحميل');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const formData = new FormData();
      formData.append('title', form.title);
      formData.append('description', form.description);
      formData.append('class_id', form.class_id);
      formData.append('content_type', form.content_type);
      if (form.file) formData.append('file', form.file);

      await lessonsAPI.create(formData);
      toast.success('تم رفع الدرس');
      setShowModal(false);
      setForm({ title: '', description: '', class_id: '', file: null, content_type: 'video' });
      loadData();
    } catch (err) {
      toast.error('فشل رفع الدرس');
    }
  };

  if (loading) return <div className="flex justify-center py-12"><i className="fas fa-spinner fa-spin text-3xl text-blue-600"></i></div>;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">الدروس</h1>
          <p className="text-gray-500">جميع الدروس والمواد التعليمية</p>
        </div>
        {(user?.role === 'admin' || user?.role === 'teacher') && (
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <i className="fas fa-upload"></i>
            رفع درس جديد
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {lessons.map((lesson) => (
          <div key={lesson.id} className="card animate-fadeIn">
            <div className="flex items-start gap-3 mb-3">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${lesson.content_type === 'video' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                <i className={`fas ${lesson.content_type === 'video' ? 'fa-video' : lesson.content_type === 'pdf' ? 'fa-file-pdf' : lesson.content_type === 'audio' ? 'fa-headphones' : 'fa-file-alt'} text-xl`}></i>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-gray-800 truncate">{lesson.title}</h3>
                <p className="text-xs text-gray-500">{lesson.class_name} • {lesson.teacher_name}</p>
              </div>
              {lesson.is_published ? (
                <span className="badge badge-success">منشور</span>
              ) : (
                <span className="badge badge-warning">مسودة</span>
              )}
            </div>
            <p className="text-sm text-gray-600 mb-3 line-clamp-2">{lesson.description}</p>
            {lesson.content_url && (
              <a href={`http://localhost:5000${lesson.content_url}`} target="_blank" rel="noopener noreferrer" className="btn-primary text-sm py-1.5 px-3 w-full text-center block">
                <i className="fas fa-download ml-1"></i>
                تحميل
              </a>
            )}
          </div>
        ))}
      </div>

      {lessons.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          <i className="fas fa-book-open text-5xl mb-4"></i>
          <p>لا توجد دروس بعد</p>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-gray-800 mb-4">رفع درس جديد</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">عنوان الدرس</label>
                <input type="text" required className="input-field" value={form.title} onChange={(e) => setForm({...form, title: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الوصف</label>
                <textarea className="input-field" rows="3" value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الفصل</label>
                <select required className="input-field" value={form.class_id} onChange={(e) => setForm({...form, class_id: e.target.value})}>
                  <option value="">اختر الفصل</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">نوع المحتوى</label>
                <select className="input-field" value={form.content_type} onChange={(e) => setForm({...form, content_type: e.target.value})}>
                  <option value="video">فيديو</option>
                  <option value="pdf">PDF</option>
                  <option value="audio">صوتي</option>
                  <option value="document">مستند</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الملف</label>
                <input type="file" className="input-field" onChange={(e) => setForm({...form, file: e.target.files[0]})} />
              </div>
              <div className="flex gap-3">
                <button type="submit" className="btn-primary flex-1">رفع</button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Lessons;
