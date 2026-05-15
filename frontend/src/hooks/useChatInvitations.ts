import { useEffect, useState } from "react";
import { socket, registerUser } from "../lib/socket";

export function useChatInvitations(userId: string) {
  const [invitation, setInvitation] = useState<{ from: string } | null>(null);

  useEffect(() => {
    if (!userId) return;
    registerUser(userId);
    const handler = (payload: { from: string }) => {
      setInvitation(payload);
    };
    socket.on("chatInvite", handler);
    return () => {
      socket.off("chatInvite", handler);
    };
  }, [userId]);

  return { invitation, socket };
}
