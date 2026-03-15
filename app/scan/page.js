'use client';
import { useState, useRef, useEffect } from 'react';
import jsQR from 'jsqr';

export default function ScanPage() {
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [error, setError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const animRef = useRef(null);

  async function startCamera() {
    setError(''); setResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          requestAnimationFrame(scanFrame);
        }
      }, 100);
    } catch {
      setError('Camera access denied. Please allow camera permission or use manual input below.');
    }
  }

  function stopCamera() {
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    if (animRef.current) { cancelAnimationFrame(animRef.current); animRef.current = null; }
    setCameraActive(false);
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
      if (code) { stopCamera(); processQR(code.data); return; }
    }
    animRef.current = requestAnimationFrame(scanFrame);
  }

  async function processQR(raw) {
    if (scanning) return;
    setScanning(true); setError(''); setResult(null);
    try {
      const res = await fetch('/api/qr/scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ payload: raw }) });
      const data = await res.json();
      if (res.ok) setResult({ ...data, success: true });
      else setError(data.error || 'Invalid QR code');
    } catch { setError('Network error. Please try again.'); }
    setScanning(false);
  }

  async function handleManual(e) {
    e.preventDefault();
    if (!manualInput.trim()) return;
    await processQR(manualInput.trim());
    setManualInput('');
  }

  useEffect(() => () => stopCamera(), []);

  return (
    <div style={{ minHeight: '100vh', background: '#0d0d0f', color: '#f0f0f4', fontFamily: "'Inter', sans-serif", display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '24px 16px' }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap');`}</style>

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '28px' }}>
        <div style={{ width: '52px', height: '52px', background: '#6c63ff', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px', boxShadow: '0 8px 24px rgba(108,99,255,0.35)' }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="7" y="7" width="1" height="1" fill="white"/><rect x="18" y="7" width="1" height="1" fill="white"/><rect x="7" y="18" width="1" height="1" fill="white"/></svg>
        </div>
        <h1 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '6px' }}>QR Attendance</h1>
        <p style={{ color: '#9898a8', fontSize: '14px' }}>Scan your QR code to check in or out</p>
      </div>

      <div style={{ width: '100%', maxWidth: '380px' }}>
        {/* Result */}
        {result && (
          <div style={{ background: '#1e1e24', border: `1px solid ${result.success ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`, borderRadius: '14px', padding: '24px', textAlign: 'center', marginBottom: '20px' }}>
            <div style={{ width: '56px', height: '56px', background: result.success ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
              {result.success
                ? <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                : <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>}
            </div>
            {result.success ? (
              <>
                <div style={{ fontSize: '20px', fontWeight: '700', color: '#22c55e', marginBottom: '4px' }}>
                  {result.type === 'entry' ? '✓ Checked In!' : '✓ Checked Out!'}
                </div>
                <div style={{ fontSize: '16px', fontWeight: '600', marginBottom: '2px' }}>{result.employeeName}</div>
                <div style={{ fontSize: '13px', color: '#9898a8', marginBottom: '16px' }}>{result.employeeRole}</div>
                <div style={{ background: '#141416', borderRadius: '10px', padding: '14px', fontFamily: "'JetBrains Mono', monospace", fontSize: '13px' }}>
                  {result.type === 'entry' ? (
                    <div style={{ color: '#f0f0f4' }}>Entry time: <strong style={{ color: '#22c55e' }}>{result.time}</strong></div>
                  ) : (
                    <>
                      <div style={{ color: '#f0f0f4', marginBottom: '6px' }}>Exit time: <strong style={{ color: '#ef4444' }}>{result.exitTime}</strong></div>
                      <div style={{ color: '#f0f0f4', marginBottom: '6px' }}>Entry time: <strong style={{ color: '#9898a8' }}>{result.entryTime}</strong></div>
                      <div style={{ color: '#f0f0f4', fontSize: '15px', marginTop: '8px', borderTop: '1px solid #2e2e38', paddingTop: '8px' }}>
                        Hours worked: <strong style={{ color: '#06b6d4', fontSize: '18px' }}>{result.hoursWorked}h</strong>
                      </div>
                    </>
                  )}
                </div>
                <button onClick={() => setResult(null)} style={{ marginTop: '14px', background: '#25252d', border: '1px solid #2e2e38', color: '#f0f0f4', padding: '9px 20px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontFamily: 'inherit' }}>
                  Scan Another
                </button>
              </>
            ) : (
              <>
                <div style={{ fontSize: '16px', fontWeight: '600', color: '#ef4444', marginBottom: '14px' }}>{error}</div>
                <button onClick={() => { setResult(null); setError(''); }} style={{ background: '#25252d', border: '1px solid #2e2e38', color: '#f0f0f4', padding: '9px 20px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontFamily: 'inherit' }}>Try Again</button>
              </>
            )}
          </div>
        )}

        {/* Error */}
        {error && !result && (
          <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: '10px', padding: '12px 16px', color: '#ef4444', fontSize: '13px', marginBottom: '16px', textAlign: 'center' }}>{error}</div>
        )}

        {/* Camera */}
        {!result && (
          <>
            {cameraActive ? (
              <div style={{ background: '#1e1e24', border: '1px solid #2e2e38', borderRadius: '14px', overflow: 'hidden', marginBottom: '16px' }}>
                <div style={{ position: 'relative', background: '#000' }}>
                  <video ref={videoRef} style={{ width: '100%', display: 'block' }} playsInline muted />
                  <canvas ref={canvasRef} style={{ display: 'none' }} />
                  {/* Scan overlay */}
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                    <div style={{ width: '200px', height: '200px', position: 'relative' }}>
                      <div style={{ position: 'absolute', top: 0, left: 0, width: '30px', height: '30px', borderTop: '3px solid #6c63ff', borderLeft: '3px solid #6c63ff', borderRadius: '2px 0 0 0' }} />
                      <div style={{ position: 'absolute', top: 0, right: 0, width: '30px', height: '30px', borderTop: '3px solid #6c63ff', borderRight: '3px solid #6c63ff', borderRadius: '0 2px 0 0' }} />
                      <div style={{ position: 'absolute', bottom: 0, left: 0, width: '30px', height: '30px', borderBottom: '3px solid #6c63ff', borderLeft: '3px solid #6c63ff', borderRadius: '0 0 0 2px' }} />
                      <div style={{ position: 'absolute', bottom: 0, right: 0, width: '30px', height: '30px', borderBottom: '3px solid #6c63ff', borderRight: '3px solid #6c63ff', borderRadius: '0 0 2px 0' }} />
                      <div style={{ position: 'absolute', left: '10px', right: '10px', height: '2px', background: '#6c63ff', boxShadow: '0 0 8px #6c63ff', animation: 'scan 2s ease-in-out infinite', top: '50%' }} />
                    </div>
                  </div>
                </div>
                <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', color: '#06b6d4' }}>● Scanning...</span>
                  <button onClick={stopCamera} style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)', color: '#ef4444', padding: '6px 14px', borderRadius: '7px', cursor: 'pointer', fontSize: '12px', fontFamily: 'inherit' }}>Stop</button>
                </div>
              </div>
            ) : (
              <button onClick={startCamera} disabled={scanning} style={{ width: '100%', background: '#6c63ff', border: 'none', color: 'white', padding: '14px', borderRadius: '12px', fontSize: '15px', fontWeight: '600', cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '16px', boxShadow: '0 4px 16px rgba(108,99,255,0.3)' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                {scanning ? 'Processing...' : 'Open Camera & Scan'}
              </button>
            )}

            {/* Manual input */}
            <div style={{ background: '#1e1e24', border: '1px solid #2e2e38', borderRadius: '12px', padding: '16px' }}>
              <div style={{ fontSize: '12px', fontWeight: '600', color: '#5a5a6e', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '10px' }}>Manual Input</div>
              <form onSubmit={handleManual} style={{ display: 'flex', gap: '8px' }}>
                <input value={manualInput} onChange={e => setManualInput(e.target.value)} placeholder="Paste QR code data..." style={{ flex: 1, background: '#141416', border: '1px solid #2e2e38', borderRadius: '8px', padding: '9px 12px', color: '#f0f0f4', fontFamily: "'JetBrains Mono', monospace", fontSize: '12px', outline: 'none' }} />
                <button type="submit" style={{ background: '#6c63ff', border: 'none', color: 'white', padding: '9px 16px', borderRadius: '8px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600', fontSize: '13px' }}>Go</button>
              </form>
            </div>
          </>
        )}
      </div>
      <style>{`@keyframes scan { 0%,100%{top:10%} 50%{top:85%} }`}</style>
    </div>
  );
}
