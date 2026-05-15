const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  selectFile: (options) => ipcRenderer.invoke('select-file', options),
  saveFile: (options) => ipcRenderer.invoke('save-file', options),
  getAppPath: () => ipcRenderer.invoke('get-app-path'),
  onNavigate: (callback) => ipcRenderer.on('navigate', (event, route) => callback(route)),
});
