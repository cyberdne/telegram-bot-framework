/**
 * Loader untuk fitur dinamis
 * 
 * File ini mengelola fitur yang ditambahkan secara dinamis
 * oleh admin melalui bot
 */
const fs = require('fs-extra');
const path = require('path');
const logger = require('../services/logger');
const db = require('../database').getInstance;
const commandHandler = require('../handlers/commandHandler');
const callbackHandler = require('../handlers/callbackHandler');
const { EMOJI } = require('../config/constants');
const { spawn } = require('child_process');

// Map untuk menyimpan fitur yang sudah dimuat
const loadedFeatures = new Map();
// Flag untuk restart yang tertunda
let pendingRestart = false;

/**
 * Memuat semua fitur dinamis dari database
 * @param {Object} bot - Instance bot Telegram
 */
async function loadFeatures(bot) {
  try {
    logger.feature('Memuat fitur dinamis dari database...');
    const database = db();
    
    // Ambil semua fitur yang diaktifkan
    const features = await database.manyOrNone(`
      SELECT * FROM dynamic_features
      WHERE enabled = TRUE
      ORDER BY type, name
    `);
    
    if (features.length === 0) {
      logger.feature('Tidak ada fitur dinamis yang perlu dimuat');
      return;
    }
    
    // Pastikan direktori fitur ada
    await fs.ensureDir('./features');
    
    // Muat setiap fitur
    let commandCount = 0;
    let callbackCount = 0;
    let serviceCount = 0;
    let utilityCount = 0;
    
    for (const feature of features) {
      try {
        // Simpan konten ke file
        const featureDir = getDirectoryForType(feature.type);
        await fs.ensureDir(featureDir);
        
        const fileName = feature.name.endsWith('.js') ? feature.name : `${feature.name}.js`;
        const filePath = path.join(featureDir, fileName);
        
        await fs.writeFile(filePath, feature.content);
        
        // Muat fitur
        switch (feature.type) {
          case 'command':
            try {
              delete require.cache[require.resolve(filePath)];
              const command = require(filePath);
              commandHandler.addCommand(command.name, command);
              loadedFeatures.set(`command:${command.name}`, { id: feature.id, path: filePath });
              commandCount++;
            } catch (error) {
              logger.error(`${EMOJI.ERROR} Gagal memuat command "${feature.name}": ${error.message}`);
            }
            break;
            
          case 'callback':
            try {
              delete require.cache[require.resolve(filePath)];
              const callback = require(filePath);
              callbackHandler.addCallbackHandler(callback.pattern, callback);
              loadedFeatures.set(`callback:${callback.pattern}`, { id: feature.id, path: filePath });
              callbackCount++;
            } catch (error) {
              logger.error(`${EMOJI.ERROR} Gagal memuat callback "${feature.name}": ${error.message}`);
            }
            break;
            
          case 'service':
            try {
              delete require.cache[require.resolve(filePath)];
              require(filePath);
              loadedFeatures.set(`service:${feature.name}`, { id: feature.id, path: filePath });
              serviceCount++;
            } catch (error) {
              logger.error(`${EMOJI.ERROR} Gagal memuat service "${feature.name}": ${error.message}`);
            }
            break;
            
          case 'utility':
            try {
              delete require.cache[require.resolve(filePath)];
              require(filePath);
              loadedFeatures.set(`utility:${feature.name}`, { id: feature.id, path: filePath });
              utilityCount++;
            } catch (error) {
              logger.error(`${EMOJI.ERROR} Gagal memuat utility "${feature.name}": ${error.message}`);
            }
            break;
        }
      } catch (featureError) {
        logger.error(`${EMOJI.ERROR} Gagal memuat fitur "${feature.name}": ${featureError.message}`);
      }
    }
    
    logger.feature(`Berhasil memuat ${commandCount} command, ${callbackCount} callback, ${serviceCount} service, dan ${utilityCount} utility`);
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal memuat fitur dinamis: ${error.message}`);
    throw error;
  }
}

/**
 * Menambahkan fitur baru dari file yang diupload
 * @param {Object} bot - Instance bot Telegram
 * @param {string} fileId - ID file dari Telegram
 * @param {string} type - Jenis fitur
 * @param {number} userId - ID Telegram pengguna yang menambahkan
 * @returns {Promise<Object>} Informasi fitur yang ditambahkan
 */
async function addFeatureFromFile(bot, fileId, type, userId) {
  try {
    // Dapatkan informasi file
    const file = await bot.getFile(fileId);
    const fileContent = await downloadFileContent(bot, file.file_path);
    
    // Ekstrak nama file
    const fileName = file.file_path.split('/').pop();
    const featureName = fileName.replace(/\.js$/, '');
    
    // Validasi konten
    validateJsContent(fileContent, type);
    
    // Simpan ke database
    const database = db();
    const feature = await database.one(`
      INSERT INTO dynamic_features(name, type, path, content, added_by)
      VALUES($1, $2, $3, $4, $5)
      RETURNING *
    `, [featureName, type, getDirectoryForType(type) + '/' + fileName, fileContent, userId]);
    
    // Tambahkan fitur
    await addFeature(bot, feature);
    
    return feature;
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menambahkan fitur: ${error.message}`);
    throw error;
  }
}

/**
 * Menambahkan fitur dari entri database
 * @param {Object} bot - Instance bot Telegram
 * @param {Object} feature - Entri fitur dari database
 */
async function addFeature(bot, feature) {
  try {
    const featureDir = getDirectoryForType(feature.type);
    await fs.ensureDir(featureDir);
    
    const fileName = feature.name.endsWith('.js') ? feature.name : `${feature.name}.js`;
    const filePath = path.join(featureDir, fileName);
    
    // Simpan konten ke file
    await fs.writeFile(filePath, feature.content);
    
    // Muat fitur
    switch (feature.type) {
      case 'command':
        try {
          delete require.cache[require.resolve(filePath)];
          const command = require(filePath);
          commandHandler.addCommand(command.name, command);
          loadedFeatures.set(`command:${command.name}`, { id: feature.id, path: filePath });
          logger.feature(`Command "${command.name}" berhasil ditambahkan`);
        } catch (error) {
          logger.error(`${EMOJI.ERROR} Gagal memuat command "${feature.name}": ${error.message}`);
          throw error;
        }
        break;
        
      case 'callback':
        try {
          delete require.cache[require.resolve(filePath)];
          const callback = require(filePath);
          callbackHandler.addCallbackHandler(callback.pattern, callback);
          loadedFeatures.set(`callback:${callback.pattern}`, { id: feature.id, path: filePath });
          logger.feature(`Callback "${callback.pattern}" berhasil ditambahkan`);
        } catch (error) {
          logger.error(`${EMOJI.ERROR} Gagal memuat callback "${feature.name}": ${error.message}`);
          throw error;
        }
        break;
        
      case 'service':
      case 'utility':
        // Service dan utility memerlukan restart untuk bekerja dengan baik
        logger.feature(`${feature.type} "${feature.name}" memerlukan restart bot untuk diaktifkan sepenuhnya`);
        scheduleBotRestart(bot);
        break;
    }
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menambahkan fitur "${feature.name}": ${error.message}`);
    throw error;
  }
}

/**
 * Menghapus fitur dinamis
 * @param {number} featureId - ID fitur di database
 * @returns {Promise<boolean>} Status keberhasilan
 */
async function removeFeature(featureId) {
  try {
    const database = db();
    
    // Ambil informasi fitur
    const feature = await database.oneOrNone('SELECT * FROM dynamic_features WHERE id = $1', [featureId]);
    
    if (!feature) {
      throw new Error('Fitur tidak ditemukan');
    }
    
    // Hapus dari map fitur yang dimuat
    for (const [key, value] of loadedFeatures.entries()) {
      if (value.id === featureId) {
        loadedFeatures.delete(key);
        break;
      }
    }
    
    // Hapus file jika ada
    if (feature.path && fs.existsSync(feature.path)) {
      await fs.unlink(feature.path);
    }
    
    // Hapus dari database
    await database.none('DELETE FROM dynamic_features WHERE id = $1', [featureId]);
    
    logger.feature(`Fitur "${feature.name}" berhasil dihapus`);
    return true;
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menghapus fitur: ${error.message}`);
    return false;
  }
}

/**
 * Download konten file dari Telegram
 * @param {Object} bot - Instance bot Telegram
 * @param {string} filePath - Path file di server Telegram
 * @returns {Promise<string>} Konten file
 */
async function downloadFileContent(bot, filePath) {
  try {
    const fileLink = `https://api.telegram.org/file/bot${bot.token}/${filePath}`;
    
    const response = await fetch(fileLink);
    if (!response.ok) {
      throw new Error(`Gagal mengunduh file: ${response.statusText}`);
    }
    
    return await response.text();
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal mengunduh konten file: ${error.message}`);
    throw error;
  }
}

/**
 * Validasi konten JavaScript sesuai jenisnya
 * @param {string} content - Konten JavaScript
 * @param {string} type - Jenis fitur
 */
function validateJsContent(content, type) {
  switch (type) {
    case 'command':
      if (!content.includes('module.exports') ||
          !content.includes('name:') ||
          !content.includes('description:') ||
          !content.includes('execute:')) {
        throw new Error('Format command tidak valid. Diperlukan name, description, dan fungsi execute.');
      }
      break;
      
    case 'callback':
      if (!content.includes('module.exports') ||
          !content.includes('pattern:') ||
          !content.includes('handle:')) {
        throw new Error('Format callback tidak valid. Diperlukan pattern dan fungsi handle.');
      }
      break;
      
    case 'service':
    case 'utility':
      // Validasi minimal untuk service dan utility
      if (!content.includes('module.exports')) {
        throw new Error(`Format ${type} tidak valid. Diperlukan module.exports.`);
      }
      break;
  }
}

/**
 * Mendapatkan direktori untuk jenis fitur tertentu
 * @param {string} type - Jenis fitur
 * @returns {string} Path direktori
 */
function getDirectoryForType(type) {
  switch (type) {
    case 'command':
      return './commands/dynamic';
    case 'callback':
      return './callbacks/dynamic';
    case 'service':
      return './services/dynamic';
    case 'utility':
      return './utils/dynamic';
    default:
      return './features';
  }
}

/**
 * Menjadwalkan restart bot
 * @param {Object} bot - Instance bot Telegram
 */
function scheduleBotRestart(bot) {
  if (pendingRestart) {
    return; // Restart sudah dijadwalkan
  }
  
  pendingRestart = true;
  logger.restart('Bot akan restart dalam 5 detik...');
  
  // Notifikasi admin
  const adminIds = process.env.ADMIN_IDS.split(',');
  for (const adminId of adminIds) {
    bot.sendMessage(adminId, 
      '🔄 *Bot akan restart dalam 5 detik*\n\nRestart diperlukan untuk menerapkan fitur baru.',
      { parse_mode: 'Markdown' }
    ).catch(err => logger.error(`Gagal mengirim notifikasi restart: ${err.message}`));
  }
  
  // Jadwalkan restart
  setTimeout(() => {
    restartBot();
  }, 5000);
}

/**
 * Restart bot
 */
function restartBot() {
  logger.restart('Melakukan restart bot...');
  
  // Simpan PID dan command line arguments
  const args = process.argv.slice(1);
  
  // Spawn proses baru
  const child = spawn(process.argv[0], args, {
    detached: true,
    stdio: 'inherit'
  });
  
  child.unref();
  
  // Keluar dari proses saat ini
  process.exit(0);
}

module.exports = {
  loadFeatures,
  addFeatureFromFile,
  addFeature,
  removeFeature,
  scheduleBotRestart
};
