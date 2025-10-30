/**
 * Penangan pesan umum
 * 
 * File ini menangani pesan teks, media, dan tipe lainnya
 * yang tidak termasuk dalam perintah atau callback
 */
const logger = require('../services/logger');
const db = require('../database').getInstance;
const { EMOJI } = require('../config/constants');
const config = require('../config/config');

/**
 * Mendaftarkan handler pesan ke bot
 * @param {Object} bot - Instance bot Telegram
 */
function register(bot) {
  try {
    // Handle text messages (non-commands)
    bot.on('message', async (msg) => {
      // Skip jika ini adalah perintah atau pesan tanpa teks
      if (msg.entities && msg.entities.some(e => e.type === 'bot_command') || !msg.text) {
        return;
      }
      
      logger.user(`Pesan dari @${msg.from.username || msg.from.id}: ${msg.text.substring(0, 30)}${msg.text.length > 30 ? '...' : ''}`);
      
      try {
        // Update last activity user
        const database = db();
        if (database) {
          await database.none(`
            INSERT INTO users(telegram_id, username, first_name, last_name, is_admin)
            VALUES($1, $2, $3, $4, $5)
            ON CONFLICT (telegram_id) 
            DO UPDATE SET 
              username = $2,
              first_name = $3,
              last_name = $4,
              last_activity = CURRENT_TIMESTAMP
          `, [
            msg.from.id,
            msg.from.username || null,
            msg.from.first_name || null,
            msg.from.last_name || null,
            config.bot.adminIds.includes(msg.from.id)
          ]);
        }
      } catch (dbError) {
        logger.error(`${EMOJI.ERROR} Gagal update data user: ${dbError.message}`);
      }
    });

    // Handle file and document messages
    bot.on('document', async (msg) => {
      if (!msg.document) return;
      
      const isAdmin = config.bot.adminIds.includes(msg.from.id);
      logger.user(`${isAdmin ? EMOJI.ADMIN : EMOJI.USER} File diterima dari ${msg.from.username || msg.from.id}: ${msg.document.file_name}`);
      
      // Jika file JavaScript dan dari admin, kemungkinan untuk fitur baru
      if (isAdmin && msg.document.file_name.endsWith('.js')) {
        // Arahkan ke handler admin jika ada
        await handleAdminFileUpload(bot, msg);
      }
    });
    
    // Handle photos
    bot.on('photo', (msg) => {
      logger.user(`${EMOJI.USER} Foto diterima dari ${msg.from.username || msg.from.id}`);
    });
    
    // Handle stickers
    bot.on('sticker', (msg) => {
      logger.user(`${EMOJI.USER} Stiker diterima dari ${msg.from.username || msg.from.id}`);
    });
    
    logger.info(`${EMOJI.SUCCESS} Handler pesan berhasil didaftarkan`);
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal mendaftarkan handler pesan: ${error.message}`);
    throw error;
  }
}

/**
 * Menangani upload file oleh admin untuk fitur baru
 * @param {Object} bot - Instance bot Telegram
 * @param {Object} msg - Pesan dengan file
 */
async function handleAdminFileUpload(bot, msg) {
  try {
    // Hanya admin yang bisa melakukan ini
    if (!config.bot.adminIds.includes(msg.from.id)) {
      return;
    }
    
    // Jika file berupa JavaScript, tanyakan apakah ini untuk menambah fitur
    if (msg.document.file_name.endsWith('.js')) {
      await bot.sendMessage(msg.chat.id, 
        `📦 *File JavaScript Terdeteksi*\n\nApakah ini fitur baru yang ingin ditambahkan?\nJika ya, silakan pilih jenis fitur:`,
        {
          parse_mode: 'Markdown',
          reply_to_message_id: msg.message_id,
          reply_markup: {
            inline_keyboard: [
              [
                { text: '🔷 Command', callback_data: `add_feature:command:${msg.document.file_id}` },
                { text: '🔶 Callback', callback_data: `add_feature:callback:${msg.document.file_id}` }
              ],
              [
                { text: '🔧 Service', callback_data: `add_feature:service:${msg.document.file_id}` },
                { text: '🛠️ Utility', callback_data: `add_feature:utility:${msg.document.file_id}` }
              ],
              [
                { text: '❌ Batal', callback_data: 'cancel' }
              ]
            ]
          }
        }
      );
    }
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menangani file admin: ${error.message}`);
    await bot.sendMessage(msg.chat.id, `❌ Terjadi kesalahan saat memproses file.\n\n_${error.message}_`, {
      parse_mode: 'Markdown',
      reply_to_message_id: msg.message_id
    });
  }
}

module.exports = {
  register
};
