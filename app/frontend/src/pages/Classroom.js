import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { toast } from 'react-toastify';
import { roomsAPI } from '../utils/api';
import { connectSocket, getSocket } from '../utils/socket';
import { toggleMute, toggleVideo, setScreenSharing, leaveRoom } from '../store/store';
import Whiteboard from '../components/whiteboard/Whiteboard';

function Classroom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { isMuted, isVideoOff, isScreenSharing } = useSelector((state) => state.classroom);
  const [room, setRoom] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [showWhiteboard, setShowWhiteboard] = useState(false);
  const [showChat, setShowChat] = useState(true);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [participants, setParticipants] = useState([]);
  const [raisedHands, setRaisedHands] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const streamRef = useRef(null);
  const peerRef = useRef(null);
  const chatRef = useRef(null);

  useEffect(() => {
    connectSocket();
    loadRooms();
    return () => {
      cleanupCall();
      dispatch(leaveRoom());
    };
  }, []);

  useEffect(() => {
    if (id) loadRoom(id);
  }, [id]);

  const loadRooms = async () => {
    try {
      const res = await roomsAPI.getAll();
      setRooms(res.data.filter(r => r.is_active));
    } catch (err) {}
  };

  const loadRoom = async (roomId) => {
    try {
      const res = await roomsAPI.getById(roomId);
      setRoom(res.data);
      setIsHost(res.data.teacher_id === user?.id || user?.role === 'admin');
      setParticipants(res.data.participants || []);
      joinRoom(roomId);
    } catch (err) {
      toast.error('الغرفة غير موجودة');
    }
  };

  const joinRoom = (roomId) => {
    const socket = getSocket();
    if (!socket) return;

    socket.emit('user-online', user?.id);
    socket.emit('join-room', roomId, user?.id);

    socket.on('user-joined', (data) => {
      setParticipants(prev => [...prev, { id: data.userId, full_name: 'مشارك', role: 'student' }]);
    });

    socket.on('user-left', (data) => {
      setParticipants(prev => prev.filter(p => p.id !== data.userId));
    });

    socket.on('signal', async (data) => {
      if (data.userId !== user?.id) {
        await startCall(data.signal);
      }
    });

    socket.on('hand-raised', (data) => {
      setRaisedHands(prev => [...prev, data]);
      toast.info(`${data.userName} رفع يده`);
    });

    socket.on('hand-lowered', (data) => {
      setRaisedHands(prev => prev.filter(h => h.userId !== data.userId));
    });

    socket.on('new-message', (data) => {
      setMessages(prev => [...prev, data]);
    });

    socket.on('whiteboard-update', (data) => {
      // handled by Whiteboard component
    });

    socket.on('force-mute', () => {
      if (!isMuted) dispatch(toggleMute());
    });

    socket.on('screen-share', (data) => {
      dispatch(setScreenSharing(true));
    });

    socket.on('stop-screen-share', () => {
      dispatch(setScreenSharing(false));
    });
  };

  const startCall = async (signal) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: !isVideoOff, audio: !isMuted });
      streamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    } catch (err) {
      toast.error('لا يمكن الوصول إلى الكاميرا والميكروفون');
    }
  };

  const startVideo = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: !isVideoOff, audio: !isMuted });
      streamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    } catch (err) {
      toast.error('يرجى السماح بالوصول إلى الكاميرا والميكروفون');
    }
  };

  const handleRaiseHand = () => {
    const socket = getSocket();
    if (!socket || !id) return;
    socket.emit('raise-hand', { roomId: id, userId: user?.id, userName: user?.full_name });
  };

  const handleMuteStudent = (studentId) => {
    const socket = getSocket();
    if (socket) socket.emit('mute-student', { targetUserId: studentId });
  };

  const startScreenShare = async () => {
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      streamRef.current = screenStream;
      if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
      dispatch(setScreenSharing(true));
      const socket = getSocket();
      if (socket) socket.emit('screen-share', { roomId: id, userId: user?.id, streamId: 'screen' });
    } catch (err) {
      toast.error('فشلت مشاركة الشاشة');
    }
  };

  const stopScreenShare = () => {
    dispatch(setScreenSharing(false));
    startVideo();
    const socket = getSocket();
    if (socket) socket.emit('stop-screen-share', { roomId: id, userId: user?.id });
  };

  const toggleRecording = async () => {
    if (!isRecording) {
      setIsRecording(true);
      const socket = getSocket();
      if (socket) socket.emit('recording-start', { roomId: id, userId: user?.id });
      // Start recording logic would go here (server-side)
    } else {
      setIsRecording(false);
      const socket = getSocket();
      if (socket) socket.emit('recording-stop', { roomId: id, userId: user?.id });
    }
  };

  const sendMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const socket = getSocket();
    if (socket) {
      const msg = {
        senderId: user?.id,
        senderName: user?.full_name,
        content: chatInput,
        roomId: id,
        message_type: 'group',
        created_at: new Date().toISOString(),
      };
      socket.emit('send-message', msg);
      setMessages(prev => [...prev, msg]);
      setChatInput('');
    }
  };

  const cleanupCall = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    if (peerRef.current) {
      peerRef.current.destroy();
    }
    const socket = getSocket();
    if (socket && id) {
      socket.emit('leave-room', id, user?.id);
    }
  };

  const createRoom = async () => {
    try {
      const res = await roomsAPI.create({ name: `غرفة ${user?.full_name}`, class_id: 1 });
      toast.success('تم إنشاء الغرفة');
      navigate(`/classroom/${res.data.id}`);
    } catch (err) {
      toast.error('فشل إنشاء الغرفة');
    }
  };

  const endRoom = async () => {
    if (!window.confirm('هل أنت متأكد من إنهاء الغرفة؟')) return;
    try {
      await roomsAPI.end(room.id, {});
      toast.success('تم إنهاء الغرفة');
      navigate('/classroom');
    } catch (err) {}
  };

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [messages]);

  return (
    <div className="h-screen bg-gray-900 flex flex-col" dir="rtl">
      {!id ? (
        <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800">
          <div className="text-center max-w-md">
            <div className="w-20 h-20 bg-blue-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <i className="fas fa-video text-blue-400 text-3xl"></i>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">الفصل الافتراضي</h1>
            <p className="text-gray-400 mb-6">انضم إلى غرفة موجودة أو أنشئ غرفة جديدة</p>
            <div className="space-y-3">
              <button onClick={createRoom} className="btn-primary w-full py-3">
                <i className="fas fa-plus ml-2"></i>
                إنشاء غرفة جديدة
              </button>
            </div>
            {rooms.length > 0 && (
              <div className="mt-8">
                <h3 className="text-white font-medium mb-3">الغرف النشطة</h3>
                <div className="space-y-2">
                  {rooms.map((r) => (
                    <button key={r.id} onClick={() => navigate(`/classroom/${r.id}`)}
                      className="w-full flex items-center justify-between p-3 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="w-2 h-2 bg-green-500 rounded-full live-dot"></span>
                        <span className="text-white text-sm">{r.name}</span>
                      </div>
                      <span className="text-gray-400 text-xs">مباشر</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex">
          <div className="flex-1 flex flex-col">
            <div className="bg-gray-800 px-4 py-2 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {isHost && (
                  <>
                    <button onClick={toggleRecording} className={`p-2 rounded-lg ${isRecording ? 'bg-red-500 text-white' : 'text-gray-300 hover:bg-gray-700'}`}>
                      <i className={`fas ${isRecording ? 'fa-stop' : 'fa-circle'} ml-1`}></i>
                      {isRecording ? 'إيقاف' : 'تسجيل'}
                    </button>
                    <button onClick={endRoom} className="p-2 rounded-lg text-red-400 hover:bg-red-500/20">
                      <i className="fas fa-phone-slash"></i>
                      إنهاء
                    </button>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-500 rounded-full live-dot"></span>
                <span className="text-green-400 text-sm">مباشر</span>
                <span className="text-gray-400 text-sm mr-2">{participants.length} مشارك</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-white font-medium">{room?.name}</span>
              </div>
            </div>

            <div className="flex-1 grid grid-cols-2 gap-2 p-2">
              <div className="bg-gray-800 rounded-lg overflow-hidden relative">
                <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                <div className="absolute bottom-3 right-3 bg-black/50 rounded-lg px-2 py-1">
                  <span className="text-white text-xs">{user?.full_name} {isHost ? '(أستاذ)' : ''}</span>
                </div>
                {isVideoOff && (
                  <div className="absolute inset-0 flex items-center justify-center bg-gray-700">
                    <div className="text-center">
                      <i className="fas fa-user text-5xl text-gray-500 mb-2"></i>
                      <p className="text-gray-400 text-sm">الكاميرا متوقفة</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-gray-800 rounded-lg overflow-hidden relative">
                <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
                <div className="absolute bottom-3 right-3 bg-black/50 rounded-lg px-2 py-1">
                  <span className="text-white text-xs">الطلاب</span>
                </div>
              </div>
            </div>

            <div className="bg-gray-800 px-4 py-3 flex items-center justify-center gap-3">
              <button onClick={() => dispatch(toggleMute())}
                className={`p-3 rounded-full ${isMuted ? 'bg-red-500 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}>
                <i className={`fas ${isMuted ? 'fa-microphone-slash' : 'fa-microphone'} text-lg`}></i>
              </button>
              <button onClick={() => dispatch(toggleVideo())}
                className={`p-3 rounded-full ${isVideoOff ? 'bg-red-500 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}>
                <i className={`fas ${isVideoOff ? 'fa-video-slash' : 'fa-video'} text-lg`}></i>
              </button>
              {isScreenSharing ? (
                <button onClick={stopScreenShare} className="p-3 rounded-full bg-green-500 text-white">
                  <i className="fas fa-desktop text-lg"></i>
                </button>
              ) : (
                <button onClick={startScreenShare} className="p-3 rounded-full bg-gray-700 text-gray-300 hover:bg-gray-600">
                  <i className="fas fa-desktop text-lg"></i>
                </button>
              )}
              <button onClick={handleRaiseHand} className="p-3 rounded-full bg-gray-700 text-gray-300 hover:bg-gray-600">
                <i className="fas fa-hand-paper text-lg"></i>
              </button>
              <button onClick={() => setShowWhiteboard(!showWhiteboard)}
                className={`p-3 rounded-full ${showWhiteboard ? 'bg-blue-500 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}>
                <i className="fas fa-chalkboard text-lg"></i>
              </button>
              <button onClick={() => setShowChat(!showChat)}
                className={`p-3 rounded-full ${showChat ? 'bg-blue-500 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}>
                <i className="fas fa-comment text-lg"></i>
              </button>
              <button onClick={startVideo} className="p-3 rounded-full bg-gray-700 text-gray-300 hover:bg-gray-600">
                <i className="fas fa-sync-alt text-lg"></i>
              </button>
              {isHost && raisedHands.length > 0 && (
                <div className="relative">
                  <button className="p-3 rounded-full bg-amber-500 text-white">
                    <i className="fas fa-hand-paper text-lg"></i>
                  </button>
                  <span className="absolute -top-1 -left-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {raisedHands.length}
                  </span>
                </div>
              )}
            </div>
          </div>

          {showWhiteboard && (
            <div className="w-1/2 bg-gray-800 border-r border-gray-700">
              <Whiteboard roomId={id} isHost={isHost} />
            </div>
          )}

          {showChat && (
            <div className={`bg-gray-800 border-r border-gray-700 flex flex-col ${showWhiteboard ? 'w-1/4' : 'w-80'}`}>
              <div className="p-3 border-b border-gray-700">
                <h3 className="text-white font-medium">الدردشة</h3>
              </div>
              <div ref={chatRef} className="flex-1 overflow-y-auto p-3 space-y-3">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.senderId === user?.id ? 'justify-start' : 'justify-end'}`}>
                    <div className={`max-w-xs p-2 rounded-lg text-sm ${msg.senderId === user?.id ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-200'}`}>
                      <p className="text-xs opacity-75 mb-1">{msg.senderName}</p>
                      <p>{msg.content}</p>
                    </div>
                  </div>
                ))}
              </div>
              <form onSubmit={sendMessage} className="p-3 border-t border-gray-700">
                <div className="flex gap-2">
                  <input
                    type="text" value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    className="flex-1 bg-gray-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="اكتب رسالة..."
                  />
                  <button type="submit" className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                    <i className="fas fa-paper-plane"></i>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default Classroom;
