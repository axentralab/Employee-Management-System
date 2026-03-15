'use client';
import { useState, useEffect, useCallback } from 'react';
import ToastContainer, { useToast } from '@/components/Toast';

const AC = n => { const c=[['#e8f0fe','#6c63ff'],['#def7ec','#22c55e'],['#fde8e8','#ef4444'],['#fdf6b2','#f59e0b'],['#f0f9ff','#06b6d4'],['#fce7f3','#ec4899']]; return c[n.charCodeAt(0)%c.length]; };
const INI = n => n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();

export default function AttendancePage() {
  const [emps, setEmps] = useState([]);
  const [att, setAtt] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ entryTime:'', exitTime:'', note:'' });
  const [saving, setSaving] = useState(false);
  const [toasts, setToasts] = useState([]);
  const addToast = useToast(setToasts);

  const load = useCallback(async () => {
    setLoading(true);
    const [e, a] = await Promise.all([fetch('/api/employees'), fetch(`/api/attendance?date=${date}`)]);
    if (e.status === 401) { window.location.href = '/'; return; }
    setEmps(await e.json()); setAtt(await a.json()); setLoading(false);
  }, [date]);

  useEffect(() => { load(); }, [load]);

  async function handleSave(e) {
    e.preventDefault(); setSaving(true);
    const a = modal.att;
    const res = a
      ? await fetch(`/api/attendance/${a.id}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ entryTime:form.entryTime, exitTime:form.exitTime||null, note:form.note }) })
      : await fetch('/api/attendance', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ employeeId:modal.emp.id, date, entryTime:form.entryTime, exitTime:form.exitTime||null, note:form.note }) });
    if (res.ok) { addToast('Saved!'); setModal(null); load(); }
    else addToast('Failed', 'error');
    setSaving(false);
  }

  async function del(id) {
    await fetch(`/api/attendance/${id}`, { method:'DELETE' });
    addToast('Deleted'); load();
  }

  const active = emps.filter(e => e.active);
  const present = new Set(att.map(a => a.employeeId)).size;
  const totalHours = att.reduce((s,a) => s + (a.hoursWorked||0), 0);
  const late = att.filter(a => { if(!a.entryTime) return false; const [h,m]=a.entryTime.split(':').map(Number); return h*60+m>9*60+30; }).length;

  return (
    <div>
      <ToastContainer toasts={toasts} />
      <div className="topbar">
        <div><h1 className="page-title">Attendance Log</h1><p className="page-sub">Daily entry & exit records</p></div>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ width:'auto', padding:'8px 12px', fontSize:'13px' }} />
      </div>

      <div className="grid-stats" style={{ gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))' }}>
        <div className="stat-card green"><div className="stat-num" style={{color:'var(--green)',fontSize:'26px'}}>{present}</div><div className="stat-label">Present</div></div>
        <div className="stat-card red"><div className="stat-num" style={{color:'var(--red)',fontSize:'26px'}}>{active.length-present}</div><div className="stat-label">Absent</div></div>
        <div className="stat-card amber"><div className="stat-num" style={{color:'var(--amber)',fontSize:'26px'}}>{late}</div><div className="stat-label">Late Arrivals</div></div>
        <div className="stat-card cyan"><div className="stat-num" style={{color:'var(--cyan)',fontSize:'22px'}}>{totalHours.toFixed(1)}h</div><div className="stat-label">Total Hours</div></div>
      </div>

      <div className="card" style={{ overflow:'hidden' }}>
        <div style={{ padding:'14px 18px', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <h2 style={{ fontSize:'14px', fontWeight:'600' }}>Records — {date}</h2>
          <span className="badge badge-gray">{active.length} employees</span>
        </div>
        {loading ? <div style={{padding:'48px',textAlign:'center'}}><span className="spinner" /></div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Employee</th><th>Status</th><th>Entry</th><th>Exit</th><th>Hours Worked</th><th>Note</th><th>Actions</th></tr></thead>
              <tbody>
                {active.map(emp => {
                  const a = att.find(x => x.employeeId === emp.id);
                  const [bg,fg] = AC(emp.name);
                  const late = a?.entryTime && (() => { const[h,m]=a.entryTime.split(':').map(Number); return h*60+m>9*60+30; })();
                  return (
                    <tr key={emp.id}>
                      <td>
                        <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                          <div className="avatar" style={{background:bg,color:fg}}>{INI(emp.name)}</div>
                          <div><div style={{fontWeight:'500'}}>{emp.name}</div><div style={{fontSize:'11px',color:'var(--text2)'}}>{emp.role}</div></div>
                        </div>
                      </td>
                      <td>
                        {!a ? <span className="badge badge-red">Absent</span>
                          : !a.exitTime ? <span className="badge badge-green">● Working</span>
                          : <span className="badge badge-gray">Done</span>}
                      </td>
                      <td>
                        {a?.entryTime
                          ? <span style={{fontFamily:'var(--mono)',fontSize:'13px'}}>{a.entryTime}{late&&<span className="badge badge-amber" style={{marginLeft:'6px',padding:'1px 5px',fontSize:'10px'}}>Late</span>}</span>
                          : <span style={{color:'var(--text3)'}}>—</span>}
                      </td>
                      <td>{a?.exitTime ? <span style={{fontFamily:'var(--mono)',fontSize:'13px'}}>{a.exitTime}</span> : <span style={{color:'var(--text3)'}}>—</span>}</td>
                      <td>
                        {a?.hoursWorked != null
                          ? <span style={{fontFamily:'var(--mono)',fontWeight:'700',color:'var(--green)'}}>{a.hoursWorked}h</span>
                          : a?.entryTime ? <span style={{color:'var(--cyan)',fontSize:'12px'}}>Active...</span>
                          : <span style={{color:'var(--text3)'}}>—</span>}
                      </td>
                      <td style={{color:'var(--text2)',fontSize:'12px',maxWidth:'100px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{a?.note||'—'}</td>
                      <td>
                        <div style={{display:'flex',gap:'5px'}}>
                          <button className="btn btn-ghost btn-sm" onClick={() => { setModal({emp,att:a}); setForm({entryTime:a?.entryTime||'',exitTime:a?.exitTime||'',note:a?.note||''}); }}>
                            {a ? 'Edit' : '+ Mark'}
                          </button>
                          {a && <button className="btn btn-danger btn-sm" onClick={() => del(a.id)}>Del</button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <div className="overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'20px'}}>
              <h2 style={{fontSize:'17px',fontWeight:'700'}}>{modal.att?'Edit':'Mark'} — {modal.emp.name}</h2>
              <button onClick={() => setModal(null)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--text2)'}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="form-grid">
                <div className="field"><label>Entry Time *</label><input type="time" value={form.entryTime} onChange={e=>setForm(f=>({...f,entryTime:e.target.value}))} required /></div>
                <div className="field"><label>Exit Time</label><input type="time" value={form.exitTime} onChange={e=>setForm(f=>({...f,exitTime:e.target.value}))} /></div>
                <div className="field" style={{gridColumn:'1/-1'}}><label>Note (optional)</label><input value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))} placeholder="e.g. Sick leave, half day..." /></div>
              </div>
              <div style={{display:'flex',gap:'10px',justifyContent:'flex-end',marginTop:'8px'}}>
                <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving?<span className="spinner" style={{width:'14px',height:'14px'}}/>:'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
