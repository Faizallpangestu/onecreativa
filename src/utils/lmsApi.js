export async function lmsFetch(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const sessionResponse = await fetch("/api/session.php", { credentials: "include" });
    const session = await sessionResponse.json();
    if (!sessionResponse.ok || session.status !== "success" || !session.csrf_token) {
      throw new Error(session.message || "Sesi Anda berakhir. Silakan login kembali.");
    }
    headers.set("X-CSRF-Token", session.csrf_token);
  }
  return fetch(url, { ...options, method, headers, credentials: "include" });
}
