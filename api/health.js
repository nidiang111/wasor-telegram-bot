const { json } = require('./_lib');
module.exports = async function handler(req, res) {
  return json(res, 200, { ok: true, service: 'wasor-tbc-tracker', time: new Date().toISOString() });
};
