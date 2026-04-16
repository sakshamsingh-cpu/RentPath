const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env.local') });
require('dotenv').config({ path: path.join(__dirname, 'backend', '.env') });

(async () => {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root',
    database: process.env.DB_NAME || 'rentpath',
  });

  async function addColumnIfMissing(table, column, definition) {
    const [cols] = await db.query(`SHOW COLUMNS FROM ${table} LIKE ?`, [column]);
    if (cols.length === 0) {
      await db.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      console.log(`Added ${table}.${column}`);
    } else {
      console.log(`SKIP: ${table}.${column} already exists`);
    }
  }

  await addColumnIfMissing('applications', 'reference_id', "VARCHAR(20) DEFAULT NULL");
  await addColumnIfMissing('properties', 'property_status', "VARCHAR(20) DEFAULT 'active'");

  await addColumnIfMissing('applications', 'ai_risk_score', 'INT NULL');
  await addColumnIfMissing('applications', 'ai_verdict', 'VARCHAR(255) NULL');
  await addColumnIfMissing('applications', 'ai_analysis_summary', 'TEXT NULL');
  await addColumnIfMissing('applications', 'ai_flags', 'JSON NULL');
  await addColumnIfMissing('applications', 'ai_address_verification', 'JSON NULL');

  await db.query(`CREATE TABLE IF NOT EXISTS application_notes (
    note_id INT AUTO_INCREMENT PRIMARY KEY,
    app_id VARCHAR(100) NOT NULL,
    landlord_id INT DEFAULT NULL,
    note_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_app_id (app_id)
  )`);
  console.log('OK: application_notes table');

  // Backfill reference_id for existing rows
  const [rows] = await db.query('SELECT app_id FROM applications WHERE reference_id IS NULL');
  for (const row of rows) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let ref = 'APP-';
    for (let i = 0; i < 8; i++) ref += chars[Math.floor(Math.random() * chars.length)];
    await db.query('UPDATE applications SET reference_id = ? WHERE app_id = ?', [ref, row.app_id]);
    console.log(`Backfilled reference_id=${ref} for app_id=${row.app_id}`);
  }

  console.log('Migration complete.');
  await db.end();
  process.exit(0);
})();
