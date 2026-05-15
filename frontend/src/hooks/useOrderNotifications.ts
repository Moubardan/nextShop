import { useEffect } from 'react';
import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function useOrderNotifications(userId: string, onNotification?: (payload: any) => void) {
  useEffect(() => {
    if (!userId) return;
    if (!socket) {
      socket = io('http://localhost:3000', { transports: ['websocket'] });
      console.log('[Socket] Connecting to ws://localhost:3000');
    }
    // Join user-specific room
    console.log('[Socket] Emitting joinUserRoom for userId:', userId);
    socket.emit('joinUserRoom', userId);
    // Listen for orderPaid events
    const handler = (payload: any) => {
      console.log('[Socket] Received orderPaid notification:', payload);
      if (onNotification) onNotification(payload);
    };
    socket.on('orderPaid', handler);
    return () => {
      socket?.off('orderPaid', handler);
    };
  }, [userId, onNotification]);
}
