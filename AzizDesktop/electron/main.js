const { app, BrowserWindow, Menu, ipcMain, dialog } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let mainWindow;
let backendProcess;

const isDev = !app.isPackaged;

function getServerExe() {
  if (isDev) {
    // In development, use pkg-compiled EXE
    const exe = path.join(__dirname, '..', 'app', 'backend', 'AzizAcademyServer.exe');
    if (require('fs').existsSync(exe)) return exe;
    // Fallback: use node
    return null;
  }
  // In production, EXE is alongside the app
  const exe = path.join(process.resourcesPath, 'AzizAcademyServer.exe');
  if (require('fs').existsSync(exe)) return exe;
  // Also check alongside the electron executable
  const exe2 = path.join(path.dirname(app.getPath('exe')), 'AzizAcademyServer.exe');
  if (require('fs').existsSync(exe2)) return exe2;
  return null;
}

function getServerJs() {
  return path.join(__dirname, '..', 'app', 'backend', 'src', 'server.js');
}

function getFrontendUrl() {
  if (isDev) return 'http://localhost:5000';
  return 'http://localhost:5000';
}

function getDbPath() {
  if (isDev) {
    return path.join(__dirname, '..', 'data', 'aziz_academy.db');
  }
  return path.join(app.getPath('userData'), 'aziz_academy.db');
}

function startBackend() {
  const serverExe = getServerExe();
  const dbPath = getDbPath();

  if (serverExe) {
    // Use standalone EXE
    console.log('Starting backend EXE:', serverExe);
    backendProcess = spawn(serverExe, [], {
      env: { ...process.env, PORT: '5000', DB_PATH: dbPath },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } else {
    // Fallback: use node
    const serverJs = getServerJs();
    const nodeExe = process.execPath;
    console.log('Starting backend with Node.js:', serverJs);
    backendProcess = spawn(nodeExe, [serverJs], {
      env: { ...process.env, PORT: '5000', DB_PATH: dbPath },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }

  backendProcess.stdout.on('data', (data) => {
    console.log(`[Backend] ${data}`);
  });

  backendProcess.stderr.on('data', (data) => {
    console.error(`[Backend] ${data}`);
  });

  backendProcess.on('error', (err) => {
    console.error('Backend error:', err);
  });

  backendProcess.on('exit', (code) => {
    console.log(`Backend exited with code ${code}`);
    backendProcess = null;
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'أكاديمية عزيز الذكية - Aziz Smart Academy',
    icon: path.join(__dirname, '..', 'assets', 'icons', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    show: false,
    autoHideMenuBar: true,
  });

  mainWindow.loadURL(getFrontendUrl());

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Handle external links
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    require('electron').shell.openExternal(url);
    return { action: 'deny' };
  });

  const menuTemplate = [
    {
      label: 'الملف',
      submenu: [
        { label: 'الإعدادات', click: () => mainWindow.webContents.send('navigate', '/settings') },
        { type: 'separator' },
        { role: 'quit', label: 'خروج' },
      ],
    },
    {
      label: 'عرض',
      submenu: [
        { role: 'reload', label: 'تحديث' },
        { role: 'toggleDevTools', label: 'أدوات المطور' },
        { type: 'separator' },
        { role: 'zoomIn', label: 'تكبير' },
        { role: 'zoomOut', label: 'تصغير' },
        { role: 'resetZoom', label: 'إعادة حجم الشاشة' },
      ],
    },
    {
      label: 'مساعدة',
      submenu: [
        {
          label: 'عن البرنامج',
          click: () => dialog.showMessageBox(mainWindow, {
            type: 'info',
            title: 'حول أكاديمية عزيز الذكية',
            message: 'Aziz Smart Academy v1.0.0',
            detail: 'منصة متكاملة للتعليم عن بعد\nمخصصة للمؤسسات التعليمية والمدارس القرآنية',
          }),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(menu);
}

// Add keyboard shortcut Ctrl+R for reload
app.on('browser-window-focus', () => {
  mainWindow?.webContents.focus();
});

app.whenReady().then(() => {
  startBackend();

  // Wait for backend to start, then create window
  let retries = 0;
  const maxRetries = 20;
  const checkBackend = () => {
    const http = require('http');
    const req = http.get('http://localhost:5000', (res) => {
      console.log('Backend is ready');
      createWindow();
    });
    req.on('error', () => {
      retries++;
      if (retries < maxRetries) {
        console.log(`Waiting for backend... (${retries}/${maxRetries})`);
        setTimeout(checkBackend, 1000);
      } else {
        console.error('Backend failed to start');
        createWindow(); // Try anyway
      }
    });
    req.setTimeout(2000, () => {
      req.destroy();
      retries++;
      if (retries < maxRetries) {
        setTimeout(checkBackend, 1000);
      }
    });
  };
  setTimeout(checkBackend, 2000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (backendProcess) {
    try { backendProcess.kill(); } catch(e) {}
    backendProcess = null;
  }
});
