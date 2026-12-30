import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;
let currentToken: string | null = null;

export const getSocket = (): Socket => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('cc_token') : null;

  if (socket && currentToken !== token) {
    socket.disconnect();
    socket = null;
  }

  if (!socket) {
    currentToken = token;
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';
    socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: Boolean(token),
      auth: { token: token || '' },
    });

    socket.on('connect', () => {
      console.log('[WebSocket] Connected to CampusConnect server:', socket?.id);
    });

    socket.on('connect_error', (err) => {
      console.warn('[WebSocket] Connection error:', err.message);
    });

    socket.on('disconnect', () => {
      console.log('[WebSocket] Disconnected');
    });
  } else if (token && !socket.connected) {
    socket.auth = { token };
    socket.connect();
  }

  return socket;
};

export const disconnectSocket = (): void => {
  if (socket) {
    socket.disconnect();
    socket = null;
    currentToken = null;
  }
};
