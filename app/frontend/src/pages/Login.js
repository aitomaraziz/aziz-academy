import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { authAPI } from '../utils/api';
import { loginSuccess } from '../store/store';

function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [form, setForm] = useState({ username: '', password: '', email: '', full_name: '', phone: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let res;
      if (isLogin) {
        res = await authAPI.login({ username: form.username, password: form.password });
      } else {
        res = await authAPI.register(form);
      }
      dispatch(loginSuccess(res.data));
      toast.success(isLogin ? 'مرحباً بعودتك!' : 'تم إنشاء الحساب بنجاح');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.error || 'حدث خطأ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden flex">
        <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-blue-600 to-indigo-700 p-12 flex-col justify-between relative">
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                <i className="fas fa-graduation-cap text-white text-2xl"></i>
              </div>
              <div>
                <h2 className="text-white text-xl font-bold">أكاديمية عزيز الذكية</h2>
                <p className="text-blue-200 text-sm">Aziz Smart Academy</p>
              </div>
            </div>

            <div className="space-y-6">
              <h1 className="text-white text-4xl font-bold leading-tight">
                منصة متكاملة<br />للتعليم عن بعد
              </h1>
              <p className="text-blue-200 text-lg leading-relaxed">
                الفصول الافتراضية • السبورة الذكية • الامتحانات الإلكترونية<br />
                متابعة الحفظ • التقارير والإحصائيات
              </p>
            </div>
          </div>

          <div className="relative z-10">
            <div className="flex gap-4">
              {['fa-video', 'fa-school', 'fa-file-alt', 'fa-mosque'].map((icon, i) => (
                <div key={i} className="w-14 h-14 bg-white/10 rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <i className={`fas ${icon} text-white text-xl`}></i>
                </div>
              ))}
            </div>
          </div>

          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-20 left-10 w-72 h-72 bg-white rounded-full blur-3xl"></div>
            <div className="absolute bottom-20 right-10 w-96 h-96 bg-indigo-300 rounded-full blur-3xl"></div>
          </div>
        </div>

        <div className="w-full lg:w-1/2 p-12">
          <div className="max-w-sm mx-auto">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-user-graduate text-blue-600 text-2xl"></i>
              </div>
              <h2 className="text-2xl font-bold text-gray-800">{isLogin ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}</h2>
              <p className="text-gray-500 mt-1">{isLogin ? 'أهلاً بك في منصة عزيز التعليمية' : 'انضم إلى منصة عزيز التعليمية'}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">الاسم الكامل</label>
                    <input
                      type="text" required
                      className="input-field"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      placeholder="أدخل اسمك الكامل"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">البريد الإلكتروني</label>
                    <input
                      type="email" required
                      className="input-field"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="example@email.com"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">اسم المستخدم</label>
                <input
                  type="text" required
                  className="input-field"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="أدخل اسم المستخدم"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">كلمة المرور</label>
                <input
                  type="password" required
                  className="input-field"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="أدخل كلمة المرور"
                />
              </div>

              {!isLogin && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">رقم الهاتف</label>
                  <input
                    type="tel"
                    className="input-field"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="05XXXXXXXX"
                  />
                </div>
              )}

              <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                {loading ? <i className="fas fa-spinner fa-spin ml-2"></i> : null}
                {isLogin ? 'تسجيل الدخول' : 'إنشاء الحساب'}
              </button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-gray-500 text-sm">
                {isLogin ? 'ليس لديك حساب؟' : 'لديك حساب بالفعل؟'}
                <button onClick={() => setIsLogin(!isLogin)} className="text-blue-600 font-medium mr-1 hover:underline">
                  {isLogin ? 'إنشاء حساب جديد' : 'تسجيل الدخول'}
                </button>
              </p>
            </div>

            <div className="mt-6 p-4 bg-blue-50 rounded-xl">
              <p className="text-xs text-blue-700 font-medium mb-2">بيانات الدخول التجريبية:</p>
              <p className="text-xs text-gray-600">مدير: admin / admin123</p>
              <p className="text-xs text-gray-600">أستاذ: teacher1 / teacher123</p>
              <p className="text-xs text-gray-600">طالب: student1 / student123</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
