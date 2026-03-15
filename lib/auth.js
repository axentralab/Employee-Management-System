import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';

const SECRET = process.env.JWT_SECRET || 'ems-qr-secret-2026';

export function signToken(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: '7d' });
}
export function verifyToken(token) {
  try { return jwt.verify(token, SECRET); } catch { return null; }
}
export async function getSession() {
  const store = await cookies();
  const token = store.get('token')?.value;
  if (!token) return null;
  return verifyToken(token);
}
