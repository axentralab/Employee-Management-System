import { NextResponse } from 'next/server';
import { readDB, writeDB } from '@/lib/db';

function calcHours(entry, exit) {
  if (!entry || !exit) return null;
  const [eh, em] = entry.split(':').map(Number);
  const [xh, xm] = exit.split(':').map(Number);
  const diff = (xh * 60 + xm) - (eh * 60 + em);
  return Math.round(diff / 60 * 100) / 100;
}

// Public endpoint — no auth needed (employee scans on their phone)
export async function POST(req) {
  const body = await req.json();
  let parsed;
  try {
    parsed = typeof body.payload === 'string' ? JSON.parse(body.payload) : body.payload;
  } catch {
    return NextResponse.json({ error: 'Invalid QR data' }, { status: 400 });
  }

  const { token, employeeId, type } = parsed;
  const db = readDB();
  const now = Date.now();

  // Find token
  const qrIdx = db.qrTokens.findIndex(t => t.token === token && t.employeeId === employeeId && t.type === type);
  if (qrIdx === -1) return NextResponse.json({ error: 'Invalid QR code' }, { status: 400 });

  const qr = db.qrTokens[qrIdx];
  if (qr.used) return NextResponse.json({ error: 'QR code already used' }, { status: 400 });
  if (now > qr.expiresAt) return NextResponse.json({ error: 'QR code expired. Please generate a new one.' }, { status: 400 });

  const emp = db.employees.find(e => e.id === employeeId);
  if (!emp) return NextResponse.json({ error: 'Employee not found' }, { status: 404 });

  const today = new Date().toISOString().split('T')[0];
  const timeNow = new Date().toTimeString().slice(0, 5);

  let attendance;

  if (type === 'entry') {
    // Check if already entered
    const existing = db.attendance.find(a => a.employeeId === employeeId && a.date === today);
    if (existing?.entryTime) return NextResponse.json({ error: 'Already checked in today' }, { status: 400 });

    if (existing) {
      existing.entryTime = timeNow;
      attendance = existing;
    } else {
      attendance = { id: db.nextAttId++, employeeId, date: today, entryTime: timeNow, exitTime: null, hoursWorked: null, note: '' };
      db.attendance.push(attendance);
    }
  } else {
    // exit
    const attIdx = db.attendance.findIndex(a => a.employeeId === employeeId && a.date === today);
    if (attIdx === -1) return NextResponse.json({ error: 'No entry found for today' }, { status: 400 });
    const att = db.attendance[attIdx];
    if (att.exitTime) return NextResponse.json({ error: 'Already checked out today' }, { status: 400 });
    att.exitTime = timeNow;
    att.hoursWorked = calcHours(att.entryTime, timeNow);
    attendance = att;
  }

  // Mark token used
  db.qrTokens[qrIdx].used = true;
  writeDB(db);

  return NextResponse.json({
    success: true,
    type,
    employeeName: emp.name,
    employeeRole: emp.role,
    time: timeNow,
    date: today,
    hoursWorked: attendance.hoursWorked,
    entryTime: attendance.entryTime,
    exitTime: attendance.exitTime,
  });
}
