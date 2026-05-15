import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { messagesAPI, usersAPI } from '../utils/api';
import { connectSocket, getSocket } from '../utils/socket';

function Messages() {
  const { user } = useSelector((state) => state.auth);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [newMessage, setNewMessage] = useState('');
  const [users, setUsers] = useState([]);
  const [showNewChat, setShowNewChat] = useState(false);
  const chatRef = useRef(null);

  useEffect(() => {
    connectSocket();
    loadConversations();
    return () => {
      const socket = getSocket();
      if (socket) socket.off('new-message');
    };
  }, []);

  useEffect(() => {
    const socket = getSocket();
    if (socket) {
      socket.on('new-message', (data) => {
        if (selectedUser && (data.senderId === selectedUser.id || data.receiverId === selectedUser.id)) {
          setMessages(prev => [...prev, data]);
        }
        loadConversations();
      });
    }
  }, [selectedUser]);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [messages]);

  const loadConversations = async () => {
    try {
      const res = await messagesAPI.getConversations();
      setConversations(res.data);
    } catch (err) {}
  };

  const loadMessages = async (userId) => {
    setSelectedUser({ id: userId });
    try {
      const res = await messagesAPI.getAll({ receiver_id: userId });
      setMessages(res.data);
      await messagesAPI.getAll({ receiver_id: userId, markRead: true });
    } catch (err) {
      toast.error('فشل تحميل الرسائل');
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedUser) return;

    try {
      await messagesAPI.send({ receiver_id: selectedUser.id, content: newMessage, message_type: 'private' });
      const socket = getSocket();
      if (socket) {
        socket.emit('send-message', {
          senderId: user?.id, receiverId: selectedUser.id,
          content: newMessage, senderName: user?.full_name,
        });
      }
      setMessages(prev => [...prev, {
        sender_id: user?.id, content: newMessage,
        sender_name: user?.full_name, created_at: new Date().toISOString(),
      }]);
      setNewMessage('');
      loadConversations();
    } catch (err) {
      toast.error('فشل إرسال الرسالة');
    }
  };

  const startNewChat = () => setShowNewChat(true);
  const loadUsers = async () => {
    try {
      const res = await usersAPI.getStudents();
      const teachers = await usersAPI.getTeachers();
      setUsers([...res.data, ...teachers.data]);
    } catch (err) {}
  };

  useEffect(() => { if (showNewChat) loadUsers(); }, [showNewChat]);

  return (
    <div className="h-[calc(100vh-120px)] flex gap-0 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden animate-fadeIn">
      <div className="w-80 border-l border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-bold text-gray-800">الرسائل</h2>
          <button onClick={startNewChat} className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100">
            <i className="fas fa-pen"></i>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.map((conv) => (
            <button key={conv.id} onClick={() => loadMessages(conv.id)}
              className={`w-full text-right p-3 border-b border-gray-100 hover:bg-gray-50 transition-colors ${selectedUser?.id === conv.id ? 'bg-blue-50' : ''}`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <i className="fas fa-user text-blue-600"></i>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-gray-800 text-sm">{conv.full_name}</span>
                    {conv.unread_count > 0 && (
                      <span className="bg-blue-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">{conv.unread_count}</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 truncate">{conv.last_message || 'ابدأ المحادثة'}</p>
                </div>
              </div>
            </button>
          ))}
          {conversations.length === 0 && (
            <div className="text-center py-8 text-gray-400">
              <i className="fas fa-comments text-3xl mb-2"></i>
              <p className="text-sm">لا توجد محادثات</p>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        {selectedUser ? (
          <>
            <div className="p-4 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <i className="fas fa-user text-blue-600"></i>
                </div>
                <div>
                  <p className="font-medium text-gray-800 text-sm">{conversations.find(c => c.id === selectedUser.id)?.full_name || 'مستخدم'}</p>
                  <p className="text-xs text-gray-400">متصل</p>
                </div>
              </div>
            </div>
            <div ref={chatRef} className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.sender_id === user?.id ? 'justify-start' : 'justify-end'}`}>
                  <div className={`max-w-md p-3 rounded-2xl text-sm ${msg.sender_id === user?.id ? 'bg-blue-600 text-white rounded-br-none' : 'bg-gray-100 text-gray-800 rounded-bl-none'}`}>
                    <p>{msg.content}</p>
                    <p className={`text-xs mt-1 ${msg.sender_id === user?.id ? 'text-blue-200' : 'text-gray-400'}`}>
                      {new Date(msg.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={sendMessage} className="p-4 border-t border-gray-200">
              <div className="flex gap-2">
                <input type="text" value={newMessage} onChange={(e) => setNewMessage(e.target.value)}
                  className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="اكتب رسالة..." />
                <button type="submit" className="p-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
                  <i className="fas fa-paper-plane"></i>
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-400">
            <div className="text-center">
              <i className="fas fa-comments text-6xl mb-4"></i>
              <p>اختر محادثة للبدء</p>
            </div>
          </div>
        )}
      </div>

      {showNewChat && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowNewChat(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-gray-800 mb-4">محادثة جديدة</h2>
            <input type="text" placeholder="بحث عن مستخدم..." className="input-field mb-4" />
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {users.map((u) => (
                <button key={u.id} onClick={() => { loadMessages(u.id); setShowNewChat(false); }}
                  className="w-full text-right p-3 rounded-lg hover:bg-gray-50 flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                    <i className="fas fa-user text-gray-500"></i>
                  </div>
                  <div>
                    <p className="font-medium text-gray-800 text-sm">{u.full_name}</p>
                    <p className="text-xs text-gray-400">{u.email}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Messages;
