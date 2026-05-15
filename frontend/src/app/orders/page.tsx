
"use client";
import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { io, Socket } from "socket.io-client";
import { useSession } from "next-auth/react";
import ConnectedUsersPanel from "../ConnectedUsersPanel";
import { useChatInvitations } from "../../hooks/useChatInvitations";
import { toast } from "sonner";
import { getUserNameById } from "../../lib/userApi";

export default function OrdersPage() {
    const { data: session } = useSession();
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const socketRef = useRef<Socket | null>(null);

    // Fetch orders function
    const fetchOrders = async () => {
        setLoading(true);
        setError("");
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders`, {
                headers: {
                    Authorization: session?.user?.id ? `Bearer ${session.user.id}` : undefined,
                },
                credentials: "include",
            });
            const data = await res.json();
            setOrders(Array.isArray(data) ? data : []);
        } catch (err) {
            setError("Failed to fetch orders");
        } finally {
            setLoading(false);
        }
    };

    // Initial fetch and socket setup
    useEffect(() => {
        if (!session) return;
        fetchOrders();
        if (!socketRef.current) {
            socketRef.current = io('http://localhost:3000', { transports: ['websocket'] });
        }
        const socket = socketRef.current;
        const handleOrderUpdated = () => {
            fetchOrders();
        };
        socket.on('orderUpdated', handleOrderUpdated);
        return () => {
            socket.off('orderUpdated', handleOrderUpdated);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [session]);

    const handleTogglePaid = async (order: any) => {
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/${order.id?.value ?? order.id}/pay`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: session?.user?.id ? `Bearer ${session.user.id}` : undefined,
                },
                credentials: "include",
                body: JSON.stringify({ paid: !order.paid }),
            });
            if (res.ok) {
                // Refresh orders
                const updated = orders.map((o) =>
                    (o.id?.value ?? o.id) === (order.id?.value ?? order.id)
                        ? { ...o, paid: !order.paid }
                        : o
                );
                setOrders(updated);
            } else {
                alert("Failed to update order status");
            }
        } catch {
            alert("Failed to update order status");
        }
    };

    const handleDeleteOrder = async (order: any) => {
        if (!window.confirm("Are you sure you want to delete this order?")) return;
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/${order.id?.value ?? order.id}`, {
                method: "DELETE",
                headers: {
                    Authorization: session?.user?.id ? `Bearer ${session.user.id}` : undefined,
                },
                credentials: "include",
            });
            if (res.ok) {
                setOrders(orders.filter((o) => (o.id?.value ?? o.id) !== (order.id?.value ?? order.id)));
            } else {
                alert("Failed to delete order");
            }
        } catch {
            alert("Failed to delete order");
        }
    };


    // Handle chat invitation
    const handleInvite = (targetUserId: string, socket: any) => {
        if (!socket) return;
        socket.emit("inviteToChat", targetUserId);
        toast.success("Chat invitation sent!");
    };

    // Listen for incoming chat invitations
    const userId = session?.user?.id;
    const { invitation, socket } = useChatInvitations(userId);

    const [invitationState, setInvitationState] = useState<{ from: string; fromName?: string } | null>(null);
    useEffect(() => {
        if (!invitation) { setInvitationState(null); return; }
        getUserNameById(invitation.from).then((name) => {
            setInvitationState({ from: invitation.from, fromName: name || invitation.from });
        });
    }, [invitation]);

    const router = useRouter();
    const handleAcceptInvite = () => {
        if (invitationState?.from) {
            // Notify inviter to open chat
            if (socket) {
                socket.emit("chatAccepted", { to: invitationState.from, from: session?.user?.id });
            }
            router.push(`/chat?dm=${invitationState.from}`);
        }
        setInvitationState(null);
    };
    // Listen for chatAccepted event to auto-redirect inviter
    useEffect(() => {
        if (!socket || !session?.user?.id) return;
        const handler = (payload: { from: string }) => {
            router.push(`/chat?dm=${payload.from}`);
        };
        socket.on("chatAccepted", handler);
        return () => {
            socket.off("chatAccepted", handler);
        };
    }, [socket, session?.user?.id, router]);
    const handleDeclineInvite = () => {
        // Optionally notify backend
        alert("Declined chat invitation");
        setInvitationState(null);
    };

    return (
        <div className="page-wrapper">
            <div style={{ display: "flex", gap: "2rem", alignItems: "flex-start" }}>
                {/* Main content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                    {invitationState && (
                        <div className="invite-banner">
                            <span>💬 Chat invitation from <b>{invitationState.fromName || invitationState.from}</b></span>
                            <span style={{ display: "flex", gap: "0.5rem" }}>
                                <button className="btn btn-sm" onClick={handleAcceptInvite}>Accept</button>
                                <button className="btn btn-ghost btn-sm" onClick={handleDeclineInvite}>Decline</button>
                            </span>
                        </div>
                    )}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem" }}>
                        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0 }}>My Orders</h1>
                        <a href="/orders/create" className="btn btn-sm">+ New Order</a>
                    </div>
                    {loading ? (
                        <div className="card" style={{ textAlign: "center", color: "var(--text-muted)", padding: "2rem" }}>Loading orders...</div>
                    ) : error ? (
                        <div className="card" style={{ color: "#b91c1c", padding: "2rem" }}>{error}</div>
                    ) : orders.length === 0 ? (
                        <div className="card" style={{ textAlign: "center", color: "var(--text-muted)", padding: "2.5rem" }}>
                            <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>🛒</div>
                            <p style={{ margin: 0 }}>No orders yet. <a href="/orders/create" style={{ color: "var(--primary)" }}>Create your first order</a></p>
                        </div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                            {orders.map((order: any) => (
                                <div key={order.id?.value ?? order.id} className="order-card">
                                    <div style={{ flex: 1 }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.4rem" }}>
                                            <span style={{ fontWeight: 600, fontFamily: "monospace", fontSize: "0.875rem", color: "var(--text-muted)" }}>
                                                #{(order.id?.value ?? order.id).slice(0, 8)}
                                            </span>
                                            <span className={`badge ${order.paid ? "badge-green" : "badge-red"}`}>
                                                {order.paid ? "Paid" : "Unpaid"}
                                            </span>
                                        </div>
                                        <div style={{ fontSize: "1.25rem", fontWeight: 700 }}>
                                            ${typeof order.amount === "number" ? order.amount.toFixed(2) : order.amount}
                                        </div>
                                    </div>
                                    <div style={{ display: "flex", gap: "0.5rem" }}>
                                        <button className="btn btn-outline btn-sm" onClick={() => handleTogglePaid(order)}>
                                            {order.paid ? "Mark Unpaid" : "Mark Paid"}
                                        </button>
                                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteOrder(order)}>
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                {/* Sidebar */}
                <div style={{ width: "260px", flexShrink: 0 }}>
                    <ConnectedUsersPanel onInvite={handleInvite} />
                </div>
            </div>
        </div>
    );
}
