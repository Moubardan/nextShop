import { useEffect, useState } from "react";
import { socket, registerUser } from "../lib/socket";

export function useConnectedUsers(userId: string) {
  const [users, setUsers] = useState<string[]>([]);

  useEffect(() => {
    if (!userId) return;
    registerUser(userId);
    const handleUsers = (userList: string[]) => {
      setUsers(userList.filter((u) => u !== userId));
    };
    socket.on("connectedUsers", handleUsers);
    return () => {
      socket.off("connectedUsers", handleUsers);
    };
  }, [userId]);

  // Expose socket for further chat actions
  return { users, socket };
}
