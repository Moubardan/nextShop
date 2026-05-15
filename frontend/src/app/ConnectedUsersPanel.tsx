"use client";
import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useConnectedUsers } from "../hooks/useConnectedUsers";
import { getUserNameById } from "../lib/userApi";

export default function ConnectedUsersPanel({ onInvite }: { onInvite: (userId: string, socket: any) => void }) {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const { users, socket } = useConnectedUsers(userId);
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => {
    users.forEach((u) => {
      if (!names[u]) {
        getUserNameById(u).then((name) => {
          if (name) setNames((prev) => ({ ...prev, [u]: name }));
        });
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users]);

  return (
    <div className="users-panel">
      <div className="users-panel-header">
        <span className="online-dot" /> Online ({users.length})
      </div>
      {users.length === 0 ? (
        <div style={{ color: "var(--text-muted)", fontSize: "0.875rem", padding: "0.5rem 0" }}>
          No other users online.
        </div>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {users.map((u) => (
            <li key={u} className="users-panel-item">
              <span style={{ fontSize: "0.875rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                👤 {names[u] || u}
              </span>
              <button className="btn btn-outline btn-sm" onClick={() => onInvite(u, socket)}>
                Invite
              </button>
            </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
