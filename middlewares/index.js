/**
 * Middleware utama
 * 
 * File ini memanggil semua middleware lain seperti autentikasi, logger, dsb.
 */

const logger = require('../services/logger');
const auth = require('./auth');

/**
 * Terapkan semua middleware ke bot
 */
function apply(bot) {
  // Middleware 1: Logging semua pesan
  bot.on('message', (msg) => {
    const user = `${msg.from.username || msg.from.first_name} (${msg.from.id})`;
    logger.info(`💬 Pesan dari ${user}: ${msg.text || '[non-text message]'}`);
  });

  // Middleware 2: Logging callback_query
  bot.on('callback_query', (query) => {
    const user = `${query.from.username || query.from.first_name} (${query.from.id})`;
    logger.info(`🔘 Callback dari ${user}: ${query.data}`);
  });

  // Middleware 3: Terapkan autentikasi (admin/user)
  auth.apply(bot);
}

module.exports = { apply };
