import { NextResponse } from 'next/server';
import { readDB, writeDB } from '@/lib/db';

function calcHours(entry, exit) {
  if (!entry || !exit) return null;
  const [eh, em] = entry.split(':').map(Number);
  const [xh, xm] = exit.split(':').map(Number);
  const diff = (xh * 60 + xm) - (eh * 60 + em);
  return Math.round(diff / 60 * 100) / 100;
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  let parsed;
  try {
    parsed = typeof body.payload === 'string' ? JSON.parse(body.payload) : body.payload;
  } catch {
    return NextResponse.json({ error: 'Invalid QR data' }, { status: 400 });
  }

  if (!parsed?.token || parsed?.employeeId === undefined || !parsed?.type) {
    return NextResponse.json({ error: 'QR code is missing required fields' }, { status: 400 });
  }

  const token      = String(parsed.token);
  const employeeId = Number(parsed.employeeId);
  const type       = String(parsed.type);

  if (!['entry', 'exit'].includes(type)) {
    return NextResponse.json({ error: 'Invalid QR type' }, { status: 400 });
  }

  const db  = readDB();
  const now = Date.now();

  const qrIdx = db.qrTokens.findIndex(t =>
    String(t.token)      === token &&
    Number(t.employeeId) === employeeId &&
    String(t.type)       === type
  );

  if (qrIdx === -1) {
    return NextResponse.json({ error: 'QR code not found — please regenerate' }, { status: 400 });
  }

  const qr = db.qrTokens[qrIdx];

  if (qr.used) {
    return NextResponse.json({ error: 'This QR code has already been used' }, { status: 400 });
  }
  if (now > qr.expiresAt) {
    return NextResponse.json({ error: 'QR code expired — please generate a new one' }, { status: 400 });
  }

  const emp = db.employees.find(e => Number(e.id) === employeeId);
  if (!emp) {
    return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
  }

  const today   = new Date().toISOString().split('T')[0];
  const timeNow = new Date().toTimeString().slice(0, 5);
  let attendance;

  if (type === 'entry') {
    const existing = db.attendance.find(
      a => Number(a.employeeId) === employeeId && a.date === today
    );
    if (existing?.entryTime) {
      return NextResponse.json({ error: 'Already checked in today' }, { status: 400 });
    }
    if (existing) {
      existing.entryTime = timeNow;
      attendance = existing;
    } else {
      attendance = { id: db.nextAttId++, employeeId, date: today, entryTime: timeNow, exitTime: null, hoursWorked: null, note: '' };
      db.attendance.push(attendance);
    }
  } else {
    const attIdx = db.attendance.findIndex(
      a => Number(a.employeeId) === employeeId && a.date === today
    );
    if (attIdx === -1) {
      return NextResponse.json({ error: 'No check-in found for today — scan Entry QR first' }, { status: 400 });
    }
    const att = db.attendance[attIdx];
    if (att.exitTime) {
      return NextResponse.json({ error: 'Already checked out today' }, { status: 400 });
    }
    att.exitTime   = timeNow;
    att.hoursWorked = calcHours(att.entryTime, timeNow);
    attendance = att;
  }

  db.qrTokens[qrIdx].used = true;
  writeDB(db);

  return NextResponse.json({
    success:      true,
    type,
    employeeName: emp.name,
    employeeRole: emp.role,
    time:         timeNow,
    date:         today,
    hoursWorked:  attendance.hoursWorked,
    entryTime:    attendance.entryTime,
    exitTime:     attendance.exitTime,
  });
}