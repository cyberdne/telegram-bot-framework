/**
 * Penanganan error global
 * 
 * File ini menyediakan fungsi-fungsi untuk menangani berbagai
 * jenis error di seluruh aplikasi
 */
const logger = require('../services/logger');
const { EMOJI } = require('../config/constants');

/**
 * Menangani error polling dari Telegram Bot API
 * @param {Error} error - Error yang terjadi
 */
function handlePollingError(error) {
  // ETELEGRAM errors biasanya bukan masalah serius
  if (error.code === 'ETELEGRAM') {
    logger.warn(`${EMOJI.WARN} Telegram API error: ${error.message}`);
    return;
  }
  
  // Error koneksi - coba lagi
  if (error.code === 'ECONNRESET' || error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
    logger.warn(`${EMOJI.WARN} Koneksi terputus: ${error.message}. Mencoba lagi...`);
    return;
  }
  
  // Error lainnya
  logger.error(`${EMOJI.ERROR} Polling error: ${error.message}`);
  logger.error(`${EMOJI.ERROR} Stack: ${error.stack}`);
}

/**
 * Menangani unhandled promise rejection
 * @param {Error} reason - Alasan rejection
 * @param {Promise} promise - Promise yang rejected
 */
function handleUnhandledRejection(reason, promise) {
  logger.error(`${EMOJI.ERROR} Unhandled Promise Rejection: ${reason}`);
  logger.screenshot('Promise Details:', promise);
  
  // Mencegah crash aplikasi, tapi tetap log error
  if (reason && reason.stack) {
    logger.error(`${EMOJI.ERROR} Stack: ${reason.stack}`);
  }
}

/**
 * Menangani uncaught exception
 * @param {Error} error - Error yang tidak tertangkap
 */
function handleUncaughtException(error) {
  logger.error(`${EMOJI.ERROR} Uncaught Exception: ${error.message}`);
  
  if (error.stack) {
    logger.error(`${EMOJI.ERROR} Stack: ${error.stack}`);
  }
  
  // Dalam mode production, mungkin kita ingin restart aplikasi
  if (process.env.NODE_ENV === 'production') {
    logger.error(`${EMOJI.ERROR} Aplikasi akan restart dalam 5 detik...`);
    
    setTimeout(() => {
      logger.error(`${EMOJI.ERROR} Menutup aplikasi karena uncaught exception`);
      process.exit(1);
    }, 5000);
  }
}

/**
 * Menangani error pada eksekusi perintah
 * @param {Error} error - Error yang terjadi
 * @param {Object} bot - Instance bot Telegram
 * @param {Object} msg - Pesan yang memicu error
 * @param {string} commandName - Nama perintah yang error
 */
async function handleCommandError(error, bot, msg, commandName) {
  logger.error(`${EMOJI.ERROR} Error pada perintah ${commandName}: ${error.message}`);
  
  if (error.stack) {
    logger.error(`${EMOJI.ERROR} Stack: ${error.stack}`);
  }
  
  try {
    await bot.sendMessage(msg.chat.id, 
      `❌ Terjadi kesalahan saat menjalankan perintah /${commandName}.\n\n_${error.message}_`, 
      {
        parse_mode: 'Markdown',
        reply_to_message_id: msg.message_id
      }
    );
  } catch (sendError) {
    logger.error(`${EMOJI.ERROR} Gagal mengirim pesan error: ${sendError.message}`);
  }
}

/**
 * Menangani error pada callback handler
 * @param {Error} error - Error yang terjadi
 * @param {Object} bot - Instance bot Telegram
 * @param {Object} query - Callback query yang memicu error
 */
async function handleCallbackError(error, bot, query) {
  logger.error(`${EMOJI.ERROR} Error pada callback ${query.data}: ${error.message}`);
  
  if (error.stack) {
    logger.error(`${EMOJI.ERROR} Stack: ${error.stack}`);
  }
  
  try {
    await bot.answerCallbackQuery(query.id, {
      text: `❌ Terjadi kesalahan: ${error.message.substring(0, 190)}`,
      show_alert: true
    });
  } catch (answerError) {
    logger.error(`${EMOJI.ERROR} Gagal mengirim callback answer: ${answerError.message}`);
  }
}

/**
 * Menangani error pada database
 * @param {Error} error - Error yang terjadi
 * @param {string} operation - Operasi database yang sedang dilakukan
 */
function handleDatabaseError(error, operation) {
  logger.error(`${EMOJI.ERROR} Database error pada operasi "${operation}": ${error.message}`);
  
  if (error.stack) {
    logger.error(`${EMOJI.ERROR} Stack: ${error.stack}`);
  }
  
  // Catat detail tambahan jika ada
  if (error.query) {
    logger.error(`${EMOJI.ERROR} Query: ${error.query}`);
  }
}

module.exports = {
  handlePollingError,
  handleUnhandledRejection,
  handleUncaughtException,
  handleCommandError,
  handleCallbackError,
  handleDatabaseError
};
