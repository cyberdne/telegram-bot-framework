/**
 * Setup dan koneksi database PostgreSQL
 * 
 * File ini menangani inisialisasi database dan migrasi awal
 */
const pgp = require('pg-promise')();
const fs = require('fs-extra');
const path = require('path');
const { execSync } = require('child_process');
const config = require('../config/config');
const logger = require('../services/logger');
const { EMOJI } = require('../config/constants');

// Konfigurasi koneksi
const dbConfig = {
  host: config.database.host,
  port: config.database.port,
  database: config.database.database,
  user: config.database.user,
  password: config.database.password
};

let db;

/**
 * Menginisialisasi koneksi database
 * @returns {Object} Instance database
 */
async function initDatabase() {
  try {
    // Cek apakah PostgreSQL berjalan
    try {
      execSync('pg_isready', { stdio: 'ignore' });
    } catch (error) {
      logger.warn(`${EMOJI.DATABASE} PostgreSQL belum berjalan, mencoba memulai...`);
      try {
        execSync('pg_ctl -D /data/data/com.termux/files/usr/var/lib/postgres start', { stdio: 'ignore' });
        logger.info(`${EMOJI.DATABASE} PostgreSQL berhasil dimulai`);
      } catch (startError) {
        throw new Error('Gagal memulai PostgreSQL. Pastikan PostgreSQL terinstal di Termux Anda.');
      }
    }
    
    // Coba koneksi ke database
    db = pgp(dbConfig);
    await db.connect();
    logger.info(`${EMOJI.DATABASE} Berhasil terhubung ke database PostgreSQL`);
    return db;
  } catch (error) {
    // Jika database tidak ada, coba buat database
    if (error.message.includes('does not exist')) {
      logger.warn(`${EMOJI.DATABASE} Database "${dbConfig.database}" tidak ditemukan, mencoba membuat...`);
      
      // Koneksi ke postgres default untuk membuat database baru
      const adminDb = pgp({
        ...dbConfig,
        database: 'postgres'
      });
      
      try {
        await adminDb.none(`CREATE DATABASE ${dbConfig.database}`);
        logger.info(`${EMOJI.DATABASE} Database "${dbConfig.database}" berhasil dibuat`);
        // ✅ Tutup koneksi adminDb saja, jangan tutup seluruh pool pgp
    adminDb.$pool.end();
        // Koneksi ke database yang baru dibuat
        db = pgp(dbConfig);
        await db.connect();
        return db;
      } catch (createError) {
        logger.error(`${EMOJI.ERROR} Gagal membuat database: ${createError.message}`);
        throw createError;
      }
    } else {
      logger.error(`${EMOJI.ERROR} Gagal terhubung ke database: ${error.message}`);
      throw error;
    }
  }
}

/**
 * Menjalankan migrasi database
 * @param {Object} db - Instance database
 */
async function runMigrations(db) {
  logger.info(`${EMOJI.DATABASE} Menjalankan migrasi database...`);
  
  try {
    // Buat tabel migrasi jika belum ada
    await db.none(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Buat tabel users jika belum ada
    await db.none(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        telegram_id BIGINT UNIQUE NOT NULL,
        username VARCHAR(255),
        first_name VARCHAR(255),
        last_name VARCHAR(255),
        is_admin BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Buat tabel dynamic_features jika belum ada
    await db.none(`
      CREATE TABLE IF NOT EXISTS dynamic_features (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        type VARCHAR(50) NOT NULL,
        path VARCHAR(255) NOT NULL,
        content TEXT NOT NULL,
        enabled BOOLEAN DEFAULT TRUE,
        added_by BIGINT REFERENCES users(telegram_id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Jalankan file migrasi di direktori migrations
    const migrationsDir = path.join(__dirname, 'migrations');
    await fs.ensureDir(migrationsDir);
    
    const migrationFiles = await fs.readdir(migrationsDir);
    const appliedMigrations = await db.map('SELECT name FROM migrations', [], row => row.name);
    
    for (const file of migrationFiles.sort()) {
      if (file.endsWith('.js') && !appliedMigrations.includes(file)) {
        logger.info(`${EMOJI.DATABASE} Menjalankan migrasi: ${file}`);
        
        const migration = require(path.join(migrationsDir, file));
        await migration.up(db);
        
        // Catat migrasi yang telah dijalankan
        await db.none('INSERT INTO migrations(name) VALUES($1)', [file]);
        
        logger.info(`${EMOJI.SUCCESS} Migrasi berhasil: ${file}`);
      }
    }
    
    logger.info(`${EMOJI.SUCCESS} Semua migrasi berhasil dijalankan`);
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal menjalankan migrasi: ${error.message}`);
    throw error;
  }
}

/**
 * Mengatur database dan menjalankan migrasi
 */
async function setupDatabase() {
  try {
    const database = await initDatabase();
    await runMigrations(database);
    return database;
  } catch (error) {
    logger.error(`${EMOJI.ERROR} Gagal setup database: ${error.message}`);
    throw error;
  }
}

module.exports = {
  setupDatabase,
  getInstance: () => db
};

