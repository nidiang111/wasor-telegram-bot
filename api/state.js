const { json, parseBody, requireAuth, readState, writeState } = require('./_lib');

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    try {
      const state = await readState();
      json(res, 200, { state });
    } catch (error) {
      console.error(error);
      json(res, 500, { error: error.message || 'Tidak dapat membaca database.' });
    }
    return;
  }

  if (req.method === 'POST') {
    if (!requireAuth(req, res)) return;
    try {
      const body = parseBody(req);
      if (!Array.isArray(body.topics) || !Array.isArray(body.tasks) ||
          !Array.isArray(body.logs) || !Array.isArray(body.refs)) {
        json(res, 400, { error: 'Struktur data tracker tidak valid.' });
        return;
      }
      if (JSON.stringify(body).length > 900000) {
        json(res, 413, { error: 'Data tracker terlalu besar.' });
        return;
      }
      const previous = await readState();
      const next = {
        topics: body.topics,
        tasks: body.tasks,
        logs: body.logs,
        refs: body.refs,
        telegram: previous.telegram || {}
      };
      await writeState(next);
      json(res, 200, { ok: true, updated_at: new Date().toISOString() });
    } catch (error) {
      console.error(error);
      json(res, 500, { error: error.message || 'Tidak dapat menyimpan data.' });
    }
    return;
  }

  res.setHeader('Allow', 'GET, POST');
  json(res, 405, { error: 'Method tidak diizinkan.' });
};
