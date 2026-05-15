import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Classes from './pages/Classes';
import Classroom from './pages/Classroom';
import Lessons from './pages/Lessons';
import Exams from './pages/Exams';
import ExamTaking from './pages/ExamTaking';
import Attendance from './pages/Attendance';
import Messages from './pages/Messages';
import Assignments from './pages/Assignments';
import Payments from './pages/Payments';
import Users from './pages/Users';
import Quran from './pages/Quran';
import Settings from './pages/Settings';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';

import { authAPI } from './utils/api';
import { loginSuccess, logout } from './store/store';

function PrivateRoute({ children }) {
  const { isAuthenticated } = useSelector((state) => state.auth);
  return isAuthenticated ? children : <Navigate to="/login" />;
}

function AppLayout({ children }) {
  const { sidebarOpen } = useSelector((state) => state.ui);
  return (
    <div className="flex h-screen bg-gray-50" dir="rtl">
      <Sidebar />
      <div className={`flex-1 flex flex-col ${sidebarOpen ? 'mr-64' : 'mr-20'} transition-all duration-300`}>
        <Header />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}

function App() {
  const dispatch = useDispatch();
  const { token, isAuthenticated } = useSelector((state) => state.auth);
  const navigate = useNavigate();

  useEffect(() => {
    if (token) {
      authAPI.getMe()
        .then((res) => {
          dispatch(loginSuccess({ user: res.data.user, token }));
        })
        .catch(() => {
          dispatch(logout());
        });
    }
  }, [dispatch, token]);

  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.onNavigate((route) => {
        navigate(route);
      });
    }
  }, [navigate]);

  return (
    <>
      <ToastContainer position="top-left" rtl />
      <Routes>
        <Route path="/login" element={isAuthenticated ? <Navigate to="/" /> : <Login />} />
        <Route path="/" element={<PrivateRoute><AppLayout><Dashboard /></AppLayout></PrivateRoute>} />
        <Route path="/classes" element={<PrivateRoute><AppLayout><Classes /></AppLayout></PrivateRoute>} />
        <Route path="/classroom" element={<PrivateRoute><AppLayout><Classroom /></AppLayout></PrivateRoute>} />
        <Route path="/classroom/:id" element={<PrivateRoute><Classroom /></PrivateRoute>} />
        <Route path="/lessons" element={<PrivateRoute><AppLayout><Lessons /></AppLayout></PrivateRoute>} />
        <Route path="/exams" element={<PrivateRoute><AppLayout><Exams /></AppLayout></PrivateRoute>} />
        <Route path="/exams/:id/take" element={<PrivateRoute><ExamTaking /></PrivateRoute>} />
        <Route path="/attendance" element={<PrivateRoute><AppLayout><Attendance /></AppLayout></PrivateRoute>} />
        <Route path="/messages" element={<PrivateRoute><AppLayout><Messages /></AppLayout></PrivateRoute>} />
        <Route path="/assignments" element={<PrivateRoute><AppLayout><Assignments /></AppLayout></PrivateRoute>} />
        <Route path="/payments" element={<PrivateRoute><AppLayout><Payments /></AppLayout></PrivateRoute>} />
        <Route path="/users" element={<PrivateRoute><AppLayout><Users /></AppLayout></PrivateRoute>} />
        <Route path="/quran" element={<PrivateRoute><AppLayout><Quran /></AppLayout></PrivateRoute>} />
        <Route path="/settings" element={<PrivateRoute><AppLayout><Settings /></AppLayout></PrivateRoute>} />
      </Routes>
    </>
  );
}

export default App;
