import { NextResponse } from 'next/server';
import { readDB, writeDB } from '@/lib/db';
import { getSession } from '@/lib/auth';

function calcHours(entry, exit) {
  if (!entry || !exit) return null;
  const [eh, em] = entry.split(':').map(Number);
  const [xh, xm] = exit.split(':').map(Number);
  return Math.round(((xh * 60 + xm) - (eh * 60 + em)) / 60 * 100) / 100;
}

export async function PUT(req, { params }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = parseInt((await params).id);
  const body = await req.json();
  const db = readDB();
  const idx = db.attendance.findIndex(r => r.id === id);
  if (idx === -1) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  db.attendance[idx] = { ...db.attendance[idx], ...body };
  const r = db.attendance[idx];
  r.hoursWorked = calcHours(r.entryTime, r.exitTime);
  writeDB(db);
  return NextResponse.json(r);
}

export async function DELETE(req, { params }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = parseInt((await params).id);
  const db = readDB();
  db.attendance = db.attendance.filter(r => r.id !== id);
  writeDB(db);
  return NextResponse.json({ success: true });
}
