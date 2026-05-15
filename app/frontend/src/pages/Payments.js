import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { paymentsAPI } from '../utils/api';

function Payments() {
  const { user } = useSelector((state) => state.auth);
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ user_id: '', amount: '', type: 'subscription', due_date: '', payment_method: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      if (user?.role === 'admin') {
        const [pRes, sRes] = await Promise.all([paymentsAPI.getAll(), paymentsAPI.getSummary()]);
        setPayments(pRes.data);
        setSummary(sRes.data);
      } else {
        const res = await paymentsAPI.getAll();
        setPayments(res.data);
      }
    } catch (err) {} finally { setLoading(false); }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await paymentsAPI.create(form);
      toast.success('تم إنشاء الدفعة');
      setShowModal(false);
      loadData();
    } catch (err) { toast.error('فشل إنشاء الدفعة'); }
  };

  const handleStatus = async (id, status) => {
    try {
      await paymentsAPI.updateStatus(id, { status });
      toast.success('تم تحديث الحالة');
      loadData();
    } catch (err) {}
  };

  if (loading) return <div className="flex justify-center py-12"><i className="fas fa-spinner fa-spin text-3xl text-blue-600"></i></div>;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">المدفوعات</h1>
          <p className="text-gray-500">إدارة الاشتراكات والرسوم</p>
        </div>
        {user?.role === 'admin' && (
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <i className="fas fa-plus"></i>
            دفعة جديدة
          </button>
        )}
      </div>

      {user?.role === 'admin' && summary && (
        <div className="grid grid-cols-3 gap-4">
          <div className="card text-center">
            <p className="text-2xl font-bold text-gray-800">{summary.totalRevenue} ريال</p>
            <p className="text-sm text-gray-500">إجمالي الإيرادات</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-amber-600">{summary.pendingPayments}</p>
            <p className="text-sm text-gray-500">المدفوعات المعلقة</p>
          </div>
          <div className="card text-center">
            <p className="text-2xl font-bold text-emerald-600">{payments.filter(p => p.status === 'completed').length}</p>
            <p className="text-sm text-gray-500">المدفوعات المكتملة</p>
          </div>
        </div>
      )}

      <div className="card">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">#</th>
                {user?.role === 'admin' && <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">المستخدم</th>}
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">المبلغ</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">النوع</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">الحالة</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">تاريخ الاستحقاق</th>
                {user?.role === 'admin' && <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">إجراءات</th>}
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4 text-sm text-gray-600">{p.id}</td>
                  {user?.role === 'admin' && <td className="py-3 px-4 text-sm text-gray-800">{p.user_name}</td>}
                  <td className="py-3 px-4 text-sm font-medium text-gray-800">{p.amount} ريال</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{p.type === 'subscription' ? 'اشتراك' : p.type === 'fee' ? 'رسوم' : 'أخرى'}</td>
                  <td className="py-3 px-4">
                    <span className={`badge ${p.status === 'completed' ? 'badge-success' : p.status === 'pending' ? 'badge-warning' : p.status === 'failed' ? 'badge-danger' : 'badge-info'}`}>
                      {p.status === 'completed' ? 'مكتمل' : p.status === 'pending' ? 'معلق' : p.status === 'failed' ? 'فشل' : 'مسترجع'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-600">{p.due_date || '-'}</td>
                  {user?.role === 'admin' && (
                    <td className="py-3 px-4">
                      <div className="flex gap-1">
                        <button onClick={() => handleStatus(p.id, 'completed')} className="p-1.5 bg-emerald-50 text-emerald-600 rounded hover:bg-emerald-100" title="تأكيد"><i className="fas fa-check"></i></button>
                        <button onClick={() => handleStatus(p.id, 'failed')} className="p-1.5 bg-red-50 text-red-600 rounded hover:bg-red-100" title="فشل"><i className="fas fa-times"></i></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-gray-800 mb-4">دفعة جديدة</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">المبلغ</label>
                <input type="number" required className="input-field" value={form.amount} onChange={(e) => setForm({...form, amount: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">النوع</label>
                <select className="input-field" value={form.type} onChange={(e) => setForm({...form, type: e.target.value})}>
                  <option value="subscription">اشتراك</option>
                  <option value="fee">رسوم</option>
                  <option value="other">أخرى</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">تاريخ الاستحقاق</label>
                <input type="date" className="input-field" value={form.due_date} onChange={(e) => setForm({...form, due_date: e.target.value})} />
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

export default Payments;
