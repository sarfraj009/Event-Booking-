import { io } from 'socket.io-client';

let socketInstance = null;

export const getSocket = () => {
    if (typeof window === 'undefined') return null;
    if (socketInstance) return socketInstance;

    const apiEnv = import.meta.env.VITE_API_URL || '';
    const isAbsolute = apiEnv.startsWith('http://') || apiEnv.startsWith('https://');
    const url = isAbsolute ? new URL(apiEnv).origin : undefined;

    socketInstance = io(url, {
        path: '/socket.io/',
        transports: ['polling', 'websocket'],
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
    });

    return socketInstance;
};
