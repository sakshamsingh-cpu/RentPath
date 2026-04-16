import { db } from '../config/db.js';

export async function createLandlord({ name, email, passwordHash }) {
  const [result] = await db.execute(
    `INSERT INTO users (full_name, email, phone, password_hash, role)
     VALUES (?, ?, ?, ?, 'LANDLORD')`,
    [name, email, null, passwordHash]
  );

  return {
    id: result.insertId,
    name,
    email
  };
}

export async function findLandlordByEmail(email) {
  const [rows] = await db.execute(
    `SELECT user_id, full_name, email, password_hash, role, created_at
     FROM users
     WHERE email = ? AND role = 'LANDLORD'
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

export async function findLandlordById(id) {
  const [rows] = await db.execute(
    `SELECT user_id, full_name, email, role, created_at
     FROM users
     WHERE user_id = ? AND role = 'LANDLORD'
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}
