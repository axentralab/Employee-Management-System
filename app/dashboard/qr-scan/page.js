'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import ToastContainer, { useToast } from '@/components/Toast';
import jsQR from 'jsqr';

const AC = n => { const c=[['#e8f0fe','#6c63ff'],['#def7ec','#22c55e'],['#fde8e8','#ef4444'],['#fdf6b2','#f59e0b'],['#f0f9ff','#06b6d4'],['#fce7f3','#ec4899']]; return c[n.charCodeAt(0)%c.length]; };
const INI = n => n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();

function Countdown({ expiresAt }) {
  const [sec, setSec] = useState(Math.max(0, Math.round((expiresAt - Date.now()) / 1000)));
  useEffect(() => {
    const t = setInterval(() => setSec(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  const pct = (sec / 600) * 100;
  const color = sec > 120 ? 'var(--green)' : sec > 30 ? 'var(--amber)' : 'var(--red)';
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: '13px', color: 'var(--text2)', marginBottom: '6px' }}>QR expires in</div>
      <div style={{ fontSize: '22px', fontFamily: 'var(--mono)', fontWeight: '700', color }}>{Math.floor(sec/60)}:{String(sec%60).padStart(2,'0')}</div>
      <div className="progress" style={{ marginTop: '8px', width: '100%' }}>
        <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export default function QRScanPage() {
  const [emps, setEmps] = useState([]);
  const [selected, setSelected] = useState(null);
  const [qrData, setQrData] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [scanMode, setScanMode] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [toasts, setToasts] = useState([]);
  const addToast = useToast(setToasts);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const animRef = useRef(null);
  const today = new Date().toISOString().split('T')[0];
  const [att, setAtt] = useState([]);

  useEffect(() => {
    (async () => {
      const [e, a] = await Promise.all([fetch('/api/employees'), fetch(`/api/attendance?date=${today}`)]);
      if (e.status === 401) { window.location.href = '/'; return; }
      setEmps(await e.json());
      setAtt(await a.json());
    })();
  }, [today]);

  const activeEmps = emps.filter(e => e.active);

  async function generateQR(emp) {
    setGenerating(true); setQrData(null); setScanResult(null);
    const res = await fetch('/api/qr/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ employeeId: emp.id }) });
    const data = await res.json();
    if (res.ok) { setQrData(data); setSelected(emp); }
    else addToast(data.error || 'Failed to generate QR', 'error');
    setGenerating(false);
  }

  // Camera QR scanner
  async function startScanner() {
    setScanMode(true); setScanResult(null); setScanning(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        scanFrame();
      }
    } catch (err) {
      addToast('Camera access denied. Please allow camera permission.', 'error');
      setScanMode(false);
    }
  }

  function stopScanner() {
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    if (animRef.current) { cancelAnimationFrame(animRef.current); animRef.current = null; }
    setScanMode(false);
  }

  function scanFrame() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });
      if (code) {
        processQR(code.data);
        return;
      }
    }
    animRef.current = requestAnimationFrame(scanFrame);
  }

  async function processQR(raw) {
    if (scanning) return;
    setScanning(true);
    stopScanner();
    const res = await fetch('/api/qr/scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ payload: raw }) });
    const data = await res.json();
    if (res.ok) {
      setScanResult({ ...data, success: true });
      addToast(`${data.type === 'entry' ? 'Check-in' : 'Check-out'} successful for ${data.employeeName}!`, 'success');
      const a = await fetch(`/api/attendance?date=${today}`);
      setAtt(await a.json());
    } else {
      setScanResult({ error: data.error, success: false });
      addToast(data.error, 'error');
    }
  }

  // Manual text scan
  const [manualInput, setManualInput] = useState('');
  async function handleManualScan(e) {
    e.preventDefault();
    if (!manualInput.trim()) return;
    await processQR(manualInput.trim());
    setManualInput('');
  }

  function getStatus(emp) {
    const a = att.find(x => x.employeeId === emp.id);
    if (!a) return 'absent';
    if (!a.exitTime) return 'working';
    return 'done';
  }

  return (
    <div>
      <ToastContainer toasts={toasts} />
      <div className="topbar">
        <div>
          <h1 className="page-title">QR Attendance</h1>
          <p className="page-sub">Generate QR codes for entry/exit or scan with camera</p>
        </div>
        <button className="btn btn-ghost" onClick={scanMode ? stopScanner : startScanner} style={scanMode ? { color: 'var(--red)', borderColor: 'rgba(239,68,68,0.3)' } : {}}>
          {scanMode ? (
            <><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>Stop Camera</>
          ) : (
            <><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>Scan Camera</>
          )}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,360px)', gap: '20px', alignItems: 'start' }}>

        {/* Left: Employee list */}
        <div>
          <div className="card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
              <h2 style={{ fontSize: '14px', fontWeight: '600' }}>Select Employee — Generate QR</h2>
            </div>
            <div style={{ padding: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '8px' }}>
                {activeEmps.map(emp => {
                  const status = getStatus(emp);
                  const [bg, fg] = AC(emp.name);
                  const isSelected = selected?.id === emp.id;
                  return (
                    <button
                      key={emp.id}
                      onClick={() => generateQR(emp)}
                      disabled={generating || status === 'done'}
                      style={{
                        background: isSelected ? 'var(--primary-l)' : 'var(--surface2)',
                        border: `1px solid ${isSelected ? 'rgba(108,99,255,0.4)' : 'var(--border)'}`,
                        borderRadius: '10px', padding: '12px', cursor: status === 'done' ? 'not-allowed' : 'pointer',
                        display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left',
                        opacity: status === 'done' ? 0.5 : 1, transition: 'all 0.15s', width: '100%'
                      }}
                    >
                      <div className="avatar" style={{ background: bg, color: fg, width: '34px', height: '34px', fontSize: '11px' }}>{INI(emp.name)}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: '600', fontSize: '13px', color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{emp.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text2)' }}>{emp.role}</div>
                      </div>
                      <div>
                        {status === 'absent' && <span className="badge badge-gray" style={{ fontSize: '10px', padding: '2px 6px' }}>Entry</span>}
                        {status === 'working' && <span className="badge badge-cyan" style={{ fontSize: '10px', padding: '2px 6px' }}>Exit</span>}
                        {status === 'done' && <span className="badge badge-green" style={{ fontSize: '10px', padding: '2px 6px' }}>Done</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: QR display + Scanner */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Camera Scanner */}
          {scanMode && (
            <div className="card" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
                <h2 style={{ fontSize: '14px', fontWeight: '600', color: 'var(--cyan)' }}>● Camera Active — Point at QR Code</h2>
              </div>
              <div style={{ position: 'relative' }}>
                <video ref={videoRef} style={{ width: '100%', display: 'block', background: '#000' }} playsInline muted />
                <canvas ref={canvasRef} style={{ display: 'none' }} />
                <div className="scan-line" />
                <div style={{ position: 'absolute', inset: 0, border: '2px solid var(--cyan)', opacity: 0.3, borderRadius: 0, pointerEvents: 'none' }} />
              </div>
            </div>
          )}

          {/* Scan Result */}
          {scanResult && (
            <div className="card" style={{ border: `1px solid ${scanResult.success ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}` }}>
              <div style={{ padding: '20px', textAlign: 'center' }}>
                {scanResult.success ? (
                  <>
                    <div style={{ width: '52px', height: '52px', background: 'var(--green-l)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                    </div>
                    <div style={{ fontSize: '16px', fontWeight: '700', color: 'var(--green)', marginBottom: '4px' }}>{scanResult.type === 'entry' ? 'Checked In!' : 'Checked Out!'}</div>
                    <div style={{ fontSize: '14px', color: 'var(--text)', marginBottom: '2px' }}>{scanResult.employeeName}</div>
                    <div style={{ fontSize: '13px', color: 'var(--text2)' }}>{scanResult.employeeRole}</div>
                    <div style={{ marginTop: '12px', padding: '10px', background: 'var(--surface2)', borderRadius: '8px', fontFamily: 'var(--mono)', fontSize: '13px' }}>
                      {scanResult.type === 'entry' ? (
                        <div>Entry: <strong style={{ color: 'var(--green)' }}>{scanResult.time}</strong></div>
                      ) : (
                        <>
                          <div>Exit: <strong style={{ color: 'var(--red)' }}>{scanResult.exitTime}</strong></div>
                          <div style={{ marginTop: '4px' }}>Hours worked: <strong style={{ color: 'var(--cyan)' }}>{scanResult.hoursWorked}h</strong></div>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ width: '52px', height: '52px', background: 'var(--red-l)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--red)" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: '600', color: 'var(--red)' }}>{scanResult.error}</div>
                  </>
                )}
                <button className="btn btn-ghost" style={{ marginTop: '14px', fontSize: '12px' }} onClick={() => setScanResult(null)}>Dismiss</button>
              </div>
            </div>
          )}

          {/* Generated QR */}
          {generating && (
            <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
              <span className="spinner" style={{ margin: '0 auto' }} />
              <div style={{ marginTop: '12px', color: 'var(--text2)', fontSize: '13px' }}>Generating QR...</div>
            </div>
          )}

          {qrData && !generating && (
            <div className="card">
              <div style={{ padding: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
                  <div className="avatar" style={{ ...(() => { const [bg,fg]=AC(qrData.employeeName); return{background:bg,color:fg}; })(), width:'40px',height:'40px' }}>{INI(qrData.employeeName)}</div>
                  <div>
                    <div style={{ fontWeight: '700', fontSize: '14px' }}>{qrData.employeeName}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text2)' }}>{qrData.employeeRole}</div>
                  </div>
                  <span className={`badge ${qrData.type==='entry'?'badge-green':'badge-red'}`} style={{ marginLeft: 'auto' }}>
                    {qrData.type === 'entry' ? 'ENTRY QR' : 'EXIT QR'}
                  </span>
                </div>

                <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                  <div className="qr-wrap" style={{ margin: '0 auto', display: 'inline-flex' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qrData.qrImage} alt="QR Code" style={{ width: '240px', height: '240px', display: 'block' }} />
                  </div>
                </div>

                <Countdown expiresAt={qrData.expiresAt} />

                <div style={{ marginTop: '14px', padding: '10px 14px', background: 'var(--bg3)', borderRadius: '8px', fontSize: '12px', color: 'var(--text2)', textAlign: 'center' }}>
                  {qrData.type === 'entry'
                    ? 'Employee scans this to mark arrival'
                    : 'Employee scans this to mark departure & calculate hours'}
                </div>

                <button className="btn btn-ghost" style={{ width: '100%', marginTop: '12px', fontSize: '13px' }} onClick={() => generateQR(selected)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                  Regenerate
                </button>
              </div>
            </div>
          )}

          {/* Manual scan fallback */}
          <div className="card" style={{ padding: '16px' }}>
            <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text2)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Manual QR Input</div>
            <form onSubmit={handleManualScan} style={{ display: 'flex', gap: '8px' }}>
              <input value={manualInput} onChange={e => setManualInput(e.target.value)} placeholder="Paste QR code data here..." style={{ flex: 1, fontSize: '12px', fontFamily: 'var(--mono)' }} />
              <button type="submit" className="btn btn-primary btn-sm">Scan</button>
            </form>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .qr-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
