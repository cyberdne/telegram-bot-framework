/**
 * Command /addfeature
 * 
 * Perintah untuk admin menambahkan fitur baru ke bot
 */
const { createMultiRowInlineKeyboard } = require('../../utils/keyboard');
const { FEATURE_TYPES } = require('../../config/constants');
const logger = require('../../services/logger');

module.exports = {
  name: 'addfeature',
  description: 'Menambahkan fitur baru ke bot (Admin only)',
  adminOnly: true,
  
  async execute(bot, msg, args) {
    try {
      // Kirim pesan panduan
      const message = await bot.sendMessage(msg.chat.id, 
        `👑 *Tambah Fitur Baru*\n\nSilakan pilih jenis fitur yang ingin ditambahkan:`,
        {
          parse_mode: 'Markdown',
          reply_markup: createMultiRowInlineKeyboard([
            [['🔷 Command', 'add_feature_type:command'], ['🔶 Callback', 'add_feature_type:callback']],
            [['🔧 Service', 'add_feature_type:service'], ['🛠️ Utility', 'add_feature_type:utility']],
            [['❌ Batal', 'cancel']]
          ])
        }
      );
      
      // Tambahkan instruksi tambahan
      await bot.sendMessage(msg.chat.id, 
        `*Cara Menambah Fitur Baru:*\n\n1. Pilih jenis fitur dari menu di atas\n2. Upload file JavaScript (.js) atau kirim kode fitur sebagai pesan\n3. Bot akan memproses dan menambahkan fitur tersebut\n\n*Format Dasar:*\n\n• *Command:* Harus memiliki name, description, dan fungsi execute\n• *Callback:* Harus memiliki pattern dan fungsi handle\n• *Service:* Layanan yang berjalan di background\n• *Utility:* Fungsi pembantu lainnya\n\n⚠️ *Catatan:* Bot mungkin perlu restart untuk beberapa jenis fitur`,
        {
          parse_mode: 'Markdown'
        }
      );
      
    } catch (error) {
      logger.error(`Error pada command addfeature: ${error.message}`);
      await bot.sendMessage(msg.chat.id, `❌ Terjadi kesalahan: ${error.message}`);
    }
  }
};
