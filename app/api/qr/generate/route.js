import { NextResponse } from 'next/server';
import { readDB, writeDB } from '@/lib/db';
import { getSession } from '@/lib/auth';
import QRCode from 'qrcode';
import crypto from 'crypto';

function calcHours(entry, exit) {
  if (!entry || !exit) return null;
  const [eh, em] = entry.split(':').map(Number);
  const [xh, xm] = exit.split(':').map(Number);
  return Math.round(((xh * 60 + xm) - (eh * 60 + em)) / 60 * 100) / 100;
}

export async function POST(req) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { employeeId } = await req.json();
  const db = readDB();
  const emp = db.employees.find(e => e.id === employeeId && e.active);
  if (!emp) return NextResponse.json({ error: 'Employee not found' }, { status: 404 });

  const today = new Date().toISOString().split('T')[0];
  const todayAtt = db.attendance.find(a => a.employeeId === employeeId && a.date === today);

  // Determine type: if no entry today → entry QR, if entry but no exit → exit QR
  const type = (!todayAtt || !todayAtt.entryTime) ? 'entry' : 'exit';
  if (todayAtt?.exitTime) {
    return NextResponse.json({ error: 'Employee already completed attendance today', completed: true }, { status: 400 });
  }

  // Expire old unused tokens for this employee+type
  const now = Date.now();
  db.qrTokens = db.qrTokens.filter(t => !(t.employeeId === employeeId && t.type === type && !t.used));

  // Create new token (valid 10 minutes)
  const token = crypto.randomBytes(24).toString('hex');
  const qrData = { token, employeeId, type };
  const expiresAt = now + 10 * 60 * 1000;

  db.qrTokens.push({ id: db.nextQrId++, token, employeeId, type, createdAt: now, expiresAt, used: false });
  writeDB(db);

  // Generate QR image as base64
  const qrPayload = JSON.stringify(qrData);
  const qrImage = await QRCode.toDataURL(qrPayload, {
    width: 280, margin: 2,
    color: { dark: '#000000', light: '#ffffff' }
  });

  return NextResponse.json({
    qrImage,
    token,
    type,
    employeeId,
    employeeName: emp.name,
    employeeRole: emp.role,
    expiresAt,
    expiresIn: 600, // seconds
    todayAtt: todayAtt || null
  });
}
