const { json, parseBody, safeEqual, makeSession } = require('./_lib');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Method tidak diizinkan.' });
  }
  const configured = process.env.APP_PASSWORD;
  if (!configured || !process.env.SESSION_SECRET) {
    return json(res, 500, { error: 'APP_PASSWORD atau SESSION_SECRET belum diatur di Vercel.' });
  }
  const body = parseBody(req);
  if (!safeEqual(body.password, configured)) {
    return json(res, 401, { error: 'Password tidak sesuai.' });
  }
  const session = makeSession();
  res.setHeader('Set-Cookie', `tracker_session=${encodeURIComponent(session)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`);
  return json(res, 200, { ok: true });
};
