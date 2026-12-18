const TelegramBot = require('node-telegram-bot-api');

// Token bot Telegram Anda (dari BotFather)
const BOT_TOKEN = process.env.BOT_TOKEN;

// URL dashboard Anda
const DASHBOARD_URL = process.env.DASHBOARD_URL || 'https://wasor-tbc.vercel.app';

// Webhook URL (akan di-set saat deploy)
const WEBHOOK_URL = process.env.WEBHOOK_URL;

const bot = new TelegramBot(BOT_TOKEN, { webHook: { port: process.env.PORT || 3000 } });

// Set webhook
if (WEBHOOK_URL) {
  bot.setWebHook(`${WEBHOOK_URL}/bot${BOT_TOKEN}`);
}

// Handler untuk /start
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  const keyboard = {
    inline_keyboard: [
      [{ text: '📊 Buka Dashboard', url: DASHBOARD_URL }],
      [{ text: '📋 Panduan', callback_data: 'guide' }],
      [{ text: '⚙️ Setting', callback_data: 'settings' }]
    ]
  };

  bot.sendMessage(
    chatId,
    '👋 Selamat datang di Wasor TBC Bot!\n\nBot ini membantu Anda mengelola data TBC dengan mudah. Pilih menu di bawah:',
    { reply_markup: keyboard }
  );
});

// Handler untuk inline buttons
bot.on('callback_query', (query) => {
  const chatId = query.message.chat.id;
  const data = query.data;

  if (data === 'guide') {
    bot.sendMessage(
      chatId,
      `📋 *Panduan Wasor TBC Bot*\n\n` +
      `1. Buka Dashboard → Klik "Buka Dashboard"\n` +
      `2. Input Data → Masukkan data pasien/laboratorium\n` +
      `3. Lihat Laporan → Dashboard otomatis update\n\n` +
      `Hubungi admin untuk bantuan lebih lanjut.`,
      { parse_mode: 'Markdown' }
    );
  } else if (data === 'settings') {
    bot.sendMessage(chatId, '⚙️ Setting akan tersedia segera!');
  }

  // Hapus loading indicator
  bot.answerCallbackQuery(query.id);
});

// Handler untuk pesan teks
bot.on('message', (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;

  if (text && !text.startsWith('/')) {
    bot.sendMessage(
      chatId,
      `Pesan Anda: "${text}"\n\nUntuk melihat menu, ketik /start`
    );
  }
});

// Error handler
bot.on('polling_error', (error) => {
  console.log(error.code);
});

console.log('Bot is running...');
