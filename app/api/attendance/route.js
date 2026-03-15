import { NextResponse } from 'next/server';
import { readDB, writeDB } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function GET(req) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const date = searchParams.get('date');
  const month = searchParams.get('month');
  const empId = searchParams.get('empId');
  const db = readDB();
  let records = db.attendance;
  if (date) records = records.filter(r => r.date === date);
  if (month) records = records.filter(r => r.date?.startsWith(month));
  if (empId) records = records.filter(r => r.employeeId === parseInt(empId));
  return NextResponse.json(records);
}
