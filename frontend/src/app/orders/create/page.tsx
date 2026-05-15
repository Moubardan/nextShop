"use client";
import React, { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function CreateOrderPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [form, setForm] = useState({ id: "", amount: 0 });
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!session?.user?.id) {
            setError("You must be logged in to create an order.");
            return;
        }
        setLoading(true);
        setError("");
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    ...form,
                    amount: Number(form.amount),
                    userId: session.user.id,
                }),
            });
            if (res.ok) {
                router.push("/orders");
            } else {
                const data = await res.json();
                setError(data.message || "Failed to create order");
            }
        } catch {
            setError("Failed to create order");
        } finally {
            setLoading(false);
        }
    };

    if (status === "loading") {
        return <div className="page-wrapper" style={{ color: "var(--text-muted)" }}>Loading...</div>;
    }
    if (!session?.user?.id) {
        return <div className="page-wrapper" style={{ color: "#b91c1c" }}>You must be logged in to create an order.</div>;
    }

    return (
        <div className="page-wrapper">
            <div style={{ maxWidth: "480px", margin: "0 auto" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.5rem" }}>
                    <a href="/orders" style={{ color: "var(--text-muted)", fontSize: "0.9rem", textDecoration: "none" }}>← Orders</a>
                    <span style={{ color: "var(--text-muted)" }}>/</span>
                    <h1 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 700 }}>New Order</h1>
                </div>
                <div className="card">
                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label htmlFor="id">Order ID</label>
                            <input
                                type="text"
                                id="id"
                                name="id"
                                placeholder="e.g. order-2025-001"
                                value={form.id}
                                onChange={handleChange}
                                required
                                autoFocus
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="amount">Amount ($)</label>
                            <input
                                type="number"
                                id="amount"
                                name="amount"
                                placeholder="0.00"
                                value={form.amount}
                                onChange={handleChange}
                                required
                                min={0}
                                step="0.01"
                            />
                        </div>
                        {error && (
                            <div style={{
                                background: "#fee2e2", color: "#b91c1c", borderRadius: "0.5rem",
                                padding: "0.6rem 0.9rem", fontSize: "0.875rem", marginBottom: "1rem"
                            }}>
                                {error}
                            </div>
                        )}
                        <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
                            <button className="btn" type="submit" disabled={loading} style={{ flex: 1 }}>
                                {loading ? "Creating..." : "Create Order"}
                            </button>
                            <a href="/orders" className="btn btn-ghost" style={{ textDecoration: "none" }}>Cancel</a>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
