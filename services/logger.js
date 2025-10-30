/**
 * Layanan logging dengan format yang rapi
 * 
 * File ini menyediakan fungsi logging dengan emoji dan warna
 * untuk memudahkan membaca log di terminal Termux
 */
const winston = require('winston');
const fs = require('fs-extra');
const chalk = require('chalk');
const path = require('path');
const config = require('../config/config');
const { EMOJI, COLORS } = require('../config/constants');

// Pastikan direktori log ada
fs.ensureDirSync(config.logging.file.path);

// Format untuk console
const consoleFormat = winston.format.printf(({ level, message, timestamp }) => {
  let emoji = '';
  let coloredLevel = '';
  
  switch(level) {
    case 'info':
      emoji = EMOJI.INFO;
      coloredLevel = chalk[COLORS.INFO](level);
      break;
    case 'warn':
      emoji = EMOJI.WARN;
      coloredLevel = chalk[COLORS.WARN](level);
      break;
    case 'error':
      emoji = EMOJI.ERROR;
      coloredLevel = chalk[COLORS.ERROR](level);
      break;
    case 'debug':
      emoji = EMOJI.DEBUG;
      coloredLevel = chalk[COLORS.DEBUG](level);
      break;
    default:
      emoji = '📌';
      coloredLevel = level;
  }
  
  const time = new Date(timestamp).toLocaleTimeString('id-ID');
  return `${emoji} ${chalk.gray(`[${time}]`)} ${coloredLevel}: ${message}`;
});

// Format untuk file
const fileFormat = winston.format.printf(({ level, message, timestamp }) => {
  let emoji = '';
  
  switch(level) {
    case 'info':
      emoji = EMOJI.INFO;
      break;
    case 'warn':
      emoji = EMOJI.WARN;
      break;
    case 'error':
      emoji = EMOJI.ERROR;
      break;
    case 'debug':
      emoji = EMOJI.DEBUG;
      break;
    default:
      emoji = '📌';
  }
  
  const time = new Date(timestamp).toLocaleTimeString('id-ID');
  return `${emoji} [${time}] ${level}: ${message}`;
});

// Konfigurasi transports
const transports = [];

// Console transport
if (config.logging.console.enabled) {
  transports.push(new winston.transports.Console({
    level: config.logging.level,
    format: winston.format.combine(
      winston.format.timestamp(),
      consoleFormat
    )
  }));
}

// File transport
if (config.logging.file.enabled) {
  transports.push(new winston.transports.File({
    filename: path.join(config.logging.file.path, 'error.log'),
    level: 'error',
    format: winston.format.combine(
      winston.format.timestamp(),
      fileFormat
    ),
    maxsize: 10 * 1024 * 1024, // 10MB
    maxFiles: 5
  }));
  
  transports.push(new winston.transports.File({
    filename: path.join(config.logging.file.path, 'combined.log'),
    format: winston.format.combine(
      winston.format.timestamp(),
      fileFormat
    ),
    maxsize: 10 * 1024 * 1024, // 10MB
    maxFiles: 5
  }));
}

// Buat logger
const logger = winston.createLogger({
  level: config.logging.level,
  levels: winston.config.npm.levels,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports
});

// Tambahkan metode untuk screenshot dan log khusus
logger.screenshot = (message, data) => {
  if (data && typeof data === 'object') {
    const formattedData = JSON.stringify(data, null, 2);
    logger.info(`${EMOJI.DEBUG} ${message}\n${formattedData}`);
  } else {
    logger.info(`${EMOJI.DEBUG} ${message}`);
  }
};

logger.command = (message) => {
  logger.info(`${EMOJI.COMMAND} ${message}`);
};

logger.callback = (message) => {
  logger.info(`${EMOJI.CALLBACK} ${message}`);
};

logger.success = (message) => {
  logger.info(`${EMOJI.SUCCESS} ${message}`);
};

logger.admin = (message) => {
  logger.info(`${EMOJI.ADMIN} ${message}`);
};

logger.user = (message) => {
  logger.info(`${EMOJI.USER} ${message}`);
};

logger.feature = (message) => {
  logger.info(`${EMOJI.FEATURE} ${message}`);
};

logger.restart = (message) => {
  logger.info(`${EMOJI.RESTART} ${message}`);
};

logger.database = (message) => {
  logger.info(`${EMOJI.DATABASE} ${message}`);
};

module.exports = logger;
