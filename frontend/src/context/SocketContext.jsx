import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuthStore } from '../store/useAuthStore';
import api from '../api/client';

const SocketContext = createContext({
  socket: null,
  connected: false,
  notifications: [],
  unreadCount: 0,
  lastEvent: null,
  refreshNotifications: async () => {},
  markRead: async () => {},
  markAllRead: async () => {},
});

export const SocketProvider = ({ children }) => {
  const { token, user } = useAuthStore();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastEvent, setLastEvent] = useState(null);

  const refreshNotifications = async () => {
    if (!token) return;
    try {
      const { data } = await api.get('/activities/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore
    }
  };

  const markRead = async (id) => {
    await api.patch(`/activities/notifications/${id}/read`);
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllRead = async () => {
    await api.patch('/activities/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  useEffect(() => {
    if (!token || !user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      setConnected(false);
      return undefined;
    }

    refreshNotifications();

    const s = io(import.meta.env.VITE_SOCKET_URL || '/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));

    const handleEvent = (type) => (payload) => {
      setLastEvent({ type, payload, at: Date.now() });
    };

    s.on('task:created', handleEvent('task:created'));
    s.on('task:updated', handleEvent('task:updated'));
    s.on('task:deleted', handleEvent('task:deleted'));
    s.on('bug:created', handleEvent('bug:created'));
    s.on('bug:updated', handleEvent('bug:updated'));
    s.on('qa:run', handleEvent('qa:run'));
    s.on('qa:signoff', handleEvent('qa:signoff'));
    s.on('sprint:updated', handleEvent('sprint:updated'));
    s.on('activity:new', handleEvent('activity:new'));

    s.on('notification:new', (notif) => {
      setNotifications((prev) => [notif, ...prev].slice(0, 30));
      setUnreadCount((c) => c + 1);
    });

    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [token, user?._id]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        notifications,
        unreadCount,
        lastEvent,
        refreshNotifications,
        markRead,
        markAllRead,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
