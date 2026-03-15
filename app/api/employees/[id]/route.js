import { NextResponse } from 'next/server';
import { readDB, writeDB } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function PUT(req, { params }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = parseInt((await params).id);
  const body = await req.json();
  const db = readDB();
  const idx = db.employees.findIndex(e => e.id === id);
  if (idx === -1) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  db.employees[idx] = { ...db.employees[idx], ...body };
  writeDB(db);
  return NextResponse.json(db.employees[idx]);
}
export async function DELETE(req, { params }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = parseInt((await params).id);
  const db = readDB();
  const idx = db.employees.findIndex(e => e.id === id);
  if (idx === -1) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  db.employees[idx].active = false;
  writeDB(db);
  return NextResponse.json({ success: true });
}
