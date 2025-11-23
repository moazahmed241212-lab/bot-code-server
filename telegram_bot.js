const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const token = process.env.BOT_TOKEN || process.argv[2];
if (!token) {
  console.error('Missing BOT_TOKEN in .env or as argument.');
  process.exit(1);
}

const bot = new TelegramBot(token, { polling: true });
const ROOT = path.resolve(__dirname);

bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, 'بوت جاهز. استخدم /fetch <url?> أو /help للمزيد.');
});

bot.onText(/\/fetch(?:\s+(.+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const provided = match && match[1] ? match[1].trim() : null;
  const url = provided || process.env.port;
  if (!url) {
    bot.sendMessage(chatId, 'لم يتم العثور على رابط. استخدم /fetch <url> أو عيّن `port` في `.env`.');
    return;
  }
  try {
    const res = await axios.get(url, { responseType: 'text', timeout: 15000 });
    let text = typeof res.data === 'string' ? res.data : JSON.stringify(res.data, null, 2);
    if (text.length > 3900) text = text.slice(0, 3900) + '\n\n...[truncated]';
    await bot.sendMessage(chatId, `الرد من ${url}:\n\n` + text);
  } catch (err) {
    await bot.sendMessage(chatId, 'خطأ أثناء جلب الرابط: ' + (err.message || String(err)));
  }
});

bot.onText(/\/help/, (msg) => {
  const chatId = msg.chat.id;
  const help = ['/start — تشغيل البوت', '/fetch <url?> — جلب محتوى صفحة (يركز على النص، لا ينفذ أي كود)', '/help — عرض الأوامر'];
  bot.sendMessage(chatId, help.join('\n'));
});

// List files in workspace root or in a subpath: /ls [subpath]
bot.onText(/\/ls(?:\s+(.+))?/, (msg, match) => {
  const chatId = msg.chat.id;
  const sub = match && match[1] ? match[1].trim() : '.';
  if (sub.includes('..')) {
    bot.sendMessage(chatId, 'غير مسموح بالوصول للآب-أدر (..)');
    return;
  }
  const dir = path.resolve(ROOT, sub);
  fs.stat(dir, (err, st) => {
    if (err) return bot.sendMessage(chatId, 'خطأ: ' + err.message);
    if (!st.isDirectory()) return bot.sendMessage(chatId, 'المسار ليس مجلداً.');
    fs.readdir(dir, { withFileTypes: true }, (err, items) => {
      if (err) return bot.sendMessage(chatId, 'خطأ: ' + err.message);
      const list = items.map(it => (it.isDirectory() ? '📁 ' : '📄 ') + it.name).join('\n');
      const text = `محتوى ${path.relative(ROOT, dir) || '.'}:\n\n` + (list || '(فارغ)');
      bot.sendMessage(chatId, text.length > 3900 ? text.slice(0, 3900) + '\n\n...[truncated]' : text);
    });
  });
});

// Send a file as document: /send <filename>
bot.onText(/\/send\s+(.+)/, (msg, match) => {
  const chatId = msg.chat.id;
  const name = match && match[1] ? match[1].trim() : null;
  if (!name) return bot.sendMessage(chatId, 'استخدم: /send <filename>');
  if (name.includes('..')) return bot.sendMessage(chatId, 'غير مسموح بالوصول للآب-أدر (..)');
  const full = path.resolve(ROOT, name);
  if (!full.startsWith(ROOT)) return bot.sendMessage(chatId, 'المسار خارج مجلد المشروع غير مسموح.');
  fs.stat(full, (err, st) => {
    if (err) return bot.sendMessage(chatId, 'خطأ: ' + err.message);
    if (st.isDirectory()) return bot.sendMessage(chatId, 'المسار مجلد، استخدم /ls لعرض المحتوى.');
    try {
      const stream = fs.createReadStream(full);
      bot.sendDocument(chatId, stream, {}, { filename: path.basename(full) }).catch(async (e) => {
        // If sending as document fails (e.g., too large), send truncated text preview
        try {
          const txt = fs.readFileSync(full, 'utf8');
          const preview = txt.length > 3900 ? txt.slice(0, 3900) + '\n\n...[truncated]' : txt;
          await bot.sendMessage(chatId, `معاينة ${name}:\n\n` + preview);
        } catch (e2) {
          await bot.sendMessage(chatId, 'فشل إرسال الملف ولم أتمكن من قراءة معاينة.');
        }
      });
    } catch (e) {
      bot.sendMessage(chatId, 'خطأ أثناء فتح الملف: ' + e.message);
    }
  });
});

// Show file contents as text (truncated): /cat <filename>
bot.onText(/\/cat\s+(.+)/, (msg, match) => {
  const chatId = msg.chat.id;
  const name = match && match[1] ? match[1].trim() : null;
  if (!name) return bot.sendMessage(chatId, 'استخدم: /cat <filename>');
  if (name.includes('..')) return bot.sendMessage(chatId, 'غير مسموح بالوصول للآب-أدر (..)');
  const full = path.resolve(ROOT, name);
  if (!full.startsWith(ROOT)) return bot.sendMessage(chatId, 'المسار خارج مجلد المشروع غير مسموح.');
  fs.readFile(full, 'utf8', (err, data) => {
    if (err) return bot.sendMessage(chatId, 'خطأ: ' + err.message);
    const text = data.length > 3900 ? data.slice(0, 3900) + '\n\n...[truncated]' : data;
    bot.sendMessage(chatId, 'معاينة ' + name + ':\n\n' + text);
  });
});

bot.on('polling_error', (err) => {
  console.error('Polling error', err);
});

console.log('Telegram bot started.');
