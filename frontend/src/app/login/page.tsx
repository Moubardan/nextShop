"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        const res = await signIn("credentials", {
            email,
            password,
            redirect: false,
        });
        setLoading(false);
        if (res?.ok) {
            router.push("/orders");
        } else {
            setError("Invalid email or password");
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card">
                <div className="auth-logo">
                    <span className="auth-logo-text">🛍️ ShopNext</span>
                </div>
                <h2 style={{ marginBottom: "0.25rem", fontSize: "1.3rem" }}>Welcome back</h2>
                <p style={{ color: "var(--text-muted)", fontSize: "0.875rem", marginBottom: "1.75rem" }}>
                    Sign in to your account
                </p>
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label htmlFor="email">Email</label>
                        <input
                            id="email"
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            required
                            autoFocus
                        />
                    </div>
                    <div className="form-group">
                        <label htmlFor="password">Password</label>
                        <input
                            id="password"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            required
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
                    <button type="submit" className="btn" style={{ width: "100%", marginTop: "0.5rem" }} disabled={loading}>
                        {loading ? "Signing in..." : "Sign in"}
                    </button>
                </form>
                <p style={{ textAlign: "center", marginTop: "1.5rem", fontSize: "0.875rem", color: "var(--text-muted)" }}>
                    Don&apos;t have an account?{" "}
                    <Link href="/register" style={{ color: "var(--primary)", fontWeight: 600 }}>Create one</Link>
                </p>
            </div>
        </div>
    );
}
