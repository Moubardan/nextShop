"use client";
import { SessionProvider } from "next-auth/react";
import NotificationsPanel from "../components/NotificationsPanel";

export default function Providers({ children }: { children: React.ReactNode }) {
    return (
        <SessionProvider>
            <NotificationsPanel />
            {children}
        </SessionProvider>
    );
}
