import jwt from 'jsonwebtoken';

export function verifyJwt(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, message: 'Unauthorized: token missing.' });
  }

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET is missing in environment variables.');
    }
    const payload = jwt.verify(token, secret);
    req.user = { id: payload.sub, role: payload.role, email: payload.email, name: payload.name };
    return next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Unauthorized: invalid or expired token.' });
  }
}

export function requireLandlord(req, res, next) {
  if (!req.user || req.user.role !== 'landlord') {
    return res.status(403).json({ success: false, message: 'Forbidden: landlord access only.' });
  }
  return next();
}
