import { NextResponse } from 'next/server';
import { readDB } from '@/lib/db';
import { getSession } from '@/lib/auth';

function getWorkingDays(year, month) {
  const days = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= days; d++) {
    const day = new Date(year, month - 1, d).getDay();
    if (day !== 5 && day !== 6) count++; // Bangladesh: Fri+Sat off
  }
  return count;
}

export async function GET(req) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const month = searchParams.get('month');
  if (!month) return NextResponse.json({ error: 'month required' }, { status: 400 });
  const [year, mon] = month.split('-').map(Number);
  const workingDays = getWorkingDays(year, mon);
  const db = readDB();
  const records = db.attendance.filter(r => r.date?.startsWith(month));

  const report = db.employees.filter(e => e.active).map(emp => {
    const recs = records.filter(r => r.employeeId === emp.id);
    const daysPresent = recs.length;
    const totalHours = recs.reduce((s, r) => s + (r.hoursWorked || 0), 0);
    const avgHours = daysPresent > 0 ? Math.round(totalHours / daysPresent * 100) / 100 : 0;
    const attendancePct = workingDays > 0 ? Math.round(daysPresent / workingDays * 100) : 0;
    const earnedSalary = workingDays > 0 ? Math.round(emp.salary / workingDays * daysPresent) : 0;
    const lateDays = recs.filter(r => { if (!r.entryTime) return false; const [h,m]=r.entryTime.split(':').map(Number); return h*60+m>9*60+30; }).length;
    return { employee: emp, daysPresent, workingDays, totalHours: Math.round(totalHours*100)/100, avgHours, attendancePct, earnedSalary, lateDays, records: recs };
  });

  return NextResponse.json({ month, workingDays, report });
}
