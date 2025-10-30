/**
 * Loader untuk command default
 * 
 * File ini memuat semua command dasar yang tersedia di bot
 */
const fs = require('fs-extra');
const path = require('path');
const logger = require('../services/logger');

// Memuat command dari direktori
async function loadDefaultCommands() {
  const commands = new Map();
  
  // Load dari direktori user
  await loadFromDir(path.join(__dirname, 'user'), commands);
  
  // Load dari direktori admin
  await loadFromDir(path.join(__dirname, 'admin'), commands);
  
  return commands;
}

// Helper untuk memuat dari direktori tertentu
async function loadFromDir(dirPath, commandsMap) {
  try {
    await fs.ensureDir(dirPath);
    const files = await fs.readdir(dirPath);
    
    for (const file of files) {
      if (file.endsWith('.js')) {
        try {
          const commandPath = path.join(dirPath, file);
          delete require.cache[require.resolve(commandPath)];
          
          const command = require(commandPath);
          if (command.name && command.description && typeof command.execute === 'function') {
            commandsMap.set(command.name, command);
            logger.command(`Command dasar "${command.name}" berhasil dimuat`);
          }
        } catch (error) {
          logger.error(`Gagal memuat command ${file}: ${error.message}`);
        }
      }
    }
  } catch (error) {
    logger.error(`Gagal membaca direktori ${dirPath}: ${error.message}`);
  }
}

module.exports = { loadDefaultCommands };
