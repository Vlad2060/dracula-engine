const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { execFile } = require('child_process');

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: '#0e0c11',
    autoHideMenuBar: true,
    title: 'Dracula Engine',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  require('./ai-backend').setup(win);
}

// Reads the NVIDIA GPU name and VRAM (needed to pick the right offline AI model)
ipcMain.handle('gpu-info', () => new Promise(resolve => {
  execFile('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'],
    { timeout: 5000 }, (err, out) => {
      if (err || !out) return resolve({ ok: false });
      const line = out.trim().split('\n')[0].split(',').map(s => s.trim());
      resolve({ ok: true, name: line[0], vramMb: parseInt(line[1], 10) });
    });
}));

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
