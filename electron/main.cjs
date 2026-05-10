const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const si = require('systeminformation');
const fs = require('fs');
const os = require('os');
const readline = require('readline');
const { createHash } = require('crypto');
const { exec, spawn } = require('child_process');

const DEV_SERVER_URL = 'http://localhost:5173';
const CLEAN_ACTIONS = {
  QUICK: 'quick-clean',
  REGISTRY: 'registry-clean',
  SYSTEM_BOOST: 'system-boost',
};

let mainWindow = null;
let systemInfoInterval = null;
let serviceSummaryCache = {
  expiresAt: 0,
  data: { total: 0, running: 0 },
};
let staticSystemSnapshotCache = {
  expiresAt: 0,
  data: null,
};
let processInsightsCache = {
  expiresAt: 0,
  data: { processCount: 0, runningServices: 0, totalServices: 0 },
};
let gpuTelemetryCache = {
  expiresAt: 0,
  data: {
    model: null,
    vendor: null,
    utilization: 0,
    temperature: 0,
    fanSpeed: null,
    memoryTotal: null,
    memoryUsed: null,
    driverVersion: null,
    source: 'standard',
  },
};
let directoryAnalysisCache = new Map();
let fastFileCatalogState = new Map();

const HOST_CPU_COUNT = Array.isArray(os.cpus()) ? os.cpus().length : 4;
const HOST_TOTAL_RAM_GB = os.totalmem() / (1024 ** 3);
const HOST_IS_LOW_END = HOST_TOTAL_RAM_GB <= 8 || HOST_CPU_COUNT <= 4;

const SYSTEM_INFO_INTERVAL_MS = (() => {
  if (HOST_TOTAL_RAM_GB <= 4 || HOST_CPU_COUNT <= 2) {
    return 15000;
  }
  if (HOST_TOTAL_RAM_GB <= 8 || HOST_CPU_COUNT <= 4) {
    return 15000;
  }
  if (HOST_TOTAL_RAM_GB <= 16 || HOST_CPU_COUNT <= 8) {
    return 10000;
  }
  return 8000;
})();
const PROCESS_INSIGHTS_TTL_MS = HOST_IS_LOW_END ? 120000 : 60000;
const GPU_TELEMETRY_TTL_MS = HOST_IS_LOW_END ? 180000 : 15000;
const DIRECTORY_ANALYSIS_TTL_MS = 15 * 60 * 1000;
const FAST_CATALOG_MAX_RESULTS = 120;
const FAST_CATALOG_MAX_STAT_RESULTS = 80;

const STARTUP_REGISTRY_KEYS = [
  'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
  'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run',
  'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run',
];
const PROTECTED_PROCESS_NAMES = new Set([
  'system',
  'registry',
  'smss',
  'csrss',
  'wininit',
  'services',
  'lsass',
  'winlogon',
  'fontdrvhost',
  'memory compression',
  'secure system',
]);
const WARNING_PROCESS_NAMES = new Set([
  'explorer',
  'dwm',
  'taskhostw',
  'startmenuexperiencehost',
  'shellexperiencehost',
  'searchhost',
  'searchindexer',
  'audiodg',
  'spoolsv',
  'ctfmon',
  'runtimebroker',
]);
const WINDOWS_SETTINGS_ROUTES = {
  display: {
    label: 'Ecran',
    uri: 'ms-settings:display',
    description: "Reglages d'ecran, resolution, echelle et affichage multiple.",
  },
  sound: {
    label: 'Son',
    uri: 'ms-settings:sound',
    description: 'Peripheriques audio, volume et parametres de sortie.',
  },
  storage: {
    label: 'Stockage',
    uri: 'ms-settings:storagesense',
    description: 'Gestion du stockage, nettoyage et capteurs de stockage.',
  },
  startupApps: {
    label: 'Applications au demarrage',
    uri: 'ms-settings:startupapps',
    description: 'Liste Windows des logiciels lances au demarrage.',
  },
  defender: {
    label: 'Windows Defender',
    uri: 'windowsdefender:',
    description: 'Centre de securite Windows et options Defender.',
  },
  windowsUpdate: {
    label: 'Windows Update',
    uri: 'ms-settings:windowsupdate',
    description: 'Mises a jour Windows et historique.',
  },
  recovery: {
    label: 'Recuperation',
    uri: 'ms-settings:recovery',
    description: "Options avancees, depannage et acces au firmware UEFI.",
  },
  battery: {
    label: 'Batterie',
    uri: 'ms-settings:batterysaver',
    description: "Economie d'energie, batterie et autonomie.",
  },
  appsFeatures: {
    label: 'Applications installees',
    uri: 'ms-settings:appsfeatures',
    description: 'Desinstallation et gestion des applications.',
  },
  privacyCamera: {
    label: 'Confidentialite camera',
    uri: 'ms-settings:privacy-webcam',
    description: "Autorisations camera et applications qui y accedent.",
  },
};
const POWER_MODE_PRESETS = {
  performance: {
    scheme: 'SCHEME_MIN',
    label: 'Performances elevees',
    description: 'Privilegie la reactivite et les performances au prix de la consommation.',
  },
  balanced: {
    scheme: 'SCHEME_BALANCED',
    label: 'Equilibre',
    description: 'Compromis entre fluidite, chauffe et autonomie.',
  },
  saver: {
    scheme: 'SCHEME_MAX',
    label: 'Economies d energie',
    description: "Reduit la consommation et la chauffe quand les performances maximales ne sont pas necessaires.",
  },
};
const GAMING_PRESETS = {
  competition: [
    'powercfg /SETACTIVE 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c',
    'reg add "HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR" /v AppCaptureEnabled /t REG_DWORD /d 0 /f',
    'reg add "HKCU\\System\\GameConfigStore" /v GameDVR_Enabled /t REG_DWORD /d 0 /f',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications" /v ToastEnabled /t REG_DWORD /d 0 /f',
    'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v "GPU Priority" /t REG_DWORD /d 8 /f',
    'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v "Priority" /t REG_DWORD /d 6 /f',
    'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters" /v TcpNoDelay /t REG_DWORD /d 1 /f',
    'ipconfig /flushdns',
  ],
  equilibre: [
    'powercfg /SETACTIVE 381b4222-f694-41f0-9685-ff5bb260df2e',
    'reg add "HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR" /v AppCaptureEnabled /t REG_DWORD /d 0 /f',
    'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v "GPU Priority" /t REG_DWORD /d 4 /f',
  ],
  streaming: [
    'powercfg /SETACTIVE 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c',
    'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v NetworkThrottlingIndex /t REG_DWORD /d 4294967295 /f',
    'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v SystemResponsiveness /t REG_DWORD /d 0 /f',
    'ipconfig /flushdns',
  ],
  restore: [
    'powercfg /SETACTIVE 381b4222-f694-41f0-9685-ff5bb260df2e',
    'reg add "HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR" /v AppCaptureEnabled /t REG_DWORD /d 1 /f',
    'reg add "HKCU\\System\\GameConfigStore" /v GameDVR_Enabled /t REG_DWORD /d 1 /f',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications" /v ToastEnabled /t REG_DWORD /d 1 /f',
    'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters" /v TcpNoDelay /t REG_DWORD /d 0 /f',
  ],
};
const THREAT_PATTERNS = [
  {
    id: 'autorun',
    name: 'Virus Autorun',
    symptom: 'Lancement automatique suspect depuis une cle USB ou un disque.',
    check: "Get-ChildItem -Path 'C:\\' -Filter 'autorun.inf' -Force -ErrorAction SilentlyContinue | Select-Object FullName",
    fix: "Remove-Item -LiteralPath 'C:\\autorun.inf' -Force -ErrorAction SilentlyContinue",
  },
  {
    id: 'temp-malware',
    name: 'Executables suspects dans TEMP',
    symptom: 'Lenteur soudaine et programmes inconnus apres demarrage.',
    check: "Get-ChildItem $env:TEMP -Filter '*.exe' -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -gt (Get-Date).AddDays(-7) } | Select-Object Name,FullName,Length",
    fix: "Get-ChildItem $env:TEMP -Filter '*.exe' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue",
  },
  {
    id: 'startup-unknown',
    name: 'Programmes suspects au demarrage',
    symptom: 'Demarrage long avec logiciels inconnus.',
    check: "Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -ErrorAction SilentlyContinue",
    fix: null,
  },
  {
    id: 'hosts-modified',
    name: 'Fichier hosts modifie',
    symptom: 'Sites rediriges ou comportement web anormal.',
    check: "Get-Content 'C:\\Windows\\System32\\drivers\\etc\\hosts' -ErrorAction SilentlyContinue | Where-Object { $_ -notmatch '^#' -and $_ -notmatch '^\\s*$' -and $_ -notmatch 'localhost' }",
    fix: null,
  },
  {
    id: 'windefend-disabled',
    name: 'Windows Defender desactive',
    symptom: 'Protection temps reel inactive.',
    check: "(Get-MpComputerStatus -ErrorAction SilentlyContinue).RealTimeProtectionEnabled",
    fix: 'Set-MpPreference -DisableRealtimeMonitoring $false -ErrorAction SilentlyContinue',
  },
  {
    id: 'proxy-hijack',
    name: 'Proxy potentiellement detourne',
    symptom: 'Internet lent ou redirections inconnues.',
    check: "Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' | Select-Object ProxyEnable,ProxyServer",
    fix: "reg add 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' /v ProxyEnable /t REG_DWORD /d 0 /f",
  },
  {
    id: 'dns-hijack',
    name: 'DNS potentiellement detourne',
    symptom: 'Resolution DNS instable ou suspecte.',
    check: 'Get-DnsClientServerAddress -AddressFamily IPv4 | Select-Object InterfaceAlias,ServerAddresses',
    fix: "Get-NetAdapter | Where-Object {$_.Status -eq 'Up'} | Set-DnsClientServerAddress -ServerAddresses ('1.1.1.1','8.8.8.8')",
  },
  {
    id: 'shadow-copy-deleted',
    name: 'Points de restauration absents',
    symptom: 'Peut indiquer une tentative de sabotage anti-restauration.',
    check: "(Get-WmiObject Win32_ShadowCopy -ErrorAction SilentlyContinue).Count",
    fix: null,
  },
];
const FILE_TYPE_HINTS = {
  '.dll': {
    purpose: 'Bibliotheque partagee chargee par Windows, les jeux ou les logiciels.',
    importance: 'important',
    caution: "A supprimer seulement si tu sais exactement quel programme l'utilise.",
  },
  '.exe': {
    purpose: "Programme executable. C'est souvent le lanceur ou le coeur d'une application.",
    importance: 'normal',
    caution: "Peut etre essentiel si ce fichier appartient a Windows ou a un logiciel installe.",
  },
  '.sys': {
    purpose: 'Pilote ou composant bas niveau utilise par Windows ou le materiel.',
    importance: 'critique',
    caution: "Tres sensible. Ne pas supprimer sans procedure precise.",
  },
  '.msi': {
    purpose: "Package d'installation Windows.",
    importance: 'normal',
    caution: "Souvent utile pour reinstaller ou reparer un logiciel.",
  },
  '.zip': {
    purpose: 'Archive compressee.',
    importance: 'normal',
    caution: "Generalement sans risque pour Windows, mais peut contenir des sauvegardes ou des installateurs.",
  },
  '.rar': {
    purpose: 'Archive compressee.',
    importance: 'normal',
    caution: "Verifie le contenu avant suppression si tu t'en sers comme sauvegarde.",
  },
  '.7z': {
    purpose: 'Archive compressee.',
    importance: 'normal',
    caution: "Souvent supprimable si tu as deja extrait le contenu et n'en as plus besoin.",
  },
  '.log': {
    purpose: 'Journal technique genere par un logiciel.',
    importance: 'faible',
    caution: "Souvent supprimable, mais peut aider au diagnostic d'un probleme.",
  },
  '.tmp': {
    purpose: 'Fichier temporaire.',
    importance: 'faible',
    caution: "Souvent supprimable quand le logiciel qui l'a cree n'est plus ouvert.",
  },
  '.cache': {
    purpose: 'Cache local utilise pour accelerer une application.',
    importance: 'faible',
    caution: "Peut etre reconstruit, mais la premiere relance du logiciel peut etre plus lente.",
  },
  '.json': {
    purpose: 'Fichier de donnees ou de configuration.',
    importance: 'normal',
    caution: "Peut contenir des reglages, des sauvegardes ou des profils.",
  },
  '.ini': {
    purpose: 'Fichier de configuration.',
    importance: 'important',
    caution: "Sa suppression peut reinitialiser les reglages d'un logiciel.",
  },
  '.cfg': {
    purpose: 'Fichier de configuration.',
    importance: 'important',
    caution: "Souvent important pour les jeux et les applications.",
  },
  '.dat': {
    purpose: 'Fichier de donnees applicatives.',
    importance: 'important',
    caution: "Peut contenir des sauvegardes, bases locales ou donnees de fonctionnement.",
  },
  '.pak': {
    purpose: "Archive de ressources de jeu ou d'application.",
    importance: 'important',
    caution: "Souvent necessaire au lancement d'un jeu.",
  },
  '.bin': {
    purpose: 'Fichier binaire de donnees.',
    importance: 'important',
    caution: "Le role exact depend du logiciel, prudence avant suppression.",
  },
  '.mp4': {
    purpose: 'Video.',
    importance: 'faible',
    caution: "Generalement sans risque pour Windows, a verifier seulement si c'est un media voulu.",
  },
  '.mkv': {
    purpose: 'Video.',
    importance: 'faible',
    caution: "Generalement sans risque pour Windows, a verifier seulement si c'est un media voulu.",
  },
  '.mp3': {
    purpose: 'Fichier audio.',
    importance: 'faible',
    caution: "Sans risque pour Windows, sauf si tu souhaites garder ce contenu.",
  },
  '.iso': {
    purpose: "Image disque d'installation ou de sauvegarde.",
    importance: 'normal',
    caution: "Peut etre volumineux mais utile pour reinstaller ou monter un contenu.",
  },
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, function replaceUnsafeChar(char) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[char];
  });
}

function normalizeDirectoryPath(targetPath) {
  return path.resolve(String(targetPath || '')).replace(/[\\\/]+$/, function keepDriveRoot(match, offset, value) {
    return /^[a-z]:$/i.test(value.slice(0, -1)) ? path.sep : '';
  });
}

function getCacheKey(value) {
  return createHash('sha1').update(String(value || '').toLowerCase()).digest('hex').slice(0, 16);
}

async function ensureAtlasCacheDirectory() {
  const cacheDirectory = path.join(app.getPath('userData'), 'atlas-cache');
  await fs.promises.mkdir(cacheDirectory, { recursive: true });
  return cacheDirectory;
}

async function getFastCatalogCachePaths(rootPath) {
  const normalizedRoot = normalizeDirectoryPath(rootPath);
  const cacheDirectory = await ensureAtlasCacheDirectory();
  const cacheKey = getCacheKey(normalizedRoot);
  return {
    normalizedRoot: normalizedRoot,
    cacheKey: cacheKey,
    catalogPath: path.join(cacheDirectory, cacheKey + '.catalog.txt'),
    metaPath: path.join(cacheDirectory, cacheKey + '.catalog.json'),
  };
}

function getRelativeSegments(rootPath, absolutePath) {
  const relativePath = path.relative(rootPath, absolutePath);
  return relativePath
    .split(/[\\\/]+/)
    .filter(Boolean);
}

function classifyFileSystemEntry(absolutePath, kind, sizeBytes) {
  const normalizedPath = String(absolutePath || '').toLowerCase();
  const extension = kind === 'directory' ? '' : path.extname(absolutePath).toLowerCase();
  const fileName = path.basename(absolutePath || '');

  if (kind === 'directory') {
    if (/\\windows($|\\)/i.test(normalizedPath) || /(^|\\)windows$/i.test(normalizedPath)) {
      return {
        purpose: 'Dossier systeme principal de Windows.',
        importance: 'critique',
        caution: 'A ne pas modifier sans procedure precise.',
        category: 'systeme',
      };
    }

    if (/program files/i.test(normalizedPath)) {
      return {
        purpose: 'Applications installees et composants partages.',
        importance: 'important',
        caution: "Supprimer manuellement ici peut casser un logiciel installe.",
        category: 'applications',
      };
    }

    if (/\\users($|\\)/i.test(normalizedPath) || /(^|\\)users$/i.test(normalizedPath)) {
      return {
        purpose: 'Profils utilisateurs, documents, bureau, telechargements et AppData.',
        importance: 'important',
        caution: 'Zone sensible car elle contient tes donnees et reglages personnels.',
        category: 'utilisateur',
      };
    }

    if (/appdata/i.test(normalizedPath)) {
      return {
        purpose: 'Caches, profils, reglages et donnees locales des applications.',
        importance: 'important',
        caution: 'Une partie peut etre nettoyee, mais certaines applis en dependent.',
        category: 'donnees-app',
      };
    }

    if (/steam|epic games|riot games|battle.net|ubisoft|ea app|gog/i.test(normalizedPath)) {
      return {
        purpose: 'Dossier lie a des jeux, launchers ou bibliotheques de jeux.',
        importance: 'important',
        caution: 'Contient souvent les fichiers de jeu complets ou leurs mises a jour.',
        category: 'jeux',
      };
    }

    return {
      purpose: 'Dossier de travail ou de rangement.',
      importance: 'normal',
      caution: "Verifie le contenu avant suppression si le nom n'est pas clair.",
      category: 'dossier',
    };
  }

  const hintedType = FILE_TYPE_HINTS[extension];
  if (hintedType) {
    return {
      purpose: hintedType.purpose,
      importance: hintedType.importance,
      caution: hintedType.caution,
      category: extension || 'fichier',
    };
  }

  if (/readme|license|changelog/i.test(fileName)) {
    return {
      purpose: 'Fichier de documentation ou de licence.',
      importance: 'faible',
      caution: "Sans effet sur Windows, mais utile pour comprendre le contenu d'un dossier.",
      category: 'documentation',
    };
  }

  if (sizeBytes >= 5 * 1073741824) {
    return {
      purpose: 'Tres gros fichier. Souvent un jeu, une image disque, une sauvegarde ou une video.',
      importance: 'normal',
      caution: "Bon candidat a verifier si tu cherches de l'espace rapidement.",
      category: 'volumineux',
    };
  }

  return {
    purpose: 'Type non reconnu automatiquement.',
    importance: 'normal',
    caution: 'Verifier le chemin et le contexte avant suppression.',
    category: 'inconnu',
  };
}

function decorateFileEntry(entry, rootPath) {
  const classification = classifyFileSystemEntry(entry.absolutePath, entry.kind, entry.size || 0);
  const segments = getRelativeSegments(rootPath, entry.absolutePath);
  return {
    ...entry,
    purpose: classification.purpose,
    importance: classification.importance,
    cautionMessage: classification.caution,
    category: classification.category,
    topLevelName: segments[0] || entry.name,
  };
}

function clearSystemInfoInterval() {
  if (systemInfoInterval) {
    clearInterval(systemInfoInterval);
    systemInfoInterval = null;
  }
}

function showRendererError(details) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  const html = `
    <!DOCTYPE html>
    <html lang="fr">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>ATLAS-CLEANER - Erreur de chargement</title>
        <style>
          body {
            margin: 0;
            min-height: 100vh;
            display: grid;
            place-items: center;
            background: #0a0a0a;
            color: #e2e8f0;
            font-family: "Segoe UI", sans-serif;
          }
          main {
            width: min(760px, calc(100vw - 48px));
            padding: 32px;
            border-radius: 24px;
            background: rgba(20, 20, 24, 0.94);
            border: 1px solid rgba(96, 165, 250, 0.25);
            box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
          }
          h1 {
            margin: 0 0 12px;
            font-size: 28px;
          }
          p {
            margin: 0 0 16px;
            color: #cbd5e1;
            line-height: 1.6;
          }
          code, pre {
            background: rgba(15, 23, 42, 0.8);
            color: #7dd3fc;
            border-radius: 12px;
          }
          code {
            padding: 3px 8px;
          }
          pre {
            padding: 16px;
            overflow: auto;
            white-space: pre-wrap;
            word-break: break-word;
            border: 1px solid rgba(125, 211, 252, 0.16);
          }
        </style>
      </head>
      <body>
        <main>
          <h1>Le tableau de bord n'a pas pu être chargé.</h1>
          <p>
            Le moteur Electron a bien démarré, mais le front n'a pas répondu comme prévu.
            Cette page sert de secours pour rendre l'erreur visible au lieu d'afficher une fenêtre vide.
          </p>
          <p><strong>URL ou fichier visé :</strong> <code>${escapeHtml(details.validatedURL)}</code></p>
          <p><strong>Erreur :</strong> ${escapeHtml(details.errorDescription)}</p>
          <pre>Code: ${escapeHtml(details.errorCode)}</pre>
        </main>
      </body>
    </html>
  `;

  mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  if (!mainWindow.isVisible()) {
    mainWindow.show();
  }
}

async function loadRenderer(window) {
  if (app.isPackaged) {
    const rendererPath = path.join(__dirname, '..', 'dist', 'index.html');
    await window.loadFile(rendererPath);
    return rendererPath;
  }

  await window.loadURL(DEV_SERVER_URL);
  return DEV_SERVER_URL;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    backgroundColor: '#0a0a0a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    title: 'ATLAS-CLEANER',
    show: false,
  });

  mainWindow.webContents.on('did-fail-load', function onDidFailLoad(
    event,
    errorCode,
    errorDescription,
    validatedURL,
    isMainFrame,
  ) {
    if (!isMainFrame) {
      return;
    }

    console.error('Renderer load failed:', { errorCode, errorDescription, validatedURL });
    showRendererError({ errorCode, errorDescription, validatedURL });
  });

  if (!app.isPackaged) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  mainWindow.setMenuBarVisibility(false);

  mainWindow.once('ready-to-show', function onReadyToShow() {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.webContents.once('dom-ready', function onDomReady() {
    refreshSystemInfo(mainWindow.webContents, { forceHeavy: !HOST_IS_LOW_END });
    clearSystemInfoInterval();
    systemInfoInterval = setInterval(function refreshLiveSystemInfo() {
      if (
        mainWindow &&
        !mainWindow.isDestroyed() &&
        mainWindow.isVisible() &&
        !mainWindow.isMinimized()
      ) {
        refreshSystemInfo(mainWindow.webContents);
      }
    }, SYSTEM_INFO_INTERVAL_MS);
  });

  mainWindow.on('closed', function onClosed() {
    clearSystemInfoInterval();
    mainWindow = null;
  });

  loadRenderer(mainWindow).catch(function onLoadError(error) {
    console.error('Renderer bootstrap failed:', error);
    showRendererError({
      errorCode: 'BOOTSTRAP_FAILURE',
      errorDescription: error.message,
      validatedURL: app.isPackaged
        ? path.join(__dirname, '..', 'dist', 'index.html')
        : DEV_SERVER_URL,
    });
  });
}

app.whenReady().then(function onReady() {
  createWindow();
  app.on('activate', function onActivate() {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', function onBeforeQuit() {
  clearSystemInfoInterval();
});

app.on('window-all-closed', function onWindowAllClosed() {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

function execCommand(command, options) {
  const execOptions = options || {};
  return new Promise(function resolveExec(resolve) {
    exec(
      command,
      {
        windowsHide: true,
        timeout: execOptions.timeout || 0,
        maxBuffer: execOptions.maxBuffer || 10 * 1024 * 1024,
      },
      function onExecComplete(error, stdout, stderr) {
      resolve({
        success: !error,
        stdout: (stdout || '').trim(),
        stderr: (stderr || '').trim(),
        error: error ? error.message : null,
      });
    });
  });
}

function runPowerShellScript(script, timeout) {
  const encoded = Buffer.from(String(script || ''), 'utf16le').toString('base64');
  const command =
    `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass ` +
    `-EncodedCommand ${encoded}`;
  return execCommand(command, { timeout: timeout || 10000 });
}

function isPermissionIssue(value) {
  return /EPERM|EACCES|access is denied|permission denied|administrator|refus|denied/i.test(
    String(value || ''),
  );
}

function createOperationResult(options) {
  return {
    name: options.name,
    success: options.success,
    cleanedCount: options.cleanedCount || 0,
    failedCount: options.failedCount || 0,
    totalSizeKb: options.totalSizeKb || 0,
    error: options.error || null,
    requiresAdmin: !!options.requiresAdmin,
  };
}

async function isProcessElevated() {
  if (process.platform !== 'win32') {
    return false;
  }

  const result = await execCommand(
    'powershell -NoProfile -Command "[bool](([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator))"',
  );

  return result.success && /^true$/i.test(result.stdout);
}

function parseJsonOutput(value, fallbackValue) {
  try {
    return JSON.parse(value);
  } catch (error) {
    return fallbackValue;
  }
}

function ensureArray(value) {
  if (Array.isArray(value)) {
    return value;
  }

  if (value === null || value === undefined || value === '') {
    return [];
  }

  return [value];
}

function normalizeComparableText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function parseServiceEntries(output) {
  const entries = [];
  const lines = String(output || '').split(/\r?\n/);
  let currentEntry = null;

  lines.forEach(function parseServiceLine(line) {
    const serviceMatch = line.match(/^SERVICE_NAME:\s*(.+)$/);
    if (serviceMatch) {
      if (currentEntry) {
        entries.push(currentEntry);
      }

      currentEntry = {
        serviceName: serviceMatch[1].trim(),
        displayName: '',
        state: 'UNKNOWN',
      };
      return;
    }

    if (!currentEntry) {
      return;
    }

    const displayMatch = line.match(/^DISPLAY_NAME:\s*(.+)$/);
    if (displayMatch) {
      currentEntry.displayName = displayMatch[1].trim();
      return;
    }

    const stateMatch = line.match(/^\s*STATE\s*:\s*\d+\s+([A-Z_]+)/i);
    if (stateMatch) {
      currentEntry.state = stateMatch[1].trim().toUpperCase();
    }
  });

  if (currentEntry) {
    entries.push(currentEntry);
  }

  return entries;
}

function parseFirewallProfiles(output) {
  const profiles = [];
  const lines = String(output || '').split(/\r?\n/);
  let currentName = null;

  lines.forEach(function parseFirewallLine(line) {
    const normalized = normalizeComparableText(line);
    if (!normalized) {
      return;
    }

    if (/profile|profil/.test(normalized)) {
      if (/domain|domaine/.test(normalized)) {
        currentName = 'Domaine';
        return;
      }

      if (/private|prive|priv/.test(normalized)) {
        currentName = 'Prive';
        return;
      }

      if (/public/.test(normalized)) {
        currentName = 'Public';
      }

      return;
    }

    if (!currentName) {
      return;
    }

    const isEnabled = /\b(active|actif|enabled|on)\b/.test(normalized);
    const isDisabled = /\b(inactive|inactif|disabled|desactive|off)\b/.test(normalized);

    if (isEnabled || isDisabled) {
      profiles.push({
        Name: currentName,
        Enabled: isEnabled && !isDisabled,
      });
      currentName = null;
    }
  });

  return profiles;
}

function detectAntivirusServices(serviceEntries, defenderRunning) {
  const vendors = [
    { name: 'Kaspersky', patterns: [/\bkaspersky\b/i, /\bavp[\w.-]*\b/i] },
    { name: 'Bitdefender', patterns: [/\bbitdefender\b/i, /\bbd[a-z0-9._-]*\b/i] },
    { name: 'Avast', patterns: [/\bavast\b/i] },
    { name: 'AVG', patterns: [/\bavg\b/i] },
    { name: 'Norton', patterns: [/\bnorton\b/i, /\bnav[a-z0-9._-]*\b/i] },
    { name: 'McAfee', patterns: [/\bmcafee\b/i, /\bmcshield\b/i] },
    { name: 'Malwarebytes', patterns: [/\bmalwarebytes\b/i, /\bmbam[a-z0-9._-]*\b/i] },
    { name: 'ESET', patterns: [/\beset\b/i, /\bekrn\b/i] },
    { name: 'Sophos', patterns: [/\bsophos\b/i] },
    { name: 'Trend Micro', patterns: [/\btrend micro\b/i, /\btm[a-z0-9._-]*\b/i] },
    { name: 'Avira', patterns: [/\bavira\b/i] },
    { name: 'Panda', patterns: [/\bpanda\b/i] },
    { name: 'Webroot', patterns: [/\bwebroot\b/i] },
    { name: 'F-Secure', patterns: [/\bf-secure\b/i, /\bfsecure\b/i] },
  ];
  const detected = new Set();

  if (defenderRunning) {
    detected.add('Microsoft Defender');
  }

  serviceEntries
    .filter(function filterRunningServices(entry) {
      return entry.state === 'RUNNING';
    })
    .forEach(function inspectService(entry) {
      const haystack = `${entry.serviceName} ${entry.displayName}`;

      vendors.forEach(function inspectVendor(vendor) {
        if (vendor.patterns.some(function matchesPattern(pattern) { return pattern.test(haystack); })) {
          detected.add(vendor.name);
        }
      });
    });

  return Array.from(detected);
}

function countPerformanceAlerts(metrics) {
  let alerts = 0;

  if ((metrics.cpuLoad || 0) >= 85) {
    alerts += 1;
  }

  if ((metrics.memoryPercentage || 0) >= 85) {
    alerts += 1;
  }

  if ((metrics.diskPercentage || 0) >= 92) {
    alerts += 1;
  }

  const maxTemp = metrics.maxTemp || 80;
  if (maxTemp > 0 && (metrics.cpuTemp || 0) >= maxTemp * 0.9) {
    alerts += 1;
  }

  return alerts;
}

async function getServiceSummary() {
  if (serviceSummaryCache.expiresAt > Date.now()) {
    return serviceSummaryCache.data;
  }

  const result = await execCommand('sc.exe query state= all');

  if (!result.success) {
    return serviceSummaryCache.data;
  }

  const services = parseServiceEntries(result.stdout);
  serviceSummaryCache = {
    expiresAt: Date.now() + PROCESS_INSIGHTS_TTL_MS,
    data: {
      total: services.length,
      running: services.filter(function countRunningServices(service) {
        return service.state === 'RUNNING';
      }).length,
    },
  };

  return serviceSummaryCache.data;
}

function getRegistryBackupDirectory() {
  return path.join(app.getPath('documents'), 'ATLAS-CLEANER', 'registry-backups');
}

function getSystemPaths() {
  return {
    temp: os.tmpdir(),
    startupUser: path.join(
      process.env.APPDATA || '',
      'Microsoft',
      'Windows',
      'Start Menu',
      'Programs',
      'Startup',
    ),
    startupCommon: path.join(
      process.env.ProgramData || '',
      'Microsoft',
      'Windows',
      'Start Menu',
      'Programs',
      'StartUp',
    ),
    registryBackups: getRegistryBackupDirectory(),
  };
}

function pickPrimaryGpuController(controllers) {
  if (!Array.isArray(controllers) || controllers.length === 0) {
    return null;
  }

  const withMetrics = controllers.filter(function keepControllersWithMetrics(controller) {
    return controller.temperatureGpu || controller.utilizationGpu || controller.fanSpeed;
  });

  if (withMetrics.length > 0) {
    return withMetrics.sort(function sortBySignal(a, b) {
      return (
        (b.temperatureGpu || 0) +
        (b.utilizationGpu || 0) +
        (b.fanSpeed || 0) / 100
      ) - (
        (a.temperatureGpu || 0) +
        (a.utilizationGpu || 0) +
        (a.fanSpeed || 0) / 100
      );
    })[0];
  }

  const dedicated = controllers.find(function findDedicatedGpu(controller) {
    return !/intel/i.test(String(controller.vendor || controller.model || ''));
  });

  return dedicated || controllers[0];
}

async function getGpuTelemetry(forceRefresh) {
  if (!forceRefresh && gpuTelemetryCache.expiresAt > Date.now()) {
    return gpuTelemetryCache.data;
  }

  try {
    const graphics = await si.graphics();
    const controller = pickPrimaryGpuController(graphics.controllers);
    const snapshot = controller
      ? {
          model: controller.model || controller.name || null,
          vendor: controller.vendor || null,
          utilization: controller.utilizationGpu || 0,
          temperature: controller.temperatureGpu || 0,
          fanSpeed: controller.fanSpeed || null,
          memoryTotal: controller.memoryTotal || controller.vram || null,
          memoryUsed: controller.memoryUsed || null,
          driverVersion: controller.driverVersion || null,
          source: controller.fanSpeed || controller.temperatureGpu ? 'gpu-driver' : 'standard',
        }
      : gpuTelemetryCache.data;

    gpuTelemetryCache = {
      expiresAt: Date.now() + GPU_TELEMETRY_TTL_MS,
      data: snapshot,
    };

    return snapshot;
  } catch (error) {
    return gpuTelemetryCache.data;
  }
}

async function getStaticSystemSnapshot() {
  if (staticSystemSnapshotCache.expiresAt > Date.now() && staticSystemSnapshotCache.data) {
    return staticSystemSnapshotCache.data;
  }

  const [cpu, osInfo] = await Promise.all([si.cpu(), si.osInfo()]);
  const cpuSpeed = Number(cpu.speed);
  const speedGHz = Number.isFinite(cpuSpeed) ? Math.round(cpuSpeed * 100) / 100 : cpu.speed;
  const snapshot = {
    cpu: {
      manufacturer: cpu.manufacturer,
      brand: cpu.brand,
      cores: cpu.cores,
      speed: speedGHz,
    },
    os: {
      platform: osInfo.platform,
      distro: osInfo.distro,
      codename: osInfo.codename,
      kernel: osInfo.kernel,
      arch: osInfo.arch,
    },
  };

  staticSystemSnapshotCache = {
    expiresAt: Date.now() + 600000,
    data: snapshot,
  };

  return snapshot;
}

async function getProcessInsights(forceRefresh) {
  if (!forceRefresh && processInsightsCache.expiresAt > Date.now()) {
    return processInsightsCache.data;
  }

  const [processSnapshot, serviceSummary] = await Promise.all([
    si.processes(),
    getServiceSummary(),
  ]);
  const snapshot = {
    processCount: processSnapshot.all || processSnapshot.list.length,
    runningServices: serviceSummary.running,
    totalServices: serviceSummary.total,
  };

  processInsightsCache = {
    expiresAt: Date.now() + PROCESS_INSIGHTS_TTL_MS,
    data: snapshot,
  };

  return snapshot;
}

async function refreshSystemInfo(webContents, options) {
  if (!webContents || webContents.isDestroyed()) {
    return;
  }

  try {
    const refreshOptions = options || {};
    const [staticSnapshot, mem, disks, cpuLoad, temps, elevated, insights, gpuTelemetry] = await Promise.all([
      getStaticSystemSnapshot(),
      si.mem(),
      si.fsSize(),
      si.currentLoad(),
      si.cpuTemperature(),
      isProcessElevated(),
      getProcessInsights(!!refreshOptions.forceHeavy),
      getGpuTelemetry(!!refreshOptions.forceHeavy),
    ]);

    const primaryDisk =
      disks.find(function findSystemDisk(disk) {
        return typeof disk.mount === 'string' && disk.mount.toLowerCase().startsWith('c:');
      }) || disks[0];

    webContents.send('system-info', {
      cpu: {
        ...staticSnapshot.cpu,
        load: Math.round(cpuLoad.currentLoad),
      },
      memory: {
        total: Math.round((mem.total / 1073741824) * 100) / 100,
        free: Math.round((mem.free / 1073741824) * 100) / 100,
        used: Math.round(((mem.total - mem.free) / 1073741824) * 100) / 100,
        percentage: Math.round(((mem.total - mem.free) / mem.total) * 100),
      },
      disk: {
        total: primaryDisk ? Math.round((primaryDisk.size / 1073741824) * 100) / 100 : 0,
        available: primaryDisk ? Math.round((primaryDisk.available / 1073741824) * 100) / 100 : 0,
        used: primaryDisk
          ? Math.round(((primaryDisk.size - primaryDisk.available) / 1073741824) * 100) / 100
          : 0,
        percentage: primaryDisk
          ? Math.round(((primaryDisk.size - primaryDisk.available) / primaryDisk.size) * 100)
          : 0,
      },
      os: staticSnapshot.os,
      temperatures: {
        cpu: temps.main || 0,
        gpu: gpuTelemetry.temperature || temps.gpu || temps.chipset || 0,
        max: temps.max || 80,
      },
      gpu: {
        model: gpuTelemetry.model,
        vendor: gpuTelemetry.vendor,
        utilization: Math.round(gpuTelemetry.utilization || 0),
        temperature: gpuTelemetry.temperature || 0,
        fanSpeed: gpuTelemetry.fanSpeed,
        memoryTotal: gpuTelemetry.memoryTotal,
        memoryUsed: gpuTelemetry.memoryUsed,
        driverVersion: gpuTelemetry.driverVersion,
        source: gpuTelemetry.source,
      },
      fans: {
        gpuRpm: gpuTelemetry.fanSpeed,
        cpuRpm: null,
        source:
          gpuTelemetry.fanSpeed
            ? 'telemetrie GPU'
            : 'indisponible via capteurs standards',
      },
        runtime: {
          isElevated: elevated,
          packaged: app.isPackaged,
          platform: process.platform,
        },
        insights: {
          processCount: insights.processCount,
          runningServices: insights.runningServices,
          totalServices: insights.totalServices,
          alertCount: countPerformanceAlerts({
            cpuLoad: Math.round(cpuLoad.currentLoad),
            memoryPercentage: Math.round(((mem.total - mem.free) / mem.total) * 100),
            diskPercentage: primaryDisk
              ? Math.round(((primaryDisk.size - primaryDisk.available) / primaryDisk.size) * 100)
              : 0,
            cpuTemp: temps.main || 0,
            maxTemp: temps.max || 80,
          }),
        },
      });
  } catch (error) {
    console.error('Erreur system info:', error);
    webContents.send('system-info', { error: error.message });
  }
}

async function getSecurityStatus() {
  const [antivirusResult, defenderResult, firewallResult, uacResult, secureBootResult] = await Promise.all([
    execCommand(
      "powershell -NoProfile -Command \"Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntivirusProduct | Select-Object -ExpandProperty displayName | ConvertTo-Json -Compress\"",
    ),
    execCommand(
      "powershell -NoProfile -Command \"Get-MpComputerStatus | Select-Object AntivirusEnabled,RealTimeProtectionEnabled,IoavProtectionEnabled,TamperProtectionSource | ConvertTo-Json -Compress\"",
    ),
    execCommand(
      "powershell -NoProfile -Command \"Get-NetFirewallProfile | Select-Object Name,Enabled | ConvertTo-Json -Compress\"",
    ),
    execCommand(
      "powershell -NoProfile -Command \"(Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System').EnableLUA\"",
    ),
    execCommand(
      "powershell -NoProfile -Command \"try { Confirm-SecureBootUEFI | ConvertTo-Json -Compress } catch { 'UNSUPPORTED' }\"",
    ),
  ]);

  const antivirusNames = ensureArray(
    antivirusResult.success ? parseJsonOutput(antivirusResult.stdout, antivirusResult.stdout) : [],
  ).filter(Boolean);
  const defender = defenderResult.success
    ? parseJsonOutput(defenderResult.stdout, {})
    : { AntivirusEnabled: false, RealTimeProtectionEnabled: false };
  const firewallProfiles = ensureArray(
    firewallResult.success ? parseJsonOutput(firewallResult.stdout, []) : [],
  );
  const uacEnabled = String(uacResult.stdout || '').trim() === '1';
  const secureBootRaw = secureBootResult.success ? String(secureBootResult.stdout || '').trim() : '';
  const secureBootEnabled = /^true$/i.test(secureBootRaw);
  const secureBootSupported = secureBootResult.success && !/^unsupported$/i.test(secureBootRaw);
  const alerts = [];

  if (!antivirusNames.length && !defender.AntivirusEnabled) {
    alerts.push("Aucun antivirus actif n'a été détecté.");
  }

  if (defender.AntivirusEnabled && !defender.RealTimeProtectionEnabled) {
    alerts.push('La protection en temps réel de Microsoft Defender est désactivée.');
  }

  if (firewallProfiles.some(function isDisabled(profile) { return !profile.Enabled; })) {
    alerts.push('Au moins un profil du pare-feu Windows est désactivé.');
  }

  if (!uacEnabled) {
    alerts.push("L'UAC Windows semble désactivé.");
  }

  if (secureBootSupported && !secureBootEnabled) {
    alerts.push('Secure Boot est désactivé.');
  }

  return {
    antivirusNames: antivirusNames,
    defender: {
      available: defenderResult.success,
      antivirusEnabled: !!defender.AntivirusEnabled,
      realtimeEnabled: !!defender.RealTimeProtectionEnabled,
      smartScreenLikeProtection: !!defender.IoavProtectionEnabled,
      tamperProtection: defender.TamperProtectionSource || 'Inconnu',
    },
    firewall: {
      profiles: firewallProfiles,
      allEnabled: firewallProfiles.length > 0 && firewallProfiles.every(function isEnabled(profile) {
        return !!profile.Enabled;
      }),
    },
    uac: {
      enabled: uacEnabled,
    },
    secureBoot: {
      supported: secureBootSupported,
      enabled: secureBootSupported ? secureBootEnabled : null,
    },
    alerts: alerts,
    lastCheckedAt: new Date().toISOString(),
  };
}

async function getSecurityStatusSafe() {
  const [
    antivirusResult,
    defenderResult,
    firewallResult,
    uacResult,
    secureBootResult,
    serviceQueryResult,
  ] = await Promise.all([
    execCommand(
      "powershell -NoProfile -Command \"Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntivirusProduct | Select-Object -ExpandProperty displayName | ConvertTo-Json -Compress\"",
    ),
    execCommand('sc.exe query WinDefend'),
    execCommand('netsh advfirewall show allprofiles state'),
    execCommand(
      'reg query "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v EnableLUA',
    ),
    execCommand(
      "powershell -NoProfile -Command \"try { Confirm-SecureBootUEFI | ConvertTo-Json -Compress } catch { 'UNSUPPORTED' }\"",
    ),
    execCommand('sc.exe query state= all'),
  ]);

  const defenderRunning = /STATE\s*:\s*4\s+RUNNING/i.test(defenderResult.stdout || '');
  const serviceEntries = serviceQueryResult.success ? parseServiceEntries(serviceQueryResult.stdout) : [];
  const antivirusNames = Array.from(new Set([
    ...ensureArray(
      antivirusResult.success
        ? parseJsonOutput(antivirusResult.stdout, antivirusResult.stdout)
        : [],
    ).filter(Boolean),
    ...detectAntivirusServices(serviceEntries, defenderRunning),
  ]));
  const firewallProfiles = parseFirewallProfiles(firewallResult.stdout);
  const uacKnown = uacResult.success;
  const uacEnabled = /EnableLUA\s+REG_DWORD\s+0x1/i.test(uacResult.stdout || '');
  const secureBootRaw = secureBootResult.success ? String(secureBootResult.stdout || '').trim() : '';
  const secureBootEnabled = /^true$/i.test(secureBootRaw);
  const secureBootSupported = secureBootResult.success && !/^unsupported$/i.test(secureBootRaw);
  const antivirusLookupLimited =
    !antivirusResult.success ||
    isPermissionIssue(antivirusResult.stderr) ||
    isPermissionIssue(antivirusResult.error);
  const alerts = [];
  const notes = [];

  if (!antivirusNames.length) {
    if (antivirusLookupLimited) {
      notes.push(
        'La detection automatique des antivirus tiers est limitee sur cette session Windows.',
      );
    } else {
      alerts.push("Aucun antivirus actif n'a ete detecte.");
    }
  }

  if (defenderRunning) {
    notes.push('Microsoft Defender est actif sur cette machine.');
  } else if (antivirusNames.some(function hasThirdParty(name) { return name !== 'Microsoft Defender'; })) {
    notes.push(
      "Microsoft Defender n'est pas actif. C'est souvent normal lorsqu'un antivirus tiers est installe.",
    );
  } else if (!antivirusNames.length) {
    notes.push("Le statut de Microsoft Defender n'indique pas de protection active.");
  }

  if (!defenderRunning) {
    notes.push('Les details avances de Defender ne sont pas exposes sans droits systeme eleves.');
  }

  if (firewallProfiles.length === 0) {
    notes.push("Le statut detaille du pare-feu n'a pas pu etre lu.");
  } else if (firewallProfiles.some(function isDisabled(profile) { return !profile.Enabled; })) {
    alerts.push('Au moins un profil du pare-feu Windows est desactive.');
  }

  if (uacKnown && !uacEnabled) {
    alerts.push("L'UAC Windows semble desactive.");
  }

  if (!uacKnown) {
    notes.push("Le statut de l'UAC n'a pas pu etre determine.");
  }

  if (secureBootSupported && !secureBootEnabled) {
    alerts.push('Secure Boot est desactive.');
  }

  if (!secureBootSupported) {
    notes.push('Secure Boot est indisponible ou non pris en charge sur cette machine.');
  }

  return {
    antivirusNames: antivirusNames,
    defender: {
      available: defenderResult.success,
      antivirusEnabled: defenderRunning,
      realtimeEnabled: defenderRunning,
      smartScreenLikeProtection: null,
      tamperProtection: 'Indisponible sans droits eleves',
    },
    firewall: {
      profiles: firewallProfiles,
      allEnabled: firewallProfiles.length > 0 && firewallProfiles.every(function isEnabled(profile) {
        return !!profile.Enabled;
      }),
    },
    uac: {
      enabled: uacKnown ? uacEnabled : null,
    },
    secureBoot: {
      supported: secureBootSupported,
      enabled: secureBootSupported ? secureBootEnabled : null,
    },
    alerts: alerts,
    notes: notes,
    lastCheckedAt: new Date().toISOString(),
  };
}

async function openSystemPath(pathKind) {
  const systemPaths = getSystemPaths();
  const targetPath = systemPaths[pathKind];

  if (!targetPath) {
    return {
      success: false,
      path: null,
      message: "Chemin système inconnu.",
    };
  }

  if (pathKind === 'registryBackups') {
    await fs.promises.mkdir(targetPath, { recursive: true });
  }

  const openError = await shell.openPath(targetPath);
  return {
    success: !openError,
    path: targetPath,
    message: openError || 'Ouverture demandée.',
  };
}

function getWindowsSettingsCatalog() {
  return Object.keys(WINDOWS_SETTINGS_ROUTES).map(function mapRoute(id) {
    return {
      id: id,
      ...WINDOWS_SETTINGS_ROUTES[id],
    };
  });
}

async function openWindowsSettingsPage(pageId) {
  const page = WINDOWS_SETTINGS_ROUTES[pageId];

  if (!page) {
    return {
      success: false,
      message: 'Page Windows inconnue.',
    };
  }

  try {
    await shell.openExternal(page.uri);
    return {
      success: true,
      message: page.label + ' a ete ouvert dans Windows.',
      page: {
        id: pageId,
        ...page,
      },
    };
  } catch (error) {
    return {
      success: false,
      message: error.message || "Impossible d'ouvrir ce parametre Windows.",
    };
  }
}

async function setPowerMode(modeId) {
  const preset = POWER_MODE_PRESETS[modeId];

  if (!preset) {
    return {
      success: false,
      message: "Mode d'alimentation inconnu.",
    };
  }

  const before = await getPowerPlanInfo();
  const result = await execCommand('powercfg /SETACTIVE ' + preset.scheme);
  const after = await getPowerPlanInfo();

  return {
    success: result.success && after.success,
    mode: modeId,
    label: preset.label,
    description: preset.description,
    before: before.name,
    after: after.name,
    message:
      result.success && after.success
        ? 'Mode ' + preset.label + ' active.'
        : result.stderr || result.error || after.error || "Impossible de changer le mode d'alimentation.",
  };
}

async function chooseFolderForAnalysis() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return {
      cancelled: true,
      path: null,
    };
  }

  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choisir un dossier a analyser',
    properties: ['openDirectory'],
  });

  return {
    cancelled: result.canceled,
    path: result.canceled ? null : result.filePaths[0],
  };
}

function getEntrySortValue(entry, sortBy) {
  if (sortBy === 'name') {
    return String(entry.name || '').toLowerCase();
  }

  if (sortBy === 'modified') {
    return new Date(entry.modifiedAt || 0).getTime();
  }

  if (sortBy === 'extension') {
    return String(entry.extension || '').toLowerCase();
  }

  return entry.size || 0;
}

function sortAnalysisEntries(entries, analysisOptions) {
  return entries.sort(function sortEntries(a, b) {
    const valueA = getEntrySortValue(a, analysisOptions.sortBy);
    const valueB = getEntrySortValue(b, analysisOptions.sortBy);

    if (typeof valueA === 'string' || typeof valueB === 'string') {
      const comparison = String(valueA).localeCompare(String(valueB), 'fr', { sensitivity: 'base' });
      return analysisOptions.descending ? comparison * -1 : comparison;
    }

    return analysisOptions.descending ? valueB - valueA : valueA - valueB;
  });
}

function buildTopLevelSummary(topLevelMap) {
  return Array.from(topLevelMap.entries())
    .map(function mapTopLevel(entry) {
      return {
        name: entry[0],
        bytes: entry[1].bytes,
        files: entry[1].files,
        directories: entry[1].directories,
        ...classifyFileSystemEntry(entry[0], 'directory', entry[1].bytes),
      };
    })
    .sort(function sortTopLevel(a, b) {
      return b.bytes - a.bytes;
    })
    .slice(0, 12);
}

function buildAnalysisResultFromSnapshot(snapshot, analysisOptions) {
  return {
    rootPath: snapshot.rootPath,
    sortBy: analysisOptions.sortBy,
    descending: analysisOptions.descending,
    totals: snapshot.totals,
    entries: sortAnalysisEntries(snapshot.entries.slice(), analysisOptions).slice(0, analysisOptions.limit),
    extensions: snapshot.extensions,
    warnings: snapshot.warnings,
    topLevel: snapshot.topLevel,
    scannedAt: snapshot.scannedAt,
    source: snapshot.source,
  };
}

async function analyzeDirectory(rootPath, options) {
  const normalizedRoot = normalizeDirectoryPath(rootPath);
  const analysisOptions = {
    sortBy: options?.sortBy || 'size',
    descending: options?.descending !== false,
    limit: Math.min(Number(options?.limit) || 500, 3000),
  };
  const rootStats = await fs.promises.stat(normalizedRoot);

  if (!rootStats.isDirectory()) {
    throw new Error("Le chemin choisi n'est pas un dossier.");
  }

  const cacheKey = normalizedRoot.toLowerCase();
  const cached = directoryAnalysisCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return buildAnalysisResultFromSnapshot(cached.snapshot, analysisOptions);
  }

  const isDriveRoot = /^[a-z]:\\$/i.test(normalizedRoot);
  const effectiveSortBy = isDriveRoot ? 'size' : analysisOptions.sortBy;
  const queue = [normalizedRoot];
  const entries = [];
  let totalFiles = 0;
  let totalDirectories = 0;
  let totalSize = 0;
  const extensionMap = new Map();
  const topLevelMap = new Map();
  const errors = [];
  const maxTrackedEntries = isDriveRoot ? Math.max(analysisOptions.limit * 6, 6000) : Infinity;

  while (queue.length > 0) {
    const currentPath = queue.shift();
    let children = [];

    try {
      children = await fs.promises.readdir(currentPath, { withFileTypes: true });
    } catch (error) {
      errors.push({
        path: currentPath,
        message: error.message,
      });
      continue;
    }

    const directoryChildren = [];
    const fileChildren = [];

    children.forEach(function splitChildren(child) {
      if (child.isDirectory()) {
        directoryChildren.push(child);
        return;
      }

      if (child.isFile()) {
        fileChildren.push(child);
      }
    });

    for (const child of directoryChildren) {
      const absolutePath = path.join(currentPath, child.name);

      try {
        const linkStats = await fs.promises.lstat(absolutePath);
        if (linkStats.isSymbolicLink()) {
          errors.push({
            path: absolutePath,
            message: 'Lien symbolique ignore pour eviter les boucles et les doubles comptes.',
          });
          continue;
        }

        const relativePath = path.relative(normalizedRoot, absolutePath) || child.name;
        const decoratedEntry = decorateFileEntry({
          name: child.name,
          relativePath: relativePath,
          absolutePath: absolutePath,
          kind: 'directory',
          extension: 'dossier',
          size: 0,
          modifiedAt: linkStats.mtime.toISOString(),
        }, normalizedRoot);

        totalDirectories += 1;
        queue.push(absolutePath);

        const topLevelName = decoratedEntry.topLevelName || child.name;
        const topLevelEntry = topLevelMap.get(topLevelName) || { bytes: 0, files: 0, directories: 0 };
        topLevelEntry.directories += 1;
        topLevelMap.set(topLevelName, topLevelEntry);

        if (!isDriveRoot) {
          entries.push(decoratedEntry);
        }
      } catch (error) {
        errors.push({
          path: absolutePath,
          message: error.message,
        });
      }
    }

    const fileEntries = await Promise.all(
      fileChildren.map(async function inspectFile(child) {
        const absolutePath = path.join(currentPath, child.name);

        try {
          const childStats = await fs.promises.stat(absolutePath);
          const relativePath = path.relative(normalizedRoot, absolutePath) || child.name;
          const extension = path.extname(child.name).toLowerCase();
          const decoratedEntry = decorateFileEntry({
            name: child.name,
            relativePath: relativePath,
            absolutePath: absolutePath,
            kind: 'file',
            extension: extension || 'sans extension',
            size: childStats.size,
            modifiedAt: childStats.mtime.toISOString(),
          }, normalizedRoot);

          return {
            success: true,
            entry: decoratedEntry,
          };
        } catch (error) {
          return {
            success: false,
            path: absolutePath,
            message: error.message,
          };
        }
      }),
    );

    fileEntries.forEach(function storeFileResult(result) {
      if (!result.success) {
        errors.push({
          path: result.path,
          message: result.message,
        });
        return;
      }

      const entry = result.entry;
      totalFiles += 1;
      totalSize += entry.size;
      extensionMap.set(
        entry.extension || 'sans extension',
        (extensionMap.get(entry.extension || 'sans extension') || 0) + entry.size,
      );

      const topLevelName = entry.topLevelName || entry.name;
      const topLevelEntry = topLevelMap.get(topLevelName) || { bytes: 0, files: 0, directories: 0 };
      topLevelEntry.bytes += entry.size;
      topLevelEntry.files += 1;
      topLevelMap.set(topLevelName, topLevelEntry);

      entries.push(entry);
      if (isDriveRoot && entries.length > maxTrackedEntries) {
        entries.sort(function keepLargest(a, b) {
          return (b.size || 0) - (a.size || 0);
        });
        entries.length = Math.max(analysisOptions.limit * 3, 1500);
      }
    });
  }

  if (isDriveRoot && analysisOptions.sortBy !== 'size') {
    errors.unshift({
      path: normalizedRoot,
      message:
        "Sur une racine de disque complete, l'analyse exacte se concentre sur les plus gros elements pour rester supportable.",
    });
  }

  const snapshot = {
    rootPath: normalizedRoot,
    totals: {
      files: totalFiles,
      directories: totalDirectories,
      bytes: totalSize,
    },
    entries: entries,
    extensions: Array.from(extensionMap.entries())
      .map(function mapExtension(entry) {
        return {
          extension: entry[0],
          bytes: entry[1],
        };
      })
      .sort(function sortExtensions(a, b) {
        return b.bytes - a.bytes;
      })
      .slice(0, 12),
    warnings: errors.slice(0, 16),
    topLevel: buildTopLevelSummary(topLevelMap),
    scannedAt: new Date().toISOString(),
    source: isDriveRoot ? 'atlas-drive-analysis' : 'atlas-folder-analysis',
  };

  directoryAnalysisCache.set(cacheKey, {
    expiresAt: Date.now() + DIRECTORY_ANALYSIS_TTL_MS,
    snapshot: snapshot,
  });

  return buildAnalysisResultFromSnapshot(snapshot, {
    ...analysisOptions,
    sortBy: effectiveSortBy,
  });
}

async function openFileLocation(targetPath) {
  const normalizedPath = path.resolve(String(targetPath || ''));

  try {
    const targetStats = await fs.promises.stat(normalizedPath);

    if (targetStats.isDirectory()) {
      const openError = await shell.openPath(normalizedPath);
      return {
        success: !openError,
        path: normalizedPath,
        message: openError || 'Dossier ouvert.',
      };
    }

    shell.showItemInFolder(normalizedPath);
    return {
      success: true,
      path: normalizedPath,
      message: 'Fichier localise dans l explorateur Windows.',
    };
  } catch (error) {
    return {
      success: false,
      path: normalizedPath,
      message: error.message || 'Impossible d ouvrir cet element.',
    };
  }
}

async function buildFastFileCatalog(rootPath, options) {
  const buildOptions = options || {};
  const paths = await getFastCatalogCachePaths(rootPath);
  const cachedState = fastFileCatalogState.get(paths.normalizedRoot.toLowerCase());

  if (
    !buildOptions.refresh &&
    cachedState &&
    cachedState.totalFiles > 0 &&
    cachedState.catalogPath === paths.catalogPath &&
    cachedState.generatedAt
  ) {
    return cachedState;
  }

  if (!buildOptions.refresh && await fileExists(paths.catalogPath) && await fileExists(paths.metaPath)) {
    try {
      const metadata = JSON.parse(await fs.promises.readFile(paths.metaPath, 'utf8'));
      const state = {
        ...metadata,
        catalogPath: paths.catalogPath,
        source: 'atlas-fast-cache',
      };
      fastFileCatalogState.set(paths.normalizedRoot.toLowerCase(), state);
      return state;
    } catch (error) {
      // Ignore broken cache metadata and rebuild cleanly.
    }
  }

  const whereArguments = ['/r', paths.normalizedRoot, '*'];

  return new Promise(function buildCatalog(resolve, reject) {
    const writer = fs.createWriteStream(paths.catalogPath, { encoding: 'utf8' });
    const child = spawn('where.exe', whereArguments, { windowsHide: true });
    let totalFiles = 0;
    let stderr = '';
    let stdoutBuffer = '';

    child.stdout.on('data', function onStdout(chunk) {
      const text = stdoutBuffer + chunk.toString('utf8');
      const lines = text.split(/\r?\n/);
      stdoutBuffer = lines.pop() || '';

      lines.forEach(function writeCatalogLine(line) {
        const trimmed = line.trim();
        if (!trimmed) {
          return;
        }

        writer.write(trimmed + os.EOL);
        totalFiles += 1;
      });
    });

    child.stderr.on('data', function onStderr(chunk) {
      stderr += chunk.toString('utf8');
    });

    child.on('error', function onError(error) {
      writer.destroy();
      reject(error);
    });

    child.on('close', async function onClose(code) {
      if (stdoutBuffer.trim()) {
        writer.write(stdoutBuffer.trim() + os.EOL);
        totalFiles += 1;
      }

      writer.end();

      if (code !== 0 && totalFiles === 0) {
        reject(new Error(stderr.trim() || "Impossible de construire le catalogue rapide."));
        return;
      }

      const metadata = {
        rootPath: paths.normalizedRoot,
        totalFiles: totalFiles,
        generatedAt: new Date().toISOString(),
        warnings: stderr
          .split(/\r?\n/)
          .map(function trimWarning(line) {
            return line.trim();
          })
          .filter(Boolean)
          .slice(0, 8),
      };

      await fs.promises.writeFile(paths.metaPath, JSON.stringify(metadata, null, 2), 'utf8');
      const state = {
        ...metadata,
        catalogPath: paths.catalogPath,
        source: 'atlas-fast-cache',
      };
      fastFileCatalogState.set(paths.normalizedRoot.toLowerCase(), state);
      resolve(state);
    });
  });
}

async function searchFastFileCatalog(payload) {
  const rootPath =
    normalizeDirectoryPath(payload?.path || ((process.env.SystemDrive || 'C:') + path.sep));
  const query = String(payload?.query || '').trim().toLowerCase();
  const limit = Math.min(Number(payload?.limit) || FAST_CATALOG_MAX_RESULTS, 300);
  const catalog = await buildFastFileCatalog(rootPath, { refresh: payload?.refresh === true });
  const matches = [];
  const input = fs.createReadStream(catalog.catalogPath, { encoding: 'utf8' });
  const reader = readline.createInterface({ input: input, crlfDelay: Infinity });

  for await (const line of reader) {
    const trimmed = line.trim();

    if (!trimmed) {
      continue;
    }

    if (query && !trimmed.toLowerCase().includes(query)) {
      continue;
    }

    matches.push(trimmed);
    if (matches.length >= limit) {
      break;
    }
  }

  reader.close();
  input.close();

  const results = await Promise.all(
    matches.slice(0, FAST_CATALOG_MAX_STAT_RESULTS).map(async function mapCatalogResult(filePath) {
      const relativePath = path.relative(rootPath, filePath) || path.basename(filePath);

      try {
        const targetStats = await fs.promises.stat(filePath);
        return decorateFileEntry({
          name: path.basename(filePath),
          relativePath: relativePath,
          absolutePath: filePath,
          kind: targetStats.isDirectory() ? 'directory' : 'file',
          extension: path.extname(filePath).toLowerCase() || 'sans extension',
          size: targetStats.isFile() ? targetStats.size : 0,
          modifiedAt: targetStats.mtime.toISOString(),
        }, rootPath);
      } catch (error) {
        return decorateFileEntry({
          name: path.basename(filePath),
          relativePath: relativePath,
          absolutePath: filePath,
          kind: 'file',
          extension: path.extname(filePath).toLowerCase() || 'sans extension',
          size: 0,
          modifiedAt: null,
        }, rootPath);
      }
    }),
  );

  return {
    rootPath: rootPath,
    query: query,
    source: catalog.source,
    indexedAt: catalog.generatedAt,
    totalFiles: catalog.totalFiles,
    warnings: catalog.warnings || [],
    results: results,
    limitReached: matches.length >= limit,
  };
}

async function cleanTempDirectory() {
  const tempDir = os.tmpdir();

  try {
    const entries = await fs.promises.readdir(tempDir);
    const results = await Promise.all(
      entries.map(async function cleanEntry(entry) {
        const targetPath = path.join(tempDir, entry);

        try {
          const stats = await fs.promises.lstat(targetPath);
          const totalSizeKb = stats.isFile() ? Math.round(stats.size / 1024) : 0;
          await fs.promises.rm(targetPath, { recursive: true, force: true });
          return { cleanedCount: 1, failedCount: 0, totalSizeKb, error: null };
        } catch (error) {
          return { cleanedCount: 0, failedCount: 1, totalSizeKb: 0, error: error.message };
        }
      }),
    );

    const summary = results.reduce(
      function aggregate(acc, result) {
        acc.cleanedCount += result.cleanedCount;
        acc.failedCount += result.failedCount;
        acc.totalSizeKb += result.totalSizeKb;
        if (!acc.error && result.error) {
          acc.error = result.error;
        }
        return acc;
      },
      { cleanedCount: 0, failedCount: 0, totalSizeKb: 0, error: null },
    );

    return createOperationResult({
      name: 'Fichiers temporaires',
      success: summary.failedCount === 0,
      cleanedCount: summary.cleanedCount,
      failedCount: summary.failedCount,
      totalSizeKb: summary.totalSizeKb,
      error: summary.failedCount
        ? summary.failedCount + " élément(s) n'ont pas pu être supprimés. " + (summary.error || '')
        : null,
    });
  } catch (error) {
    return createOperationResult({
      name: 'Fichiers temporaires',
      success: false,
      failedCount: 1,
      error: error.message,
    });
  }
}

async function cleanWindowsUpdateCache() {
  const updateCacheDir = 'C:\\Windows\\SoftwareDistribution\\Download';

  try {
    await fs.promises.access(updateCacheDir);
    const entries = await fs.promises.readdir(updateCacheDir);
    const results = await Promise.all(
      entries.map(async function cleanEntry(entry) {
        const targetPath = path.join(updateCacheDir, entry);

        try {
          await fs.promises.rm(targetPath, { recursive: true, force: true });
          return { cleanedCount: 1, failedCount: 0, error: null };
        } catch (error) {
          return { cleanedCount: 0, failedCount: 1, error: error.message };
        }
      }),
    );

    const summary = results.reduce(
      function aggregate(acc, result) {
        acc.cleanedCount += result.cleanedCount;
        acc.failedCount += result.failedCount;
        if (!acc.error && result.error) {
          acc.error = result.error;
        }
        return acc;
      },
      { cleanedCount: 0, failedCount: 0, error: null },
    );

    return createOperationResult({
      name: 'Cache Windows Update',
      success: summary.failedCount === 0,
      cleanedCount: summary.cleanedCount,
      failedCount: summary.failedCount,
      error: summary.failedCount
        ? summary.failedCount + " élément(s) n'ont pas pu être supprimés. " + (summary.error || '')
        : null,
      requiresAdmin: summary.failedCount > 0,
    });
  } catch (error) {
    return createOperationResult({
      name: 'Cache Windows Update',
      success: false,
      failedCount: 1,
      error: error.message,
      requiresAdmin: isPermissionIssue(error.message),
    });
  }
}

async function cleanPrefetch() {
  const prefetchDir = 'C:\\Windows\\Prefetch';

  try {
    await fs.promises.access(prefetchDir);
    const entries = await fs.promises.readdir(prefetchDir);
    const results = await Promise.all(
      entries
        .filter(function keepPrefetchFiles(entry) {
          return entry.endsWith('.pf');
        })
        .map(async function cleanEntry(entry) {
          const targetPath = path.join(prefetchDir, entry);

          try {
            await fs.promises.rm(targetPath, { force: true });
            return { cleanedCount: 1, failedCount: 0, error: null };
          } catch (error) {
            return { cleanedCount: 0, failedCount: 1, error: error.message };
          }
        }),
    );

    const summary = results.reduce(
      function aggregate(acc, result) {
        acc.cleanedCount += result.cleanedCount;
        acc.failedCount += result.failedCount;
        if (!acc.error && result.error) {
          acc.error = result.error;
        }
        return acc;
      },
      { cleanedCount: 0, failedCount: 0, error: null },
    );

    return createOperationResult({
      name: 'Fichiers Prefetch',
      success: summary.failedCount === 0,
      cleanedCount: summary.cleanedCount,
      failedCount: summary.failedCount,
      error: summary.failedCount
        ? summary.failedCount + " fichier(s) n'ont pas pu être supprimés. " + (summary.error || '')
        : null,
      requiresAdmin: summary.failedCount > 0,
    });
  } catch (error) {
    return createOperationResult({
      name: 'Fichiers Prefetch',
      success: false,
      failedCount: 1,
      error: error.message,
      requiresAdmin: isPermissionIssue(error.message),
    });
  }
}

async function flushDnsCache() {
  const result = await execCommand('ipconfig /flushdns');

  return createOperationResult({
    name: 'Cache DNS',
    success: result.success,
    error: result.success ? null : result.stderr || result.error || 'Impossible de vider le cache DNS.',
    requiresAdmin: !result.success && isPermissionIssue(result.stderr || result.error),
  });
}

async function emptyRecycleBin() {
  const result = await execCommand(
    'powershell -NoProfile -Command "Clear-RecycleBin -Force -ErrorAction Stop"',
  );

  return createOperationResult({
    name: 'Corbeille',
    success: result.success,
    error: result.success ? null : result.stderr || result.error || 'Impossible de vider la corbeille.',
    requiresAdmin: !result.success && isPermissionIssue(result.stderr || result.error),
  });
}

function createCleanupSummary(operationResults) {
  const failures = operationResults
    .filter(function keepFailures(operation) {
      return !operation.success;
    })
    .map(function mapFailure(operation) {
      return {
        name: operation.name,
        message: humanizeOperationError(operation.name, operation.error || 'Echec inconnu.'),
        rawMessage: sanitizeMessageText(operation.error || ''),
        requiresAdmin: operation.requiresAdmin,
      };
    });

  return {
    filesDeleted: operationResults.reduce(function sumDeleted(total, operation) {
      return total + (operation.cleanedCount || 0);
    }, 0),
    spaceFreed: operationResults.reduce(function sumFreed(total, operation) {
      return total + (operation.totalSizeKb || 0);
    }, 0),
    operations: operationResults,
    failures: failures,
    requiresAdmin: failures.some(function hasAdminFailure(failure) {
      return failure.requiresAdmin;
    }),
    successfulOperations: operationResults.filter(function keepSuccess(operation) {
      return operation.success;
    }).length,
  };
}

function sanitizeMessageText(value) {
  return String(value || '')
    .replace(/Ã©/g, 'e')
    .replace(/Ã¨/g, 'e')
    .replace(/Ãª/g, 'e')
    .replace(/Ã /g, 'a')
    .replace(/Â°C/g, ' degres')
    .replace(/[�?]{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function humanizeOperationError(operationName, errorMessage) {
  const message = sanitizeMessageText(errorMessage);
  const lowerMessage = message.toLowerCase();

  if (/ebusy|resource busy|used by another process|lock/.test(lowerMessage)) {
    return 'Certains fichiers sont encore utilises par Windows ou par une application ouverte.';
  }

  if (/clear-recyclebin|recyclebin|corbeille/.test(lowerMessage)) {
    return "La corbeille n'a pas pu etre videe automatiquement. Windows a refuse l'operation ou aucun element effacable n'etait present.";
  }

  if (/access is denied|permission denied|administrator|acces refuse|refus/.test(lowerMessage)) {
    return "Windows a refuse cette action. Lance l'application en administrateur pour aller plus loin.";
  }

  if (/dns/.test(lowerMessage)) {
    return "Le cache DNS n'a pas pu etre vide automatiquement.";
  }

  if (/windows update|softwaredistribution/.test(lowerMessage)) {
    return "Le cache Windows Update n'a pas pu etre nettoye completement.";
  }

  return message || "Une erreur Windows s'est produite pendant cette operation.";
}

function expandWindowsEnvironmentVariables(value) {
  return String(value || '').replace(/%([^%]+)%/g, function replaceVariable(match, variableName) {
    const envKey = Object.keys(process.env).find(function findEnvKey(key) {
      return key.toLowerCase() === variableName.toLowerCase();
    });

    return envKey ? process.env[envKey] : match;
  });
}

function extractCommandExecutablePath(command) {
  const normalized = expandWindowsEnvironmentVariables(command).trim();

  if (!normalized) {
    return null;
  }

  const quotedMatch = normalized.match(/^"([^"]+\.(?:exe|bat|cmd|com|ps1|vbs|msc))"/i);
  if (quotedMatch) {
    return path.normalize(quotedMatch[1]);
  }

  const directMatch = normalized.match(/^[A-Za-z]:\\.*?\.(?:exe|bat|cmd|com|ps1|vbs|msc)/i);
  if (directMatch) {
    return path.normalize(directMatch[0]);
  }

  return null;
}

function normalizeProcessIdentity(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^.*[\\/]/, '')
    .replace(/\.exe$/i, '');
}

function describeProcess(identity, rawName) {
  const name = normalizeProcessIdentity(identity || rawName);
  const label = rawName || identity || 'Processus inconnu';
  const appLikeDescription =
    "Application utilisateur. L'arreter revient en general a fermer ce logiciel et les taches qui lui sont associees.";

  if (PROTECTED_PROCESS_NAMES.has(name)) {
    return {
      label: label,
      category: 'Windows',
      purpose: 'Processus coeur de Windows necessaire au fonctionnement du systeme.',
      safetyLevel: 'protected',
      canTerminate: false,
      warning:
        "Ce processus est vital pour Windows. L'arreter depuis l'application est volontairement bloque.",
    };
  }

  if (WARNING_PROCESS_NAMES.has(name)) {
    return {
      label: label,
      category: 'Windows',
      purpose: "Composant Windows important pour l'affichage, le son, la recherche ou le bureau.",
      safetyLevel: 'warning',
      canTerminate: true,
      warning:
        "Ce processus est important pour le confort d'utilisation de Windows. Ne l'arrete que si tu sais pourquoi.",
    };
  }

  if (/(chrome|brave|msedge|firefox|opera|vivaldi)/.test(name)) {
    return {
      label: label,
      category: 'Navigateur',
      purpose: 'Navigateur web et onglets ouverts en arriere-plan.',
      safetyLevel: 'safe',
      canTerminate: true,
      warning: null,
    };
  }

  if (/(discord|slack|teams|telegram|whatsapp|zoom|skype)/.test(name)) {
    return {
      label: label,
      category: 'Communication',
      purpose: 'Messagerie, appels, notifications ou presence en ligne.',
      safetyLevel: 'safe',
      canTerminate: true,
      warning: null,
    };
  }

  if (/(steam|epicgameslauncher|riotclientservices|battle.net|ubisoft|ea app|gog)/.test(name)) {
    return {
      label: label,
      category: 'Jeu',
      purpose: 'Launcher de jeux, mises a jour ou services en arriere-plan.',
      safetyLevel: 'safe',
      canTerminate: true,
      warning: null,
    };
  }

  if (/(onedrive|dropbox|googledrive|drivefs|creative cloud|adobe|icloud)/.test(name)) {
    return {
      label: label,
      category: 'Cloud',
      purpose: 'Synchronisation de fichiers ou services de bureau en arriere-plan.',
      safetyLevel: 'safe',
      canTerminate: true,
      warning: null,
    };
  }

  if (/(defender|avast|avg|bitdefender|kaspersky|malwarebytes|mcafee|norton|eset|webroot|avira)/.test(name)) {
    return {
      label: label,
      category: 'Securite',
      purpose: "Agent de securite ou antivirus. Le couper peut reduire la protection de l'ordinateur.",
      safetyLevel: 'warning',
      canTerminate: true,
      warning:
        "Ce processus semble lie a la securite. L'arreter peut desactiver une partie de la protection.",
    };
  }

  if (/(obs|streamlabs|nvidia share|shadowplay|amdow|gamebar)/.test(name)) {
    return {
      label: label,
      category: 'Capture',
      purpose: 'Capture video, streaming ou surcouche de jeu.',
      safetyLevel: 'safe',
      canTerminate: true,
      warning: null,
    };
  }

  if (/(code|devenv|idea64|pycharm|webstorm|studio64|notion|figma)/.test(name)) {
    return {
      label: label,
      category: 'Productivite',
      purpose: 'Outil de travail, creation ou developpement.',
      safetyLevel: 'safe',
      canTerminate: true,
      warning: null,
    };
  }

  return {
    label: label,
    category: 'Application',
    purpose: appLikeDescription,
    safetyLevel: 'safe',
    canTerminate: true,
    warning: null,
  };
}

function enrichStartupEntry(entry) {
  const resolvedPath =
    entry.source === 'Dossier de démarrage' ? entry.command : extractCommandExecutablePath(entry.command);
  const processMeta = describeProcess(
    resolvedPath ? path.basename(resolvedPath) : entry.name,
    entry.name,
  );

  return {
    ...entry,
    resolvedPath: resolvedPath,
    purpose: processMeta.purpose,
    safetyLevel: processMeta.safetyLevel,
    canDisable: processMeta.safetyLevel !== 'protected',
    cautionMessage:
      processMeta.safetyLevel === 'protected'
        ? "Cette entree semble liee a Windows. Le retrait du demarrage est bloque pour eviter une panne."
        : processMeta.warning,
  };
}

function enrichProcessEntry(processInfo) {
  const processMeta = describeProcess(processInfo.path || processInfo.name, processInfo.name);

  return {
    name: processInfo.name,
    pid: processInfo.pid,
    memoryMb: Math.round(processInfo.memory / 1024 / 1024),
    cpu: Math.round((processInfo.pcpu || 0) * 10) / 10,
    category: processMeta.category,
    purpose: processMeta.purpose,
    safetyLevel: processMeta.safetyLevel,
    canTerminate: processMeta.canTerminate,
    cautionMessage: processMeta.warning,
    path: processInfo.path || null,
  };
}

async function fileExists(targetPath) {
  try {
    await fs.promises.access(targetPath);
    return true;
  } catch (error) {
    return false;
  }
}

function sanitizeFileStem(value) {
  return String(value || 'backup')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 80);
}

async function backupRegistryLocations(registryLocations) {
  const backupDirectory = getRegistryBackupDirectory();
  const uniqueLocations = Array.from(new Set(registryLocations));
  const timestamp = new Date().toISOString().replace(/[.:]/g, '-');

  await fs.promises.mkdir(backupDirectory, { recursive: true });

  const results = await Promise.all(
    uniqueLocations.map(async function backupLocation(location) {
      const filePath = path.join(
        backupDirectory,
        sanitizeFileStem(location) + '-' + timestamp + '.reg',
      );
      const result = await execCommand('reg export "' + location + '" "' + filePath + '" /y');

      return {
        location: location,
        success: result.success,
        filePath: result.success ? filePath : null,
        error: result.success ? null : result.stderr || result.error,
      };
    }),
  );

  return {
    directory: backupDirectory,
    results: results,
    files: results
      .filter(function keepSuccess(result) {
        return result.success && !!result.filePath;
      })
      .map(function mapFile(result) {
        return result.filePath;
      }),
  };
}

async function auditInvalidStartupRegistryEntries() {
  const startup = await getStartupEntries();
  const registryEntries = startup.entries.filter(function keepRegistryEntry(entry) {
    return entry.source === 'Registre';
  });

  const auditedEntries = await Promise.all(
    registryEntries.map(async function auditEntry(entry) {
      const resolvedPath = extractCommandExecutablePath(entry.command);

      if (!resolvedPath || !path.isAbsolute(resolvedPath)) {
        return {
          ...entry,
          resolvedPath: resolvedPath,
          canEvaluate: false,
          exists: true,
        };
      }

      const exists = await fileExists(resolvedPath);
      return {
        ...entry,
        resolvedPath: resolvedPath,
        canEvaluate: true,
        exists: exists,
      };
    }),
  );

  return {
    keysScanned: registryEntries.length,
    invalidEntries: auditedEntries.filter(function keepInvalidEntry(entry) {
      return entry.canEvaluate && !entry.exists;
    }),
    skippedEntries: auditedEntries.filter(function keepSkippedEntry(entry) {
      return !entry.canEvaluate;
    }).length,
    warnings: startup.warnings,
  };
}

async function cleanRegistry() {
  const audit = await auditInvalidStartupRegistryEntries();

  if (audit.invalidEntries.length === 0) {
    return {
      simulated: false,
      scope: 'startup-invalid-entries',
      warning: "Aucune entrée de démarrage invalide n'a été détectée dans les clés surveillées.",
      keysScanned: audit.keysScanned,
      keysFixed: 0,
      keysInvalid: 0,
      keysSkipped: audit.skippedEntries,
      spaceFreed: 0,
      invalidEntries: [],
      backupFiles: [],
      failures: [],
      requiresAdmin: false,
    };
  }

  const backups = await backupRegistryLocations(
    audit.invalidEntries.map(function mapLocation(entry) {
      return entry.location;
    }),
  );
  const backupByLocation = new Map(
    backups.results.map(function toPair(result) {
      return [result.location, result];
    }),
  );

  const deletionResults = await Promise.all(
    audit.invalidEntries.map(async function deleteInvalidEntry(entry) {
      const backupResult = backupByLocation.get(entry.location);

      if (!backupResult || !backupResult.success) {
        return {
          ...entry,
          success: false,
          error:
            (backupResult && backupResult.error) ||
            "Sauvegarde du registre impossible pour cette clé.",
          requiresAdmin:
            !!backupResult && isPermissionIssue(backupResult.error),
        };
      }

      const deleteResult = await execCommand(
        'reg delete "' + entry.location + '" /v "' + entry.name + '" /f',
      );

      return {
        ...entry,
        success: deleteResult.success,
        error: deleteResult.success ? null : deleteResult.stderr || deleteResult.error,
        requiresAdmin:
          !deleteResult.success && isPermissionIssue(deleteResult.stderr || deleteResult.error),
      };
    }),
  );

  const fixedEntries = deletionResults.filter(function keepSuccess(entry) {
    return entry.success;
  });
  const failedEntries = deletionResults.filter(function keepFailure(entry) {
    return !entry.success;
  });

  return {
    simulated: false,
    scope: 'startup-invalid-entries',
    warning:
      failedEntries.length > 0
        ? "Certaines entrées invalides n'ont pas pu être supprimées."
        : null,
    keysScanned: audit.keysScanned,
    keysFixed: fixedEntries.length,
    keysInvalid: audit.invalidEntries.length,
    keysSkipped: audit.skippedEntries,
    spaceFreed: 0,
    invalidEntries: audit.invalidEntries.map(function mapInvalidEntry(entry) {
      return {
        name: entry.name,
        command: entry.command,
        location: entry.location,
        resolvedPath: entry.resolvedPath,
      };
    }),
    backupDirectory: backups.directory,
    backupFiles: backups.files,
    failures: failedEntries.map(function mapFailure(entry) {
      return {
        name: entry.name,
        location: entry.location,
        message: entry.error || 'Suppression impossible.',
        requiresAdmin: entry.requiresAdmin,
      };
    }),
    requiresAdmin: failedEntries.some(function hasAdminRequirement(entry) {
      return entry.requiresAdmin;
    }),
  };
}

function categorizeStartupEntry(entry) {
  const text = (entry.name + ' ' + entry.command).toLowerCase();

  if (/(onedrive|dropbox|googledrive|creative cloud|adobe|icloud|drivefs)/.test(text)) {
    return 'Cloud';
  }

  if (/(discord|teams|slack|zoom|skype|telegram|whatsapp)/.test(text)) {
    return 'Communication';
  }

  if (/(steam|epic|ubisoft|battle\.net|riot|ea app|gog)/.test(text)) {
    return 'Jeu';
  }

  if (/(update|updater|helper|assistant|launcher|scheduler)/.test(text)) {
    return 'Assistant';
  }

  if (/(security|defender|antivirus|avast|bitdefender|kaspersky|malwarebytes)/.test(text)) {
    return 'Sécurité';
  }

  return 'Application';
}

function parseRegQueryEntries(output, options) {
  return output
    .split(/\r?\n/)
    .map(function trimLine(line) {
      return line.trimEnd();
    })
    .filter(function keepLine(line) {
      return /^\s{2,}\S+/.test(line);
    })
    .map(function parseLine(line) {
      const match = line.match(/^\s+(.+?)\s{2,}(REG_\w+)\s{2,}(.*)$/);
      if (!match) {
        return null;
      }

      const name = match[1].trim();
      const command = match[3].trim();
      return {
        id: options.scope + ':' + options.location + ':' + name,
        name: name,
        command: command,
        type: match[2],
        scope: options.scope,
        location: options.location,
        source: 'Registre',
        category: categorizeStartupEntry({ name: name, command: command }),
      };
    })
    .filter(Boolean);
}

function isMissingRegistryLocation(message) {
  return /unable to find|cannot find|introuvable|impossible de trouver|specified registry key/i.test(
    String(message || ''),
  );
}

async function queryRegistryStartupEntries(registryKey, scopeLabel) {
  const result = await execCommand('reg query "' + registryKey + '"');

  if (!result.success) {
    return {
      entries: [],
      warning: isMissingRegistryLocation(result.stderr || result.error)
        ? null
        : result.stderr || result.error || 'Lecture du registre impossible.',
    };
  }

  return {
    entries: parseRegQueryEntries(result.stdout, {
      scope: scopeLabel,
      location: registryKey,
    }),
    warning: null,
  };
}

async function readStartupFolderEntries(folderPath, scopeLabel) {
  try {
    const entries = await fs.promises.readdir(folderPath, { withFileTypes: true });
    return {
      entries: entries
        .filter(function keepEntry(entry) {
          return entry.isFile() && entry.name.toLowerCase() !== 'desktop.ini';
        })
        .map(function mapEntry(entry) {
          const command = path.join(folderPath, entry.name);
          return {
            id: scopeLabel + ':' + command,
            name: path.parse(entry.name).name,
            command: command,
            type: 'FILE',
            scope: scopeLabel,
            location: folderPath,
            source: 'Dossier de démarrage',
            category: categorizeStartupEntry({ name: entry.name, command: command }),
          };
        }),
      warning: null,
    };
  } catch (error) {
    return {
      entries: [],
      warning: error.code === 'ENOENT' ? null : error.message,
    };
  }
}

function deduplicateStartupEntries(entries) {
  const seen = new Set();

  return entries.filter(function keepUnique(entry) {
    const key = (entry.name + '|' + entry.command).toLowerCase();
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function summarizeStartupEntries(entries) {
  const categories = {};

  entries.forEach(function countCategory(entry) {
    categories[entry.category] = (categories[entry.category] || 0) + 1;
  });

  return {
    totalEntries: entries.length,
    registryEntries: entries.filter(function keepRegistry(entry) {
      return entry.source === 'Registre';
    }).length,
    folderEntries: entries.filter(function keepFolders(entry) {
      return entry.source === 'Dossier de démarrage';
    }).length,
    categoryBreakdown: Object.keys(categories)
      .map(function mapCategory(name) {
        return { name: name, count: categories[name] };
      })
      .sort(function sortCategory(a, b) {
        return b.count - a.count;
      }),
  };
}

async function getStartupEntries() {
  const startupFolderCurrentUser = path.join(
    process.env.APPDATA || '',
    'Microsoft',
    'Windows',
    'Start Menu',
    'Programs',
    'Startup',
  );
  const startupFolderAllUsers = path.join(
    process.env.ProgramData || '',
    'Microsoft',
    'Windows',
    'Start Menu',
    'Programs',
    'StartUp',
  );

  const sources = await Promise.all([
    queryRegistryStartupEntries(
      STARTUP_REGISTRY_KEYS[0],
      'Utilisateur courant',
    ),
    queryRegistryStartupEntries(
      STARTUP_REGISTRY_KEYS[1],
      'Tous les utilisateurs',
    ),
    queryRegistryStartupEntries(
      STARTUP_REGISTRY_KEYS[2],
      'Tous les utilisateurs (32 bits)',
    ),
    readStartupFolderEntries(startupFolderCurrentUser, 'Dossier de démarrage utilisateur'),
    readStartupFolderEntries(startupFolderAllUsers, 'Dossier de démarrage commun'),
  ]);

  const entries = deduplicateStartupEntries(
    sources
      .flatMap(function flattenSource(source) {
        return source.entries;
      })
      .sort(function sortEntries(a, b) {
        return a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });
      }),
  ).map(function mapStartupEntry(entry) {
    return enrichStartupEntry(entry);
  });

  return {
    entries: entries,
    warnings: sources
      .map(function extractWarning(source) {
        return source.warning;
      })
      .filter(Boolean),
    summary: summarizeStartupEntries(entries),
  };
}

async function getTopMemoryProcesses() {
  try {
    const processes = await si.processes();
    return processes.list
      .filter(function keepVisibleProcess(processInfo) {
        return processInfo.pid !== process.pid && processInfo.memory > 0;
      })
      .sort(function sortByMemory(a, b) {
        return b.memory - a.memory;
      })
      .slice(0, 10)
      .map(function mapProcess(processInfo) {
        return enrichProcessEntry(processInfo);
      });
  } catch (error) {
    console.error('Erreur top processes:', error);
    return [];
  }
}

async function getMemorySnapshot() {
  const memory = await si.mem();
  return {
    totalGb: Math.round((memory.total / 1073741824) * 100) / 100,
    usedGb: Math.round(((memory.total - memory.available) / 1073741824) * 100) / 100,
    freeGb: Math.round((memory.available / 1073741824) * 100) / 100,
    percentage: Math.round(((memory.total - memory.available) / memory.total) * 100),
  };
}

function parsePowerPlan(output) {
  const match = output.match(/:\s*([a-f0-9-]{36})\s+\((.+)\)/i);

  if (!match) {
    return {
      success: false,
      guid: null,
      name: output.trim() || 'Inconnu',
    };
  }

  return {
    success: true,
    guid: match[1],
    name: match[2].trim(),
  };
}

function isHighPerformancePlan(name) {
  return /high performance|performances élevées|ultimate performance/i.test(String(name || ''));
}

async function getPowerPlanInfo() {
  const result = await execCommand('powercfg /GETACTIVESCHEME');

  if (!result.success) {
    return {
      success: false,
      guid: null,
      name: null,
      error: result.stderr || result.error || "Impossible de lire le plan d'alimentation.",
    };
  }

  return {
    ...parsePowerPlan(result.stdout),
    error: null,
  };
}

async function applyHighPerformancePlan() {
  const before = await getPowerPlanInfo();
  let battery = { hasBattery: false, acConnected: true };

  try {
    battery = await si.battery();
  } catch (error) {
    battery = { hasBattery: false, acConnected: true };
  }

  if (!before.success) {
    return {
      success: false,
      changed: false,
      before: before.name,
      after: null,
      skippedReason: before.error,
    };
  }

  if (battery.hasBattery && battery.acConnected === false) {
    return {
      success: true,
      changed: false,
      before: before.name,
      after: before.name,
      skippedReason: "Appareil sur batterie : le plan haute performance n'a pas été appliqué.",
    };
  }

  if (isHighPerformancePlan(before.name)) {
    return {
      success: true,
      changed: false,
      before: before.name,
      after: before.name,
      skippedReason: 'Le plan haute performance est déjà actif.',
    };
  }

  const activateResult = await execCommand('powercfg /SETACTIVE SCHEME_MIN');
  const after = await getPowerPlanInfo();

  if (!activateResult.success || !after.success) {
    return {
      success: false,
      changed: false,
      before: before.name,
      after: after.name,
      skippedReason:
        activateResult.stderr ||
        activateResult.error ||
        after.error ||
        "Impossible d'appliquer le plan haute performance.",
    };
  }

  return {
    success: true,
    changed: before.guid !== after.guid,
    before: before.name,
    after: after.name,
    skippedReason: before.guid === after.guid ? 'Le plan demandé était déjà effectif.' : null,
  };
}

function buildBoostRecommendations(payload) {
  const recommendations = [];

  if (payload.startup.summary.totalEntries >= 10) {
    recommendations.push(
      "Beaucoup d'applications démarrent avec Windows. Désactive d'abord les assistants non essentiels.",
    );
  }

  if (payload.memory.percentage >= 80) {
    recommendations.push(
      "La mémoire vive est très sollicitée. Ferme les applications les plus lourdes avant de lancer un jeu ou un rendu.",
    );
  }

  if (payload.processes[0] && payload.processes[0].memoryMb >= 1024) {
    recommendations.push(
      payload.processes[0].name +
        ' consomme actuellement beaucoup de mémoire. Vérifie si cette application doit vraiment rester ouverte.',
    );
  }

  if (payload.powerPlan.changed) {
    recommendations.push('Le plan d’alimentation a été basculé vers Performances élevées.');
  } else if (payload.powerPlan.skippedReason) {
    recommendations.push(payload.powerPlan.skippedReason);
  }

  if (payload.startup.summary.categoryBreakdown[0]) {
    recommendations.push(
      'Catégorie de démarrage la plus présente : ' +
        payload.startup.summary.categoryBreakdown[0].name +
        '.',
    );
  }

  return recommendations;
}

function buildBoostAlerts(payload) {
  const alerts = [];

  if ((payload.cpuLoad || 0) >= 80) {
    alerts.push({
      id: 'cpu-load',
      severity: 'high',
      title: 'Processeur tres sollicite',
      description:
        'Le CPU reste eleve. Cela peut venir de la telemetrie, d un navigateur, d un jeu ou d un rendu en arriere-plan.',
    });
  }

  if ((payload.cpuTemp || 0) >= (payload.maxTemp || 80) * 0.9) {
    alerts.push({
      id: 'cpu-temp',
      severity: 'high',
      title: 'Temperature CPU elevee',
      description:
        "Le processeur chauffe beaucoup. Reduire les effets visuels et fermer les processus lourds peut aider a retrouver de la fluidite.",
    });
  }

  if ((payload.memory?.percentage || 0) >= 80) {
    alerts.push({
      id: 'memory-pressure',
      severity: 'medium',
      title: 'Memoire vive tres chargee',
      description:
        "La RAM est proche de la saturation. Certaines applications peuvent ralentir ou utiliser davantage le disque.",
    });
  }

  if ((payload.diskPercentage || 0) >= 90) {
    alerts.push({
      id: 'disk-pressure',
      severity: 'medium',
      title: 'Stockage presque plein',
      description:
        "Le disque systeme est tres rempli. Windows et les applications ont moins d'espace pour les caches et les fichiers temporaires.",
    });
  }

  if ((payload.startup?.summary?.totalEntries || 0) >= 10) {
    alerts.push({
      id: 'startup-load',
      severity: 'low',
      title: 'Beaucoup de logiciels au demarrage',
      description:
        'Un grand nombre de programmes se lancent avec Windows. Cela peut rallonger le demarrage et consommer de la RAM en continu.',
    });
  }

  if (payload.processes?.[0] && payload.processes[0].memoryMb >= 1024) {
    alerts.push({
      id: 'heavy-process',
      severity: 'medium',
      title: payload.processes[0].name + ' consomme beaucoup de memoire',
      description:
        "Ce processus est actuellement l'un des plus lourds. Tu peux le verifier ou l'arreter depuis l'application s'il n'est pas critique.",
    });
  }

  return alerts;
}

async function getBoostPreview() {
  const [startup, processes, memory, powerPlan, cpuLoad, temps, disks] = await Promise.all([
    getStartupEntries(),
    getTopMemoryProcesses(),
    getMemorySnapshot(),
    getPowerPlanInfo(),
    si.currentLoad(),
    si.cpuTemperature(),
    si.fsSize(),
  ]);
  const primaryDisk =
    disks.find(function findSystemDisk(disk) {
      return typeof disk.mount === 'string' && disk.mount.toLowerCase().startsWith('c:');
    }) || disks[0];
  const payload = {
    startup: startup,
    processes: processes,
    memory: memory,
    powerPlan: {
      changed: false,
      before: powerPlan.name,
      after: powerPlan.name,
      skippedReason: powerPlan.success ? null : powerPlan.error,
    },
    cpuLoad: Math.round(cpuLoad.currentLoad),
    cpuTemp: temps.main || 0,
    maxTemp: temps.max || 80,
    diskPercentage: primaryDisk
      ? Math.round(((primaryDisk.size - primaryDisk.available) / primaryDisk.size) * 100)
      : 0,
  };

  return {
    startup: {
      summary: startup.summary,
      entries: startup.entries.slice(0, 20),
      warnings: startup.warnings,
    },
    processes: processes,
    memory: memory,
    powerPlan: powerPlan,
    alerts: buildBoostAlerts(payload),
    recommendations: buildBoostRecommendations(payload),
    telemetry: {
      cpuLoad: payload.cpuLoad,
      cpuTemp: payload.cpuTemp,
      maxTemp: payload.maxTemp,
      diskPercentage: payload.diskPercentage,
    },
  };
}

async function runSystemBoost(prefetchedData) {
  const startup = prefetchedData?.startup || (await getStartupEntries());
  const processes = prefetchedData?.processes || (await getTopMemoryProcesses());
  const memory = prefetchedData?.memory || (await getMemorySnapshot());
  const powerPlan = prefetchedData?.powerPlan || (await applyHighPerformancePlan());
  const cpuLoad = prefetchedData?.cpuLoad || Math.round((await si.currentLoad()).currentLoad);
  const temps = prefetchedData?.temps || (await si.cpuTemperature());
  const disks = prefetchedData?.disks || (await si.fsSize());
  const primaryDisk =
    disks.find(function findSystemDisk(disk) {
      return typeof disk.mount === 'string' && disk.mount.toLowerCase().startsWith('c:');
    }) || disks[0];

  if (global.gc) {
    global.gc();
  }

  const recommendations = buildBoostRecommendations({
    startup: startup,
    processes: processes,
    memory: memory,
    powerPlan: powerPlan,
  });
  const alerts = buildBoostAlerts({
    startup: startup,
    processes: processes,
    memory: memory,
    powerPlan: powerPlan,
    cpuLoad: cpuLoad,
    cpuTemp: temps.main || 0,
    maxTemp: temps.max || 80,
    diskPercentage: primaryDisk
      ? Math.round(((primaryDisk.size - primaryDisk.available) / primaryDisk.size) * 100)
      : 0,
  });

  return {
    startup: {
      summary: startup.summary,
      entries: startup.entries.slice(0, 12),
      warnings: startup.warnings,
    },
    processes: processes,
    memory: memory,
    powerPlan: powerPlan,
    boost: {
      simulated: false,
      summary: powerPlan.changed
        ? 'Optimisation légère appliquée.'
        : 'Diagnostic réalisé sans changement agressif.',
      warning: powerPlan.skippedReason,
    },
    alerts: alerts,
    recommendations: recommendations,
  };
}

async function findProcessByPid(pid) {
  const processes = await si.processes();
  return processes.list.find(function findProcess(processInfo) {
    return Number(processInfo.pid) === Number(pid);
  }) || null;
}

async function terminateProcessByPid(pid, options) {
  const processInfo = await findProcessByPid(pid);

  if (!processInfo) {
    return {
      success: false,
      blocked: true,
      message: "Le processus n'est plus actif.",
    };
  }

  const metadata = describeProcess(processInfo.path || processInfo.name, processInfo.name);
  const terminateOptions = options || {};

  if (metadata.safetyLevel === 'protected') {
    return {
      success: false,
      blocked: true,
      message: metadata.warning,
      process: enrichProcessEntry(processInfo),
    };
  }

  if (metadata.safetyLevel === 'warning' && !terminateOptions.confirmImportant) {
    return {
      success: false,
      requiresConfirmation: true,
      message: metadata.warning,
      process: enrichProcessEntry(processInfo),
    };
  }

  const result = await execCommand('taskkill /PID ' + Number(pid) + ' /F');
  return {
    success: result.success,
    blocked: false,
    message: result.success
      ? processInfo.name + ' a ete arrete.'
      : result.stderr || result.error || "Impossible d'arreter ce processus.",
    process: enrichProcessEntry(processInfo),
  };
}

async function disableStartupEntry(entryId, options) {
  const startup = await getStartupEntries();
  const entry = startup.entries.find(function findEntry(currentEntry) {
    return currentEntry.id === entryId;
  });

  if (!entry) {
    return {
      success: false,
      blocked: true,
      message: "L'entree de demarrage est introuvable ou a deja ete retiree.",
    };
  }

  if (entry.safetyLevel === 'protected') {
    return {
      success: false,
      blocked: true,
      message:
        entry.cautionMessage ||
        "Cette entree semble critique pour Windows. Son retrait du demarrage est bloque.",
      entry: entry,
    };
  }

  const disableOptions = options || {};
  if (entry.safetyLevel === 'warning' && !disableOptions.confirmImportant) {
    return {
      success: false,
      requiresConfirmation: true,
      message:
        entry.cautionMessage ||
        "Cette entree parait importante. Confirme si tu veux vraiment la retirer du demarrage.",
      entry: entry,
    };
  }

  if (entry.source === 'Registre') {
    const backups = await backupRegistryLocations([entry.location]);
    const backupResult = backups.results[0];

    if (!backupResult || !backupResult.success) {
      return {
        success: false,
        blocked: false,
        message:
          (backupResult && backupResult.error) ||
          "La sauvegarde du registre a echoue, donc l'entree n'a pas ete retiree.",
        entry: entry,
      };
    }

    const deleteResult = await execCommand(
      'reg delete "' + entry.location + '" /v "' + entry.name + '" /f',
    );

    return {
      success: deleteResult.success,
      blocked: false,
      message: deleteResult.success
        ? entry.name + ' a ete retire du demarrage.'
        : deleteResult.stderr || deleteResult.error || "Impossible de retirer cette entree du demarrage.",
      entry: entry,
      backupFile: backupResult.filePath,
    };
  }

  if (entry.source === 'Dossier de démarrage') {
    const targetPath = entry.command;
    const disabledPath = targetPath + '.atlas-disabled';
    let finalPath = disabledPath;

    if (await fileExists(disabledPath)) {
      finalPath = disabledPath + '.' + Date.now();
    }

    try {
      await fs.promises.rename(targetPath, finalPath);
      return {
        success: true,
        blocked: false,
        message: entry.name + ' a ete retire du demarrage.',
        entry: entry,
        disabledPath: finalPath,
      };
    } catch (error) {
      return {
        success: false,
        blocked: false,
        message: error.message,
        entry: entry,
      };
    }
  }

  return {
    success: false,
    blocked: true,
    message: "Cette entree ne peut pas encore etre geree automatiquement.",
    entry: entry,
  };
}

ipcMain.on('start-quick-clean', async function onStartQuickClean(event) {
  event.reply('start-clean-reply', {
    status: 'started',
    action: CLEAN_ACTIONS.QUICK,
    message: 'Démarrage...',
  });

  try {
    const operationResults = [];
    const steps = [
      { progress: 10, message: 'Nettoyage des fichiers temporaires...', run: cleanTempDirectory },
      { progress: 35, message: 'Nettoyage de Prefetch...', run: cleanPrefetch },
      { progress: 60, message: 'Nettoyage du cache Windows Update...', run: cleanWindowsUpdateCache },
      { progress: 80, message: 'Vidage du cache DNS...', run: flushDnsCache },
      { progress: 90, message: 'Vidage de la corbeille...', run: emptyRecycleBin },
    ];

    for (const step of steps) {
      event.reply('progress-update', {
        action: CLEAN_ACTIONS.QUICK,
        progress: step.progress,
        message: step.message,
      });
      operationResults.push(await step.run());
    }

    const details = createCleanupSummary(operationResults);
    const status =
      details.failures.length === 0
        ? 'completed'
        : details.successfulOperations > 0
          ? 'partial'
          : 'error';
    const message =
      status === 'completed'
        ? 'Nettoyage terminé.'
        : status === 'partial'
          ? 'Nettoyage terminé avec avertissements.'
          : 'Nettoyage impossible. Vérifiez les droits administrateur.';

    event.reply('progress-update', {
      action: CLEAN_ACTIONS.QUICK,
      progress: 100,
      message: message,
    });
    event.reply('start-clean-reply', {
      status: status,
      action: CLEAN_ACTIONS.QUICK,
      message: message,
      details: details,
    });
  } catch (error) {
    event.reply('start-clean-reply', {
      status: 'error',
      action: CLEAN_ACTIONS.QUICK,
      message: error.message,
    });
  }
});

ipcMain.on('start-registry-clean', async function onStartRegistryClean(event) {
  event.reply('start-clean-reply', {
    status: 'started',
    action: CLEAN_ACTIONS.REGISTRY,
    message: 'Analyse...',
  });
  event.reply('progress-update', {
    action: CLEAN_ACTIONS.REGISTRY,
    progress: 25,
    message: 'Analyse des clés de démarrage...',
  });

  try {
    event.reply('progress-update', {
      action: CLEAN_ACTIONS.REGISTRY,
      progress: 55,
      message: 'Sauvegarde des clés ciblées...',
    });
    const result = await cleanRegistry();
    const status =
      result.failures.length === 0
        ? 'completed'
        : result.keysFixed > 0
          ? 'partial'
          : 'error';
    const message =
      result.warning ||
      (result.keysFixed > 0
        ? 'Nettoyage du registre terminé.'
        : "Aucune entrée invalide n'a nécessité de correction.");

    event.reply('progress-update', {
      action: CLEAN_ACTIONS.REGISTRY,
      progress: 100,
      message: message,
    });
    event.reply('start-clean-reply', {
      status: status,
      action: CLEAN_ACTIONS.REGISTRY,
      message: message,
      details: result,
    });
  } catch (error) {
    event.reply('start-clean-reply', {
      status: 'error',
      action: CLEAN_ACTIONS.REGISTRY,
      message: error.message,
    });
  }
});

ipcMain.on('start-system-boost', async function onStartSystemBoost(event) {
  event.reply('start-clean-reply', {
    status: 'started',
    action: CLEAN_ACTIONS.SYSTEM_BOOST,
    message: 'Optimisation...',
  });
  event.reply('progress-update', {
    action: CLEAN_ACTIONS.SYSTEM_BOOST,
    progress: 20,
    message: 'Analyse des processus...',
  });

  try {
    const startupResult = await getStartupEntries();
    event.reply('progress-update', {
      action: CLEAN_ACTIONS.SYSTEM_BOOST,
      progress: 45,
      message: 'Analyse du démarrage Windows...',
    });
    const processes = await getTopMemoryProcesses();
    event.reply('progress-update', {
      action: CLEAN_ACTIONS.SYSTEM_BOOST,
      progress: 70,
      message: 'Optimisation légère et diagnostic mémoire...',
    });
    const memory = await getMemorySnapshot();
    const powerPlan = await applyHighPerformancePlan();
    const boostResult = await runSystemBoost({
      startup: startupResult,
      processes: processes,
      memory: memory,
      powerPlan: powerPlan,
    });
    const hasWarnings =
      !!boostResult.powerPlan.skippedReason ||
      boostResult.startup.warnings.length > 0;
    const message = hasWarnings
      ? 'Optimisation légère terminée avec recommandations.'
      : 'Optimisation légère terminée.';

    event.reply('progress-update', {
      action: CLEAN_ACTIONS.SYSTEM_BOOST,
      progress: 100,
      message: message,
    });
    event.reply('start-clean-reply', {
      status: hasWarnings ? 'partial' : 'completed',
      action: CLEAN_ACTIONS.SYSTEM_BOOST,
      message: message,
      details: {
        ...boostResult,
        startup: {
          ...boostResult.startup,
          summary: startupResult.summary,
          entries: boostResult.startup.entries,
        },
        processes: processes,
      },
    });
  } catch (error) {
    event.reply('start-clean-reply', {
      status: 'error',
      action: CLEAN_ACTIONS.SYSTEM_BOOST,
      message: error.message,
    });
  }
});

ipcMain.on('get-system-info', function onGetSystemInfo(event) {
  refreshSystemInfo(event.sender);
});

ipcMain.handle('get-startup-processes', function onGetStartupProcesses() {
  return getStartupEntries().then(function getOnlyEntries(result) {
    return result.entries;
  });
});

ipcMain.handle('get-startup-entries', function onGetStartupEntries() {
  return getStartupEntries();
});

ipcMain.handle('get-boost-preview', function onGetBoostPreview() {
  return getBoostPreview();
});

ipcMain.handle('terminate-process', function onTerminateProcess(event, payload) {
  return terminateProcessByPid(payload?.pid, payload);
});

ipcMain.handle('disable-startup-entry', function onDisableStartupEntry(event, payload) {
  return disableStartupEntry(payload?.id, payload);
});

ipcMain.handle('get-windows-settings', function onGetWindowsSettings() {
  return getWindowsSettingsCatalog();
});

ipcMain.handle('open-windows-settings-page', function onOpenWindowsSettingsPage(event, pageId) {
  return openWindowsSettingsPage(pageId);
});

ipcMain.handle('set-power-mode', function onSetPowerMode(event, modeId) {
  return setPowerMode(modeId);
});

ipcMain.handle('apply-gaming-preset', async function onApplyGamingPreset(event, presetId) {
  const presetKey = String(presetId || '').trim().toLowerCase();
  const commands = GAMING_PRESETS[presetKey] || [];
  if (commands.length === 0) {
    return {
      success: false,
      preset: presetKey || 'unknown',
      applied: 0,
      total: 0,
      error: 'Preset inconnu.',
    };
  }

  const results = [];
  for (const command of commands) {
    const runResult = await execCommand(command, { timeout: 8000 });
    results.push({
      command: command,
      ok: !!runResult.success,
      error: runResult.success ? null : runResult.stderr || runResult.error || 'Echec',
    });
  }

  const applied = results.filter(function countOk(entry) {
    return entry.ok;
  }).length;

  return {
    success: true,
    preset: presetKey,
    applied: applied,
    total: commands.length,
    results: results,
  };
});

ipcMain.handle('choose-folder-for-analysis', function onChooseFolderForAnalysis() {
  return chooseFolderForAnalysis();
});

ipcMain.handle('analyze-folder', function onAnalyzeFolder(event, payload) {
  return analyzeDirectory(payload?.path, payload);
});

ipcMain.handle('search-fast-file-catalog', function onSearchFastFileCatalog(event, payload) {
  return searchFastFileCatalog(payload);
});

ipcMain.handle('open-file-location', function onOpenFileLocation(event, targetPath) {
  return openFileLocation(targetPath);
});

ipcMain.handle('get-security-status', function onGetSecurityStatus() {
  return getSecurityStatusSafe();
});

ipcMain.handle('remove-shortcut-virus', async function onRemoveShortcutVirus(event, driveLetter) {
  const sanitized = String(driveLetter || '')
    .replace(':', '')
    .trim()
    .toUpperCase();
  if (!/^[A-Z]$/.test(sanitized)) {
    return {
      success: false,
      error: 'Lecteur invalide.',
    };
  }

  const drive = `${sanitized}:`;
  const steps = [];

  const restoreFiles = await execCommand(
    `attrib -h -r -s /s /d "${drive}\\*"`,
    { timeout: 90000 },
  );
  steps.push({
    ok: !!restoreFiles.success,
    label: restoreFiles.success
      ? 'Attributs caches restaures.'
      : 'Restauration des attributs partielle.',
    error: restoreFiles.success ? null : restoreFiles.stderr || restoreFiles.error || null,
  });

  const deleteLnk = await execCommand(`del /f /q "${drive}\\*.lnk"`, { timeout: 12000 });
  steps.push({
    ok: !!deleteLnk.success,
    label: deleteLnk.success
      ? 'Raccourcis .lnk supprimes a la racine.'
      : 'Suppression des .lnk partielle.',
  });

  const deleteAutorun = await execCommand(`del /f /q "${drive}\\autorun.inf"`, { timeout: 6000 });
  steps.push({
    ok: !!deleteAutorun.success,
    label: deleteAutorun.success
      ? 'autorun.inf supprime.'
      : 'autorun.inf absent ou deja retire.',
  });

  const recycleCleanup = await execCommand(`rd /s /q "${drive}\\$RECYCLE.BIN"`, { timeout: 14000 });
  steps.push({
    ok: !!recycleCleanup.success,
    label: recycleCleanup.success
      ? 'Corbeille du lecteur nettoyee.'
      : 'Corbeille non nettoyee (peut etre normale).',
  });

  return {
    success: true,
    drive: drive,
    steps: steps,
  };
});

ipcMain.handle('scan-threats', async function onScanThreats() {
  const results = [];
  for (const threat of THREAT_PATTERNS) {
    try {
      const output = await runPowerShellScript(threat.check, 9000);
      const stdout = String(output.stdout || '').trim();
      let detected = false;
      let detail = 'Aucune menace detectee';

      if (threat.id === 'windefend-disabled') {
        detected = stdout.toLowerCase() === 'false';
        detail = detected ? 'Windows Defender semble desactive.' : 'Windows Defender actif.';
      } else if (threat.id === 'proxy-hijack') {
        detected = /ProxyEnable\s*:\s*1/.test(stdout);
        detail = detected ? 'Proxy actif: verifie la source.' : 'Aucun proxy force detecte.';
      } else if (threat.id === 'shadow-copy-deleted') {
        const count = Number.parseInt(stdout, 10) || 0;
        detected = count === 0;
        detail = detected ? 'Aucun point de restauration detecte.' : `${count} point(s) detecte(s).`;
      } else if (stdout && stdout.length > 3) {
        detected = true;
        detail = stdout.slice(0, 220);
      }

      results.push({
        ...threat,
        detected: detected,
        detail: detail,
        hasFix: !!threat.fix,
      });
    } catch (error) {
      results.push({
        ...threat,
        detected: false,
        detail: 'Analyse impossible.',
        hasFix: !!threat.fix,
      });
    }
  }
  return results;
});

ipcMain.handle('apply-threat-fix', async function onApplyThreatFix(event, threatId) {
  const target = THREAT_PATTERNS.find(function findThreat(threat) {
    return threat.id === String(threatId || '');
  });
  if (!target || !target.fix) {
    return {
      success: false,
      error: 'Aucun correctif automatique disponible.',
    };
  }

  const result = await runPowerShellScript(target.fix, 15000);
  if (!result.success) {
    return {
      success: false,
      error: result.stderr || result.error || 'Correctif echoue.',
    };
  }
  return {
    success: true,
    message: `Fix applique: ${target.name}`,
  };
});

ipcMain.handle('get-drives', async function onGetDrives() {
  const script =
    "Get-PSDrive -PSProvider FileSystem | Select-Object Name,Root,Used,Free | ConvertTo-Json -Compress";
  const result = await runPowerShellScript(script, 7000);
  if (!result.success || !result.stdout) {
    return [];
  }
  const parsed = parseJsonOutput(result.stdout, []);
  return ensureArray(parsed).map(function mapDrive(drive) {
    return {
      letter: String(drive.Name || '').replace(':', ''),
      root: drive.Root || '',
      usedGB: drive.Used ? Number((Number(drive.Used) / 1e9).toFixed(1)) : 0,
      freeGB: drive.Free ? Number((Number(drive.Free) / 1e9).toFixed(1)) : 0,
    };
  });
});

ipcMain.handle('open-system-path', function onOpenSystemPath(event, pathKind) {
  return openSystemPath(pathKind);
});

function isAllowedCommand(command) {
  const normalized = String(command || '').trim().toLowerCase();
  if (!normalized || normalized.length > 2000) {
    return false;
  }
  return true;
}

async function runCommandForFeature(command) {
  if (!isAllowedCommand(command)) {
    return {
      success: false,
      error: 'Commande refusee pour raisons de securite.',
    };
  }
  return execCommand(command);
}

async function getNetworkInfoForFeature() {
  try {
    const interfaces = await si.networkInterfaces();
    const activeInterfaces = ensureArray(interfaces)
      .filter(function keepActiveInterface(item) {
        if (!item || item.internal) {
          return false;
        }
        const state = String(item.operstate || item.state || '').toLowerCase();
        const ip4 = String(item.ip4 || '').trim();
        const hasRealIpv4 = ip4 && !ip4.startsWith('169.254');
        return state === 'up' && hasRealIpv4;
      })
      .map(function mapInterface(item) {
        const ifaceType = String(item.type || '').toLowerCase();
        return {
          name: item.iface || item.ifaceName || item.ifname || 'Interface',
          iface: item.iface || item.ifaceName || item.ifname || 'Interface',
          type: ifaceType,
          ip4: item.ip4 || '',
          speed: Number(item.speed || 0) || 0,
          connected: true,
          operstate: item.operstate || 'up',
        };
      });

    return {
      success: true,
      interfaces: activeInterfaces,
      adapters: activeInterfaces,
      fetchedAt: new Date().toISOString(),
    };
  } catch (error) {
    return {
      success: false,
      interfaces: [],
      adapters: [],
      error: error.message,
    };
  }
}

function normalizeInstalledApps(list) {
  const seen = new Set();
  return ensureArray(list)
    .filter(function keepApp(item) {
      return item && item.name;
    })
    .map(function mapInstalledApp(item, index) {
      const name = String(item.name || '').trim();
      const version = String(item.version || '').trim();
      const id = String(item.id || `${name}-${version || index}`);
      return {
        id: id,
        name: name || 'Application inconnue',
        version: version,
        publisher: String(item.publisher || '').trim(),
        installDate: String(item.installDate || '').trim(),
        size: Number(item.size || 0) || 0,
        uninstallString: String(item.uninstallString || '').trim(),
        quietUninstall: String(item.quietUninstall || '').trim(),
      };
    })
    .filter(function removeDuplicates(app) {
      const key = `${app.name}::${app.version}::${app.publisher}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .sort(function sortInstalledApps(a, b) {
      const sizeDelta = Number(b.size || 0) - Number(a.size || 0);
      if (sizeDelta !== 0) {
        return sizeDelta;
      }
      return String(a.name || '').localeCompare(String(b.name || ''), 'fr', {
        sensitivity: 'base',
      });
    });
}

async function getInstalledAppsFromWmic() {
  const command = 'wmic product get Name,Vendor,Version,InstallDate /format:csv';
  const result = await execCommand(command, {
    timeout: 15000,
    maxBuffer: 5 * 1024 * 1024,
  });
  if (!result.success || !result.stdout) {
    return [];
  }

  const apps = [];
  const lines = String(result.stdout || '')
    .split(/\r?\n/)
    .map(function trimLine(line) {
      return line.trim();
    })
    .filter(function keepLine(line) {
      return line && !line.startsWith('Node,InstallDate,Name,Vendor,Version');
    });

  lines.forEach(function parseLine(line, index) {
    const parts = line.split(',');
    if (parts.length < 5) {
      return;
    }
    const installDate = String(parts[1] || '').trim();
    const name = String(parts[2] || '').trim();
    const publisher = String(parts[3] || '').trim();
    const version = String(parts[4] || '').trim();
    if (!name) {
      return;
    }
    apps.push({
      id: `wmic-${index}-${name}`,
      name: name,
      version: version,
      publisher: publisher,
      installDate: installDate,
      size: 0,
      uninstallString: '',
      quietUninstall: '',
    });
  });

  return apps;
}

async function getInstalledAppsFromRegistry() {
  const roots = [
    'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  ];
  const apps = [];
  let globalIndex = 0;

  for (const root of roots) {
    const subkeysResult = await execCommand(`reg query "${root}"`, { timeout: 7000 });
    if (!subkeysResult.success || !subkeysResult.stdout) {
      continue;
    }
    const subkeys = String(subkeysResult.stdout || '')
      .split(/\r?\n/)
      .map(function mapLine(line) {
        return line.trim();
      })
      .filter(Boolean);

    for (const subkey of subkeys) {
      const displayNameResult = await execCommand(
        `reg query "${subkey}" /v DisplayName`,
        { timeout: 2000 },
      );
      if (!displayNameResult.success) {
        continue;
      }

      const nameMatch = String(displayNameResult.stdout || '').match(
        /DisplayName\s+REG_SZ\s+(.+)/i,
      );
      const name = nameMatch ? String(nameMatch[1] || '').trim() : '';
      if (!name) {
        continue;
      }

      const publisherResult = await execCommand(
        `reg query "${subkey}" /v Publisher`,
        { timeout: 1500 },
      );
      const versionResult = await execCommand(
        `reg query "${subkey}" /v DisplayVersion`,
        { timeout: 1500 },
      );
      const installDateResult = await execCommand(
        `reg query "${subkey}" /v InstallDate`,
        { timeout: 1500 },
      );
      const sizeResult = await execCommand(
        `reg query "${subkey}" /v EstimatedSize`,
        { timeout: 1500 },
      );
      const uninstallResult = await execCommand(
        `reg query "${subkey}" /v UninstallString`,
        { timeout: 1500 },
      );
      const quietUninstallResult = await execCommand(
        `reg query "${subkey}" /v QuietUninstallString`,
        { timeout: 1500 },
      );

      const publisherMatch = String(publisherResult.stdout || '').match(
        /Publisher\s+REG_SZ\s+(.+)/i,
      );
      const versionMatch = String(versionResult.stdout || '').match(
        /DisplayVersion\s+REG_SZ\s+(.+)/i,
      );
      const installDateMatch = String(installDateResult.stdout || '').match(
        /InstallDate\s+REG_SZ\s+(.+)/i,
      );
      const sizeHexMatch = String(sizeResult.stdout || '').match(
        /EstimatedSize\s+REG_DWORD\s+0x([0-9a-f]+)/i,
      );
      const sizeDecimalMatch = String(sizeResult.stdout || '').match(
        /EstimatedSize\s+REG_DWORD\s+([0-9]+)/i,
      );
      const uninstallMatch = String(uninstallResult.stdout || '').match(
        /UninstallString\s+REG_SZ\s+(.+)/i,
      );
      const quietUninstallMatch = String(quietUninstallResult.stdout || '').match(
        /QuietUninstallString\s+REG_SZ\s+(.+)/i,
      );

      const size = sizeHexMatch
        ? Number.parseInt(sizeHexMatch[1], 16)
        : sizeDecimalMatch
          ? Number.parseInt(sizeDecimalMatch[1], 10)
          : 0;

      globalIndex += 1;
      apps.push({
        id: `reg-${globalIndex}`,
        name: name,
        publisher: publisherMatch ? String(publisherMatch[1] || '').trim() : '',
        version: versionMatch ? String(versionMatch[1] || '').trim() : '',
        installDate: installDateMatch ? String(installDateMatch[1] || '').trim() : '',
        size: Number.isFinite(size) ? size : 0,
        uninstallString: uninstallMatch ? String(uninstallMatch[1] || '').trim() : '',
        quietUninstall: quietUninstallMatch ? String(quietUninstallMatch[1] || '').trim() : '',
      });
    }
  }

  return apps;
}

async function getInstalledAppsForFeature() {
  const wmicApps = normalizeInstalledApps(await getInstalledAppsFromWmic());
  if (wmicApps.length > 0) {
    return {
      success: true,
      apps: wmicApps,
      source: 'wmic',
    };
  }

  const registryApps = normalizeInstalledApps(await getInstalledAppsFromRegistry());
  if (registryApps.length > 0) {
    return {
      success: true,
      apps: registryApps,
      source: 'registry',
      warning: 'Mode de secours utilise (registre).',
    };
  }

  return {
    success: false,
    apps: [],
    error: 'Impossible de recuperer les applications installees.',
  };
}

async function getProcessListForFeature() {
  try {
    const processData = await si.processes();
    const list = ensureArray(processData?.list).map(function mapProcess(item) {
      const memoryBytes =
        Number(item.memRss || item.mem_rss || item.memResidentSet || 0);
      return {
        pid: Number(item.pid || 0),
        name: item.name || item.command || 'process',
        cpu: Number(item.cpu || item.pcpu || 0),
        memoryMb: memoryBytes > 0 ? memoryBytes / (1024 * 1024) : 0,
        path: item.path || item.command || '',
      };
    });

    return {
      success: true,
      processes: list,
    };
  } catch (error) {
    return {
      success: false,
      processes: [],
      error: error.message,
    };
  }
}

async function getDriversListForFeature() {
  const script = [
    "Get-CimInstance Win32_PnPSignedDriver -ErrorAction SilentlyContinue |",
    "Select-Object DeviceName, DriverProviderName, DriverVersion, DriverDate |",
    'ConvertTo-Json -Depth 3',
  ].join(' ');

  const command = `powershell -NoProfile -ExecutionPolicy Bypass -Command "${script}"`;
  const result = await execCommand(command);
  if (!result.success) {
    return {
      success: false,
      drivers: [],
      error: result.error || result.stderr || 'Impossible de lire les pilotes.',
    };
  }

  const parsed = parseJsonOutput(result.stdout, []);
  const drivers = ensureArray(parsed).slice(0, 600).map(function mapDriver(item) {
    return {
      device: item.DeviceName || null,
      provider: item.DriverProviderName || null,
      version: item.DriverVersion || null,
      date: item.DriverDate ? String(item.DriverDate).slice(0, 10) : null,
    };
  });

  return {
    success: true,
    drivers: drivers,
  };
}

function getHostsFilePath() {
  return path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'drivers', 'etc', 'hosts');
}

async function readHostsFileForFeature() {
  try {
    const hostsPath = getHostsFilePath();
    const content = await fs.promises.readFile(hostsPath, 'utf8');
    return { success: true, content: content };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function writeHostsFileForFeature(content) {
  try {
    const hostsPath = getHostsFilePath();
    await fs.promises.writeFile(hostsPath, String(content || ''), 'utf8');
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function collectFilesRecursively(rootFolder, maxFiles) {
  const collected = [];
  const queue = [rootFolder];
  const blockedNames = new Set(['$recycle.bin', 'system volume information', 'node_modules']);

  while (queue.length > 0 && collected.length < maxFiles) {
    const current = queue.pop();
    let entries = [];
    try {
      entries = await fs.promises.readdir(current, { withFileTypes: true });
    } catch (error) {
      continue;
    }

    for (const entry of entries) {
      if (collected.length >= maxFiles) {
        break;
      }
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        const normalizedName = String(entry.name || '').toLowerCase();
        if (!blockedNames.has(normalizedName)) {
          queue.push(fullPath);
        }
        continue;
      }
      if (!entry.isFile()) {
        continue;
      }
      try {
        const stat = await fs.promises.stat(fullPath);
        collected.push({
          path: fullPath,
          size: Number(stat.size || 0),
        });
      } catch (error) {
        continue;
      }
    }
  }

  return collected;
}

async function computeFileHash(filePath) {
  return new Promise(function resolveHash(resolve) {
    const hash = createHash('sha1');
    const stream = fs.createReadStream(filePath);
    stream.on('error', function onError() {
      resolve(null);
    });
    stream.on('data', function onData(chunk) {
      hash.update(chunk);
    });
    stream.on('end', function onEnd() {
      resolve(hash.digest('hex'));
    });
  });
}

async function findDuplicatesForFeature(folderPath) {
  const root = String(folderPath || '').trim();
  if (!root) {
    return { success: false, error: 'Dossier invalide.' };
  }
  if (!fs.existsSync(root)) {
    return { success: false, error: 'Le dossier specifie est introuvable.' };
  }

  const maxFiles = 12000;
  const files = await collectFilesRecursively(root, maxFiles);
  const bySize = new Map();
  files.forEach(function indexBySize(file) {
    if (!bySize.has(file.size)) {
      bySize.set(file.size, []);
    }
    bySize.get(file.size).push(file);
  });

  const groups = [];
  let potentialSavings = 0;
  for (const [size, sizedFiles] of bySize.entries()) {
    if (!size || sizedFiles.length < 2) {
      continue;
    }
    const hashMap = new Map();
    for (const file of sizedFiles) {
      const fileHash = await computeFileHash(file.path);
      if (!fileHash) {
        continue;
      }
      if (!hashMap.has(fileHash)) {
        hashMap.set(fileHash, []);
      }
      hashMap.get(fileHash).push(file.path);
    }

    for (const [hash, duplicatePaths] of hashMap.entries()) {
      if (duplicatePaths.length < 2) {
        continue;
      }
      groups.push({
        hash: hash,
        size: size,
        files: duplicatePaths,
      });
      potentialSavings += size * (duplicatePaths.length - 1);
    }
  }

  const totalDuplicates = groups.reduce(function countDuplicates(total, group) {
    return total + Math.max(0, group.files.length - 1);
  }, 0);

  return {
    success: true,
    scannedFolder: root,
    scannedFiles: files.length,
    totalGroups: groups.length,
    totalDuplicates: totalDuplicates,
    potentialSavings: potentialSavings,
    groups: groups.slice(0, 300),
    warning:
      files.length >= maxFiles
        ? 'Analyse tronquee pour limiter la charge. Refais un scan sur un sous-dossier.'
        : null,
  };
}

ipcMain.handle('run-command', function onRunCommand(event, command) {
  return runCommandForFeature(command);
});

ipcMain.handle('get-network-info', function onGetNetworkInfo() {
  return getNetworkInfoForFeature();
});

ipcMain.handle('get-installed-apps', function onGetInstalledApps() {
  return getInstalledAppsForFeature();
});

ipcMain.handle('read-hosts-file', function onReadHostsFile() {
  return readHostsFileForFeature();
});

ipcMain.handle('write-hosts-file', function onWriteHostsFile(event, content) {
  return writeHostsFileForFeature(content);
});

ipcMain.handle('get-process-list', function onGetProcessList() {
  return getProcessListForFeature();
});

ipcMain.handle('find-duplicates', function onFindDuplicates(event, folderPath) {
  return findDuplicatesForFeature(folderPath);
});

ipcMain.handle('get-drivers-list', function onGetDriversList() {
  return getDriversListForFeature();
});

function getCursorsDir() {
  if (app.isPackaged) {
    return path.join(app.getPath('userData'), 'cursors');
  }
  return path.join(__dirname, '..', 'public', 'cursors');
}

function ensureCursorsDirectory() {
  const directory = getCursorsDir();
  if (!fs.existsSync(directory)) {
    fs.mkdirSync(directory, { recursive: true });
  }
  return directory;
}

function refreshWindowsCursors() {
  const refreshCommand = `powershell -NoProfile -Command "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class NativeMethods { [DllImport(\\"user32.dll\\")] public static extern bool SystemParametersInfo(uint action, uint param, IntPtr vparam, uint init); }'; [NativeMethods]::SystemParametersInfo(0x0057, 0, [IntPtr]::Zero, 0x03)"`;
  return execCommand(refreshCommand);
}

function cleanCursorPackName(name) {
  return String(name || '')
    .replace(/--pointer.*$/i, '')
    .replace(/--cursor.*$/i, '')
    .replace(/--animated.*$/i, '')
    .replace(/[_-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCursorPackName(filePaths) {
  const names = ensureArray(filePaths).map(function mapName(filePath) {
    return path.basename(filePath, path.extname(filePath));
  });
  if (names.length === 0) {
    return 'Curseur personnalise';
  }
  if (names.length === 1) {
    return cleanCursorPackName(names[0]) || 'Curseur personnalise';
  }
  const sorted = names.slice().sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  let prefix = '';
  for (let index = 0; index < first.length; index += 1) {
    if (first[index] !== last[index]) {
      break;
    }
    prefix += first[index];
  }
  return cleanCursorPackName(prefix) || cleanCursorPackName(names[0]) || 'Curseur personnalise';
}

function nameToCursorPackId(name) {
  const base = String(name || 'cursor')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'cursor';
}

function loadCursorPackMeta(packDirectory, fallbackId) {
  const metaPath = path.join(packDirectory, 'meta.json');
  if (!fs.existsSync(metaPath)) {
    return null;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    return {
      id: parsed.id || fallbackId,
      label: parsed.label || fallbackId,
      pointerFile: parsed.pointerFile || null,
      workingFile: parsed.workingFile || null,
      addedAt: parsed.addedAt || null,
    };
  } catch (error) {
    return null;
  }
}

function detectCursorPackFiles(packDirectory) {
  const files = fs.readdirSync(packDirectory);
  const pointerFile = files.find(function findPointer(fileName) {
    return /^pointer\.(cur|ani)$/i.test(fileName);
  });
  const workingFile = files.find(function findWorking(fileName) {
    return /^working\.(cur|ani)$/i.test(fileName);
  });
  return {
    pointerFile: pointerFile || null,
    workingFile: workingFile || null,
  };
}

async function listCursorPacksV2() {
  try {
    const cursorsDirectory = ensureCursorsDirectory();
    const entries = fs.readdirSync(cursorsDirectory, { withFileTypes: true });
    const packs = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      const packId = entry.name;
      const packDirectory = path.join(cursorsDirectory, packId);
      const meta = loadCursorPackMeta(packDirectory, packId);
      const detected = detectCursorPackFiles(packDirectory);
      const pointerFile = meta?.pointerFile || detected.pointerFile;
      if (!pointerFile) {
        continue;
      }
      const workingFile = meta?.workingFile || detected.workingFile;
      packs.push({
        id: packId,
        label:
          meta?.label ||
          packId.replace(/-/g, ' ').replace(/\b\w/g, function capitalize(char) {
            return char.toUpperCase();
          }),
        pointerFile: pointerFile,
        workingFile: workingFile || null,
        addedAt: meta?.addedAt || null,
      });
    }

    return packs.sort(function sortPacks(a, b) {
      return String(b.addedAt || '').localeCompare(String(a.addedAt || ''));
    });
  } catch (error) {
    return [];
  }
}

async function applyCursorPackV2(packId) {
  try {
    const normalizedPackId = String(packId || '').trim();
    if (!normalizedPackId) {
      return { success: false, error: 'Pack invalide.' };
    }

    const cursorsDirectory = ensureCursorsDirectory();
    const packDirectory = path.join(cursorsDirectory, normalizedPackId);
    if (!fs.existsSync(packDirectory)) {
      return { success: false, error: 'Pack introuvable.' };
    }

    const meta = loadCursorPackMeta(packDirectory, normalizedPackId);
    const detected = detectCursorPackFiles(packDirectory);
    const pointerFile = meta?.pointerFile || detected.pointerFile;
    const workingFile = meta?.workingFile || detected.workingFile;
    if (!pointerFile) {
      return { success: false, error: 'Fichier pointer manquant dans ce pack.' };
    }

    const pointerPath = path.join(packDirectory, pointerFile);
    const workingPath = path.join(packDirectory, workingFile || pointerFile);
    const registryPath = 'HKCU\\Control Panel\\Cursors';
    const mappings = [
      ['Arrow', pointerPath],
      ['Hand', pointerPath],
      ['IBeam', pointerPath],
      ['AppStarting', workingPath],
      ['Wait', workingPath],
    ];

    for (const [key, filePath] of mappings) {
      const command = `reg add "${registryPath}" /v "${key}" /t REG_SZ /d "${filePath}" /f`;
      await execCommand(command);
    }

    await refreshWindowsCursors();
    return {
      success: true,
      message: `Curseur "${meta?.label || normalizedPackId}" applique.`,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Application du curseur impossible.',
    };
  }
}

async function restoreDefaultCursorV2() {
  try {
    const registryPath = 'HKCU\\Control Panel\\Cursors';
    const defaults = [
      ['Arrow', '%SystemRoot%\\Cursors\\aero_arrow.cur'],
      ['Hand', '%SystemRoot%\\Cursors\\aero_link.cur'],
      ['IBeam', '%SystemRoot%\\Cursors\\aero_beam.cur'],
      ['AppStarting', '%SystemRoot%\\Cursors\\aero_working.ani'],
      ['Wait', '%SystemRoot%\\Cursors\\aero_busy.ani'],
    ];

    for (const [key, value] of defaults) {
      const command = `reg add "${registryPath}" /v "${key}" /t REG_SZ /d "${value}" /f`;
      await execCommand(command);
    }

    await refreshWindowsCursors();
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Restauration du curseur impossible.',
    };
  }
}

ipcMain.handle('cursor-pick-files', async function onCursorPickFiles() {
  const focusedWindow = BrowserWindow.getFocusedWindow();
  const result = await dialog.showOpenDialog(focusedWindow, {
    title: 'Selectionner les fichiers curseurs (.cur / .ani)',
    filters: [
      { name: 'Fichiers curseur', extensions: ['cur', 'ani'] },
      { name: 'Tous les fichiers', extensions: ['*'] },
    ],
    properties: ['openFile', 'multiSelections'],
  });

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return result.filePaths;
});

ipcMain.handle('cursor-add-pack', async function onCursorAddPack(event, filePaths) {
  try {
    const sourcePaths = ensureArray(filePaths).filter(function keepCursorFile(candidate) {
      const ext = path.extname(String(candidate || '')).toLowerCase();
      return ext === '.cur' || ext === '.ani';
    });

    if (sourcePaths.length === 0) {
      return { success: false, error: 'Aucun fichier .cur/.ani valide selectionne.' };
    }

    const cursorsDirectory = ensureCursorsDirectory();
    const packLabel = extractCursorPackName(sourcePaths);
    const packIdBase = nameToCursorPackId(packLabel);
    let packId = packIdBase;
    let suffix = 2;
    while (fs.existsSync(path.join(cursorsDirectory, packId))) {
      packId = `${packIdBase}-${suffix}`;
      suffix += 1;
    }

    const packDirectory = path.join(cursorsDirectory, packId);
    fs.mkdirSync(packDirectory, { recursive: true });

    let pointerFile = null;
    let workingFile = null;

    for (const sourcePath of sourcePaths) {
      const ext = path.extname(sourcePath).toLowerCase();
      const baseName = path.basename(sourcePath).toLowerCase();
      let destinationName = null;

      const looksLikeWorking =
        baseName.includes('cursor') ||
        baseName.includes('busy') ||
        baseName.includes('wait') ||
        baseName.includes('working') ||
        ext === '.ani';

      if (looksLikeWorking && !workingFile) {
        destinationName = `working${ext}`;
        workingFile = destinationName;
      } else if (!pointerFile) {
        destinationName = `pointer${ext}`;
        pointerFile = destinationName;
      } else if (!workingFile) {
        destinationName = `working${ext}`;
        workingFile = destinationName;
      } else {
        destinationName = path.basename(sourcePath);
      }

      fs.copyFileSync(sourcePath, path.join(packDirectory, destinationName));
      if (destinationName.startsWith('pointer')) {
        pointerFile = destinationName;
      }
      if (destinationName.startsWith('working')) {
        workingFile = destinationName;
      }
    }

    if (!pointerFile && workingFile) {
      pointerFile = workingFile;
    }

    if (!pointerFile) {
      fs.rmSync(packDirectory, { recursive: true, force: true });
      return { success: false, error: 'Impossible de detecter un curseur principal.' };
    }

    const packMeta = {
      id: packId,
      label: packLabel,
      pointerFile: pointerFile,
      workingFile: workingFile || null,
      addedAt: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(packDirectory, 'meta.json'), JSON.stringify(packMeta, null, 2), 'utf8');

    return {
      success: true,
      pack: packMeta,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Ajout du curseur impossible.',
    };
  }
});

ipcMain.handle('cursor-list-packs', async function onCursorListPacks() {
  return listCursorPacksV2();
});

ipcMain.handle('cursor-apply-pack', async function onCursorApplyPack(event, packId) {
  return applyCursorPackV2(packId);
});

ipcMain.handle('cursor-restore-default', async function onCursorRestoreDefault() {
  return restoreDefaultCursorV2();
});

ipcMain.handle('cursor-delete-pack', async function onCursorDeletePack(event, packId) {
  try {
    const normalizedPackId = String(packId || '').trim();
    if (!normalizedPackId) {
      return { success: false, error: 'Pack invalide.' };
    }
    const packDirectory = path.join(ensureCursorsDirectory(), normalizedPackId);
    if (fs.existsSync(packDirectory)) {
      fs.rmSync(packDirectory, { recursive: true, force: true });
    }
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Suppression impossible.',
    };
  }
});

function normalizeCursorMultiplier(value) {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return 1;
  }
  return Math.min(3, Math.max(1, parsed));
}

function mapCursorMultiplierToPixels(multiplier) {
  const sizeMapping = [
    { multiplier: 1, pixels: 32 },
    { multiplier: 1.5, pixels: 48 },
    { multiplier: 2, pixels: 64 },
    { multiplier: 2.5, pixels: 80 },
    { multiplier: 3, pixels: 96 },
  ];
  return sizeMapping.reduce(function findClosest(previous, current) {
    const currentDelta = Math.abs(current.multiplier - multiplier);
    const previousDelta = Math.abs(previous.multiplier - multiplier);
    return currentDelta < previousDelta ? current : previous;
  }, sizeMapping[0]);
}

function mapPixelsToCursorMultiplier(pixels) {
  const safePixels = Number.parseInt(pixels, 10);
  if (!Number.isFinite(safePixels)) {
    return 1;
  }
  const sizeMapping = [
    { multiplier: 1, pixels: 32 },
    { multiplier: 1.5, pixels: 48 },
    { multiplier: 2, pixels: 64 },
    { multiplier: 2.5, pixels: 80 },
    { multiplier: 3, pixels: 96 },
  ];
  return sizeMapping.reduce(function findClosest(previous, current) {
    const currentDelta = Math.abs(current.pixels - safePixels);
    const previousDelta = Math.abs(previous.pixels - safePixels);
    return currentDelta < previousDelta ? current : previous;
  }, sizeMapping[0]).multiplier;
}

function mapCursorMultiplierToAccessibilitySize(multiplier) {
  if (multiplier >= 3) {
    return 15;
  }
  if (multiplier >= 2.5) {
    return 12;
  }
  if (multiplier >= 2) {
    return 9;
  }
  if (multiplier >= 1.5) {
    return 6;
  }
  return 1;
}

async function getCurrentCursorBaseSize() {
  const readResult = await runPowerShellScript(
    "$value = (Get-ItemProperty -Path 'HKCU:\\Control Panel\\Cursors' -ErrorAction SilentlyContinue).CursorBaseSize; if (-not $value) { $value = 32 }; Write-Output $value",
    6000,
  );
  if (!readResult.success) {
    return 32;
  }
  const parsed = Number.parseInt(String(readResult.stdout || '').trim(), 10);
  return Number.isFinite(parsed) ? parsed : 32;
}

async function applyWindowsCursorSize(sizeMultiplier) {
  const multiplier = normalizeCursorMultiplier(sizeMultiplier);
  const closestSize = mapCursorMultiplierToPixels(multiplier);
  const accessibilitySize = mapCursorMultiplierToAccessibilitySize(closestSize.multiplier);

  const tempScriptPath = path.join(
    os.tmpdir(),
    `atlas_cursor_size_${Date.now()}_${Math.round(Math.random() * 10000)}.ps1`,
  );

  const script = `
$ErrorActionPreference = 'SilentlyContinue'
$size = ${closestSize.pixels}
$accSize = ${accessibilitySize}
$cursorPath = 'HKCU:\\Control Panel\\Cursors'
$accPath = 'HKCU:\\Software\\Microsoft\\Accessibility'

if (-not (Test-Path $cursorPath)) {
  New-Item -Path $cursorPath -Force | Out-Null
}
if (-not (Test-Path $accPath)) {
  New-Item -Path $accPath -Force | Out-Null
}

Set-ItemProperty -Path $cursorPath -Name 'CursorBaseSize' -Value $size -Force
Set-ItemProperty -Path $accPath -Name 'CursorSize' -Value $accSize -Force

$code = @"
using System;
using System.Runtime.InteropServices;
public class WinAPI {
  [DllImport("user32.dll", SetLastError=true)]
  public static extern bool SystemParametersInfo(uint action, uint param, IntPtr ptr, uint flags);
  public const uint SPI_SETCURSORS = 0x0057;
  public const uint SPIF_UPDATEINIFILE = 0x0001;
  public const uint SPIF_SENDCHANGE = 0x0002;
}
"@

if (-not ([System.Management.Automation.PSTypeName]'WinAPI').Type) {
  Add-Type -TypeDefinition $code
}

$result = [WinAPI]::SystemParametersInfo([WinAPI]::SPI_SETCURSORS, 0, [IntPtr]::Zero, ([WinAPI]::SPIF_UPDATEINIFILE -bor [WinAPI]::SPIF_SENDCHANGE))
Start-Process -FilePath 'rundll32.exe' -ArgumentList 'user32.dll,UpdatePerUserSystemParameters' -WindowStyle Hidden -Wait
Write-Output ("SIZE:" + $size + " ACC:" + $accSize + " OK:" + $result)
  `.trim();

  fs.writeFileSync(tempScriptPath, script, 'utf8');

  const applyResult = await execCommand(
    `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${tempScriptPath}"`,
    { timeout: 15000 },
  );

  try {
    fs.unlinkSync(tempScriptPath);
  } catch (error) {
    // Best effort cleanup only.
  }

  const output = `${String(applyResult.stdout || '').trim()} ${String(applyResult.stderr || '').trim()}`.trim();
  const ok = /OK:\s*True/i.test(output);

  if (!ok) {
    return {
      success: false,
      error:
        applyResult.stderr ||
        applyResult.stdout ||
        applyResult.error ||
        'Application de la taille du curseur impossible.',
    };
  }

  return {
    success: true,
    multiplier: closestSize.multiplier,
    size: closestSize.pixels,
    appliedSizePx: closestSize.pixels,
    accessibilitySize: accessibilitySize,
    message: `Taille du curseur : ${closestSize.pixels}px appliquee`,
  };
}

ipcMain.handle('cursor-set-size', async function onCursorSetSize(event, sizeMultiplier) {
  try {
    return applyWindowsCursorSize(sizeMultiplier);
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Reglage de taille curseur impossible.',
    };
  }
});

ipcMain.handle('cursor-get-size', async function onCursorGetSize() {
  try {
    const size = await getCurrentCursorBaseSize();
    return {
      success: true,
      size: size,
      multiplier: mapPixelsToCursorMultiplier(size),
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Lecture de la taille du curseur impossible.',
    };
  }
});

ipcMain.handle('get-app-version', function onGetAppVersion() {
  return app.getVersion();
});

// Legacy cursor handlers kept for compatibility with older UI versions.
ipcMain.handle('list-cursor-packs', async function onListCursorPacks() {
  return listCursorPacksV2();
});

ipcMain.handle('apply-cursor-pack', async function onApplyCursorPack(event, packId) {
  return applyCursorPackV2(packId);
});

ipcMain.handle('restore-default-cursor', async function onRestoreDefaultCursor() {
  return restoreDefaultCursorV2();
});

ipcMain.handle('open-cursors-folder', async function onOpenCursorsFolder() {
  const cursorDirectory = ensureCursorsDirectory();
  await shell.openPath(cursorDirectory);
  return {
    success: true,
    path: cursorDirectory,
  };
});

ipcMain.handle('get-disk-health', async function onGetDiskHealth() {
  try {
    const diskLayout = await si.diskLayout();
    return ensureArray(diskLayout).map(function mapDisk(disk) {
      const sizeLabel =
        Number(disk.size || 0) > 1000000000000
          ? `${(Number(disk.size || 0) / 1000000000000).toFixed(1)} TB`
          : `${(Number(disk.size || 0) / 1000000000).toFixed(0)} GB`;

      const smartData = disk.smartData && typeof disk.smartData === 'object'
        ? Object.entries(disk.smartData).slice(0, 6).map(function mapSmartEntry(entry) {
            return {
              name: String(entry[0]),
              value: String(entry[1]),
            };
          })
        : [];

      return {
        name: disk.name || disk.device || 'Disque',
        type: disk.type || disk.interfaceType || 'SSD/HDD',
        size: sizeLabel,
        health: disk.smartStatus || 'Inconnu',
        temperature: disk.temperature || null,
        attributes: smartData,
      };
    });
  } catch (error) {
    return [];
  }
});
