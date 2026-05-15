
"use client";


import { useOrderNotifications } from '../hooks/useOrderNotifications';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';

export default function NotificationsPanel() {
    const { data: session } = useSession();
    const userId = session?.user?.id || '';

    useOrderNotifications(userId, (payload) => {
        toast.success(
            <div>
                <div className="font-semibold mb-1">{payload.message}</div>
                <div className="text-xs text-green-700">Order ID: {payload.orderId}</div>
            </div>,
            { duration: 4000 }
        );
    });

    return null;
}
