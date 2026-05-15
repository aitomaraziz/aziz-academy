import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { quranAPI } from '../utils/api';

function Quran() {
  const { user } = useSelector((state) => state.auth);
  const [tracking, setTracking] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [progress, setProgress] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ student_id: '', surah_name: '', ayah_start: '', ayah_end: '', juz_number: '', status: 'new', recitation_score: '', teacher_notes: '' });
  const [surahs, setSurahs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [trackRes, surahRes] = await Promise.all([quranAPI.getTracking({}), quranAPI.getSurahs()]);
      setTracking(trackRes.data);
      setSurahs(surahRes.data);
      if (user?.role === 'admin' || user?.role === 'teacher') {
        const sRes = await quranAPI.getStudents();
        setStudents(sRes.data);
      }
    } catch (err) {
      toast.error('فشل التحميل');
    } finally { setLoading(false); }
  };

  const loadProgress = async (studentId) => {
    try {
      const res = await quranAPI.getProgress(studentId);
      setProgress(res.data);
    } catch (err) {}
  };

  useEffect(() => {
    if (selectedStudent) {
      loadTracking();
      loadProgress(selectedStudent);
    }
  }, [selectedStudent]);

  const loadTracking = async () => {
    try {
      const res = await quranAPI.getTracking({ student_id: selectedStudent || undefined });
      setTracking(res.data);
    } catch (err) {}
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await quranAPI.addTracking(form);
      toast.success('تم تسجيل المتابعة');
      setShowModal(false);
      setForm({ student_id: '', surah_name: '', ayah_start: '', ayah_end: '', juz_number: '', status: 'new', recitation_score: '', teacher_notes: '' });
      loadTracking();
      loadProgress(selectedStudent || form.student_id);
    } catch (err) {
      toast.error('فشل التسجيل');
    }
  };

  const getStatusColor = (s) => {
    const colors = { new: 'badge-info', memorized: 'badge-success', review: 'badge-warning', tested: 'badge-danger' };
    return colors[s] || 'badge-info';
  };
  const getStatusText = (s) => {
    const texts = { new: 'جديد', memorized: 'محفوظ', review: 'مراجعة', tested: 'مختبر' };
    return texts[s] || s;
  };

  if (loading) return <div className="flex justify-center py-12"><i className="fas fa-spinner fa-spin text-3xl text-blue-600"></i></div>;

  return (
    <div className="space-y-6 animate-fadeIn" dir="rtl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">القرآن الكريم</h1>
          <p className="text-gray-500">متابعة الحفظ والتلاوة</p>
        </div>
        {(user?.role === 'admin' || user?.role === 'teacher') && (
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <i className="fas fa-plus"></i>
            تسجيل متابعة
          </button>
        )}
      </div>

      {(user?.role === 'admin' || user?.role === 'teacher') && (
        <div className="flex gap-2">
          <div className="w-64">
            <select className="input-field" value={selectedStudent} onChange={(e) => setSelectedStudent(e.target.value)}>
              <option value="">اختر طالباً</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
          </div>
        </div>
      )}

      {progress && (
        <div className="grid grid-cols-4 gap-4">
          <div className="card text-center">
            <p className="text-2xl font-bold text-emerald-600">{progress.memorizedSurahs}</p>
            <p className="text-sm text-gray-500">سور محفوظة</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-blue-600">{progress.memorizedAyahs}</p>
            <p className="text-sm text-gray-500">آية محفوظة</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-amber-600">{progress.underReview}</p>
            <p className="text-sm text-gray-500">قيد المراجعة</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-purple-600">{progress.averageScore}%</p>
            <p className="text-sm text-gray-500">متوسط التقييم</p>
          </div>
        </div>
      )}

      <div className="card">
        <h3 className="font-bold text-gray-800 mb-4">سجل المتابعة</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الطالب</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">السورة</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الآيات</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الجزء</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الحالة</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">التقييم</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">ملاحظات</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {tracking.map((t) => (
                <tr key={t.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4 text-sm text-gray-800">{t.student_name}</td>
                  <td className="py-3 px-4 text-sm font-medium text-gray-800">{t.surah_name}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{t.ayah_start} - {t.ayah_end}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{t.juz_number || '-'}</td>
                  <td className="py-3 px-4"><span className={`badge ${getStatusColor(t.status)}`}>{getStatusText(t.status)}</span></td>
                  <td className="py-3 px-4 text-sm text-gray-600">{t.recitation_score ? `${t.recitation_score}%` : '-'}</td>
                  <td className="py-3 px-4 text-sm text-gray-400">{t.teacher_notes || '-'}</td>
                  <td className="py-3 px-4 text-sm text-gray-400">{new Date(t.recorded_at).toLocaleDateString('ar-SA')}</td>
                </tr>
              ))}
              {tracking.length === 0 && (
                <tr><td colSpan="8" className="text-center py-8 text-gray-400">لا توجد سجلات متابعة</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3 className="font-bold text-gray-800 mb-4">قائمة السور</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
          {surahs.map((s) => (
            <div key={s.id} className="p-2 bg-gray-50 rounded-lg text-center hover:bg-gray-100 transition-colors cursor-pointer">
              <span className="text-sm text-gray-700">{s.name}</span>
            </div>
          ))}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-gray-800 mb-4">تسجيل متابعة حفظ</h2>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الطالب</label>
                <select required className="input-field" value={form.student_id} onChange={(e) => setForm({...form, student_id: e.target.value})}>
                  <option value="">اختر الطالب</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">السورة</label>
                  <select required className="input-field" value={form.surah_name} onChange={(e) => setForm({...form, surah_name: e.target.value})}>
                    <option value="">اختر</option>
                    {surahs.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">الجزء</label>
                  <input type="number" className="input-field" value={form.juz_number} onChange={(e) => setForm({...form, juz_number: e.target.value})} placeholder="1-30" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">من آية</label>
                  <input type="number" className="input-field" value={form.ayah_start} onChange={(e) => setForm({...form, ayah_start: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">إلى آية</label>
                  <input type="number" className="input-field" value={form.ayah_end} onChange={(e) => setForm({...form, ayah_end: e.target.value})} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">الحالة</label>
                  <select className="input-field" value={form.status} onChange={(e) => setForm({...form, status: e.target.value})}>
                    <option value="new">جديد</option>
                    <option value="memorized">محفوظ</option>
                    <option value="review">مراجعة</option>
                    <option value="tested">مختبر</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">التقييم (%)</label>
                  <input type="number" className="input-field" value={form.recitation_score} onChange={(e) => setForm({...form, recitation_score: e.target.value})} min="0" max="100" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ملاحظات</label>
                <textarea className="input-field" rows="2" value={form.teacher_notes} onChange={(e) => setForm({...form, teacher_notes: e.target.value})} />
              </div>
              <div className="flex gap-3">
                <button type="submit" className="btn-primary flex-1">تسجيل</button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Quran;
