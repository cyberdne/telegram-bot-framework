/**
 * File konfigurasi utama
 * 
 * Berisi semua konfigurasi aplikasi yang didapat dari variabel lingkungan
 */
require('dotenv').config();

module.exports = {
  // Konfigurasi bot
  bot: {
    token: process.env.BOT_TOKEN,
    adminIds: process.env.ADMIN_IDS?.split(',').map(id => parseInt(id, 10)) || [],
    options: {
      polling: true
    }
  },
  
  // Konfigurasi database
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'telegram_bot',
  },
  
  // Konfigurasi logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    console: {
      enabled: true,
      colorized: true
    },
    file: {
      enabled: true,
      path: './logs',
      maxSize: '10m', // 10 megabytes
      maxFiles: 5
    }
  },
  
  // Konfigurasi aplikasi
  app: {
    environment: process.env.NODE_ENV || 'development',
    featureDirectory: './features',
    commandsDirectory: './commands',
    callbacksDirectory: './callbacks'
  }
};
