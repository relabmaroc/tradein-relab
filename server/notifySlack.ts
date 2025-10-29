export function notifySlackMinimal(text: string) {
  try {
    if (process.env.NOTIFY_SLACK !== "1") return;
    const url = process.env.SLACK_WEBHOOK_URL;
    if (!url) return;

    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 1500);

    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    })
    .catch(() => {})
    .finally(() => clearTimeout(t));
  } catch { /* no-op */ }
}
