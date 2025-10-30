/**
 * Middleware autentikasi
 * 
 * Digunakan untuk memastikan hanya admin yang bisa mengakses perintah tertentu.
 */

const logger = require('../services/logger');

/**
 * Terapkan middleware autentikasi
 */
function apply(bot) {
  // Contoh: proteksi perintah admin
  bot.on('message', async (msg) => {
    const text = msg.text?.trim();
    const adminIds = process.env.ADMIN_IDS?.split(',') || [];

    // Jika bukan perintah (tidak diawali '/'), skip
    if (!text || !text.startsWith('/')) return;

    const command = text.split(' ')[0].substring(1);

    // Jika perintah termasuk admin-only
    const adminOnly = ['addcmd', 'delcmd', 'reload', 'adminpanel'];
    if (adminOnly.includes(command)) {
      if (!adminIds.includes(msg.from.id.toString())) {
        logger.warn(`🚫 User ${msg.from.id} mencoba akses perintah admin: ${command}`);
        return bot.sendMessage(
          msg.chat.id,
          '❌ Kamu tidak memiliki izin untuk menggunakan perintah ini.'
        );
      }
    }
  });
}

module.exports = { apply };
