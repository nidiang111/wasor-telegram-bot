const {
  json, parseBody, readState, writeState, isUpdateProcessed, markUpdateProcessed,
  telegramReply, normalizeTopic, parseTaskMessage, makeId, safeEqual
} = require('./_lib');

function command(text) {
  return String(text || '').trim().split(/\s+/, 1)[0].split('@')[0].toLowerCase();
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Method tidak diizinkan.' });
  }

  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET || '';
  const receivedSecret = req.headers['x-telegram-bot-api-secret-token'] || '';
  if (!expectedSecret || !safeEqual(receivedSecret, expectedSecret)) {
    return json(res, 401, { error: 'Webhook secret tidak valid.' });
  }

  const update = parseBody(req);
  if (!update || !update.update_id) return json(res, 200, { ok: true });

  try {
    if (await isUpdateProcessed(update.update_id)) {
      return json(res, 200, { ok: true, duplicate: true });
    }

    const message = update.message;
    if (!message || !message.text || !message.chat || !message.from) {
      await markUpdateProcessed(update.update_id);
      return json(res, 200, { ok: true, ignored: true });
    }

    const chat = message.chat;
    const senderId = String(message.from.id);
    const chatId = String(chat.id);
    const text = String(message.text).trim();

    if (!['group', 'supergroup'].includes(chat.type)) {
      await markUpdateProcessed(update.update_id);
      return json(res, 200, { ok: true, ignored: 'not_group' });
    }

    const state = await readState();
    state.telegram = state.telegram || {};
    const cmd = command(text);

    // First-time group binding: one-time secret from Vercel Environment Variables.
    if (!state.telegram.chat_id) {
      if (cmd === '/hubungkan') {
        const suppliedCode = text.split(/\s+/).slice(1).join(' ').trim();
        const bindCode = process.env.TELEGRAM_BIND_CODE || '';
        if (bindCode && safeEqual(suppliedCode, bindCode)) {
          state.telegram = {
            chat_id: chatId,
            user_id: senderId,
            connected_at: new Date().toISOString()
          };
          await writeState(state);
          await telegramReply(chat.id,
            'Grup berhasil dihubungkan dengan Tracker Wasor TBC.\\nKirim tugas dengan format:\\nTanggal: 20/12/2026\\nUraian: Rekap laporan SITB\\nTopik: SITB',
            message.message_id);
        } else {
          await telegramReply(chat.id, 'Kode penghubung tidak sesuai. Periksa TELEGRAM_BIND_CODE di Vercel.', message.message_id);
        }
      }
      await markUpdateProcessed(update.update_id);
      return json(res, 200, { ok: true, bound: !!state.telegram.chat_id });
    }

    // Only the bound private group and the account that performed binding are accepted.
    if (state.telegram.chat_id !== chatId || state.telegram.user_id !== senderId) {
      await markUpdateProcessed(update.update_id);
      return json(res, 200, { ok: true, ignored: 'not_authorized' });
    }

    if (cmd === '/topik') {
      const names = (state.topics || []).map(t => `• ${t.name}`).join('\n');
      await telegramReply(chat.id, names ? `Daftar topik:\\n${names}` : 'Belum ada topik.', message.message_id);
      await markUpdateProcessed(update.update_id);
      return json(res, 200, { ok: true });
    }

    if (cmd === '/topik_tambah' || cmd === '/topiktambah') {
      const name = text.replace(/^\/topik(?:_tambah|tambah)(?:@\S+)?\s*/i, '').trim();
      if (!name) {
        await telegramReply(chat.id, 'Format: /topik_tambah NAMA TOPIK', message.message_id);
      } else if ((state.topics || []).some(t => normalizeTopic(t.name) === normalizeTopic(name))) {
        await telegramReply(chat.id, `Topik "${name}" sudah tersedia.`, message.message_id);
      } else {
        state.topics.push({ id: makeId(), name, tg: '', doc: '', sheet: '' });
        state.topics.sort((a, b) => a.name.localeCompare(b.name, 'id'));
        await writeState(state);
        await telegramReply(chat.id, `Topik baru ditambahkan: ${name}`, message.message_id);
      }
      await markUpdateProcessed(update.update_id);
      return json(res, 200, { ok: true });
    }

    if (cmd.startsWith('/')) {
      await telegramReply(chat.id, 'Perintah tersedia:\\n/topik\\n/topik_tambah NAMA TOPIK\\nUntuk mencatat tugas, kirim Tanggal, Uraian, dan Topik.', message.message_id);
      await markUpdateProcessed(update.update_id);
      return json(res, 200, { ok: true });
    }

    const parsed = parseTaskMessage(text);
    if (parsed.error) {
      await telegramReply(chat.id, parsed.error, message.message_id);
      await markUpdateProcessed(update.update_id);
      return json(res, 200, { ok: true, invalid_format: true });
    }

    let topic = (state.topics || []).find(t => normalizeTopic(t.name) === normalizeTopic(parsed.topic));
    if (!topic) {
      topic = { id: makeId(), name: parsed.topic, tg: '', doc: '', sheet: '' };
      state.topics.push(topic);
      state.topics.sort((a, b) => a.name.localeCompare(b.name, 'id'));
    }

    state.tasks = Array.isArray(state.tasks) ? state.tasks : [];
    const messageKey = `${chatId}:${message.message_id}`;
    if (state.tasks.some(task => task.telegramMessageId === messageKey)) {
      await markUpdateProcessed(update.update_id);
      return json(res, 200, { ok: true, duplicate_message: true });
    }
    state.tasks.push({
      id: makeId(),
      title: parsed.title,
      topic: topic.id,
      due: parsed.due,
      prio: 'sedang',
      rep: 'none',
      note: '',
      done: false,
      createdAt: new Date().toISOString(),
      source: 'telegram',
      telegramMessageId: messageKey
    });

    await writeState(state);
    await telegramReply(chat.id,
      `Tugas berhasil ditambahkan.\\nTanggal: ${parsed.due}\\nUraian: ${parsed.title}\\nTopik: ${topic.name}`,
      message.message_id);
    await markUpdateProcessed(update.update_id);
    return json(res, 200, { ok: true });
  } catch (error) {
    console.error('Telegram webhook error:', error);
    return json(res, 500, { error: 'Webhook gagal memproses pesan.' });
  }
};
