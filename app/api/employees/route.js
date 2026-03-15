import { NextResponse } from 'next/server';
import { readDB, writeDB } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json(readDB().employees);
}
export async function POST(req) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const db = readDB();
  const emp = { id: db.nextEmpId++, name: body.name, role: body.role, phone: body.phone || '', salary: Number(body.salary) || 0, joinDate: body.joinDate || new Date().toISOString().split('T')[0], active: true };
  db.employees.push(emp);
  writeDB(db);
  return NextResponse.json(emp, { status: 201 });
}
