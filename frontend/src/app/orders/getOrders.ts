import { getServerSession } from "next-auth";
import { authOptions } from "../api/auth/[...nextauth]/route";

export async function getOrders() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return [];

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders`, {
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
    },
    cache: "no-store",
  });
  if (!res.ok) return [];
  return res.json();
}
