/**
 * Konstanta aplikasi
 * 
 * File ini berisi semua konstanta yang digunakan di seluruh aplikasi
 */
module.exports = {
  // Emoji untuk log
  EMOJI: {
    INFO: '💡',
    WARN: '⚠️',
    ERROR: '❌',
    DEBUG: '🔍',
    SUCCESS: '✅',
    DATABASE: '🗃️',
    COMMAND: '🔷',
    CALLBACK: '🔶',
    USER: '👤',
    ADMIN: '👑',
    RESTART: '🔄',
    FEATURE: '🧩'
  },
  
  // Warna log
  COLORS: {
    INFO: 'blue',
    WARN: 'yellow',
    ERROR: 'red',
    DEBUG: 'cyan',
    SUCCESS: 'green'
  },
  
  // Pesan-pesan umum
  MESSAGES: {
    WELCOME: 'Selamat datang di Bot Telegram! Gunakan /help untuk melihat daftar perintah.',
    HELP: 'Berikut adalah daftar perintah yang tersedia:',
    ERROR: 'Maaf, terjadi kesalahan. Silakan coba lagi nanti.',
    UNAUTHORIZED: 'Anda tidak memiliki izin untuk menggunakan perintah ini.',
    FEATURE_ADDED: 'Fitur baru berhasil ditambahkan dan siap digunakan!',
    RESTART_REQUIRED: 'Bot perlu restart untuk menerapkan perubahan.',
    INVALID_FORMAT: 'Format tidak valid. Silakan periksa kembali input Anda.'
  },
  
  // Jenis fitur yang dapat ditambahkan
  FEATURE_TYPES: {
    COMMAND: 'command',
    CALLBACK: 'callback',
    SERVICE: 'service',
    UTILITY: 'utility'
  }
};
