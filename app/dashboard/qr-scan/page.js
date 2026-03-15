'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import ToastContainer, { useToast } from '@/components/Toast';
import jsQR from 'jsqr';

const AC  = n => { const c=[['#e8f0fe','#6c63ff'],['#def7ec','#22c55e'],['#fde8e8','#ef4444'],['#fdf6b2','#f59e0b'],['#f0f9ff','#06b6d4'],['#fce7f3','#ec4899']]; return c[n.charCodeAt(0)%c.length]; };
const INI = n => n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();

function Countdown({ expiresAt }) {
  const [sec, setSec] = useState(Math.max(0, Math.round((expiresAt - Date.now()) / 1000)));
  useEffect(() => {
    const t = setInterval(() => setSec(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  const pct   = (sec / 600) * 100;
  const color = sec > 120 ? 'var(--green)' : sec > 30 ? 'var(--amber)' : 'var(--red)';
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: '12px', color: 'var(--text2)', marginBottom: '5px' }}>Expires in</div>
      <div style={{ fontSize: '22px', fontFamily: 'var(--mono)', fontWeight: '700', color }}>
        {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}
      </div>
      <div className="progress" style={{ marginTop: '8px' }}>
        <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export default function QRScanPage() {
  const [emps, setEmps]           = useState([]);
  const [att, setAtt]             = useState([]);
  const [selected, setSelected]   = useState(null);
  const [qrData, setQrData]       = useState(null);
  const [generating, setGenerating] = useState(false);
  const [cameraOn, setCameraOn]   = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [manualInput, setManualInput] = useState('');
  const [toasts, setToasts]       = useState([]);
  const addToast                  = useToast(setToasts);
  const today                     = new Date().toISOString().split('T')[0];

  const videoRef   = useRef(null);
  const canvasRef  = useRef(null);
  const streamRef  = useRef(null);
  const animRef    = useRef(null);
  const processingRef = useRef(false); // prevents double-fire

  const loadData = useCallback(async () => {
    const [e, a] = await Promise.all([fetch('/api/employees'), fetch(`/api/attendance?date=${today}`)]);
    if (e.status === 401) { window.location.href = '/'; return; }
    setEmps(await e.json());
    setAtt(await a.json());
  }, [today]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => () => stopCamera(), []);

  const activeEmps = emps.filter(e => e.active);

  function getStatus(empId) {
    const a = att.find(x => x.employeeId === empId);
    if (!a) return 'absent';
    if (!a.exitTime) return 'working';
    return 'done';
  }

  // ── Generate QR ──────────────────────────────────────────────────────────
  async function generateQR(emp) {
    setGenerating(true);
    setQrData(null);
    setScanResult(null);
    setSelected(emp);

    const res  = await fetch('/api/qr/generate', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ employeeId: emp.id }),
    });
    const data = await res.json();

    if (res.ok) {
      setQrData(data);
    } else {
      addToast(data.error || 'Failed to generate QR', 'error');
      setSelected(null);
    }
    setGenerating(false);
  }

  // ── Camera ────────────────────────────────────────────────────────────────
  async function startCamera() {
    setScanResult(null);
    processingRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraOn(true);
      // wait one tick so the video element is rendered
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().then(() => {
            animRef.current = requestAnimationFrame(tick);
          });
        }
      });
    } catch {
      addToast('Camera access denied', 'error');
    }
  }

  function stopCamera() {
    if (animRef.current)  { cancelAnimationFrame(animRef.current); animRef.current = null; }
    if (streamRef.current){ streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    setCameraOn(false);
  }

  function tick() {
    if (!streamRef.current) return;
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width  = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx  = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0);
      const img  = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
      if (code && !processingRef.current) {
        processingRef.current = true;
        stopCamera();
        processQR(code.data);
        return;
      }
    }
    animRef.current = requestAnimationFrame(tick);
  }

  // ── Process QR ────────────────────────────────────────────────────────────
  async function processQR(raw) {
    // Validate it is JSON first
    try { JSON.parse(raw); } catch {
      addToast('Not a valid EMS QR code', 'error');
      processingRef.current = false;
      return;
    }

    const res  = await fetch('/api/qr/scan', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ payload: raw }),
    });
    const data = await res.json();

    if (res.ok) {
      setScanResult({ ...data, ok: true });
      addToast(`${data.type === 'entry' ? 'Check-in' : 'Check-out'}: ${data.employeeName}`, 'success');
      setQrData(null);
      setSelected(null);
      loadData();
    } else {
      setScanResult({ ok: false, error: data.error });
      addToast(data.error, 'error');
    }
    processingRef.current = false;
  }

  async function handleManual(e) {
    e.preventDefault();
    if (!manualInput.trim()) return;
    await processQR(manualInput.trim());
    setManualInput('');
  }

  return (
    <div>
      <ToastContainer toasts={toasts} />

      <div className="topbar">
        <div>
          <h1 className="page-title">QR Attendance</h1>
          <p className="page-sub">Generate entry/exit QR codes — employees scan to clock in/out</p>
        </div>
        <button
          className={cameraOn ? 'btn btn-danger' : 'btn btn-ghost'}
          onClick={cameraOn ? stopCamera : startCamera}
        >
          {cameraOn ? (
            <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>Stop Camera</>
          ) : (
            <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>Scan with Camera</>
          )}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px', gap: '20px', alignItems: 'start' }}>

        {/* Left — employee grid */}
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: '14px', fontWeight: '600' }}>Select Employee → Generate QR</h2>
          </div>
          <div style={{ padding: '12px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '8px' }}>
            {activeEmps.map(emp => {
              const status     = getStatus(emp.id);
              const [bg, fg]   = AC(emp.name);
              const isSelected = selected?.id === emp.id;
              const isDone     = status === 'done';
              return (
                <button
                  key={emp.id}
                  onClick={() => !isDone && generateQR(emp)}
                  disabled={generating || isDone}
                  style={{
                    background:  isSelected ? 'var(--primary-l)' : 'var(--surface2)',
                    border:      `1px solid ${isSelected ? 'rgba(108,99,255,0.4)' : 'var(--border)'}`,
                    borderRadius: '10px',
                    padding:     '11px 12px',
                    cursor:      isDone ? 'not-allowed' : 'pointer',
                    display:     'flex',
                    alignItems:  'center',
                    gap:         '10px',
                    textAlign:   'left',
                    opacity:     isDone ? 0.45 : 1,
                    transition:  'all 0.15s',
                  }}
                >
                  <div className="avatar" style={{ background: bg, color: fg, width: '32px', height: '32px', fontSize: '11px', flexShrink: 0 }}>{INI(emp.name)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: '600', fontSize: '13px', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{emp.name}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text2)' }}>{emp.role}</div>
                  </div>
                  {status === 'absent'  && <span className="badge badge-gray"  style={{ fontSize: '10px', padding: '2px 6px', flexShrink: 0 }}>Entry</span>}
                  {status === 'working' && <span className="badge badge-cyan"  style={{ fontSize: '10px', padding: '2px 6px', flexShrink: 0 }}>Exit</span>}
                  {status === 'done'    && <span className="badge badge-green" style={{ fontSize: '10px', padding: '2px 6px', flexShrink: 0 }}>Done</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right — QR + camera + result */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

          {/* Camera feed */}
          {cameraOn && (
            <div className="card" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                <span style={{ fontSize: '13px', color: 'var(--cyan)', fontWeight: '600' }}>● Scanning — point at QR code</span>
              </div>
              <div style={{ position: 'relative', background: '#000' }}>
                <video ref={videoRef} style={{ width: '100%', display: 'block' }} playsInline muted />
                <canvas ref={canvasRef} style={{ display: 'none' }} />
                {/* Corner brackets overlay */}
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                  <div style={{ width: '180px', height: '180px', position: 'relative' }}>
                    {[['top:0,left:0','borderTop,borderLeft'],['top:0,right:0','borderTop,borderRight'],['bottom:0,left:0','borderBottom,borderLeft'],['bottom:0,right:0','borderBottom,borderRight']].map(([pos, borders], i) => {
                      const s = {}; pos.split(',').forEach(p => { const[k,v]=p.split(':'); s[k]=v; });
                      borders.split(',').forEach(b => { s[b] = '3px solid var(--primary)'; });
                      return <div key={i} style={{ position:'absolute', width:'28px', height:'28px', ...s }} />;
                    })}
                    <div style={{ position:'absolute', left:'8px', right:'8px', height:'2px', background:'var(--primary)', boxShadow:'0 0 8px var(--primary)', animation:'scanLine 2s ease-in-out infinite', top:'50%' }} />
                  </div>
                </div>
              </div>
              <style>{`@keyframes scanLine{0%,100%{top:10%}50%{top:88%}}`}</style>
            </div>
          )}

          {/* Scan result */}
          {scanResult && (
            <div className="card" style={{ border: `1px solid ${scanResult.ok ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`, padding: '22px', textAlign: 'center' }}>
              <div style={{ width: '50px', height: '50px', borderRadius: '50%', background: scanResult.ok ? 'var(--green-l)' : 'var(--red-l)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                {scanResult.ok
                  ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                  : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--red)"   strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>}
              </div>
              {scanResult.ok ? (
                <>
                  <div style={{ fontSize: '16px', fontWeight: '700', color: 'var(--green)', marginBottom: '3px' }}>{scanResult.type === 'entry' ? '✓ Checked In' : '✓ Checked Out'}</div>
                  <div style={{ fontWeight: '600', marginBottom: '2px' }}>{scanResult.employeeName}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text2)', marginBottom: '14px' }}>{scanResult.employeeRole}</div>
                  <div style={{ background: 'var(--bg3)', borderRadius: '8px', padding: '12px', fontFamily: 'var(--mono)', fontSize: '13px', textAlign: 'left' }}>
                    {scanResult.type === 'entry' ? (
                      <div>Entry: <strong style={{ color: 'var(--green)' }}>{scanResult.time}</strong></div>
                    ) : (
                      <>
                        <div>Entry: <span style={{ color: 'var(--text2)' }}>{scanResult.entryTime}</span></div>
                        <div style={{ marginTop: '4px' }}>Exit: <span style={{ color: 'var(--red)' }}>{scanResult.exitTime}</span></div>
                        <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--border)', fontSize: '15px' }}>
                          Worked: <strong style={{ color: 'var(--cyan)' }}>{scanResult.hoursWorked}h</strong>
                        </div>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div style={{ fontSize: '14px', color: 'var(--red)', fontWeight: '600' }}>{scanResult.error}</div>
              )}
              <button className="btn btn-ghost" style={{ marginTop: '14px', fontSize: '12px', width: '100%' }} onClick={() => setScanResult(null)}>Dismiss</button>
            </div>
          )}

          {/* Generating spinner */}
          {generating && (
            <div className="card" style={{ padding: '36px', textAlign: 'center' }}>
              <span className="spinner" style={{ margin: '0 auto' }} />
              <div style={{ marginTop: '12px', color: 'var(--text2)', fontSize: '13px' }}>Generating QR...</div>
            </div>
          )}

          {/* Generated QR code */}
          {qrData && !generating && (
            <div className="card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
                {(() => { const [bg,fg]=AC(qrData.employeeName); return <div className="avatar" style={{background:bg,color:fg,width:'38px',height:'38px'}}>{INI(qrData.employeeName)}</div>; })()}
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: '700', fontSize: '14px' }}>{qrData.employeeName}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text2)' }}>{qrData.employeeRole}</div>
                </div>
                <span className={`badge ${qrData.type === 'entry' ? 'badge-green' : 'badge-red'}`}>
                  {qrData.type === 'entry' ? 'ENTRY' : 'EXIT'}
                </span>
              </div>

              {/* QR image */}
              <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                <div style={{ background: 'white', padding: '14px', borderRadius: '10px', display: 'inline-flex' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrData.qrImage} alt="QR Code" style={{ width: '230px', height: '230px', display: 'block' }} />
                </div>
              </div>

              <Countdown expiresAt={qrData.expiresAt} />

              <div style={{ marginTop: '12px', padding: '10px 13px', background: 'var(--bg3)', borderRadius: '8px', fontSize: '12px', color: 'var(--text2)', textAlign: 'center' }}>
                {qrData.type === 'entry' ? 'Employee scans to mark arrival' : 'Employee scans to clock out & log hours'}
              </div>

              <button className="btn btn-ghost" style={{ width: '100%', marginTop: '12px', fontSize: '13px' }} onClick={() => generateQR(selected)}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                Regenerate
              </button>
            </div>
          )}

          {/* Manual input fallback */}
          <div className="card" style={{ padding: '16px' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '10px' }}>Manual Input</div>
            <form onSubmit={handleManual} style={{ display: 'flex', gap: '8px' }}>
              <input
                value={manualInput}
                onChange={e => setManualInput(e.target.value)}
                placeholder='Paste QR data: {"token":"...","employeeId":1,"type":"entry"}'
                style={{ flex: 1, fontSize: '12px', fontFamily: 'var(--mono)' }}
              />
              <button type="submit" className="btn btn-primary btn-sm">Scan</button>
            </form>
          </div>

        </div>
      </div>

      <style>{`
        @media (max-width: 860px) {
          .qr-layout { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}