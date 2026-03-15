import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { readDB } from '@/lib/db';
import { signToken } from '@/lib/auth';

export async function POST(req) {
  const { username, password } = await req.json();
  const db = readDB();
  const user = db.users.find(u => u.username === username);
  if (!user) return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  const token = signToken({ id: user.id, username: user.username, name: user.name, role: user.role });
  const res = NextResponse.json({ success: true, user: { name: user.name, role: user.role } });
  res.cookies.set('token', token, { httpOnly: true, maxAge: 60 * 60 * 24 * 7, path: '/' });
  return res;
}
