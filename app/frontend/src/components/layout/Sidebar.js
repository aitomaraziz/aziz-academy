import React from 'react';
import { NavLink } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { toggleSidebar } from '../../store/store';

const menuItems = [
  { path: '/', icon: 'fa-chart-pie', label: 'لوحة التحكم', roles: ['admin', 'teacher', 'student', 'parent'] },
  { path: '/classes', icon: 'fa-school', label: 'الفصول الدراسية', roles: ['admin', 'teacher', 'student'] },
  { path: '/classroom', icon: 'fa-video', label: 'الفصل الافتراضي', roles: ['admin', 'teacher', 'student'] },
  { path: '/lessons', icon: 'fa-book-open', label: 'الدروس', roles: ['admin', 'teacher', 'student'] },
  { path: '/exams', icon: 'fa-file-alt', label: 'الامتحانات', roles: ['admin', 'teacher', 'student'] },
  { path: '/attendance', icon: 'fa-calendar-check', label: 'الحضور', roles: ['admin', 'teacher', 'student', 'parent'] },
  { path: '/assignments', icon: 'fa-tasks', label: 'الواجبات', roles: ['admin', 'teacher', 'student'] },
  { path: '/messages', icon: 'fa-comments', label: 'الرسائل', roles: ['admin', 'teacher', 'student', 'parent'] },
  { path: '/payments', icon: 'fa-money-bill', label: 'المدفوعات', roles: ['admin', 'student', 'parent'] },
  { path: '/users', icon: 'fa-users', label: 'المستخدمون', roles: ['admin'] },
  { path: '/quran', icon: 'fa-mosque', label: 'القرآن الكريم', roles: ['admin', 'teacher', 'student'] },
  { path: '/settings', icon: 'fa-cog', label: 'الإعدادات', roles: ['admin', 'teacher', 'student', 'parent'] },
];

function Sidebar() {
  const { sidebarOpen } = useSelector((state) => state.ui);
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  const filteredItems = menuItems.filter(item => item.roles.includes(user?.role));

  return (
    <aside className={`fixed right-0 top-0 h-full bg-white border-l border-gray-200 z-30 transition-all duration-300 ${sidebarOpen ? 'w-64' : 'w-20'}`}>
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        {sidebarOpen && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <i className="fas fa-graduation-cap text-white text-sm"></i>
            </div>
            <span className="font-bold text-gray-800 text-sm">أكاديمية عزيز</span>
          </div>
        )}
        <button onClick={() => dispatch(toggleSidebar())} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
          <i className={`fas ${sidebarOpen ? 'fa-chevron-right' : 'fa-chevron-left'} text-sm`}></i>
        </button>
      </div>

      <nav className="p-3 space-y-1 overflow-y-auto" style={{ height: 'calc(100vh - 140px)' }}>
        {filteredItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'active' : 'text-gray-600'} ${!sidebarOpen ? 'justify-center px-0' : ''}`
            }
          >
            <i className={`fas ${item.icon} text-lg ${!sidebarOpen ? 'mx-auto' : ''}`}></i>
            {sidebarOpen && <span className="text-sm">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="absolute bottom-0 right-0 left-0 p-4 border-t border-gray-200">
        <div className={`flex items-center gap-3 ${!sidebarOpen ? 'justify-center' : ''}`}>
          <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center">
            <i className="fas fa-user text-blue-600 text-sm"></i>
          </div>
          {sidebarOpen && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-800 truncate">{user?.full_name}</p>
              <p className="text-xs text-gray-500">{user?.role === 'admin' ? 'مدير النظام' : user?.role === 'teacher' ? 'أستاذ' : user?.role === 'student' ? 'طالب' : 'ولي أمر'}</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
