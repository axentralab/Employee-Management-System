'use client';
import { useState } from 'react';
import Sidebar from '@/components/Sidebar';

export default function DashboardLayout({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="main">
        {/* Mobile topbar */}
        <div style={{ display: 'none', alignItems: 'center', gap: '12px', padding: '14px 16px', borderBottom: '1px solid var(--border)', background: 'var(--bg2)', position: 'sticky', top: 0, zIndex: 30 }} id="mobile-topbar">
          <button onClick={() => setOpen(true)} style={{ background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', padding: '4px', display: 'flex' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <span style={{ fontWeight: '700', fontSize: '16px' }}>EMS</span>
        </div>
        <div className="page">{children}</div>
      </div>
      <style>{`
        @media (max-width: 768px) {
          #mobile-topbar { display: flex !important; }
        }
      `}</style>
    </div>
  );
}
