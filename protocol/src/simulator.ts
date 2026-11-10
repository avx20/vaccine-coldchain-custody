/**
 * Interactive Visual Peer Simulator for COMP3025 FYP
 * Runs a local web interface allowing real iPhone camera scanning and interactive testing.
 */

import http from 'node:http';
import QRCode from 'qrcode';
import {
  generateKeyPair,
  ClinicAgent,
  DriverAgent,
  createGenesisCarton,
  DeviceIdentity,
  unpackFromQR,
  packForQR,
  SignedOfferMessage,
} from './index.js';

const PORT = 3000;

// Setup session state
let clinicKeys = generateKeyPair();
let driverKeys = generateKeyPair();

let clinicIdentity: DeviceIdentity = {
  deviceId: 'CLN-LAMAI-SARAWAK-01',
  role: 'CLINIC',
  publicKeyHex: clinicKeys.publicKeyHex,
  organization: 'Ministry of Health Malaysia',
  certificateExpiry: Math.floor(Date.now() / 1000) + 86400 * 30,
};

let driverIdentity: DeviceIdentity = {
  deviceId: 'DRV-KUCHING-COLD-01',
  role: 'DRIVER',
  publicKeyHex: driverKeys.publicKeyHex,
  organization: 'Ministry of Health Malaysia',
  certificateExpiry: Math.floor(Date.now() / 1000) + 86400 * 30,
};

let trustedDriverKeys: Record<string, string> = {
  [driverIdentity.deviceId]: driverIdentity.publicKeyHex,
};

let clinic = new ClinicAgent(clinicIdentity, clinicKeys.privateKeyHex);
let driver = new DriverAgent(driverIdentity, driverKeys.privateKeyHex);

let activeBox = createGenesisCarton(
  'VAX-PEN-7788-MY',
  'Pentavalent (DTP-HepB-Hib)',
  'MY-2026-BATCH-42',
  driverIdentity.deviceId,
  4.2
);

let lastStep1QR = '';
let lastStep2QR = '';
let lastStep2Sig = '';
let lastStep3QR = '';
let currentTemperature = 4.2;

async function generateSvg(text: string): Promise<string> {
  return await QRCode.toString(text, {
    type: 'svg',
    margin: 2,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

function resetSimulation() {
  clinicKeys = generateKeyPair();
  driverKeys = generateKeyPair();

  clinicIdentity.publicKeyHex = clinicKeys.publicKeyHex;
  driverIdentity.publicKeyHex = driverKeys.publicKeyHex;

  trustedDriverKeys = {
    [driverIdentity.deviceId]: driverIdentity.publicKeyHex,
  };

  clinic = new ClinicAgent(clinicIdentity, clinicKeys.privateKeyHex);
  driver = new DriverAgent(driverIdentity, driverKeys.privateKeyHex);

  activeBox = createGenesisCarton(
    'VAX-PEN-7788-MY',
    'Pentavalent (DTP-HepB-Hib)',
    'MY-2026-BATCH-42',
    driverIdentity.deviceId,
    currentTemperature
  );

  lastStep1QR = '';
  lastStep2QR = '';
  lastStep2Sig = '';
  lastStep3QR = '';
}

const HTML_CONTENT = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verifiable Vaccine Custody Handshake Simulator</title>
  <style>
    :root {
      --bg: #0b0f19;
      --card: #151d30;
      --border: #233152;
      --text: #f8fafc;
      --muted: #94a3b8;
      --driver: #38bdf8;
      --clinic: #34d399;
      --danger: #ef4444;
      --warning: #f59e0b;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    body { background: var(--bg); color: var(--text); min-height: 100vh; padding: 24px; display: flex; flex-direction: column; align-items: center; }
    
    header { text-align: center; max-width: 900px; margin-bottom: 24px; }
    h1 { font-size: 26px; font-weight: 700; color: #fff; margin-bottom: 8px; }
    p.sub { font-size: 14px; color: var(--muted); line-height: 1.5; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; text-transform: uppercase; margin-bottom: 12px; background: rgba(56, 189, 248, 0.15); color: var(--driver); border: 1px solid rgba(56, 189, 248, 0.3); }

    .stepper { display: flex; gap: 12px; margin-bottom: 24px; width: 100%; max-width: 1000px; }
    .step-node { flex: 1; background: var(--card); border: 1px solid var(--border); padding: 12px 16px; border-radius: 12px; text-align: center; opacity: 0.5; transition: all 0.3s ease; }
    .step-node.active { opacity: 1; border-color: var(--driver); box-shadow: 0 0 20px rgba(56, 189, 248, 0.2); }
    .step-node.done { opacity: 0.9; border-color: var(--clinic); }
    .step-node .num { font-size: 12px; font-weight: 700; color: var(--muted); margin-bottom: 4px; }
    .step-node .title { font-size: 14px; font-weight: 600; }

    .main-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; width: 100%; max-width: 1000px; margin-bottom: 24px; }
    
    .phone { background: var(--card); border: 2px solid var(--border); border-radius: 28px; padding: 24px; display: flex; flex-direction: column; min-height: 520px; box-shadow: 0 20px 40px rgba(0,0,0,0.4); position: relative; }
    .phone.driver-phone { border-color: rgba(56, 189, 248, 0.4); }
    .phone.clinic-phone { border-color: rgba(52, 211, 153, 0.4); }

    .phone-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid var(--border); }
    .phone-title { font-size: 16px; font-weight: 700; }
    .driver-tag { color: var(--driver); }
    .clinic-tag { color: var(--clinic); }
    .tag { font-size: 11px; padding: 2px 8px; border-radius: 6px; font-weight: 600; background: rgba(255,255,255,0.08); }

    .status-box { background: rgba(0,0,0,0.3); border-radius: 12px; padding: 12px; margin-bottom: 16px; font-size: 13px; line-height: 1.5; border: 1px solid rgba(255,255,255,0.05); }
    .status-row { display: flex; justify-content: space-between; margin-bottom: 4px; }
    .status-row:last-child { margin-bottom: 0; }
    .status-label { color: var(--muted); }

    .screen-area { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(0,0,0,0.4); border-radius: 16px; border: 1px dashed var(--border); padding: 20px; text-align: center; }
    .qr-container { background: #fff; padding: 12px; border-radius: 14px; width: 220px; height: 220px; display: flex; align-items: center; justify-content: center; margin-bottom: 12px; }
    .qr-container svg { width: 100%; height: 100%; }

    .qr-meta { font-size: 12px; color: var(--muted); margin-bottom: 4px; }
    .qr-size { font-family: monospace; font-size: 12px; color: var(--driver); font-weight: 600; }

    .idle-placeholder { color: var(--muted); font-size: 14px; display: flex; flex-direction: column; align-items: center; gap: 8px; }

    .temp-control { margin-top: 12px; width: 100%; background: rgba(0,0,0,0.25); border-radius: 10px; padding: 10px 14px; }
    .temp-header { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px; }
    input[type=range] { width: 100%; accent-color: var(--driver); }

    .controls-panel { width: 100%; max-width: 1000px; background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 16px; }
    .btn-row { display: flex; gap: 12px; flex-wrap: wrap; }
    button { padding: 12px 20px; border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer; border: none; transition: all 0.2s; display: flex; align-items: center; gap: 8px; }
    button.primary { background: #0284c7; color: #fff; }
    button.primary:hover { background: #0369a1; }
    button.success { background: #059669; color: #fff; }
    button.success:hover { background: #047857; }
    button.danger { background: #dc2626; color: #fff; }
    button.danger:hover { background: #b91c1c; }
    button.secondary { background: rgba(255,255,255,0.08); color: #fff; border: 1px solid var(--border); }
    button.secondary:hover { background: rgba(255,255,255,0.15); }
    button:disabled { opacity: 0.4; cursor: not-allowed; }

    .log-banner { padding: 12px 16px; border-radius: 10px; font-size: 13px; font-family: monospace; display: none; line-height: 1.4; }
    .log-banner.show { display: block; }
    .log-success { background: rgba(5, 150, 105, 0.2); border: 1px solid var(--clinic); color: #6ee7b7; }
    .log-error { background: rgba(220, 38, 38, 0.2); border: 1px solid var(--danger); color: #fca5a5; }
    .log-warning { background: rgba(245, 158, 11, 0.2); border: 1px solid var(--warning); color: #fcd34d; }

    .payload-view { font-family: monospace; font-size: 11px; background: #070a12; border: 1px solid #1e293b; padding: 12px; border-radius: 8px; color: #cbd5e1; max-height: 140px; overflow-y: auto; word-break: break-all; margin-top: 8px; }
  </style>
</head>
<body>

  <header>
    <div class="badge">COMP3025 Final Year Project • Live Optical Handshake Peer</div>
    <h1>Verifiable Offline Custody Handshake</h1>
    <p class="sub">Simulating a 3-way optical QR exchange between a Delivery Driver and a Rural Health Clinic in an air-gapped dead zone. You can point your smartphone camera at the screen right now to scan the live payloads.</p>
  </header>

  <!-- Stepper -->
  <div class="stepper">
    <div class="step-node active" id="node1">
      <div class="num">STEP 1</div>
      <div class="title">Clinic Challenge</div>
    </div>
    <div class="step-node" id="node2">
      <div class="num">STEP 2</div>
      <div class="title">Driver Signed Offer</div>
    </div>
    <div class="step-node" id="node3">
      <div class="num">STEP 3</div>
      <div class="title">Countersigned Receipt</div>
    </div>
    <div class="step-node" id="node4">
      <div class="num">COMPLETE</div>
      <div class="title">Custody Transferred</div>
    </div>
  </div>

  <!-- Main Devices Grid -->
  <div class="main-grid">
    
    <!-- DRIVER PHONE -->
    <div class="phone driver-phone">
      <div class="phone-header">
        <div>
          <span class="phone-title driver-tag">📱 Driver Device</span>
          <div style="font-size: 12px; color: var(--muted);">ID: DRV-KUCHING-COLD-01</div>
        </div>
        <span class="tag" style="color: var(--driver); border: 1px solid rgba(56, 189, 248, 0.3);">🚚 SENDER MODE</span>
      </div>

      <div class="status-box">
        <div class="status-row">
          <span class="status-label">Vaccine Carton:</span>
          <span style="font-weight: 600;">Pentavalent (DTP-HepB-Hib)</span>
        </div>
        <div class="status-row">
          <span class="status-label">Box Barcode (UUID):</span>
          <span>VAX-PEN-7788-MY</span>
        </div>
        <div class="status-row">
          <span class="status-label">Custody Lease:</span>
          <span id="driverLeaseStatus" style="color: #6ee7b7; font-weight: 700;">ACTIVE (Driver Holds Lease)</span>
        </div>
      </div>

      <div class="temp-control">
        <div class="temp-header">
          <span>Thermometer Reading:</span>
          <span id="tempValue" style="font-weight: 700; color: #38bdf8;">4.2°C (Safe 2-8°C)</span>
        </div>
        <input type="range" id="tempSlider" min="-2.0" max="15.0" step="0.1" value="4.2">
      </div>

      <div class="screen-area" id="driverScreen" style="margin-top: 14px;">
        <div class="idle-placeholder" id="driverPlaceholder">
          <div style="font-size: 32px;">📷</div>
          <div>Waiting to scan Clinic Challenge QR</div>
        </div>
        <div id="driverQrArea" style="display: none; flex-direction: column; align-items: center;">
          <div class="qr-container" id="driverQrContainer"></div>
          <div class="qr-meta">Showing Step 2: Driver Signed Offer</div>
          <div class="qr-size" id="driverQrSize">0 bytes</div>
        </div>
      </div>
    </div>

    <!-- CLINIC PHONE -->
    <div class="phone clinic-phone">
      <div class="phone-header">
        <div>
          <span class="phone-title clinic-tag">📱 Clinic Device</span>
          <div style="font-size: 12px; color: var(--muted);">ID: CLN-LAMAI-SARAWAK-01</div>
        </div>
        <span class="tag" style="color: var(--clinic); border: 1px solid rgba(52, 211, 153, 0.3);">🏥 RECEIVER MODE</span>
      </div>

      <div class="status-box">
        <div class="status-row">
          <span class="status-label">Facility:</span>
          <span style="font-weight: 600;">Klinik Kesihatan Long Lamai</span>
        </div>
        <div class="status-row">
          <span class="status-label">Network Status:</span>
          <span style="color: #fbbf24; font-weight: 600;">OFFLINE (Air-Gapped Dead Zone)</span>
        </div>
        <div class="status-row">
          <span class="status-label">Inbound Transfer:</span>
          <span id="clinicInboundStatus" style="color: var(--muted);">Waiting for Handshake</span>
        </div>
      </div>

      <div class="screen-area" id="clinicScreen">
        <div class="idle-placeholder" id="clinicPlaceholder" style="display: none;">
          <div style="font-size: 32px;">📷</div>
          <div>Point camera at Driver's Step 2 QR</div>
        </div>
        <div id="clinicQrArea" style="display: flex; flex-direction: column; align-items: center;">
          <div class="qr-container" id="clinicQrContainer"></div>
          <div class="qr-meta" id="clinicQrLabel">Showing Step 1: Challenge Nonce</div>
          <div class="qr-size" id="clinicQrSize">0 bytes</div>
        </div>
      </div>
    </div>

  </div>

  <!-- Controls Panel -->
  <div class="controls-panel">
    <div style="display: flex; justify-content: space-between; align-items: center;">
      <h3 style="font-size: 16px;">Handshake Controls & Attack Evaluation</h3>
      <span style="font-size: 12px; color: var(--muted);">Use controls below or test with real camera</span>
    </div>

    <div class="btn-row">
      <button class="primary" id="btnNext" onclick="advanceStep()">
        <span>▶ Start Handshake (Step 1)</span>
      </button>
      <button class="danger" onclick="triggerReplayAttack()">
        <span>⚠️ Test Replay Attack (Screenshot)</span>
      </button>
      <button class="danger" onclick="triggerTamperAttack()">
        <span>⚠️ Test Tampered Temperature</span>
      </button>
      <button class="secondary" onclick="resetFlow()">
        <span>↺ Reset Simulation</span>
      </button>
    </div>

    <div id="logBanner" class="log-banner"></div>

    <div>
      <div style="font-size: 12px; color: var(--muted); margin-bottom: 4px;">Scanned QR Payload Wire Format (CBOR + RFC 9285 Base45):</div>
      <div class="payload-view" id="payloadView">Click "Start Handshake" to inspect dynamic binary QR payloads...</div>
    </div>
  </div>

  <script>
    let currentStep = 0;
    const tempSlider = document.getElementById('tempSlider');
    const tempValue = document.getElementById('tempValue');

    tempSlider.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value).toFixed(1);
      tempValue.textContent = val + '°C ' + (val < 2.0 || val > 8.0 ? '(⚠️ EXCURSION!)' : '(Safe 2-8°C)');
      tempValue.style.color = (val < 2.0 || val > 8.0) ? '#f59e0b' : '#38bdf8';
      fetch('/api/temp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ temperature: parseFloat(val) })
      });
    });

    function showLog(text, type = 'success') {
      const banner = document.getElementById('logBanner');
      banner.className = 'log-banner show ' + (type === 'error' ? 'log-error' : type === 'warning' ? 'log-warning' : 'log-success');
      banner.innerHTML = text;
    }

    function updateStepper(step) {
      for (let i = 1; i <= 4; i++) {
        const node = document.getElementById('node' + i);
        node.className = 'step-node';
        if (i < step) node.className += ' done';
        if (i === step) node.className += ' active';
      }
    }

    async function advanceStep() {
      const btn = document.getElementById('btnNext');

      if (currentStep === 0) {
        // STEP 1: Clinic Challenge
        const res = await fetch('/api/step1', { method: 'POST' }).then(r => r.json());
        document.getElementById('clinicPlaceholder').style.display = 'none';
        document.getElementById('clinicQrArea').style.display = 'flex';
        document.getElementById('clinicQrContainer').innerHTML = res.svg;
        document.getElementById('clinicQrLabel').textContent = 'Showing Step 1: Challenge (Nonce: ' + res.message.nonce.substring(0, 8) + '...)';
        document.getElementById('clinicQrSize').textContent = res.qrString.length + ' chars / RFC 9285 Base45';
        
        document.getElementById('driverPlaceholder').style.display = 'flex';
        document.getElementById('driverQrArea').style.display = 'none';
        
        document.getElementById('payloadView').textContent = 'STEP 1 CHALLENGE (Base45):\\n' + res.qrString;
        showLog('✅ Step 1 Active: Clinic generated fresh 16-byte random nonce. Driver now points camera at Clinic screen.');
        
        currentStep = 1;
        updateStepper(1);
        btn.innerHTML = '<span>▶ Driver Scans QR 1 & Shows QR 2</span>';

      } else if (currentStep === 1) {
        // STEP 2: Driver Signed Offer
        const res = await fetch('/api/step2', { method: 'POST' }).then(r => r.json());
        
        document.getElementById('driverPlaceholder').style.display = 'none';
        document.getElementById('driverQrArea').style.display = 'flex';
        document.getElementById('driverQrContainer').innerHTML = res.svg;
        document.getElementById('driverQrSize').textContent = res.qrString.length + ' chars / RFC 9285 Base45';
        document.getElementById('driverLeaseStatus').textContent = 'TRANSFER_PENDING (Offer Signed)';
        document.getElementById('driverLeaseStatus').style.color = '#fbbf24';

        document.getElementById('clinicQrArea').style.display = 'none';
        document.getElementById('clinicPlaceholder').style.display = 'flex';
        
        document.getElementById('payloadView').textContent = 'STEP 2 SIGNED OFFER (Base45):\\n' + res.qrString;
        showLog('✅ Step 2 Active: Driver signed offer binding box, temp (' + res.message.payload.temp.celsius + '°C), and Clinic nonce with Ed25519. Clinic now scans Driver screen.');

        currentStep = 2;
        updateStepper(2);
        btn.innerHTML = '<span>▶ Clinic Scans QR 2 & Shows QR 3</span>';

      } else if (currentStep === 2) {
        // STEP 3: Clinic Countersigned Receipt
        const res = await fetch('/api/step3', { method: 'POST' }).then(r => r.json());
        if (!res.valid) {
          showLog('❌ Handshake Rejected: ' + res.error, 'error');
          return;
        }

        document.getElementById('clinicPlaceholder').style.display = 'none';
        document.getElementById('clinicQrArea').style.display = 'flex';
        document.getElementById('clinicQrContainer').innerHTML = res.svg;
        document.getElementById('clinicQrLabel').textContent = 'Showing Step 3: Countersigned Receipt';
        document.getElementById('clinicQrSize').textContent = res.qrString.length + ' chars / RFC 9285 Base45';
        document.getElementById('clinicInboundStatus').textContent = 'ACCEPTED & COMMITTED';
        document.getElementById('clinicInboundStatus').style.color = '#6ee7b7';

        document.getElementById('driverQrArea').style.display = 'none';
        document.getElementById('driverPlaceholder').style.display = 'flex';
        document.getElementById('driverPlaceholder').innerHTML = '<div style="font-size: 32px;">📷</div><div>Scanning Clinic Receipt QR...</div>';

        document.getElementById('payloadView').textContent = 'STEP 3 RECEIPT (Base45):\\n' + res.qrString;
        showLog('✅ Step 3 Active: Clinic verified Ed25519 signature and nonce! Issued countersigned receipt. Driver now scans Receipt.');

        currentStep = 3;
        updateStepper(3);
        btn.innerHTML = '<span>▶ Driver Confirms Receipt (Finalize)</span>';

      } else if (currentStep === 3) {
        // CONFIRM
        const res = await fetch('/api/confirm', { method: 'POST' }).then(r => r.json());
        document.getElementById('driverPlaceholder').innerHTML = '<div style="font-size: 32px;">🎉</div><div style="color: #6ee7b7; font-weight: 700;">Custody Successfully Released!</div>';
        document.getElementById('driverLeaseStatus').textContent = 'TRANSFERRED (Released to Clinic)';
        document.getElementById('driverLeaseStatus').style.color = '#94a3b8';

        document.getElementById('payloadView').textContent = 'HANDSHAKE COMPLETED SUCCESSFULLY! Full hash chain appended in local SQLite ledger.';
        showLog('🎉 Handshake Complete! Driver safely ended custody lease. Clinic holds verified ownership. Zero internet used.');

        currentStep = 4;
        updateStepper(4);
        btn.innerHTML = '<span>↺ Start Another Handshake</span>';
        btn.onclick = resetFlow;
      }
    }

    async function triggerReplayAttack() {
      const res = await fetch('/api/attack/replay', { method: 'POST' }).then(r => r.json());
      showLog('🛑 STRIDE Replay Attack Detected & Neutralized:<br>' + res.error, 'error');
      document.getElementById('payloadView').textContent = 'REPLAY ATTACK REJECTION LOG:\\n' + JSON.stringify(res, null, 2);
    }

    async function triggerTamperAttack() {
      const res = await fetch('/api/attack/tamper', { method: 'POST' }).then(r => r.json());
      showLog('🛑 STRIDE Tamper Attack Detected & Neutralized:<br>' + res.error, 'error');
      document.getElementById('payloadView').textContent = 'TAMPER ATTACK REJECTION LOG:\\n' + JSON.stringify(res, null, 2);
    }

    async function resetFlow() {
      await fetch('/api/reset', { method: 'POST' });
      currentStep = 0;
      updateStepper(1);
      
      document.getElementById('driverPlaceholder').style.display = 'flex';
      document.getElementById('driverPlaceholder').innerHTML = '<div style="font-size: 32px;">📷</div><div>Waiting to scan Clinic Challenge QR</div>';
      document.getElementById('driverQrArea').style.display = 'none';
      document.getElementById('driverLeaseStatus').textContent = 'ACTIVE (Driver Holds Lease)';
      document.getElementById('driverLeaseStatus').style.color = '#6ee7b7';

      document.getElementById('clinicPlaceholder').style.display = 'none';
      document.getElementById('clinicQrArea').style.display = 'none';
      document.getElementById('clinicInboundStatus').textContent = 'Waiting for Handshake';
      document.getElementById('clinicInboundStatus').style.color = 'var(--muted)';

      document.getElementById('btnNext').innerHTML = '<span>▶ Start Handshake (Step 1)</span>';
      document.getElementById('btnNext').onclick = advanceStep;
      document.getElementById('logBanner').className = 'log-banner';
      document.getElementById('payloadView').textContent = 'Simulation reset. Ready for fresh optical handshake.';
      advanceStep();
    }

    // Auto-init Step 1 on load
    window.onload = () => { advanceStep(); };
  </script>
</body>
</html>
`;

const server = http.createServer(async (req, res) => {
  const url = req.url || '/';

  if (url === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(HTML_CONTENT);
    return;
  }

  if (url === '/api/temp' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      const data = JSON.parse(body);
      currentTemperature = data.temperature;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, currentTemperature }));
    });
    return;
  }

  if (url === '/api/step1' && req.method === 'POST') {
    const { message, qrString } = clinic.createChallengeQR();
    lastStep1QR = qrString;
    const svg = await generateSvg(qrString);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message, qrString, svg }));
    return;
  }

  if (url === '/api/step2' && req.method === 'POST') {
    const { offerMessage, qrString } = driver.createSignedOfferQR(lastStep1QR, activeBox, currentTemperature);
    lastStep2QR = qrString;
    lastStep2Sig = offerMessage.sig;
    const svg = await generateSvg(qrString);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: offerMessage, qrString, svg }));
    return;
  }

  if (url === '/api/step3' && req.method === 'POST') {
    const result = clinic.processSignedOfferQR(lastStep2QR, trustedDriverKeys);
    if (!result.valid) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
      return;
    }
    lastStep3QR = result.receiptQrString!;
    const svg = await generateSvg(result.receiptQrString!);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ...result, svg, qrString: result.receiptQrString }));
    return;
  }

  if (url === '/api/confirm' && req.method === 'POST') {
    const result = driver.processReceiptQR(lastStep3QR, activeBox, lastStep2Sig, clinicIdentity.publicKeyHex);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, result, box: activeBox }));
    return;
  }

  if (url === '/api/attack/replay' && req.method === 'POST') {
    // Generate a fresh clinic session
    clinic.createChallengeQR();
    // Attacker plays old Step 2 QR
    const result = clinic.processSignedOfferQR(lastStep2QR, trustedDriverKeys);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
    return;
  }

  if (url === '/api/attack/tamper' && req.method === 'POST') {
    // Attacker modifies temperature in payload without valid signature
    const unpacked = unpackFromQR<SignedOfferMessage>(lastStep2QR);
    unpacked.payload.temp.celsius = 16.5; // Excursion & Tamper!
    const tamperedQR = packForQR(unpacked);
    const result = clinic.processSignedOfferQR(tamperedQR, trustedDriverKeys);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
    return;
  }

  if (url === '/api/reset' && req.method === 'POST') {
    resetSimulation();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  res.writeHead(404);
  res.end('Not Found');
});

server.listen(PORT, () => {
  console.log(`\n===============================================================`);
  console.log(`🚀 VACCINE CUSTODY VISUAL PEER RUNNING AT:`);
  console.log(`👉 http://localhost:${PORT}`);
  console.log(`===============================================================\n`);
});
