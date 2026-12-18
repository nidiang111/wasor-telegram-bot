const { json, requireAuth, telegramCall } = require('./_lib');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Method tidak diizinkan.' });
  }
  if (!requireAuth(req, res)) return;

  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!process.env.BOT_TOKEN || !secret) {
    return json(res, 500, { error: 'BOT_TOKEN dan TELEGRAM_WEBHOOK_SECRET harus diatur di Vercel.' });
  }

  const configuredUrl = process.env.WEBHOOK_URL;
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    req.headers['x-forwarded-host'] || req.headers.host;
  const webhookUrl = configuredUrl || (host ? `https://${host}/api/webhook` : '');

  if (!webhookUrl || !/^https:\/\//i.test(webhookUrl)) {
    return json(res, 500, { error: 'WEBHOOK_URL tidak valid. Gunakan URL HTTPS domain Vercel.' });
  }

  try {
    const result = await telegramCall('setWebhook', {
      url: webhookUrl,
      secret_token: secret,
      allowed_updates: ['message'],
      drop_pending_updates: false
    });
    return json(res, 200, { ok: true, url: webhookUrl, telegram: result });
  } catch (error) {
    console.error(error);
    return json(res, 502, { error: error.message || 'Telegram gagal mengaktifkan webhook.' });
  }
};
