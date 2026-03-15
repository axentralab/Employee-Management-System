'use client';
import { useState, useEffect, useCallback } from 'react';

const AC = n => { const c=[['#e8f0fe','#6c63ff'],['#def7ec','#22c55e'],['#fde8e8','#ef4444'],['#fdf6b2','#f59e0b'],['#f0f9ff','#06b6d4'],['#fce7f3','#ec4899']]; return c[n.charCodeAt(0)%c.length]; };
const INI = n => n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();

export default function ReportsPage() {
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/reports/monthly?month=${month}`);
    if (res.status === 401) { window.location.href = '/'; return; }
    setReport(await res.json()); setLoading(false);
  }, [month]);

  useEffect(() => { load(); }, [load]);

  const monthName = new Date(month+'-01').toLocaleDateString('en-BD', { month:'long', year:'numeric' });

  return (
    <div>
      <div className="topbar">
        <div><h1 className="page-title">Monthly Reports</h1><p className="page-sub">Attendance summary & performance</p></div>
        <div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}>
          <input type="month" value={month} onChange={e=>setMonth(e.target.value)} style={{width:'auto',padding:'8px 12px',fontSize:'13px'}} />
          <button className="btn btn-ghost" onClick={() => window.print()}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
            Print
          </button>
        </div>
      </div>

      {loading ? <div style={{padding:'60px',textAlign:'center'}}><span className="spinner" /></div> : report && (
        <>
          <div className="grid-stats">
            <div className="stat-card blue"><div className="stat-num" style={{color:'var(--primary)'}}>{report.report.length}</div><div className="stat-label">Employees</div></div>
            <div className="stat-card green"><div className="stat-num" style={{color:'var(--green)'}}>{report.workingDays}</div><div className="stat-label">Working Days</div></div>
            <div className="stat-card amber"><div className="stat-num" style={{color:'var(--amber)'}}>{report.report.length>0?Math.round(report.report.reduce((s,r)=>s+r.attendancePct,0)/report.report.length):0}%</div><div className="stat-label">Avg Attendance</div></div>
            <div className="stat-card cyan"><div className="stat-num" style={{color:'var(--cyan)',fontSize:'20px'}}>৳{report.report.reduce((s,r)=>s+r.earnedSalary,0).toLocaleString()}</div><div className="stat-label">Total Payroll</div></div>
          </div>

          <div className="card" style={{overflow:'hidden'}}>
            <div style={{padding:'16px 20px',borderBottom:'1px solid var(--border)'}}>
              <h2 style={{fontSize:'15px',fontWeight:'600'}}>{monthName} — Employee Summary</h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Employee</th><th>Days Present</th><th>Attendance</th><th>Total Hours</th><th>Avg/Day</th><th>Late</th><th>Earned</th><th></th></tr></thead>
                <tbody>
                  {report.report.map((row, index) => {
                    const [bg,fg] = AC(row.employee.name);
                    const pct = row.attendancePct;
                    const color = pct>=90?'var(--green)':pct>=70?'var(--amber)':'var(--red)';
                    return (
                      <>
                        <tr key={index}>
                          <td>
                            <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                              <div className="avatar" style={{background:bg,color:fg}}>{INI(row.employee.name)}</div>
                              <div><div style={{fontWeight:'600'}}>{row.employee.name}</div><div style={{fontSize:'11px',color:'var(--text2)'}}>{row.employee.role}</div></div>
                            </div>
                          </td>
                          <td><strong style={{fontFamily:'var(--mono)'}}>{row.daysPresent}</strong><span style={{color:'var(--text3)',fontFamily:'var(--mono)'}}> /{row.workingDays}</span></td>
                          <td>
                            <div style={{display:'flex',alignItems:'center',gap:'8px'}}>
                              <div className="progress" style={{width:'50px'}}><div className="progress-fill" style={{width:`${pct}%`,background:color}}/></div>
                              <span style={{fontWeight:'700',color,fontFamily:'var(--mono)',fontSize:'12px'}}>{pct}%</span>
                            </div>
                          </td>
                          <td><span style={{fontFamily:'var(--mono)',fontWeight:'600'}}>{row.totalHours}h</span></td>
                          <td><span style={{fontFamily:'var(--mono)',color:'var(--text2)'}}>{row.avgHours}h</span></td>
                          <td>{row.lateDays>0?<span className="badge badge-amber">{row.lateDays}d late</span>:<span className="badge badge-green">On time</span>}</td>
                          <td><strong style={{color:'var(--green)',fontFamily:'var(--mono)'}}>৳{row.earnedSalary.toLocaleString()}</strong></td>
                          <td>
                            <button className="btn btn-ghost btn-sm" onClick={()=>setExpanded(expanded===row.employee.id?null:row.employee.id)}>
                              {expanded===row.employee.id?'▲':'▼'}
                            </button>
                          </td>
                        </tr>
                        {expanded===row.employee.id && (
                          <tr key={`${row.employee.id}-d`}>
                            <td colSpan="8" style={{background:'var(--bg3)',padding:'14px 18px'}}>
                              <div style={{fontSize:'11px',fontWeight:'700',color:'var(--text2)',marginBottom:'10px',textTransform:'uppercase',letterSpacing:'0.06em'}}>Daily Records</div>
                              <div style={{display:'flex',flexWrap:'wrap',gap:'6px'}}>
                                {row.records.length===0
                                  ? <span style={{color:'var(--text3)',fontSize:'13px'}}>No records this month</span>
                                  : row.records.map(r=>(
                                    <div key={r.id} style={{background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'8px',padding:'8px 12px',fontSize:'12px',fontFamily:'var(--mono)'}}>
                                      <div style={{fontWeight:'600',color:'var(--text)'}}>{r.date}</div>
                                      <div style={{color:'var(--text2)',marginTop:'2px'}}>{r.entryTime||'—'} → {r.exitTime||'—'}</div>
                                      <div style={{color:'var(--cyan)',fontWeight:'700',marginTop:'2px'}}>{r.hoursWorked!=null?`${r.hoursWorked}h`:'Active'}</div>
                                    </div>
                                  ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
