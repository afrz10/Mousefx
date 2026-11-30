import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { scanHostUsbDevices } from './electron/usbScanner';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const STORAGE_FILE = path.resolve(__dirname, 'data', 'mousefx-config.json');

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // 1. Real Host USB / HID Enumeration Endpoint (Never returns fake devices)
  app.get('/api/hardware/scan', async (_req, res) => {
    try {
      const scanResult = await scanHostUsbDevices('host-usb-bridge');
      res.json(scanResult);
    } catch (err) {
      res.status(500).json({
        devices: [],
        platform: os.platform(),
        method: 'Host OS Bridge',
        note: err instanceof Error ? err.message : 'Host scan failed',
      });
    }
  });

  // 2. Host Environment Diagnostics Endpoint
  app.get('/api/diagnostics/host', (_req, res) => {
    res.json({
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      nodeVersion: process.versions.node,
      hostname: 'local-workstation',
    });
  });

  // 3. Local Disk Persistence Endpoint for Profiles & Settings
  app.get('/api/storage', (_req, res) => {
    try {
      if (!fs.existsSync(STORAGE_FILE)) {
        res.json({ exists: false, data: null });
        return;
      }
      const raw = fs.readFileSync(STORAGE_FILE, 'utf8');
      res.json({ exists: true, data: JSON.parse(raw) });
    } catch {
      res.json({ exists: false, data: null });
    }
  });

  app.post('/api/storage', (req, res) => {
    try {
      const incoming = req.body;
      if (!incoming || typeof incoming !== 'object') {
        res.status(400).json({ ok: false });
        return;
      }
      let existing: Record<string, unknown> = {};
      if (fs.existsSync(STORAGE_FILE)) {
        existing = JSON.parse(fs.readFileSync(STORAGE_FILE, 'utf8'));
      }
      const merged = {
        ...existing,
        ...incoming,
        updatedAt: new Date().toISOString(),
      };
      fs.mkdirSync(path.dirname(STORAGE_FILE), { recursive: true });
      fs.writeFileSync(STORAGE_FILE, JSON.stringify(merged, null, 2), 'utf8');
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  // Mount Vite middleware in development or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MOUSEFX Host Bridge & Utility Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
