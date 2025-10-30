/**
 * Generator keyboard inline untuk Telegram
 * 
 * File ini menyediakan fungsi-fungsi untuk membuat
 * keyboard inline dengan mudah
 */
const logger = require('../services/logger');

/**
 * Membuat keyboard inline satu baris
 * @param {Array} buttons - Array tombol dalam format [text, callback_data]
 * @returns {Object} Keyboard inline untuk dikirim ke Telegram
 */
function createInlineKeyboard(buttons) {
  try {
    const keyboard = {
      inline_keyboard: []
    };
    
    // Buat baris keyboard
    const row = [];
    
    for (const [text, callbackData] of buttons) {
      row.push({
        text: text,
        callback_data: callbackData
      });
    }
    
    keyboard.inline_keyboard.push(row);
    return keyboard;
  } catch (error) {
    logger.error(`Error saat membuat inline keyboard: ${error.message}`);
    // Kembalikan keyboard kosong sebagai fallback
    return { inline_keyboard: [] };
  }
}

/**
 * Membuat keyboard inline dengan banyak baris
 * @param {Array} rows - Array dari array tombol [[text, callback_data], ...]
 * @returns {Object} Keyboard inline untuk dikirim ke Telegram
 */
function createMultiRowInlineKeyboard(rows) {
  try {
    const keyboard = {
      inline_keyboard: []
    };
    
    for (const buttonsRow of rows) {
      const row = [];
      
      for (const [text, callbackData] of buttonsRow) {
        row.push({
          text: text,
          callback_data: callbackData
        });
      }
      
      keyboard.inline_keyboard.push(row);
    }
    
    return keyboard;
  } catch (error) {
    logger.error(`Error saat membuat multi-row inline keyboard: ${error.message}`);
    // Kembalikan keyboard kosong sebagai fallback
    return { inline_keyboard: [] };
  }
}

/**
 * Membuat keyboard inline dengan URL
 * @param {Array} buttons - Array tombol dalam format [text, url]
 * @returns {Object} Keyboard inline untuk dikirim ke Telegram
 */
function createUrlKeyboard(buttons) {
  try {
    const keyboard = {
      inline_keyboard: []
    };
    
    // Buat baris keyboard
    const row = [];
    
    for (const [text, url] of buttons) {
      row.push({
        text: text,
        url: url
      });
    }
    
    keyboard.inline_keyboard.push(row);
    return keyboard;
  } catch (error) {
    logger.error(`Error saat membuat URL inline keyboard: ${error.message}`);
    // Kembalikan keyboard kosong sebagai fallback
    return { inline_keyboard: [] };
  }
}

/**
 * Membuat tombol navigasi kembali
 * @param {string} callbackData - Data callback untuk tombol kembali
 * @returns {Object} Keyboard inline dengan tombol kembali
 */
function createBackButton(callbackData = 'back') {
  return {
    inline_keyboard: [
      [{ text: '« Kembali', callback_data: callbackData }]
    ]
  };
}

/**
 * Membuat keyboard paginasi
 * @param {number} currentPage - Halaman saat ini
 * @param {number} totalPages - Total halaman
 * @param {string} baseCallback - Callback base untuk navigasi (akan ditambah :pagenumber)
 * @param {string} backCallback - Callback untuk tombol kembali
 * @returns {Object} Keyboard inline dengan navigasi paginasi
 */
function createPaginationKeyboard(currentPage, totalPages, baseCallback, backCallback = 'back') {
  try {
    const keyboard = {
      inline_keyboard: []
    };
    
    // Tombol navigasi
    const navigationRow = [];
    
    // Tombol sebelumnya
    if (currentPage > 1) {
      navigationRow.push({
        text: '« Prev',
        callback_data: `${baseCallback}:${currentPage - 1}`
      });
    }
    
    // Indikator halaman
    navigationRow.push({
      text: `${currentPage} / ${totalPages}`,
      callback_data: 'noop' // No operation
    });
    
    // Tombol selanjutnya
    if (currentPage < totalPages) {
      navigationRow.push({
        text: 'Next »',
        callback_data: `${baseCallback}:${currentPage + 1}`
      });
    }
    
    keyboard.inline_keyboard.push(navigationRow);
    
    // Tombol kembali
    keyboard.inline_keyboard.push([
      { text: '« Kembali', callback_data: backCallback }
    ]);
    
    return keyboard;
  } catch (error) {
    logger.error(`Error saat membuat pagination keyboard: ${error.message}`);
    // Kembalikan keyboard kosong sebagai fallback
    return { inline_keyboard: [[{ text: '« Kembali', callback_data: backCallback }]] };
  }
}

/**
 * Membuat keyboard menu utama
 * @param {Array} menuItems - Item menu dalam format [text, callback_data, emoji]
 * @param {number} columns - Jumlah kolom (default: 2)
 * @returns {Object} Keyboard inline menu
 */
function createMenuKeyboard(menuItems, columns = 2) {
  try {
    const keyboard = {
      inline_keyboard: []
    };
    
    // Bagi menu menjadi baris sesuai jumlah kolom
    for (let i = 0; i < menuItems.length; i += columns) {
      const row = [];
      
      for (let j = 0; j < columns && i + j < menuItems.length; j++) {
        const [text, callbackData, emoji] = menuItems[i + j];
        row.push({
          text: emoji ? `${emoji} ${text}` : text,
          callback_data: callbackData
        });
      }
      
      keyboard.inline_keyboard.push(row);
    }
    
    return keyboard;
  } catch (error) {
    logger.error(`Error saat membuat menu keyboard: ${error.message}`);
    // Kembalikan keyboard kosong sebagai fallback
    return { inline_keyboard: [] };
  }
}

module.exports = {
  createInlineKeyboard,
  createMultiRowInlineKeyboard,
  createUrlKeyboard,
  createBackButton,
  createPaginationKeyboard,
  createMenuKeyboard
};
