/**
 * Command /listfeatures
 * 
 * Perintah untuk melihat daftar fitur dinamis yang sudah ditambahkan
 */
const { createPaginationKeyboard } = require('../../utils/keyboard');
const { getAllFeatures } = require('../../utils/fileManager');
const logger = require('../../services/logger');

module.exports = {
  name: 'listfeatures',
  description: 'Menampilkan daftar fitur yang sudah ditambahkan',
  adminOnly: true,
  
  async execute(bot, msg, args) {
    try {
      // Ambil semua fitur dari database
      const features = await getAllFeatures();
      
      if (features.length === 0) {
        await bot.sendMessage(msg.chat.id, 
          '📝 *Daftar Fitur*\n\nBelum ada fitur dinamis yang ditambahkan.',
          {
            parse_mode: 'Markdown',
            reply_markup: {
              inline_keyboard: [
                [{ text: '➕ Tambah Fitur', callback_data: 'add_feature_menu' }],
                [{ text: '« Kembali', callback_data: 'admin_panel' }]
              ]
            }
          }
        );
        return;
      }
      
      // Batas item per halaman
      const pageSize = 5;
      const page = args[0] ? parseInt(args[0]) : 1;
      const totalPages = Math.ceil(features.length / pageSize);
      const startIdx = (page - 1) * pageSize;
      const endIdx = Math.min(startIdx + pageSize, features.length);
      
      // Buat pesan daftar fitur
      let message = `📝 *Daftar Fitur* (Halaman ${page}/${totalPages})\n\n`;
      
      for (let i = startIdx; i < endIdx; i++) {
        const feature = features[i];
        const status = feature.enabled ? '✅ Aktif' : '❌ Nonaktif';
        const addedBy = feature.username || feature.first_name || 'Unknown';
        const date = new Date(feature.created_at).toLocaleDateString('id-ID');
        
        message += `*${i + 1}. ${feature.name}*\n`;
        message += `   Tipe: ${getFeatureTypeEmoji(feature.type)} ${feature.type}\n`;
        message += `   Status: ${status}\n`;
        message += `   Ditambahkan oleh: @${addedBy}\n`;
        message += `   Tanggal: ${date}\n`;
        message += `   ID: \`${feature.id}\`\n\n`;
      }
      
      // Tambahkan navigasi
      await bot.sendMessage(msg.chat.id, message, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            ...createPaginationKeyboard(page, totalPages, 'list_features_page', 'admin_panel').inline_keyboard,
            [{ text: '➕ Tambah Fitur', callback_data: 'add_feature_menu' }],
            [{ text: '🔍 Detail Fitur', callback_data: 'feature_detail_prompt' }]
          ]
        }
      });
      
    } catch (error) {
      logger.error(`Error pada command listfeatures: ${error.message}`);
      await bot.sendMessage(msg.chat.id, `❌ Terjadi kesalahan: ${error.message}`);
    }
  }
};

// Helper untuk mendapatkan emoji berdasarkan tipe fitur
function getFeatureTypeEmoji(type) {
  switch (type) {
    case 'command':
      return '🔷';
    case 'callback':
      return '🔶';
    case 'service':
      return '🔧';
    case 'utility':
      return '🛠️';
    default:
      return '📦';
  }
}
