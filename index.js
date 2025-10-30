/**
 * Entry point aplikasi Bot Telegram
 * 
 * File ini menginisialisasi bot dan menghubungkan semua modul
 * untuk memastikan fungsionalitas yang mulus
 */
require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs-extra');
const { setupDatabase } = require('./database');
const logger = require('./services/logger');
const commandHandler = require('./handlers/commandHandler');
const callbackHandler = require('./handlers/callbackHandler');
const messageHandler = require('./handlers/messageHandler');
const errorHandler = require('./utils/errorHandler');
const middlewares = require('./middlewares');
const { loadFeatures } = require('./features');

// Banner startup
console.log(`
╔════════════════════════════════════════╗
║                                        ║
║   🤖 TELEGRAM BOT MODULAR FRAMEWORK    ║
║                                        ║
╚════════════════════════════════════════╝
`);

// Inisialisasi bot
const bot = new TelegramBot(process.env.BOT_TOKEN, {
  polling: true
});

// Setup event untuk menangkap error
bot.on('polling_error', (error) => {
  errorHandler.handlePollingError(error);
});

// Fungsi startup utama
async function startBot() {
  try {
    // Buat direktori jika belum ada
    await fs.ensureDir('./features');
    await fs.ensureDir('./commands/admin');
    await fs.ensureDir('./commands/user');
    
    logger.info('🚀 Memulai inisialisasi bot...');
    
    // Setup database
    await setupDatabase();
    logger.info('📊 Database berhasil terhubung');
    
    // Terapkan middleware
    middlewares.apply(bot);
    logger.info('🔄 Middleware berhasil diterapkan');
    
    // Load fitur dinamis
    await loadFeatures(bot);
    logger.info('🧩 Fitur dinamis berhasil dimuat');
    
    // Daftarkan handler
    commandHandler.register(bot);
    callbackHandler.register(bot);
    messageHandler.register(bot);
    logger.info('📝 Handler berhasil terdaftar');
    
    // Notifikasi admin bahwa bot telah aktif
    const adminIds = process.env.ADMIN_IDS.split(',');
    for (const adminId of adminIds) {
      await bot.sendMessage(adminId, 
        `✅ *Bot berhasil diaktifkan*\n\nWaktu: ${new Date().toLocaleString('id-ID')}\nMode: ${process.env.NODE_ENV}`,
        { parse_mode: 'Markdown' }
      );
    }
    
    logger.info('🎉 Bot telah aktif dan siap digunakan!');
  } catch (error) {
    logger.error(`❌ Gagal memulai bot: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
}

startBot();

// Tangani proses shutdown dengan baik
process.on('SIGINT', () => {
  logger.info('👋 Bot dimatikan oleh pengguna');
  process.exit(0);
});

process.on('unhandledRejection', (reason, promise) => {
  errorHandler.handleUnhandledRejection(reason, promise);
});

process.on('uncaughtException', (error) => {
  errorHandler.handleUncaughtException(error);
});

module.exports = bot;
