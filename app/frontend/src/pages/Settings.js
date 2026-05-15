import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { toast } from 'react-toastify';
import { authAPI } from '../utils/api';
import { updateUser, logout } from '../store/store';
import { useNavigate } from 'react-router-dom';

function Settings() {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      const res = await authAPI.updateProfile(form);
      dispatch(updateUser(res.data.user));
      toast.success('تم تحديث الملف الشخصي');
    } catch (err) {
      toast.error('فشل التحديث');
    }
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">الإعدادات</h1>
        <p className="text-gray-500">إدارة الملف الشخصي وإعدادات الحساب</p>
      </div>

      <div className="card">
        <h3 className="text-lg font-bold text-gray-800 mb-4">الملف الشخصي</h3>
        <form onSubmit={handleUpdate} className="space-y-4">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center">
              <i className="fas fa-user text-blue-600 text-3xl"></i>
            </div>
            <div>
              <p className="font-medium text-gray-800">{user?.full_name}</p>
              <p className="text-sm text-gray-500">
                {user?.role === 'admin' ? 'مدير النظام' : user?.role === 'teacher' ? 'أستاذ' : user?.role === 'student' ? 'طالب' : 'ولي أمر'}
              </p>
              <span className={`badge ${user?.is_active ? 'badge-success' : 'badge-danger'} mt-1`}>
                {user?.is_active ? 'الحساب نشط' : 'الحساب موقوف'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">الاسم الكامل</label>
              <input type="text" className="input-field" value={form.full_name} onChange={(e) => setForm({...form, full_name: e.target.value})} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">البريد الإلكتروني</label>
              <input type="email" className="input-field" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">رقم الهاتف</label>
            <input type="tel" className="input-field" value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})} />
          </div>
          <button type="submit" className="btn-primary">حفظ التغييرات</button>
        </form>
      </div>

      <div className="card">
        <h3 className="text-lg font-bold text-gray-800 mb-4">معلومات الحساب</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between py-2 border-b border-gray-100">
            <span className="text-gray-500">اسم المستخدم</span>
            <span className="text-gray-800">{user?.username}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-gray-100">
            <span className="text-gray-500">الدور</span>
            <span className="text-gray-800">{user?.role === 'admin' ? 'مدير' : user?.role === 'teacher' ? 'أستاذ' : user?.role === 'student' ? 'طالب' : 'ولي أمر'}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-gray-100">
            <span className="text-gray-500">حالة الحساب</span>
            <span className="text-emerald-600">نشط</span>
          </div>
        </div>
      </div>

      <div className="card border-red-200">
        <h3 className="text-lg font-bold text-red-600 mb-4">إنهاء الجلسة</h3>
        <p className="text-sm text-gray-600 mb-4">تسجيل الخروج من الحساب الحالي</p>
        <button onClick={handleLogout} className="btn-danger">تسجيل خروج</button>
      </div>
    </div>
  );
}

export default Settings;
