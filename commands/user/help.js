/**
 * Command /help
 * 
 * Menampilkan bantuan dan daftar perintah yang tersedia
 */
const commandHandler = require('../../handlers/commandHandler');
const { createBackButton } = require('../../utils/keyboard');

module.exports = {
  name: 'help',
  description: 'Menampilkan bantuan dan daftar perintah',
  
  async execute(bot, msg, args) {
    // Dapatkan semua perintah
    const commands = commandHandler.getAllCommands();
    
    // Pisahkan perintah admin dan user
    const userCommands = [];
    const adminCommands = [];
    
    commands.forEach((command) => {
      if (command.adminOnly) {
        adminCommands.push(command);
      } else {
        userCommands.push(command);
      }
    });
    
    // Buat pesan bantuan
    let helpMessage = `📚 *BANTUAN BOT*\n\n`;
    
    // Tambahkan perintah user
    helpMessage += `*Perintah Umum:*\n`;
    userCommands.forEach((command) => {
      helpMessage += `• /${command.name} - ${command.description}\n`;
    });
    
    // Tambahkan perintah admin jika user adalah admin
    if (process.env.ADMIN_IDS.split(',').includes(msg.from.id.toString()) && adminCommands.length > 0) {
      helpMessage += `\n*Perintah Admin:*\n`;
      adminCommands.forEach((command) => {
        helpMessage += `• /${command.name} - ${command.description}\n`;
      });
    }
    
    // Tambahkan informasi tambahan
    helpMessage += `\n💡 Untuk menggunakan perintah, cukup ketik /${userCommands[0]?.name || 'start'} di chat.\n\n`;
    helpMessage += `Jika Anda membutuhkan bantuan lebih lanjut, silakan hubungi admin bot.`;
    
    // Kirim pesan bantuan
    await bot.sendMessage(msg.chat.id, helpMessage, {
      parse_mode: 'Markdown',
      reply_markup: createBackButton('start')
    });
  }
};
