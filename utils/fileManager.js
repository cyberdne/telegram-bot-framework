/**
 * Pengelola file untuk fitur dinamis
 * 
 * File ini menyediakan fungsi-fungsi untuk mengelola file
 * yang diupload oleh admin untuk menambah fitur baru
 */
const fs = require('fs-extra');
const path = require('path');
const logger = require('../services/logger');
const db = require('../database').getInstance;
const { EMOJI } = require('../config/constants');
const config = require('../config/config');

/**
 * Menyimpan file yang diupload
 * @param {Object} bot - Instance bot Telegram
 * @param {string} fileId - ID file dari Telegram
 * @param {string} destination - Path tujuan penyimpanan
 * @param {string} fileName - Nama file
 * @returns {Promise<string>} Path file yang disimpan
 */
async function saveUploadedFile(bot, fileId, destination, fileName) {
  try {
    // Pastikan direktori tujuan ada
    await fs.ensureDir(destination);
    
    // Dapatkan path file dari Telegram
    const fileInfo = await bot.getFile(fileId);
    const fileLink = `https://api.telegram.org/file/bot${config.bot.token}/${fileInfo.file_path}`;
    
    // Download file
    const response = await fetch(fileLink);
    if (!response.ok) {
      throw new Error(`Failed to download file: ${response.statusText}`);
    }
    
    // Simpan file
    const filePath = path.join(destination, fileName);
    const fileData = await response.buffer();
    await fs.writeFile(filePath, fileData);
    
    logger.feature(`File berhasil disimpan ke ${filePath}`);
    return filePath;
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menyimpan file: ${error.message}`);
    throw error;
  }
}

/**
 * Analisis file JavaScript untuk menentukan jenisnya
 * @param {string} filePath - Path ke file JavaScript
 * @returns {Object} Informasi file dan jenisnya
 */
async function analyzeJsFile(filePath) {
  try {
    // Baca konten file
    const content = await fs.readFile(filePath, 'utf8');
    
    // Analisis konten untuk menentukan jenis file
    const isCommand = /module\.exports\s*=\s*{[\s\S]*?name\s*:/i.test(content) &&
                     /module\.exports\s*=\s*{[\s\S]*?description\s*:/i.test(content) &&
                     /module\.exports\s*=\s*{[\s\S]*?execute\s*:/i.test(content);
    
    const isCallback = /module\.exports\s*=\s*{[\s\S]*?pattern\s*:/i.test(content) &&
                      /module\.exports\s*=\s*{[\s\S]*?handle\s*:/i.test(content);
    
    const isService = /class\s+\w+Service/i.test(content) || 
                     /function\s+\w+Service/i.test(content) ||
                     /\w+Service\s*=\s*function/i.test(content);
    
    const isUtility = !isCommand && !isCallback && !isService;
    
    // Ekstrak nama dan deskripsi jika ada
    let name = path.basename(filePath, '.js');
    let description = '';
    
    // Untuk command, coba ekstrak nama dan deskripsi
    if (isCommand) {
      const nameMatch = content.match(/name\s*:\s*['"]([^'"]+)['"]/i);
      const descMatch = content.match(/description\s*:\s*['"]([^'"]+)['"]/i);
      
      if (nameMatch && nameMatch[1]) {
        name = nameMatch[1];
      }
      
      if (descMatch && descMatch[1]) {
        description = descMatch[1];
      }
    }
    
    // Deteksi dependensi
    const importMatches = content.matchAll(/(?:require|import)\s*\(\s*['"]([^'"]+)['"]\s*\)/g);
    const imports = [...importMatches].map(match => match[1]);
    
    return {
      name,
      description,
      isCommand,
      isCallback,
      isService,
      isUtility,
      imports,
      content
    };
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menganalisis file: ${error.message}`);
    throw error;
  }
}

/**
 * Menyimpan fitur dinamis ke database
 * @param {string} name - Nama fitur
 * @param {string} type - Jenis fitur
 * @param {string} path - Path ke file fitur
 * @param {string} content - Konten file
 * @param {number} addedBy - ID Telegram pengguna yang menambahkan
 * @returns {Promise<Object>} Informasi fitur yang disimpan
 */
async function saveFeatureToDatabase(name, type, filePath, content, addedBy) {
  try {
    const database = db();
    
    // Simpan ke database
    const feature = await database.one(`
      INSERT INTO dynamic_features(name, type, path, content, added_by)
      VALUES($1, $2, $3, $4, $5)
      RETURNING *
    `, [name, type, filePath, content, addedBy]);
    
    logger.feature(`Fitur "${name}" berhasil disimpan ke database`);
    return feature;
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menyimpan fitur ke database: ${error.message}`);
    throw error;
  }
}

/**
 * Mengaktifkan fitur dinamis
 * @param {number} featureId - ID fitur di database
 * @returns {Promise<boolean>} Status keberhasilan
 */
async function enableFeature(featureId) {
  try {
    const database = db();
    
    // Update status di database
    await database.none(`
      UPDATE dynamic_features
      SET enabled = TRUE, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [featureId]);
    
    logger.feature(`Fitur ID ${featureId} berhasil diaktifkan`);
    return true;
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal mengaktifkan fitur: ${error.message}`);
    return false;
  }
}

/**
 * Menonaktifkan fitur dinamis
 * @param {number} featureId - ID fitur di database
 * @returns {Promise<boolean>} Status keberhasilan
 */
async function disableFeature(featureId) {
  try {
    const database = db();
    
    // Update status di database
    await database.none(`
      UPDATE dynamic_features
      SET enabled = FALSE, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [featureId]);
    
    logger.feature(`Fitur ID ${featureId} berhasil dinonaktifkan`);
    return true;
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menonaktifkan fitur: ${error.message}`);
    return false;
  }
}

/**
 * Mendapatkan daftar semua fitur dinamis
 * @returns {Promise<Array>} Daftar fitur
 */
async function getAllFeatures() {
  try {
    const database = db();
    
    // Ambil semua fitur dari database
    const features = await database.manyOrNone(`
      SELECT f.*, u.username, u.first_name, u.last_name
      FROM dynamic_features f
      LEFT JOIN users u ON f.added_by = u.telegram_id
      ORDER BY f.created_at DESC
    `);
    
    return features;
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal mendapatkan daftar fitur: ${error.message}`);
    throw error;
  }
}

module.exports = {
  saveUploadedFile,
  analyzeJsFile,
  saveFeatureToDatabase,
  enableFeature,
  disableFeature,
  getAllFeatures
};
