import { configureStore, createSlice } from '@reduxjs/toolkit';

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    token: localStorage.getItem('token'),
    isAuthenticated: false,
  },
  reducers: {
    loginSuccess: (state, action) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.isAuthenticated = true;
      localStorage.setItem('token', action.payload.token);
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      localStorage.removeItem('token');
    },
    updateUser: (state, action) => {
      state.user = { ...state.user, ...action.payload };
    },
  },
});

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    sidebarOpen: true,
    darkMode: false,
    notifications: [],
  },
  reducers: {
    toggleSidebar: (state) => { state.sidebarOpen = !state.sidebarOpen; },
    setDarkMode: (state, action) => { state.darkMode = action.payload; },
    addNotification: (state, action) => {
      state.notifications.unshift(action.payload);
    },
    removeNotification: (state, action) => {
      state.notifications = state.notifications.filter(n => n.id !== action.payload);
    },
  },
});

const classroomSlice = createSlice({
  name: 'classroom',
  initialState: {
    activeRoom: null,
    isMuted: false,
    isVideoOff: false,
    participants: [],
    whiteboardData: null,
    isScreenSharing: false,
  },
  reducers: {
    setActiveRoom: (state, action) => { state.activeRoom = action.payload; },
    toggleMute: (state) => { state.isMuted = !state.isMuted; },
    toggleVideo: (state) => { state.isVideoOff = !state.isVideoOff; },
    setParticipants: (state, action) => { state.participants = action.payload; },
    setWhiteboardData: (state, action) => { state.whiteboardData = action.payload; },
    setScreenSharing: (state, action) => { state.isScreenSharing = action.payload; },
    leaveRoom: (state) => {
      state.activeRoom = null;
      state.isMuted = false;
      state.isVideoOff = false;
      state.participants = [];
      state.isScreenSharing = false;
    },
  },
});

export const { loginSuccess, logout, updateUser } = authSlice.actions;
export const { toggleSidebar, setDarkMode, addNotification, removeNotification } = uiSlice.actions;
export const { setActiveRoom, toggleMute, toggleVideo, setParticipants, setWhiteboardData, setScreenSharing, leaveRoom } = classroomSlice.actions;

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    ui: uiSlice.reducer,
    classroom: classroomSlice.reducer,
  },
});
