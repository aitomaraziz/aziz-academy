import axios from 'axios';
import { store } from '../store/store';
import { logout } from '../store/store';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = store.getState().auth.token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      store.dispatch(logout());
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
};

export const usersAPI = {
  getAll: (params) => api.get('/users', { params }),
  getTeachers: () => api.get('/users/teachers'),
  getStudents: () => api.get('/users/students'),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
};

export const classesAPI = {
  getAll: () => api.get('/classes'),
  getById: (id) => api.get(`/classes/${id}`),
  create: (data) => api.post('/classes', data),
  update: (id, data) => api.put(`/classes/${id}`, data),
  delete: (id) => api.delete(`/classes/${id}`),
  enroll: (id, data) => api.post(`/classes/${id}/enroll`, data),
  unenroll: (id, studentId) => api.delete(`/classes/${id}/enroll/${studentId}`),
};

export const roomsAPI = {
  getAll: () => api.get('/rooms'),
  getById: (id) => api.get(`/rooms/${id}`),
  create: (data) => api.post('/rooms', data),
  start: (id) => api.post(`/rooms/${id}/start`),
  end: (id, data) => api.post(`/rooms/${id}/end`, data),
};

export const lessonsAPI = {
  getAll: (params) => api.get('/lessons', { params }),
  create: (data) => api.post('/lessons', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  update: (id, data) => api.put(`/lessons/${id}`, data),
  delete: (id) => api.delete(`/lessons/${id}`),
};

export const examsAPI = {
  getAll: (params) => api.get('/exams', { params }),
  getById: (id) => api.get(`/exams/${id}`),
  create: (data) => api.post('/exams', data),
  addQuestions: (id, data) => api.post(`/exams/${id}/questions`, data),
  submit: (id, data) => api.post(`/exams/${id}/submit`, data),
  getResults: (id) => api.get(`/exams/${id}/results`),
};

export const attendanceAPI = {
  getAll: (params) => api.get('/attendance', { params }),
  create: (data) => api.post('/attendance', data),
  auto: (data) => api.post('/attendance/auto', data),
  getReport: (classId, params) => api.get(`/attendance/report/${classId}`, { params }),
};

export const messagesAPI = {
  getAll: (params) => api.get('/messages', { params }),
  send: (data) => api.post('/messages', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  markRead: (id) => api.put(`/messages/${id}/read`),
  getConversations: () => api.get('/messages/conversations'),
  getGroups: () => api.get('/messages/groups'),
  createGroup: (data) => api.post('/messages/groups', data),
};

export const assignmentsAPI = {
  getAll: (params) => api.get('/assignments', { params }),
  create: (data) => api.post('/assignments', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  submit: (id, data) => api.post(`/assignments/${id}/submit`, data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  grade: (id, data) => api.put(`/assignments/submissions/${id}/grade`, data),
  getSubmissions: (id) => api.get(`/assignments/${id}/submissions`),
};

export const paymentsAPI = {
  getAll: () => api.get('/payments'),
  create: (data) => api.post('/payments', data),
  updateStatus: (id, data) => api.put(`/payments/${id}/status`, data),
  getSummary: () => api.get('/payments/summary'),
};

export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
  getTeacherStats: () => api.get('/dashboard/teacher-stats'),
  getStudentStats: () => api.get('/dashboard/student-stats'),
};

export const quranAPI = {
  getSurahs: () => api.get('/quran/surahs'),
  getTracking: (params) => api.get('/quran/tracking', { params }),
  addTracking: (data) => api.post('/quran/tracking', data),
  getProgress: (studentId) => api.get(`/quran/progress/${studentId}`),
  getStudents: () => api.get('/quran/students'),
};

export default api;
