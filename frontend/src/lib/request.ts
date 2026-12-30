export async function request<T>(
  url: string,
  options: RequestInit,
): Promise<T> {
  const response = await fetch(url, { ...options, cache: "no-store" });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(
      typeof payload?.detail === "string"
        ? payload.detail
        : (payload?.detail?.[0]?.msg ?? "Could not load your data. Try again."),
    );
  }
  return response.json();
}
