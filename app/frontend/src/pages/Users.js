import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { usersAPI } from '../utils/api';

function Users() {
  const [users, setUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState({ username: '', email: '', password: '', full_name: '', role: 'student', phone: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadUsers(); }, []);

  const loadUsers = async () => {
    try {
      const res = await usersAPI.getAll({ role: filter || undefined });
      setUsers(res.data);
    } catch (err) {
      toast.error('فشل تحميل المستخدمين');
    } finally { setLoading(false); }
  };

  useEffect(() => { loadUsers(); }, [filter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await usersAPI.create(form);
      toast.success('تم إنشاء المستخدم');
      setShowModal(false);
      setForm({ username: '', email: '', password: '', full_name: '', role: 'student', phone: '' });
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'فشل إنشاء المستخدم');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا المستخدم؟')) return;
    try {
      await usersAPI.delete(id);
      toast.success('تم حذف المستخدم');
      loadUsers();
    } catch (err) {
      toast.error('فشل الحذف');
    }
  };

  const handleToggleActive = async (id, current) => {
    try {
      await usersAPI.update(id, { is_active: current ? 0 : 1 });
      toast.success('تم تحديث حالة المستخدم');
      loadUsers();
    } catch (err) {}
  };

  const roleColors = { admin: 'badge-danger', teacher: 'badge-info', student: 'badge-success', parent: 'badge-warning' };
  const roleTexts = { admin: 'مدير', teacher: 'أستاذ', student: 'طالب', parent: 'ولي أمر' };

  if (loading) return <div className="flex justify-center py-12"><i className="fas fa-spinner fa-spin text-3xl text-blue-600"></i></div>;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">المستخدمون</h1>
          <p className="text-gray-500">إدارة حسابات المستخدمين</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <i className="fas fa-plus"></i>
          مستخدم جديد
        </button>
      </div>

      <div className="flex gap-2">
        {['', 'admin', 'teacher', 'student', 'parent'].map((r) => (
          <button key={r} onClick={() => setFilter(r)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${filter === r ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
            {r ? roleTexts[r] : 'الكل'}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الاسم</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">اسم المستخدم</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">البريد</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الدور</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الحالة</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">تاريخ التسجيل</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4 text-sm text-gray-800 font-medium">{u.full_name}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{u.username}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{u.email}</td>
                  <td className="py-3 px-4"><span className={`badge ${roleColors[u.role]}`}>{roleTexts[u.role]}</span></td>
                  <td className="py-3 px-4">
                    <span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>{u.is_active ? 'نشط' : 'موقوف'}</span>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-600">{new Date(u.created_at).toLocaleDateString('ar-SA')}</td>
                  <td className="py-3 px-4">
                    <div className="flex gap-1">
                      <button onClick={() => handleToggleActive(u.id, u.is_active)}
                        className={`p-1.5 rounded ${u.is_active ? 'bg-amber-50 text-amber-600 hover:bg-amber-100' : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'}`}>
                        <i className={`fas ${u.is_active ? 'fa-ban' : 'fa-check'}`}></i>
                      </button>
                      <button onClick={() => handleDelete(u.id)} className="p-1.5 bg-red-50 text-red-600 rounded hover:bg-red-100">
                        <i className="fas fa-trash"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td colSpan="7" className="text-center py-8 text-gray-400">لا يوجد مستخدمون</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-gray-800 mb-4">إضافة مستخدم جديد</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">الاسم الكامل</label>
                  <input type="text" required className="input-field" value={form.full_name} onChange={(e) => setForm({...form, full_name: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">اسم المستخدم</label>
                  <input type="text" required className="input-field" value={form.username} onChange={(e) => setForm({...form, username: e.target.value})} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">البريد الإلكتروني</label>
                <input type="email" required className="input-field" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">كلمة المرور</label>
                  <input type="password" required className="input-field" value={form.password} onChange={(e) => setForm({...form, password: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">الدور</label>
                  <select className="input-field" value={form.role} onChange={(e) => setForm({...form, role: e.target.value})}>
                    <option value="student">طالب</option>
                    <option value="teacher">أستاذ</option>
                    <option value="admin">مدير</option>
                    <option value="parent">ولي أمر</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">رقم الهاتف</label>
                <input type="tel" className="input-field" value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})} />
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

export default Users;
