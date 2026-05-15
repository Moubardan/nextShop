import { io } from "socket.io-client";

export const socket = io("http://localhost:3000", { transports: ["websocket"] });

// Persists the userId so it can be re-registered on reconnect
let _registeredUserId: string | null = null;

export function registerUser(userId: string) {
  _registeredUserId = userId;
  socket.emit("registerUser", userId);
}

// Re-register automatically after socket reconnects (server restart, network blip, etc.)
socket.on("connect", () => {
  if (_registeredUserId) {
    socket.emit("registerUser", _registeredUserId);
  }
});
