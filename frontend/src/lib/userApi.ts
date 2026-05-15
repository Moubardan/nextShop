const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Fetch user name by ID from backend
export async function getUserNameById(userId: string): Promise<string | null> {
  if (!UUID_PATTERN.test(userId)) {
    return null;
  }

  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users/${userId}`);
    if (!res.ok) return null;
    const user = await res.json();
    return user.name || null;
  } catch {
    return null;
  }
}
