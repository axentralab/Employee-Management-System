'use client';
import { useState, useEffect, useCallback } from 'react';
import ToastContainer, { useToast } from '@/components/Toast';

const AC = n => { const c=[['#e8f0fe','#6c63ff'],['#def7ec','#22c55e'],['#fde8e8','#ef4444'],['#fdf6b2','#f59e0b'],['#f0f9ff','#06b6d4'],['#fce7f3','#ec4899']]; return c[n.charCodeAt(0)%c.length]; };
const INI = n => n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();

export default function SalaryPage() {
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [overrides, setOverrides] = useState({});
  const [toasts, setToasts] = useState([]);
  const addToast = useToast(setToasts);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/reports/monthly?month=${month}`);
    if (res.status === 401) { window.location.href = '/'; return; }
    setReport(await res.json());
    setOverrides({});
    setLoading(false);
  }, [month]);

  useEffect(() => { load(); }, [load]);

  const getEarned = row => overrides[row.employee.id] !== undefined ? Number(overrides[row.employee.id]) : row.earnedSalary;
  const totalPayroll = report ? report.report.reduce((s,r) => s + getEarned(r), 0) : 0;
  const totalFull = report ? report.report.reduce((s,r) => s + (r.employee.salary||0), 0) : 0;
  const monthName = month ? new Date(month+'-01').toLocaleDateString('en-BD', { month:'long', year:'numeric' }) : '';

  function exportCSV() {
    if (!report) return;
    const header = ['Name','Role','Days Present','Working Days','Attendance %','Total Hours','Avg Hours','Late Days','Full Salary','Earned Salary','Final Amount'];
    const rows = report.report.map(r => [
      r.employee.name, r.employee.role, r.daysPresent, r.workingDays,
      `${r.attendancePct}%`, `${r.totalHours}h`, `${r.avgHours}h`, r.lateDays,
      r.employee.salary, r.earnedSalary, getEarned(r)
    ]);
    const csv = [
      `${monthName} Salary Report`,
      `Total Payroll: ${totalPayroll.toLocaleString()} BDT`,
      '',
      header.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `salary-${month}.csv`;
    a.click();
    addToast('CSV exported!');
  }

  return (
    <div>
      <ToastContainer toasts={toasts} />
      <div className="topbar">
        <div><h1 className="page-title">Salary</h1><p className="page-sub">Monthly payroll calculation & export</p></div>
        <div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}>
          <input type="month" value={month} onChange={e=>setMonth(e.target.value)} style={{width:'auto',padding:'8px 12px',fontSize:'13px'}} />
          <button className="btn btn-ghost" onClick={exportCSV}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Export CSV
          </button>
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
            <div className="stat-card green">
              <div className="stat-num" style={{color:'var(--green)',fontSize:'20px'}}>৳{totalPayroll.toLocaleString()}</div>
              <div className="stat-label">Total Payroll</div>
            </div>
            <div className="stat-card amber">
              <div className="stat-num" style={{color:'var(--amber)',fontSize:'20px'}}>৳{totalFull.toLocaleString()}</div>
              <div className="stat-label">If Full Month</div>
            </div>
            <div className="stat-card red">
              <div className="stat-num" style={{color:'var(--red)',fontSize:'20px'}}>৳{(totalFull-totalPayroll).toLocaleString()}</div>
              <div className="stat-label">Total Deducted</div>
            </div>
          </div>

          <div className="card" style={{overflow:'hidden'}}>
            <div style={{padding:'16px 20px',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:'8px'}}>
              <h2 style={{fontSize:'15px',fontWeight:'600'}}>{monthName} — Payroll Sheet</h2>
              <span style={{fontSize:'12px',color:'var(--text3)'}}>Override final amount if needed</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Employee</th><th>Days</th><th>Attendance</th><th>Hours</th><th>Late</th><th>Full Salary</th><th>Calculated</th><th>Final Amount (৳)</th></tr>
                </thead>
                <tbody>
                  {report.report.map(row => {
                    const [bg,fg] = AC(row.employee.name);
                    const pct = row.attendancePct;
                    const pColor = pct>=90?'var(--green)':pct>=70?'var(--amber)':'var(--red)';
                    return (
                      <tr key={row.employee.id}>
                        <td>
                          <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                            <div className="avatar" style={{background:bg,color:fg}}>{INI(row.employee.name)}</div>
                            <div><div style={{fontWeight:'600'}}>{row.employee.name}</div><div style={{fontSize:'11px',color:'var(--text2)'}}>{row.employee.role}</div></div>
                          </div>
                        </td>
                        <td style={{fontFamily:'var(--mono)'}}>{row.daysPresent}/{row.workingDays}</td>
                        <td><span style={{fontWeight:'700',color:pColor,fontFamily:'var(--mono)'}}>{pct}%</span></td>
                        <td style={{fontFamily:'var(--mono)'}}>{row.totalHours}h</td>
                        <td>{row.lateDays>0?<span className="badge badge-amber">{row.lateDays}d</span>:<span style={{color:'var(--text3)'}}>0</span>}</td>
                        <td style={{color:'var(--text2)',fontFamily:'var(--mono)'}}>৳{row.employee.salary?.toLocaleString()}</td>
                        <td style={{fontFamily:'var(--mono)'}}>৳{row.earnedSalary.toLocaleString()}</td>
                        <td>
                          <input
                            type="number"
                            value={overrides[row.employee.id]!==undefined ? overrides[row.employee.id] : row.earnedSalary}
                            onChange={e=>setOverrides(o=>({...o,[row.employee.id]:e.target.value}))}
                            style={{width:'120px',fontFamily:'var(--mono)',fontWeight:'700',color:'var(--green)',padding:'6px 10px'}}
                          />
                        </td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td colSpan="7" style={{textAlign:'right',fontWeight:'700',fontSize:'14px',padding:'16px 14px',borderTop:'2px solid var(--border2)',color:'var(--text2)'}}>
                      TOTAL PAYROLL
                    </td>
                    <td style={{borderTop:'2px solid var(--border2)',padding:'16px 14px'}}>
                      <span style={{fontFamily:'var(--mono)',fontWeight:'700',fontSize:'17px',color:'var(--green)'}}>৳{totalPayroll.toLocaleString()}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
