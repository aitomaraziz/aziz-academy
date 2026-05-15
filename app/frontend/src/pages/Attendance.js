import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { attendanceAPI, classesAPI } from '../utils/api';

function Attendance() {
  const { user } = useSelector((state) => state.auth);
  const [records, setRecords] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ class_id: '', student_id: '', status: 'present', notes: '' });
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const classesRes = await classesAPI.getAll();
      setClasses(classesRes.data);
      const attRes = await attendanceAPI.getAll({ date: new Date().toISOString().split('T')[0] });
      setRecords(attRes.data);
    } catch (err) {
      toast.error('فشل التحميل');
    } finally { setLoading(false); }
  };

  const loadAttendance = async () => {
    try {
      const params = {};
      if (selectedClass) params.class_id = selectedClass;
      if (selectedDate) params.date = selectedDate;
      const res = await attendanceAPI.getAll(params);
      setRecords(res.data);
    } catch (err) {}
  };

  useEffect(() => { loadAttendance(); }, [selectedClass, selectedDate]);

  const handleRecord = async (e) => {
    e.preventDefault();
    try {
      await attendanceAPI.create(form);
      toast.success('تم تسجيل الحضور');
      setShowModal(false);
      loadAttendance();
    } catch (err) {
      toast.error('فشل التسجيل');
    }
  };

  const handleAutoRecord = async () => {
    if (!selectedClass) return toast.error('يرجى اختيار الفصل');
    try {
      await attendanceAPI.auto({ class_id: selectedClass });
      toast.success('تم تسجيل الحضور تلقائياً');
      loadAttendance();
    } catch (err) {
      toast.error('فشل التسجيل التلقائي');
    }
  };

  const loadStudents = async (classId) => {
    try {
      const res = await classesAPI.getById(classId);
      setStudents(res.data.students || []);
    } catch (err) {}
  };

  const getStatusColor = (status) => {
    const colors = { present: 'badge-success', absent: 'badge-danger', late: 'badge-warning', excused: 'badge-info' };
    return colors[status] || 'badge-info';
  };

  const getStatusText = (status) => {
    const texts = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'معذور' };
    return texts[status] || status;
  };

  if (loading) return <div className="flex justify-center py-12"><i className="fas fa-spinner fa-spin text-3xl text-blue-600"></i></div>;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">الحضور والغياب</h1>
          <p className="text-gray-500">تسجيل ومتابعة حضور الطلاب</p>
        </div>
        {(user?.role === 'admin' || user?.role === 'teacher') && (
          <div className="flex gap-2">
            <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
              <i className="fas fa-plus"></i>
              تسجيل حضور
            </button>
            <button onClick={handleAutoRecord} className="btn-secondary flex items-center gap-2">
              <i className="fas fa-magic"></i>
              تسجيل تلقائي
            </button>
          </div>
        )}
      </div>

      <div className="card">
        <div className="flex gap-4 mb-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">الفصل</label>
            <select className="input-field" value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
              <option value="">جميع الفصول</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">التاريخ</label>
            <input type="date" className="input-field" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الطالب</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الفصل</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">التاريخ</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الحالة</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">طريقة التسجيل</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الملاحظات</th>
              </tr>
            </thead>
            <tbody>
              {records.map((rec) => (
                <tr key={rec.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4 text-sm text-gray-800">{rec.student_name}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{rec.class_name}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{rec.date}</td>
                  <td className="py-3 px-4"><span className={`badge ${getStatusColor(rec.status)}`}>{getStatusText(rec.status)}</span></td>
                  <td className="py-3 px-4 text-sm text-gray-600">{rec.method === 'auto' ? 'تلقائي' : rec.method === 'qr' ? 'QR' : rec.method === 'face' ? 'وجه' : 'يدوي'}</td>
                  <td className="py-3 px-4 text-sm text-gray-400">{rec.notes || '-'}</td>
                </tr>
              ))}
              {records.length === 0 && (
                <tr>
                  <td colSpan="6" className="text-center py-8 text-gray-400">لا توجد سجلات حضور</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-gray-800 mb-4">تسجيل حضور</h2>
            <form onSubmit={handleRecord} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الفصل</label>
                <select required className="input-field" value={form.class_id} onChange={(e) => { setForm({...form, class_id: e.target.value}); loadStudents(e.target.value); }}>
                  <option value="">اختر الفصل</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الطالب</label>
                <select required className="input-field" value={form.student_id} onChange={(e) => setForm({...form, student_id: e.target.value})}>
                  <option value="">اختر الطالب</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الحالة</label>
                <select className="input-field" value={form.status} onChange={(e) => setForm({...form, status: e.target.value})}>
                  <option value="present">حاضر</option>
                  <option value="absent">غائب</option>
                  <option value="late">متأخر</option>
                  <option value="excused">معذور</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ملاحظات</label>
                <textarea className="input-field" rows="2" value={form.notes} onChange={(e) => setForm({...form, notes: e.target.value})} />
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

export default Attendance;
