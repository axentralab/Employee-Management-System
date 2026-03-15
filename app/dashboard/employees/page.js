'use client';
import { useState, useEffect, useCallback } from 'react';
import ToastContainer, { useToast } from '@/components/Toast';

const AC = n => { const c=[['#e8f0fe','#6c63ff'],['#def7ec','#22c55e'],['#fde8e8','#ef4444'],['#fdf6b2','#f59e0b'],['#f0f9ff','#06b6d4'],['#fce7f3','#ec4899']]; return c[n.charCodeAt(0)%c.length]; };
const INI = n => n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
const EMPTY = { name:'', role:'', phone:'', salary:'', joinDate:new Date().toISOString().split('T')[0] };

export default function EmployeesPage() {
  const [emps, setEmps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [toasts, setToasts] = useState([]);
  const addToast = useToast(setToasts);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/employees');
    if (res.status === 401) { window.location.href = '/'; return; }
    setEmps(await res.json()); setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = emps.filter(e => e.active && (e.name.toLowerCase().includes(search.toLowerCase()) || e.role.toLowerCase().includes(search.toLowerCase())));

  async function handleSave(e) {
    e.preventDefault(); setSaving(true);
    const res = await fetch(editId ? `/api/employees/${editId}` : '/api/employees', {
      method: editId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    });
    if (res.ok) { addToast(editId ? 'Employee updated!' : 'Employee added!'); setModal(null); load(); }
    else addToast('Failed to save', 'error');
    setSaving(false);
  }

  async function handleDelete(id) {
    const res = await fetch(`/api/employees/${id}`, { method: 'DELETE' });
    if (res.ok) { addToast('Employee removed'); setConfirm(null); load(); }
  }

  return (
    <div>
      <ToastContainer toasts={toasts} />
      <div className="topbar">
        <div><h1 className="page-title">Employees</h1><p className="page-sub">Manage your team</p></div>
        <button className="btn btn-primary" onClick={() => { setForm(EMPTY); setEditId(null); setModal('form'); }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Employee
        </button>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '180px' }}>
            <svg style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)', pointerEvents: 'none' }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or role..." style={{ paddingLeft: '34px' }} />
          </div>
          <span className="badge badge-blue">{filtered.length} employees</span>
        </div>
        {loading ? (
          <div style={{ padding: '48px', textAlign: 'center' }}><span className="spinner" /></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Employee</th><th>Role</th><th>Phone</th><th>Monthly Salary</th><th>Joined</th><th>Actions</th></tr></thead>
              <tbody>
                {filtered.map(emp => {
                  const [bg, fg] = AC(emp.name);
                  return (
                    <tr key={emp.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div className="avatar" style={{ background: bg, color: fg }}>{INI(emp.name)}</div>
                          <span style={{ fontWeight: '600' }}>{emp.name}</span>
                        </div>
                      </td>
                      <td><span className="badge badge-blue">{emp.role}</span></td>
                      <td style={{ fontFamily: 'var(--mono)', color: 'var(--text2)', fontSize: '12px' }}>{emp.phone || '—'}</td>
                      <td style={{ fontFamily: 'var(--mono)', fontWeight: '600' }}>৳{emp.salary?.toLocaleString()}</td>
                      <td style={{ color: 'var(--text2)', fontSize: '12px' }}>{emp.joinDate}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => { setForm({ name:emp.name, role:emp.role, phone:emp.phone, salary:emp.salary, joinDate:emp.joinDate }); setEditId(emp.id); setModal('form'); }}>Edit</button>
                          <button className="btn btn-danger btn-sm" onClick={() => setConfirm(emp)}>Remove</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && <tr><td colSpan="6" style={{ textAlign: 'center', color: 'var(--text3)', padding: '40px' }}>No employees found</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal === 'form' && (
        <div className="overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '22px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: '700' }}>{editId ? 'Edit Employee' : 'Add Employee'}</h2>
              <button onClick={() => setModal(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text2)', padding: '4px' }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
            </div>
            <form onSubmit={handleSave}>
              <div style={{ gridColumn: '1/-1' }} className="field">
                <label>Full Name *</label>
                <input value={form.name} onChange={e => setForm(f=>({...f,name:e.target.value}))} placeholder="e.g. Rahim Uddin" required />
              </div>
              <div className="form-grid">
                <div className="field"><label>Role / Position *</label><input value={form.role} onChange={e => setForm(f=>({...f,role:e.target.value}))} placeholder="e.g. Cashier" required /></div>
                <div className="field"><label>Phone</label><input value={form.phone} onChange={e => setForm(f=>({...f,phone:e.target.value}))} placeholder="017XXXXXXXX" /></div>
                <div className="field"><label>Monthly Salary (৳)</label><input type="number" value={form.salary} onChange={e => setForm(f=>({...f,salary:e.target.value}))} placeholder="15000" /></div>
                <div className="field"><label>Join Date</label><input type="date" value={form.joinDate} onChange={e => setForm(f=>({...f,joinDate:e.target.value}))} /></div>
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" style={{width:'14px',height:'14px'}} /> : editId ? 'Save Changes' : 'Add Employee'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirm && (
        <div className="overlay" onClick={() => setConfirm(null)}>
          <div className="modal" style={{ maxWidth: '360px' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: '17px', fontWeight: '700', marginBottom: '10px' }}>Remove Employee?</h2>
            <p style={{ color: 'var(--text2)', fontSize: '14px', marginBottom: '22px' }}>Remove <strong style={{ color: 'var(--text)' }}>{confirm.name}</strong>? Attendance history will be preserved.</p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(confirm.id)}>Remove</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
