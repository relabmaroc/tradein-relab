export function notifySlackMinimal(text: string) {
  try {
    if (process.env.NOTIFY_SLACK !== "1") {
      console.log('[Slack] Notifications désactivées (NOTIFY_SLACK !== "1")');
      return;
    }
    const url = process.env.SLACK_WEBHOOK_URL;
    if (!url) {
      console.log('[Slack] SLACK_WEBHOOK_URL non défini');
      return;
    }

    console.log('[Slack] Envoi de notification:', text.substring(0, 100) + '...');

    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 1500);

    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    })
    .then(response => {
      if (response.ok) {
        console.log('[Slack] ✓ Notification envoyée avec succès');
      } else {
        console.error('[Slack] ✗ Erreur HTTP:', response.status, response.statusText);
      }
    })
    .catch((error) => {
      if (error.name === 'AbortError') {
        console.error('[Slack] ✗ Timeout après 1.5s');
      } else {
        console.error('[Slack] ✗ Erreur réseau:', error.message);
      }
    })
    .finally(() => clearTimeout(t));
  } catch (error) {
    console.error('[Slack] ✗ Exception:', error instanceof Error ? error.message : 'Unknown error');
  }
}
