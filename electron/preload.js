const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  startQuickClean: () => ipcRenderer.send('start-quick-clean'),
  startRegistryClean: () => ipcRenderer.send('start-registry-clean'),
  startSystemBoost: () => ipcRenderer.send('start-system-boost'),
  getSystemInfo: () => ipcRenderer.send('get-system-info'),

  getStartupProcesses: () => ipcRenderer.invoke('get-startup-processes'),
  getStartupEntries: () => ipcRenderer.invoke('get-startup-entries'),
  getBoostPreview: () => ipcRenderer.invoke('get-boost-preview'),
  terminateProcess: (payload) => ipcRenderer.invoke('terminate-process', payload),
  disableStartupEntry: (payload) => ipcRenderer.invoke('disable-startup-entry', payload),
  getWindowsSettings: () => ipcRenderer.invoke('get-windows-settings'),
  openWindowsSettingsPage: (pageId) => ipcRenderer.invoke('open-windows-settings-page', pageId),
  setPowerMode: (modeId) => ipcRenderer.invoke('set-power-mode', modeId),
  chooseFolderForAnalysis: () => ipcRenderer.invoke('choose-folder-for-analysis'),
  analyzeFolder: (payload) => ipcRenderer.invoke('analyze-folder', payload),
  searchFastFileCatalog: (payload) => ipcRenderer.invoke('search-fast-file-catalog', payload),
  openFileLocation: (targetPath) => ipcRenderer.invoke('open-file-location', targetPath),
  getSecurityStatus: () => ipcRenderer.invoke('get-security-status'),
  openSystemPath: (pathKind) => ipcRenderer.invoke('open-system-path', pathKind),
  runCommand: (cmd) => ipcRenderer.invoke('run-command', cmd),
  getNetworkInfo: () => ipcRenderer.invoke('get-network-info'),
  getInstalledApps: () => ipcRenderer.invoke('get-installed-apps'),
  applyGamingPreset: (preset) => ipcRenderer.invoke('apply-gaming-preset', preset),
  readHostsFile: () => ipcRenderer.invoke('read-hosts-file'),
  writeHostsFile: (content) => ipcRenderer.invoke('write-hosts-file', content),
  getProcessList: () => ipcRenderer.invoke('get-process-list'),
  findDuplicates: (folderPath) => ipcRenderer.invoke('find-duplicates', folderPath),
  getDriversList: () => ipcRenderer.invoke('get-drivers-list'),
  getDrives: () => ipcRenderer.invoke('get-drives'),
  removeShortcutVirus: (drive) => ipcRenderer.invoke('remove-shortcut-virus', drive),
  scanThreats: () => ipcRenderer.invoke('scan-threats'),
  applyThreatFix: (id) => ipcRenderer.invoke('apply-threat-fix', id),
  getDiskHealth: () => ipcRenderer.invoke('get-disk-health'),

  // Cursor packs (Windows V2)
  cursorPickFiles: () => ipcRenderer.invoke('cursor-pick-files'),
  cursorAddPack: (paths) => ipcRenderer.invoke('cursor-add-pack', paths),
  cursorListPacks: () => ipcRenderer.invoke('cursor-list-packs'),
  cursorApplyPack: (packId) => ipcRenderer.invoke('cursor-apply-pack', packId),
  cursorRestoreDefault: () => ipcRenderer.invoke('cursor-restore-default'),
  cursorDeletePack: (packId) => ipcRenderer.invoke('cursor-delete-pack', packId),
  cursorGetSize: () => ipcRenderer.invoke('cursor-get-size'),
  cursorSetSize: (multiplier) => ipcRenderer.invoke('cursor-set-size', multiplier),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),

  // Legacy cursor API kept for backward compatibility
  listCursorPacks: () => ipcRenderer.invoke('list-cursor-packs'),
  applyCursorPack: (packId) => ipcRenderer.invoke('apply-cursor-pack', packId),
  restoreDefaultCursor: () => ipcRenderer.invoke('restore-default-cursor'),
  openCursorsFolder: () => ipcRenderer.invoke('open-cursors-folder'),

  onStartCleanReply: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('start-clean-reply', subscription);
    return () => ipcRenderer.removeListener('start-clean-reply', subscription);
  },

  onProgressUpdate: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('progress-update', subscription);
    return () => ipcRenderer.removeListener('progress-update', subscription);
  },

  onSystemInfo: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('system-info', subscription);
    return () => ipcRenderer.removeListener('system-info', subscription);
  },
});
