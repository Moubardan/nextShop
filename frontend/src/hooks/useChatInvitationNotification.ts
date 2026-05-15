import { useEffect } from "react";
import { toast } from "sonner";
import { getUserNameById } from "../lib/userApi";

export function useChatInvitationNotification(invitation: { from: string } | null) {
  useEffect(() => {
    if (invitation) {
      getUserNameById(invitation.from).then((name) => {
        toast.info(`💬 Chat invitation from ${name || invitation.from}`, { duration: 5000 });
      });
    }
  }, [invitation]);
}
