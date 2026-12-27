export function backendUrl(path: string) {
  return (process.env.FOUNDER_API_URL || "http://127.0.0.1:4000/api/v1").replace(/\/$/, "") + path;
}
