const { json } = require('./_lib');

module.exports = async function handler(req, res) {
  res.setHeader('Set-Cookie', 'tracker_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0');
  return json(res, 200, { ok: true });
};
