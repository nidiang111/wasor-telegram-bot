const crypto = require('crypto');

const DEFAULT_TOPICS = [
  'SITB',
  'SPM',
  'PKP',
  'MONEV TBC',
  'ASET, LOGISTIK OAT DAN NON OAT',
  'PERENCANAAN',
  'PERMINTAAN DATA',
  'TRACING TBC INTEGRASI CKG',
  'INSENTIF SWAKELOLA PROVINSI',
  'KLAIM SPESIMEN TCM'
];

function defaultState() {
  return {
    topics: DEFAULT_TOPICS.map((name, i) => ({
      id: `topik-${i + 1}`,
      name,
      tg: '',
      doc: '',
      sheet: ''
    })),
    tasks: [],
    logs: [],
    refs: [],
    telegram: {}
  };
}

function json(res, status, payload) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (_) { return {}; }
  }
  return {};
}

function safeEqual(a, b) {
  const aa = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}

function cookieValue(req, name) {
  const raw = req.headers.cookie || '';
  const item = raw.split(';').map(x => x.trim()).find(x => x.startsWith(name + '='));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : '';
}

function makeSession() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error('SESSION_SECRET belum diatur.');
  const payload = `${Date.now()}.${crypto.randomBytes(18).toString('hex')}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function validSession(req) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return false;
  const value = cookieValue(req, 'tracker_session');
  const cut = value.lastIndexOf('.');
  if (cut < 1) return false;
  const payload = value.slice(0, cut);
  const signature = value.slice(cut + 1);
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!safeEqual(signature, expected)) return false;
  const timestamp = Number(payload.split('.')[0]);
  return Number.isFinite(timestamp) && Date.now() - timestamp < 12 * 60 * 60 * 1000;
}

function requireAuth(req, res) {
  if (validSession(req)) return true;
  json(res, 401, { error: 'Sesi tidak berlaku. Silakan masuk kembali.' });
  return false;
}

function supabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diatur.');
  return { url, key };
}

async function sb(path, options = {}) {
  const { url, key } = supabaseConfig();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Supabase ${response.status}: ${body.slice(0, 500)}`);
  return body ? JSON.parse(body) : null;
}

async function readState() {
  const rows = await sb('tracker_state?id=eq.main&select=data&limit=1');
  if (rows && rows[0] && rows[0].data) return rows[0].data;
  const initial = defaultState();
  await writeState(initial);
  return initial;
}

async function writeState(state) {
  await sb('tracker_state?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ id: 'main', data: state, updated_at: new Date().toISOString() }])
  });
}

async function isUpdateProcessed(updateId) {
  const rows = await sb(`telegram_updates?update_id=eq.${encodeURIComponent(String(updateId))}&select=update_id&limit=1`);
  return !!(rows && rows.length);
}

async function markUpdateProcessed(updateId) {
  await sb('telegram_updates?on_conflict=update_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify([{ update_id: updateId }])
  });
}

async function telegramCall(method, payload) {
  const token = process.env.BOT_TOKEN;
  if (!token) throw new Error('BOT_TOKEN belum diatur di Vercel.');
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.description || `Telegram API ${response.status}`);
  return data.result;
}

async function telegramReply(chatId, text, replyToMessageId) {
  try {
    await telegramCall('sendMessage', {
      chat_id: chatId,
      text,
      ...(replyToMessageId ? { reply_to_message_id: replyToMessageId, allow_sending_without_reply: true } : {})
    });
  } catch (error) {
    console.error('Telegram reply error:', error.message);
  }
}

function normalizeTopic(value) {
  return String(value || '').trim().toLocaleLowerCase('id-ID').replace(/\s+/g, ' ');
}

function parseDate(value) {
  const v = String(value || '').trim();
  let year, month, day;
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) [, year, month, day] = m;
  else {
    m = v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (!m) return null;
    [, day, month, year] = m;
  }
  const y = Number(year), mo = Number(month), d = Number(day);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parseTaskMessage(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const fields = { tanggal: '', uraian: [], topik: '' };
  let active = '';
  for (const raw of lines) {
    const line = raw.trim();
    let m;
    if ((m = line.match(/^tanggal\s*:\s*(.*)$/i))) {
      fields.tanggal = m[1].trim(); active = 'tanggal'; continue;
    }
    if ((m = line.match(/^(uraian|uraian tugas)\s*:\s*(.*)$/i))) {
      fields.uraian.push(m[2].trim()); active = 'uraian'; continue;
    }
    if ((m = line.match(/^topik\s*:\s*(.*)$/i))) {
      fields.topik = m[1].trim(); active = 'topik'; continue;
    }
    if (line && active === 'uraian') fields.uraian.push(line);
  }
  const due = parseDate(fields.tanggal);
  const title = fields.uraian.join('\n').trim();
  const topic = fields.topik.trim();
  if (!due || !title || !topic) {
    return {
      error: 'Format belum lengkap. Gunakan tiga kolom berikut:\nTanggal: 20/12/2026\nUraian: Rekap laporan SITB\nTopik: SITB'
    };
  }
  return { due, title, topic };
}

function makeId() {
  return crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
}

module.exports = {
  DEFAULT_TOPICS, defaultState, json, parseBody, safeEqual, makeSession,
  requireAuth, readState, writeState, isUpdateProcessed, markUpdateProcessed,
  telegramCall, telegramReply, normalizeTopic, parseTaskMessage, makeId
};
