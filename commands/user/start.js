/**
 * Command /start
 * 
 * Perintah ini dijalankan saat user pertama kali memulai bot
 * atau ketika mengirimkan perintah /start
 */
const { createMenuKeyboard } = require('../../utils/keyboard');
const db = require('../../database').getInstance;

module.exports = {
  name: 'start',
  description: 'Memulai bot dan menampilkan menu utama',
  
  async execute(bot, msg, args) {
    try {
      // Simpan informasi user ke database
      const database = db();
      await database.none(`
        INSERT INTO users(telegram_id, username, first_name, last_name, is_admin)
        VALUES($1, $2, $3, $4, $5)
        ON CONFLICT (telegram_id) 
        DO UPDATE SET 
          username = $2,
          first_name = $3,
          last_name = $4,
          last_activity = CURRENT_TIMESTAMP
      `, [
        msg.from.id,
        msg.from.username || null,
        msg.from.first_name || null,
        msg.from.last_name || null,
        process.env.ADMIN_IDS.split(',').includes(msg.from.id.toString())
      ]);
      
      // Buat keyboard menu utama
      const menuItems = [
        ['📚 Bantuan', 'help', '📚'],
        ['👤 Profil', 'profile', '👤'],
        ['📊 Statistik', 'stats', '📊'],
        ['⚙️ Pengaturan', 'settings', '⚙️']
      ];
      
      // Tambahkan menu admin jika user adalah admin
      if (process.env.ADMIN_IDS.split(',').includes(msg.from.id.toString())) {
        menuItems.push(['👑 Admin Panel', 'admin_panel', '👑']);
      }
      
      const keyboard = createMenuKeyboard(menuItems);
      
      // Kirim pesan selamat datang
      await bot.sendMessage(msg.chat.id, 
        `🤖 *Selamat Datang di Bot Telegram*\n\nHai ${msg.from.first_name || 'pengguna'}! Saya adalah bot yang siap membantu Anda.\n\nGunakan menu di bawah untuk berinteraksi dengan saya:`,
        {
          parse_mode: 'Markdown',
          reply_markup: keyboard
        }
      );
      
    } catch (error) {
      console.error('Error in start command:', error);
      bot.sendMessage(msg.chat.id, '❌ Terjadi kesalahan saat memulai bot. Silakan coba lagi.');
    }
  }
};
