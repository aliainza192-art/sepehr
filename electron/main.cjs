const { app, BrowserWindow, shell, dialog } = require('electron');
const { spawn } = require('child_process');
const net = require('net');
const path = require('path');
const fs = require('fs');

let backend;
let mainWindow;
let shuttingDown = false;

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = address && typeof address === 'object' ? address.port : 3210;
      server.close(() => resolve(port));
    });
  });
}

async function waitForBackend(url, child) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('Backend process exited before becoming ready.');
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 350));
  }
  throw new Error('Sepehr backend did not become ready in time.');
}

async function startBackend() {
  const serverPath = path.join(app.getAppPath(), 'dist', 'server.mjs');
  if (!fs.existsSync(serverPath)) throw new Error('Packaged server file was not found: ' + serverPath);
  const port = await getFreePort();
  backend = spawn(process.execPath, [serverPath], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', NODE_ENV: 'production', PORT: String(port) },
    stdio: 'ignore',
    windowsHide: true
  });
  backend.once('error', error => console.error('Backend start failed:', error));
  const url = `http://127.0.0.1:${port}`;
  await waitForBackend(url, backend);
  return url;
}

async function createWindow() {
  const url = await startBackend();
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 650,
    backgroundColor: '#0b1020',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:\/\//i.test(target)) shell.openExternal(target);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, target) => {
    if (!target.startsWith(url)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(target)) shell.openExternal(target);
    }
  });
  await mainWindow.loadURL(url);
}

app.whenReady().then(async () => {
  try {
    await createWindow();
  } catch (error) {
    console.error(error);
    dialog.showErrorBox('Sepehr Browser', String(error.message || error));
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow().catch(console.error);
});

function stopBackend() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (backend && !backend.killed) {
    backend.kill();
  }
}
app.on('before-quit', stopBackend);
app.on('window-all-closed', () => {
  stopBackend();
  if (process.platform !== 'darwin') app.quit();
});
