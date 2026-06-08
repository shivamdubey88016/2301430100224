export const login = async (userId, email) => {
  const res = await fetch("/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, email })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "Login failed");
  }
  return data;
};
