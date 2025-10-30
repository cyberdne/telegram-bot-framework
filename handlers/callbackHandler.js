/**
 * Penangan callback query dari inline keyboard
 * 
 * File ini mengelola semua callback query dan mengarahkan
 * ke handler yang sesuai
 */
const fs = require('fs-extra');
const path = require('path');
const logger = require('../services/logger');
const config = require('../config/config');
const { EMOJI } = require('../config/constants');

// Penyimpanan callback handlers
const callbackHandlers = new Map();

/**
 * Memuat callback handlers dari direktori
 * @param {string} directory - Direktori tempat callback handlers berada
 */
async function loadCallbackHandlers(directory) {
  try {
    if (!fs.existsSync(directory)) {
      await fs.ensureDir(directory);
      return;
    }

    const files = await fs.readdir(directory);
    
    for (const file of files) {
      const fullPath = path.join(directory, file);
      const stat = await fs.stat(fullPath);
      
      if (stat.isDirectory()) {
        // Jika ini direktori, muat handlers dari dalamnya
        await loadCallbackHandlers(fullPath);
      } else if (file.endsWith('.js')) {
        try {
          // Hapus cache module untuk memastikan perubahan terbaru dimuat
          delete require.cache[require.resolve(fullPath)];
          
          // Muat file handler
          const handler = require(fullPath);
          
          // Validasi apakah handler memiliki struktur yang benar
          if (handler.pattern && (typeof handler.pattern === 'string' || handler.pattern instanceof RegExp) && 
              typeof handler.handle === 'function') {
            
            const patternKey = typeof handler.pattern === 'string' ? handler.pattern : handler.pattern.toString();
            callbackHandlers.set(patternKey, handler);
            logger.callback(`Callback handler "${patternKey}" berhasil dimuat`);
          } else {
            logger.warn(`${EMOJI.WARN} File ${fullPath} bukan callback handler valid`);
          }
        } catch (error) {
          logger.error(`${EMOJI.ERROR} Gagal memuat callback handler dari ${fullPath}: ${error.message}`);
        }
      }
    }
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal memuat callback handlers dari direktori ${directory}: ${error.message}`);
  }
}

/**
 * Mendaftarkan handler callback ke bot
 * @param {Object} bot - Instance bot Telegram
 */
async function register(bot) {
  try {
    // Muat callback handlers dari direktori callbacks
    await loadCallbackHandlers(path.join(__dirname, '../callbacks'));
    
    // Daftarkan listener untuk callback query
    bot.on('callback_query', async (query) => {
      const data = query.data;
      logger.callback(`Callback query diterima: ${data}`);
      
      let handlerFound = false;
      
      // Cari handler yang cocok berdasarkan pola
      for (const [patternKey, handler] of callbackHandlers.entries()) {
        const pattern = patternKey.startsWith('/') ? new RegExp(patternKey.slice(1, -1)) : patternKey;
        
        // Cek apakah data callback cocok dengan pola
        const matches = typeof pattern === 'string' 
          ? data === pattern 
          : pattern.test(data);
        
        if (matches) {
          handlerFound = true;
          
          try {
            // Cek izin admin jika diperlukan
            if (handler.adminOnly && !config.bot.adminIds.includes(query.from.id)) {
              await bot.answerCallbackQuery(query.id, {
                text: '⛔ Anda tidak memiliki izin untuk ini',
                show_alert: true
              });
              continue;
            }
            
            // Ekstrak parameter jika menggunakan regex
            const params = typeof pattern === 'string' 
              ? {} 
              : data.match(pattern)?.groups || {};
            
            // Jalankan handler
            await handler.handle(bot, query, params);
            
          } catch (error) {
            logger.error(`${EMOJI.ERROR} Kesalahan saat menjalankan callback handler: ${error.message}`);
            await bot.answerCallbackQuery(query.id, {
              text: '❌ Terjadi kesalahan saat memproses',
              show_alert: true
            });
          }
        }
      }
      
      // Jika tidak ada handler yang ditemukan
      if (!handlerFound) {
        logger.warn(`${EMOJI.WARN} Tidak ada handler untuk callback: ${data}`);
        await bot.answerCallbackQuery(query.id, {
          text: '❓ Handler tidak ditemukan',
          show_alert: true
        });
      }
    });
    
    logger.info(`${EMOJI.SUCCESS} Handler callback berhasil didaftarkan`);
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal mendaftarkan handler callback: ${error.message}`);
    throw error;
  }
}

/**
 * Mendapatkan daftar semua callback handlers
 * @returns {Map} Daftar callback handlers
 */
function getAllCallbackHandlers() {
  return callbackHandlers;
}

/**
 * Menambahkan callback handler baru secara dinamis
 * @param {string|RegExp} pattern - Pola untuk mencocokkan callback data
 * @param {Object} handlerModule - Modul handler
 */
function addCallbackHandler(pattern, handlerModule) {
  try {
    // Validasi modul handler
    if (typeof handlerModule.handle !== 'function') {
      throw new Error('Format handler tidak valid. Diperlukan fungsi handle.');
    }
    
    const patternKey = typeof pattern === 'string' ? pattern : pattern.toString();
    
    // Tambahkan handler
    callbackHandlers.set(patternKey, {
      pattern: pattern,
      handle: handlerModule.handle,
      adminOnly: handlerModule.adminOnly || false
    });
    
    logger.callback(`Callback handler "${patternKey}" berhasil ditambahkan secara dinamis`);
    return true;
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menambahkan callback handler: ${error.message}`);
    return false;
  }
}

module.exports = {
  register,
  getAllCallbackHandlers,
  addCallbackHandler,
  loadCallbackHandlers
};
