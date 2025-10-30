/**
 * Handler callback untuk navigasi menu
 * 
 * Menangani navigasi antar menu dan submenu
 */
const { createMenuKeyboard, createMultiRowInlineKeyboard } = require('../utils/keyboard');
const logger = require('../services/logger');

module.exports = {
  // Pola untuk mencocokkan callback
  pattern: /^(start|help|profile|stats|settings|admin_panel|back|cancel)$/,
  
  // Handler callback
  async handle(bot, query, params) {
    const action = query.data;
    
    try {
      // Handle navigasi menu utama
      switch (action) {
        case 'start':
          // Menu utama
          const menuItems = [
            ['📚 Bantuan', 'help', '📚'],
            ['👤 Profil', 'profile', '👤'],
            ['📊 Statistik', 'stats', '📊'],
            ['⚙️ Pengaturan', 'settings', '⚙️']
          ];
          
          // Tambahkan menu admin jika user adalah admin
          if (process.env.ADMIN_IDS.split(',').includes(query.from.id.toString())) {
            menuItems.push(['👑 Admin Panel', 'admin_panel', '👑']);
          }
          
          await bot.editMessageText(
            `🤖 *Selamat Datang di Bot Telegram*\n\nHai ${query.from.first_name || 'pengguna'}! Saya adalah bot yang siap membantu Anda.\n\nGunakan menu di bawah untuk berinteraksi dengan saya:`,
            {
              chat_id: query.message.chat.id,
              message_id: query.message.message_id,
              parse_mode: 'Markdown',
              reply_markup: createMenuKeyboard(menuItems)
            }
          );
          break;
          
        case 'help':
          // Menu bantuan (load dari command help)
          const helpCommand = require('../commands/user/help');
          await helpCommand.execute(
            bot, 
            { chat: { id: query.message.chat.id }, from: query.from },
            []
          );
          await bot.deleteMessage(query.message.chat.id, query.message.message_id);
          break;
          
        case 'profile':
          // Profil user
          await bot.editMessageText(
            `👤 *Profil Anda*\n\nID: \`${query.from.id}\`\nUsername: @${query.from.username || 'Tidak ada'}\nNama: ${query.from.first_name || ''} ${query.from.last_name || ''}`,
            {
              chat_id: query.message.chat.id,
              message_id: query.message.message_id,
              parse_mode: 'Markdown',
              reply_markup: {
                inline_keyboard: [
                  [{ text: '« Kembali', callback_data: 'start' }]
                ]
              }
            }
          );
          break;
          
        case 'stats':
          // Statistik bot (contoh)
          await bot.editMessageText(
            `📊 *Statistik Bot*\n\nStatus: Online\nUptime: ${getUptime()}\nVersi: 1.0.0\nMemori: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)} MB`,
            {
              chat_id: query.message.chat.id,
              message_id: query.message.message_id,
              parse_mode: 'Markdown',
              reply_markup: {
                inline_keyboard: [
                  [{ text: '« Kembali', callback_data: 'start' }]
                ]
              }
            }
          );
          break;
          
        case 'settings':
          // Pengaturan user
          await bot.editMessageText(
            `⚙️ *Pengaturan*\n\nPilih opsi pengaturan:`,
            {
              chat_id: query.message.chat.id,
              message_id: query.message.message_id,
              parse_mode: 'Markdown',
              reply_markup: {
                inline_keyboard: [
                  [{ text: 'Notifikasi', callback_data: 'settings_notifications' }],
                  [{ text: 'Bahasa', callback_data: 'settings_language' }],
                  [{ text: '« Kembali', callback_data: 'start' }]
                ]
              }
            }
          );
          break;
          
        case 'admin_panel':
          // Admin panel (hanya untuk admin)
          if (!process.env.ADMIN_IDS.split(',').includes(query.from.id.toString())) {
            await bot.answerCallbackQuery(query.id, {
              text: '⛔ Anda tidak memiliki izin untuk mengakses panel admin.',
              show_alert: true
            });
            return;
          }
          
          await bot.editMessageText(
            `👑 *Panel Admin*\n\nSelamat datang di panel admin. Pilih opsi:`,
            {
              chat_id: query.message.chat.id,
              message_id: query.message.message_id,
              parse_mode: 'Markdown',
              reply_markup: createMultiRowInlineKeyboard([
                [['➕ Tambah Fitur', 'add_feature_menu'], ['📝 Lihat Fitur', 'list_features']],
                [['👥 Manajemen User', 'manage_users'], ['📊 Statistik Detail', 'admin_stats']],
                [['🔄 Restart Bot', 'restart_bot'], ['⚙️ Konfigurasi', 'admin_config']],
                [['« Kembali', 'start']]
              ])
            }
          );
          break;
          
        case 'cancel':
          // Batalkan operasi
          await bot.deleteMessage(query.message.chat.id, query.message.message_id);
          await bot.sendMessage(query.message.chat.id, 
            '❌ Operasi dibatalkan.',
            { parse_mode: 'Markdown' }
          );
          break;
          
        case 'back':
          // Kembali ke menu sebelumnya (fallback)
          await bot.editMessageText(
            `⚠️ Tidak dapat kembali ke menu sebelumnya.`,
            {
              chat_id: query.message.chat.id,
              message_id: query.message.message_id,
              reply_markup: {
                inline_keyboard: [
                  [{ text: 'Menu Utama', callback_data: 'start' }]
                ]
              }
            }
          );
          break;
      }
      
      // Jawab callback untuk menghilangkan loading
      await bot.answerCallbackQuery(query.id);
      
    } catch (error) {
      logger.error(`Error pada callback navigation: ${error.message}`);
      
      // Jawab dengan pesan error
      await bot.answerCallbackQuery(query.id, {
        text: `❌ Terjadi kesalahan: ${error.message}`,
        show_alert: true
      });
    }
  }
};

// Helper untuk mendapatkan uptime bot
function getUptime() {
  const uptime = process.uptime();
  const hours = Math.floor(uptime / 3600);
  const minutes = Math.floor((uptime % 3600) / 60);
  const seconds = Math.floor(uptime % 60);
  
  return `${hours}h ${minutes}m ${seconds}s`;
}
