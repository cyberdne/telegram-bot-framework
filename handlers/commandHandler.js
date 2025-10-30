/**
 * Penangan perintah bot
 * 
 * File ini mengelola semua perintah yang tersedia pada bot
 * dan mengarahkan ke handler yang sesuai
 */
const fs = require('fs-extra');
const path = require('path');
const logger = require('../services/logger');
const config = require('../config/config');
const { EMOJI } = require('../config/constants');

// Penyimpanan perintah
const commands = new Map();

/**
 * Memuat perintah dari direktori
 * @param {string} directory - Direktori tempat perintah berada
 */
async function loadCommands(directory) {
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
        // Jika ini direktori, muat perintah dari dalamnya
        await loadCommands(fullPath);
      } else if (file.endsWith('.js')) {
        try {
          // Hapus cache module untuk memastikan perubahan terbaru dimuat
          delete require.cache[require.resolve(fullPath)];
          
          // Muat file perintah
          const command = require(fullPath);
          
          // Validasi apakah perintah memiliki struktur yang benar
          if (command.name && command.description && typeof command.execute === 'function') {
            commands.set(command.name, command);
            logger.command(`Perintah "${command.name}" berhasil dimuat`);
          } else {
            logger.warn(`${EMOJI.WARN} File ${fullPath} bukan perintah valid`);
          }
        } catch (error) {
          logger.error(`${EMOJI.ERROR} Gagal memuat perintah dari ${fullPath}: ${error.message}`);
        }
      }
    }
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal memuat perintah dari direktori ${directory}: ${error.message}`);
  }
}

/**
 * Mendaftarkan handler perintah ke bot
 * @param {Object} bot - Instance bot Telegram
 */
async function register(bot) {
  try {
    // Muat perintah dari direktori commands
    await loadCommands(path.join(__dirname, '../commands'));
    
    // Daftarkan listener untuk pesan
    bot.onText(/^\/([^\s@]+)(@\w+)?(?:\s+(.*))?$/, async (msg, match) => {
      const commandName = match[1].toLowerCase();
      const args = match[3] ? match[3].split(/\s+/) : [];
      
      logger.command(`@${msg.from.username || msg.from.id} menggunakan perintah /${commandName}`);
      
      // Cek apakah perintah ada
      if (commands.has(commandName)) {
        try {
          const command = commands.get(commandName);
          
          // Cek izin admin jika diperlukan
          if (command.adminOnly && !config.bot.adminIds.includes(msg.from.id)) {
            bot.sendMessage(msg.chat.id, '⛔ Anda tidak memiliki izin untuk menggunakan perintah ini.', {
              reply_to_message_id: msg.message_id
            });
            return;
          }
          
          // Jalankan perintah
          await command.execute(bot, msg, args);
          
        } catch (error) {
          logger.error(`${EMOJI.ERROR} Kesalahan saat menjalankan perintah /${commandName}: ${error.message}`);
          bot.sendMessage(msg.chat.id, `❌ Terjadi kesalahan saat menjalankan perintah.\n\n_${error.message}_`, {
            parse_mode: 'Markdown',
            reply_to_message_id: msg.message_id
          });
        }
      }
    });
    
    logger.info(`${EMOJI.SUCCESS} Handler perintah berhasil didaftarkan`);
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal mendaftarkan handler perintah: ${error.message}`);
    throw error;
  }
}

/**
 * Mendapatkan daftar semua perintah
 * @returns {Map} Daftar perintah
 */
function getAllCommands() {
  return commands;
}

/**
 * Menambahkan perintah baru secara dinamis
 * @param {string} name - Nama perintah
 * @param {Object} commandModule - Modul perintah
 */
function addCommand(name, commandModule) {
  try {
    // Validasi modul perintah
    if (!commandModule.name || !commandModule.description || typeof commandModule.execute !== 'function') {
      throw new Error('Format perintah tidak valid. Diperlukan name, description, dan fungsi execute.');
    }
    
    // Tambahkan perintah
    commands.set(name, commandModule);
    logger.command(`Perintah "${name}" berhasil ditambahkan secara dinamis`);
    return true;
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menambahkan perintah "${name}": ${error.message}`);
    return false;
  }
}

module.exports = {
  register,
  getAllCommands,
  addCommand,
  loadCommands
};
