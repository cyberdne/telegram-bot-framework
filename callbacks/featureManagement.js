/**
 * Handler callback untuk manajemen fitur
 * 
 * Menangani penambahan, pengeditan, dan penghapusan fitur
 */
const { addFeatureFromFile, removeFeature, scheduleBotRestart } = require('../features');
const { getAllFeatures } = require('../utils/fileManager');
const { createMultiRowInlineKeyboard } = require('../utils/keyboard');
const logger = require('../services/logger');
const fs = require('fs-extra');
const path = require('path');

module.exports = {
  // Pola untuk mencocokkan callback fitur
  pattern: /^(add_feature_menu|add_feature_type:(\w+)|add_feature:(\w+):(.+)|list_features|list_features_page:(\d+)|feature_detail:(\d+)|feature_toggle:(\d+)|feature_delete:(\d+)|feature_detail_prompt)$/,
  
  // Handler callback
  async handle(bot, query, params) {
    // Verifikasi admin
    if (!process.env.ADMIN_IDS.split(',').includes(query.from.id.toString())) {
      await bot.answerCallbackQuery(query.id, {
        text: '⛔ Anda tidak memiliki izin untuk mengakses fitur ini.',
        show_alert: true
      });
      return;
    }
    
    const action = query.data;
    
    try {
      // Menu tambah fitur
      if (action === 'add_feature_menu') {
        await bot.editMessageText(
          `👑 *Tambah Fitur Baru*\n\nSilakan pilih jenis fitur yang ingin ditambahkan:`,
          {
            chat_id: query.message.chat.id,
            message_id: query.message.message_id,
            parse_mode: 'Markdown',
            reply_markup: createMultiRowInlineKeyboard([
              [['🔷 Command', 'add_feature_type:command'], ['🔶 Callback', 'add_feature_type:callback']],
              [['🔧 Service', 'add_feature_type:service'], ['🛠️ Utility', 'add_feature_type:utility']],
              [['« Kembali', 'admin_panel']]
            ])
          }
        );
      }
      
      // Pilih tipe fitur
      else if (action.startsWith('add_feature_type:')) {
        const type = action.split(':')[1];
        
        await bot.editMessageText(
          `🧩 *Tambah Fitur Tipe: ${getFeatureTypeName(type)}*\n\nSilakan upload file JavaScript (.js) atau kirim kode fitur Anda sebagai pesan teks.\n\n*Format yang Dibutuhkan:*\n${getFeatureFormat(type)}`,
          {
            chat_id: query.message.chat.id,
            message_id: query.message.message_id,
            parse_mode: 'Markdown',
            reply_markup: {
              inline_keyboard: [
                [{ text: '« Kembali', callback_data: 'add_feature_menu' }]
              ]
            }
          }
        );
        
        // Simpan tipe fitur yang dipilih ke konteks user
        // Ini akan digunakan ketika user mengirim file
        await bot.sendMessage(
          query.message.chat.id,
          `✅ Silakan kirim file JavaScript atau kode untuk fitur tipe *${getFeatureTypeName(type)}*.\n\nKetika Anda mengirim file, bot akan otomatis mendeteksi dan memprosesnya sebagai fitur baru.`,
          {
            parse_mode: 'Markdown',
            reply_markup: {
              force_reply: true,
              selective: true
            }
          }
        );
      }
      
      // Proses penambahan fitur dari file
      else if (action.startsWith('add_feature:')) {
        const [_, type, fileId] = action.split(':');
        
        // Jawab callback dulu
        await bot.answerCallbackQuery(query.id, {
          text: 'Memproses file... Mohon tunggu.'
        });
        
        // Tambahkan fitur
        await bot.sendMessage(query.message.chat.id, 
          `⏳ Sedang memproses file untuk fitur tipe *${getFeatureTypeName(type)}*...`,
          { parse_mode: 'Markdown' }
        );
        
        try {
          const feature = await addFeatureFromFile(bot, fileId, type, query.from.id);
          
          await bot.sendMessage(query.message.chat.id,
            `✅ *Fitur Berhasil Ditambahkan*\n\nNama: ${feature.name}\nTipe: ${getFeatureTypeName(feature.type)}\nID: \`${feature.id}\`\n\n${type === 'service' || type === 'utility' ? '⚠️ Bot perlu di-restart untuk mengaktifkan fitur ini sepenuhnya.' : ''}`,
            { 
              parse_mode: 'Markdown',
              reply_markup: {
                inline_keyboard: [
                  [{ text: 'Lihat Daftar Fitur', callback_data: 'list_features' }],
                  [{ text: '« Kembali ke Admin Panel', callback_data: 'admin_panel' }]
                ]
              }
            }
          );
        } catch (error) {
          await bot.sendMessage(query.message.chat.id,
            `❌ *Gagal Menambahkan Fitur*\n\nError: ${error.message}`,
            { 
              parse_mode: 'Markdown',
              reply_markup: {
                inline_keyboard: [
                  [{ text: 'Coba Lagi', callback_data: `add_feature_type:${type}` }],
                  [{ text: '« Kembali', callback_data: 'add_feature_menu' }]
                ]
              }
            }
          );
        }
      }
      
      // Lihat daftar fitur
      else if (action === 'list_features') {
        const features = await getAllFeatures();
        
        if (features.length === 0) {
          await bot.editMessageText(
            '📝 *Daftar Fitur*\n\nBelum ada fitur dinamis yang ditambahkan.',
            {
              chat_id: query.message.chat.id,
              message_id: query.message.message_id,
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
        const totalPages = Math.ceil(features.length / pageSize);
        
        // Buat pesan daftar fitur (halaman pertama)
        let message = `📝 *Daftar Fitur* (Halaman 1/${totalPages})\n\n`;
        
        for (let i = 0; i < Math.min(pageSize, features.length); i++) {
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
        const navButtons = [];
        if (totalPages > 1) {
          navButtons.push([{ text: 'Halaman Berikutnya »', callback_data: 'list_features_page:2' }]);
        }
        
        await bot.editMessageText(message, {
          chat_id: query.message.chat.id,
          message_id: query.message.message_id,
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              ...navButtons,
              [{ text: '➕ Tambah Fitur', callback_data: 'add_feature_menu' }],
              [{ text: '🔍 Detail Fitur', callback_data: 'feature_detail_prompt' }],
              [{ text: '« Kembali', callback_data: 'admin_panel' }]
            ]
          }
        });
      }
      
      // Lihat daftar fitur (paginasi)
      else if (action.startsWith('list_features_page:')) {
        const page = parseInt(action.split(':')[1]);
        const features = await getAllFeatures();
        
        if (features.length === 0) {
          await bot.editMessageText(
            '📝 *Daftar Fitur*\n\nBelum ada fitur dinamis yang ditambahkan.',
            {
              chat_id: query.message.chat.id,
              message_id: query.message.message_id,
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
        const navButtons = [];
        if (page > 1) {
          navButtons.push({ text: '« Halaman Sebelumnya', callback_data: `list_features_page:${page - 1}` });
        }
        if (page < totalPages) {
          navButtons.push({ text: 'Halaman Berikutnya »', callback_data: `list_features_page:${page + 1}` });
        }
        
        await bot.editMessageText(message, {
          chat_id: query.message.chat.id,
          message_id: query.message.message_id,
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              navButtons.length > 0 ? navButtons : [],
              [{ text: '➕ Tambah Fitur', callback_data: 'add_feature_menu' }],
              [{ text: '🔍 Detail Fitur', callback_data: 'feature_detail_prompt' }],
              [{ text: '« Kembali', callback_data: 'admin_panel' }]
            ]
          }
        });
      }
      
      // Prompt untuk detail fitur
      else if (action === 'feature_detail_prompt') {
        await bot.sendMessage(
          query.message.chat.id,
          `🔍 Silakan masukkan ID fitur yang ingin dilihat detailnya:`,
          {
            reply_markup: {
              force_reply: true,
              selective: true
            }
          }
        );
      }
      
      // Detail fitur
      else if (action.startsWith('feature_detail:')) {
        const featureId = action.split(':')[1];
        const database = require('../database').getInstance();
        
        // Ambil detail fitur
        const feature = await database.oneOrNone('SELECT * FROM dynamic_features WHERE id = $1', [featureId]);
        
        if (!feature) {
          await bot.answerCallbackQuery(query.id, {
            text: '❌ Fitur tidak ditemukan.',
            show_alert: true
          });
          return;
        }
        
        // Dapatkan informasi pembuat
        const creator = await database.oneOrNone('SELECT * FROM users WHERE telegram_id = $1', [feature.added_by]);
        
        // Format konten untuk ditampilkan (max 100 karakter)
        const contentPreview = feature.content.length > 100 
          ? feature.content.substring(0, 100) + '...' 
          : feature.content;
        
        // Kirim detail fitur
        const message = `🔍 *Detail Fitur ID: ${feature.id}*\n\n` +
                       `*Nama:* ${feature.name}\n` +
                       `*Tipe:* ${getFeatureTypeEmoji(feature.type)} ${feature.type}\n` +
                       `*Status:* ${feature.enabled ? '✅ Aktif' : '❌ Nonaktif'}\n` +
                       `*Path:* \`${feature.path}\`\n` +
                       `*Ditambahkan oleh:* ${creator ? `@${creator.username || creator.first_name}` : 'Unknown'}\n` +
                       `*Ditambahkan pada:* ${new Date(feature.created_at).toLocaleString('id-ID')}\n` +
                       `*Diperbarui pada:* ${new Date(feature.updated_at).toLocaleString('id-ID')}\n\n` +
                       `*Preview Konten:*\n\`\`\`\n${contentPreview}\n\`\`\``;
        
        await bot.sendMessage(
          query.message.chat.id,
          message,
          {
            parse_mode: 'Markdown',
            reply_markup: {
              inline_keyboard: [
                [
                  { text: feature.enabled ? '❌ Nonaktifkan' : '✅ Aktifkan', callback_data: `feature_toggle:${feature.id}` },
                  { text: '❌ Hapus', callback_data: `feature_delete:${feature.id}` }
                ],
                [
                  { text: '📋 Lihat Kode Lengkap', callback_data: `feature_code:${feature.id}` }
                ],
                [
                  { text: '« Kembali', callback_data: 'list_features' }
                ]
              ]
            }
          }
        );
      }
      
      // Toggle status fitur
      else if (action.startsWith('feature_toggle:')) {
        const featureId = action.split(':')[1];
        const database = require('../database').getInstance();
        
        // Ambil detail fitur
        const feature = await database.oneOrNone('SELECT * FROM dynamic_features WHERE id = $1', [featureId]);
        
        if (!feature) {
          await bot.answerCallbackQuery(query.id, {
            text: '❌ Fitur tidak ditemukan.',
            show_alert: true
          });
          return;
        }
        
        // Toggle status
        await database.none(
          'UPDATE dynamic_features SET enabled = NOT enabled, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
          [featureId]
        );
        
        // Konfirmasi
        await bot.answerCallbackQuery(query.id, {
          text: `✅ Fitur ${feature.name} berhasil ${!feature.enabled ? 'diaktifkan' : 'dinonaktifkan'}.`
        });
        
        // Jika ini adalah service atau utility, beri tahu admin untuk restart
        if (feature.type === 'service' || feature.type === 'utility') {
          await bot.sendMessage(
            query.message.chat.id,
            `⚠️ Perubahan status fitur tipe ${feature.type} memerlukan restart bot untuk diterapkan sepenuhnya.`,
            {
              reply_markup: {
                inline_keyboard: [
                  [{ text: '🔄 Restart Bot', callback_data: 'restart_bot' }],
                  [{ text: 'Nanti Saja', callback_data: `feature_detail:${featureId}` }]
                ]
              }
            }
          );
        } else {
          // Kembali ke detail fitur
          await bot.sendMessage(
            query.message.chat.id,
            `✅ Status fitur berhasil diubah. Lihat detail fitur kembali:`,
            {
              reply_markup: {
                inline_keyboard: [
                  [{ text: '🔍 Lihat Detail', callback_data: `feature_detail:${featureId}` }],
                  [{ text: '« Kembali ke Daftar', callback_data: 'list_features' }]
                ]
              }
            }
          );
        }
      }
      
      // Hapus fitur
      else if (action.startsWith('feature_delete:')) {
        const featureId = action.split(':')[1];
        const database = require('../database').getInstance();
        
        // Ambil detail fitur
        const feature = await database.oneOrNone('SELECT * FROM dynamic_features WHERE id = $1', [featureId]);
        
        if (!feature) {
          await bot.answerCallbackQuery(query.id, {
            text: '❌ Fitur tidak ditemukan.',
            show_alert: true
          });
          return;
        }
        
        // Konfirmasi penghapusan
        await bot.sendMessage(
          query.message.chat.id,
          `⚠️ *Konfirmasi Penghapusan*\n\nApakah Anda yakin ingin menghapus fitur:\n*${feature.name}* (${feature.type})?`,
          {
            parse_mode: 'Markdown',
            reply_markup: {
              inline_keyboard: [
                [
                  { text: '✅ Ya, Hapus', callback_data: `confirm_delete:${feature.id}` },
                  { text: '❌ Batal', callback_data: `feature_detail:${feature.id}` }
                ]
              ]
            }
          }
        );
      }
      
    } catch (error) {
      logger.error(`Error pada callback featureManagement: ${error.message}`);
      
      // Jawab dengan pesan error
      await bot.answerCallbackQuery(query.id, {
        text: `❌ Terjadi kesalahan: ${error.message}`,
        show_alert: true
      });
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

// Helper untuk mendapatkan nama tipe fitur
function getFeatureTypeName(type) {
  switch (type) {
    case 'command':
      return 'Command';
    case 'callback':
      return 'Callback';
    case 'service':
      return 'Service';
    case 'utility':
      return 'Utility';
    default:
      return 'Unknown';
  }
}

// Helper untuk mendapatkan format fitur
function getFeatureFormat(type) {
  switch (type) {
    case 'command':
      return `\`\`\`javascript
module.exports = {
  name: 'command_name',
  description: 'Deskripsi perintah',
  adminOnly: false, // opsional
  
  async execute(bot, msg, args) {
    // Kode perintah di sini
  }
};
\`\`\``;
      
    case 'callback':
      return `\`\`\`javascript
module.exports = {
  pattern: 'callback_pattern', // atau /regex_pattern/
  adminOnly: false, // opsional
  
  async handle(bot, query, params) {
    // Kode callback di sini
  }
};
\`\`\``;
      
    case 'service':
      return `\`\`\`javascript
const logger = require('../services/logger');

class MyService {
  constructor() {
    // Inisialisasi
  }
  
  start() {
    // Mulai layanan
  }
}

module.exports = new MyService();
\`\`\``;
      
    case 'utility':
      return `\`\`\`javascript
/**
 * Fungsi utilitas
 */
function myUtility(param) {
  // Kode utilitas
  return result;
}

module.exports = {
  myUtility
};
\`\`\``;
  }
}
