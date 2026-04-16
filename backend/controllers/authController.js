import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createLandlord, findLandlordByEmail, findLandlordById } from '../models/landlordModel.js';

function signToken(landlord) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is missing in environment variables.');
  }

  return jwt.sign(
    { sub: landlord.id, role: 'landlord', email: landlord.email, name: landlord.name },
    secret,
    { expiresIn: '7d' }
  );
}

export async function registerLandlord(req, res) {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await findLandlordByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email is already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const landlord = await createLandlord({
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash
    });

    const token = signToken({
      id: landlord.user_id,
      name: landlord.full_name,
      email: landlord.email
    });
    return res.status(201).json({
      success: true,
      message: 'Landlord registered successfully.',
      token,
      landlord
    });
  } catch (error) {
    console.error('[Auth] registerLandlord error:', error);
    return res.status(500).json({ success: false, message: 'Failed to register landlord.' });
  }
}

export async function loginLandlord(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const landlord = await findLandlordByEmail(normalizedEmail);
    if (!landlord) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isValid = await bcrypt.compare(password, landlord.password_hash);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Invalid password.' });
    }

    const token = signToken(landlord);
    return res.json({
      success: true,
      message: 'Login successful.',
      token,
      landlord: {
        id: landlord.user_id,
        name: landlord.full_name,
        email: landlord.email,
        created_at: landlord.created_at
      }
    });
  } catch (error) {
    console.error('[Auth] loginLandlord error:', error);
    return res.status(500).json({ success: false, message: 'Failed to login.' });
  }
}

export async function getCurrentLandlord(req, res) {
  try {
    const landlord = await findLandlordById(req.user.id);
    if (!landlord) {
      return res.status(404).json({ success: false, message: 'Landlord not found.' });
    }
    return res.json({
      success: true,
      landlord: {
        id: landlord.user_id,
        name: landlord.full_name,
        email: landlord.email,
        created_at: landlord.created_at
      }
    });
  } catch (error) {
    console.error('[Auth] getCurrentLandlord error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch landlord profile.' });
  }
}
