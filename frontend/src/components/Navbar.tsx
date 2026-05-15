"use client";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getUserNameById } from "../lib/userApi";
import { socket, registerUser } from "../lib/socket";

export default function Navbar() {
    const { data: session } = useSession();
    const pathname = usePathname();
    const [displayName, setDisplayName] = useState<string>("");
    const [chatUnreadTotal, setChatUnreadTotal] = useState(0);

    useEffect(() => {
        if (!session?.user) return;
        if (session.user.name) {
            setDisplayName(session.user.name);
        } else if (session.user.id) {
            // Session is stale (created before name was added to JWT); fetch it directly
            getUserNameById(session.user.id).then((name) => {
                setDisplayName(name || session.user.email || "");
            });
        } else {
            setDisplayName(session.user.email || "");
        }
    }, [session]);

    useEffect(() => {
        const userId = session?.user?.id;
        if (!userId) return;

        const readStoredTotal = () => {
            const stored = window.localStorage.getItem(`chat:unreadTotal:${userId}`);
            setChatUnreadTotal(stored ? Number(stored) || 0 : 0);
        };

        readStoredTotal();
        registerUser(userId);

        const handleUnreadUpdated = (event: Event) => {
            const customEvent = event as CustomEvent<{ userId: string; totalUnread: number }>;
            if (customEvent.detail?.userId === userId) {
                setChatUnreadTotal(customEvent.detail.totalUnread ?? 0);
            }
        };

        const handleStorage = (event: StorageEvent) => {
            if (event.key === `chat:unreadTotal:${userId}`) {
                readStoredTotal();
            }
        };

        const handleChatMessage = (payload: { from: string }) => {
            if (pathname === "/chat" || payload.from === userId) return;
            setChatUnreadTotal((prev) => {
                const next = prev + 1;
                window.localStorage.setItem(`chat:unreadTotal:${userId}`, String(next));
                return next;
            });
        };

        window.addEventListener("chat-unread-updated", handleUnreadUpdated as EventListener);
        window.addEventListener("storage", handleStorage);
        socket.on("chatMessage", handleChatMessage);

        return () => {
            window.removeEventListener("chat-unread-updated", handleUnreadUpdated as EventListener);
            window.removeEventListener("storage", handleStorage);
            socket.off("chatMessage", handleChatMessage);
        };
    }, [session?.user?.id, pathname]);

    // Don't show navbar on auth pages
    if (pathname === "/login" || pathname === "/register") return null;

    return (
        <nav className="navbar">
            <Link href="/orders" className="navbar-brand">
                🛍️ ShopNext
            </Link>
            {session && (
                <>
                    <Link href="/orders" className={`navbar-link${pathname === "/orders" ? " active" : ""}`}>
                        Orders
                    </Link>
                    <Link href="/orders/create" className={`navbar-link${pathname === "/orders/create" ? " active" : ""}`}>
                        + New Order
                    </Link>
                    <Link href="/chat" className={`navbar-link${pathname === "/chat" ? " active" : ""}`}>
                        <span className="navbar-link-content">
                            <span>💬 Chat</span>
                            {chatUnreadTotal > 0 ? <span className="navbar-chat-badge">{chatUnreadTotal}</span> : null}
                        </span>
                    </Link>
                </>
            )}
            {session ? (
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginLeft: "0.5rem" }}>
                    <span className="navbar-user">
                        👤 {displayName}
                    </span>
                    <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => signOut({ callbackUrl: "http://localhost:3001/login" })}
                    >
                        Sign out
                    </button>
                </div>
            ) : (
                <div style={{ display: "flex", gap: "0.5rem", marginLeft: "0.5rem" }}>
                    <Link href="/login" className="btn btn-outline btn-sm">Login</Link>
                    <Link href="/register" className="btn btn-sm">Register</Link>
                </div>
            )}
        </nav>
    );
}
