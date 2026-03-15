'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

const AC = n => { const c=[['#e8f0fe','#6c63ff'],['#def7ec','#22c55e'],['#fde8e8','#ef4444'],['#fdf6b2','#f59e0b'],['#f0f9ff','#06b6d4'],['#fce7f3','#ec4899']]; return c[n.charCodeAt(0)%c.length]; };
const INI = n => n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();

export default function DashboardPage() {
  const [emps, setEmps] = useState([]);
  const [att, setAtt] = useState([]);
  const [loading, setLoading] = useState(true);
  const today = new Date().toISOString().split('T')[0];
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-BD', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const timeStr = now.toLocaleTimeString('en-BD', { hour: '2-digit', minute: '2-digit' });

  const load = useCallback(async () => {
    setLoading(true);
    const [e, a] = await Promise.all([fetch('/api/employees'), fetch(`/api/attendance?date=${today}`)]);
    if (e.status === 401) { window.location.href = '/'; return; }
    setEmps(await e.json()); setAtt(await a.json()); setLoading(false);
  }, [today]);

  useEffect(() => { load(); }, [load]);

  const active = emps.filter(e => e.active);
  const present = new Set(att.map(a => a.employeeId)).size;
  const working = att.filter(a => a.entryTime && !a.exitTime).length;
  const absent = active.length - present;

  return (
    <div>
      <div className="topbar">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-sub">{dateStr} · {timeStr}</p>
        </div>
        <Link href="/dashboard/qr-scan" className="btn btn-primary">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="7" y="7" width="1" height="1" fill="currentColor"/><rect x="18" y="7" width="1" height="1" fill="currentColor"/><rect x="7" y="18" width="1" height="1" fill="currentColor"/></svg>
          QR Attendance
        </Link>
      </div>

      <div className="grid-stats">
        <div className="stat-card blue">
          <div className="stat-icon" style={{ background: 'var(--primary-l)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
          </div>
          <div className="stat-num" style={{ color: 'var(--primary)' }}>{active.length}</div>
          <div className="stat-label">Total Staff</div>
        </div>
        <div className="stat-card green">
          <div className="stat-icon" style={{ background: 'var(--green-l)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <div className="stat-num" style={{ color: 'var(--green)' }}>{present}</div>
          <div className="stat-label">Present Today</div>
        </div>
        <div className="stat-card cyan">
          <div className="stat-icon" style={{ background: 'var(--cyan-l)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--cyan)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <div className="stat-num" style={{ color: 'var(--cyan)' }}>{working}</div>
          <div className="stat-label">Currently Working</div>
        </div>
        <div className="stat-card red">
          <div className="stat-icon" style={{ background: 'var(--red-l)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--red)" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </div>
          <div className="stat-num" style={{ color: 'var(--red)' }}>{absent}</div>
          <div className="stat-label">Absent</div>
        </div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: '15px', fontWeight: '600' }}>Today&apos;s Status</h2>
          <span className="badge badge-blue">{today}</span>
        </div>
        {loading ? (
          <div style={{ padding: '48px', textAlign: 'center' }}><span className="spinner" /></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Employee</th><th>Entry</th><th>Exit</th><th>Hours</th><th>Status</th></tr></thead>
              <tbody>
                {active.map(emp => {
                  const a = att.find(x => x.employeeId === emp.id);
                  const [bg, fg] = AC(emp.name);
                  const late = a?.entryTime && (() => { const [h,m]=a.entryTime.split(':').map(Number); return h*60+m>9*60+30; })();
                  return (
                    <tr key={emp.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div className="avatar" style={{ background: bg, color: fg }}>{INI(emp.name)}</div>
                          <div>
                            <div style={{ fontWeight: '500' }}>{emp.name}</div>
                            <div style={{ fontSize: '12px', color: 'var(--text2)' }}>{emp.role}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        {a?.entryTime
                          ? <span style={{ fontFamily: 'var(--mono)', fontSize: '13px' }}>{a.entryTime}{late && <span className="badge badge-amber" style={{ marginLeft: '6px', padding: '1px 6px', fontSize: '10px' }}>Late</span>}</span>
                          : <span style={{ color: 'var(--text3)' }}>—</span>}
                      </td>
                      <td>
                        {a?.exitTime
                          ? <span style={{ fontFamily: 'var(--mono)', fontSize: '13px' }}>{a.exitTime}</span>
                          : <span style={{ color: 'var(--text3)' }}>—</span>}
                      </td>
                      <td>
                        {a?.hoursWorked != null
                          ? <span style={{ fontFamily: 'var(--mono)', fontWeight: '600', color: 'var(--green)' }}>{a.hoursWorked}h</span>
                          : a?.entryTime
                          ? <span style={{ color: 'var(--cyan)', fontSize: '12px' }}>Active</span>
                          : <span style={{ color: 'var(--text3)' }}>—</span>}
                      </td>
                      <td>
                        {!a ? <span className="badge badge-red">Absent</span>
                          : !a.exitTime ? <span className="badge badge-green">● Working</span>
                          : <span className="badge badge-gray">Done</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
