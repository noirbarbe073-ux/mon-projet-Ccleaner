import React, { Suspense, lazy, memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  getThemeOption,
  groupByCategory,
  themeCategoryOrder,
  themeOptions as atlasThemeOptions,
} from './themeSystem';
import CursorManager from './components/CursorManager';
import PlasmaWave from './components/PlasmaWave';
import { getThemeAnimation } from './config/themeAnimations';
import ThemeLoader from './components/ThemeLoader';
import PanelTransition from './components/PanelTransition';

const AtlasDashboard = lazy(() => import('./features/dashboard/AtlasDashboard'));
const AtlasGamingMode = lazy(() => import('./features/gaming/AtlasGamingMode'));
const AtlasNetworkManager = lazy(() => import('./features/network/AtlasNetworkManager'));
const AtlasPrivacyCenter = lazy(() => import('./features/privacy/AtlasPrivacyCenter'));
const AtlasScheduler = lazy(() => import('./features/scheduler/AtlasScheduler'));
const AtlasBenchmark = lazy(() => import('./features/benchmark/AtlasBenchmark'));
const AtlasDuplicateFinder = lazy(() => import('./features/duplicates/AtlasDuplicateFinder'));
const AtlasBrowserCleaner = lazy(() => import('./features/browser/AtlasBrowserCleaner'));
const AtlasBatteryManager = lazy(() => import('./features/battery/AtlasBatteryManager'));
const AtlasUninstaller = lazy(() => import('./features/uninstaller/AtlasUninstaller'));
const AtlasProcessManager = lazy(() => import('./features/processes/AtlasProcessManager'));
const AtlasRepair = lazy(() => import('./features/repair/AtlasRepair'));
const AtlasRamBoost = lazy(() => import('./features/ramboost/AtlasRamBoost'));
const AtlasSpeedTest = lazy(() => import('./features/speedtest/AtlasSpeedTest'));
const AtlasDiskHealth = lazy(() => import('./features/disk/AtlasDiskHealth'));
const AtlasQuickTools = lazy(() => import('./features/quicktools/AtlasQuickTools'));
const AtlasAbout = lazy(() => import('./features/about/AtlasAbout'));

const defaultSystemInfo = {
  cpu: { brand: 'Chargement...', cores: 0, load: 0, speed: 0 },
  os: { distro: 'Chargement...', platform: '', codename: '', kernel: '' },
  memory: { total: 0, used: 0, free: 0, percentage: 0 },
  disk: { total: 0, used: 0, available: 0, percentage: 0 },
  temperatures: { cpu: 0, gpu: 0, max: 80 },
  gpu: { model: null, vendor: null, utilization: 0, temperature: 0, fanSpeed: null, memoryTotal: null, memoryUsed: null, driverVersion: null, source: 'standard' },
  fans: { gpuRpm: null, cpuRpm: null, source: 'indisponible' },
  runtime: { isElevated: false, packaged: false, platform: '' },
  insights: { processCount: 0, runningServices: 0, totalServices: 0, alertCount: 0 },
};

const defaultToolsData = {
  entries: [],
  summary: null,
  warnings: [],
};

const defaultBoostData = {
  startup: { entries: [], summary: null, warnings: [] },
  processes: [],
  memory: null,
  powerPlan: null,
  alerts: [],
  recommendations: [],
  telemetry: null,
};

const defaultFolderAnalysis = {
  rootPath: '',
  sortBy: 'size',
  descending: true,
  totals: null,
  entries: [],
  extensions: [],
  warnings: [],
  topLevel: [],
  scannedAt: null,
  source: null,
};

const defaultFastCatalog = {
  rootPath: 'C:\\',
  query: '',
  totalFiles: 0,
  indexedAt: null,
  source: null,
  warnings: [],
  results: [],
  limitReached: false,
};

const defaultPreferences = {
  preferencesVersion: 2,
  compactMode: false,
  showBackgroundEffects: true,
  animationsEnabled: true,
  showInsightsPanel: true,
  performanceMode: false,
  buttonGlow: true,
  showAmbientGrid: false,
  theme: 'midnight',
};

const themeOptions = atlasThemeOptions;

/* const legacyCursorOptions = [
  {
    id: 'system',
    label: 'Systeme',
    description: 'Curseur Windows classique.',
    defaultCursor: 'auto',
    pointerCursor: 'pointer',
  },
  {
    id: 'demon-slayer',
    label: 'Demon Slayer',
    description: 'Curseur anime sabre eau.',
    defaultCursor: "url('/cursors/demon-slayer-cursor.ani'), url('/cursors/demon-slayer-pointer.cur'), auto",
    pointerCursor: "url('/cursors/demon-slayer-pointer.cur'), pointer",
  },
  {
    id: 'one-piece',
    label: 'One Piece',
    description: 'Theme Luffy et fleche animee.',
    defaultCursor: "url('/cursors/one-piece-cursor.ani'), url('/cursors/one-piece-pointer.cur'), auto",
    pointerCursor: "url('/cursors/one-piece-pointer.cur'), pointer",
  },
  {
    id: 'solo-leveling',
    label: 'Solo Leveling',
    description: 'Flammes sombres et style plus nerveux.',
    defaultCursor: "url('/cursors/solo-leveling-cursor.ani'), url('/cursors/solo-leveling-pointer.cur'), auto",
    pointerCursor: "url('/cursors/solo-leveling-pointer.cur'), pointer",
  },
  {
    id: 'among-us',
    label: 'Among Us',
    description: 'Curseur decalé et plus fun.',
    defaultCursor: "url('/cursors/among-us-cursor.ani'), url('/cursors/among-us-pointer.cur'), auto",
    pointerCursor: "url('/cursors/among-us-pointer.cur'), pointer",
  },
  {
    id: 'sukuna',
    label: 'Sukuna',
    description: 'Theme Jujutsu Kaisen sombre et plus agressif.',
    defaultCursor: "url('/cursors/sukuna-cursor.ani'), url('/cursors/sukuna-pointer.cur'), auto",
    pointerCursor: "url('/cursors/sukuna-pointer.cur'), pointer",
  },
]; */


const MENU_ITEMS_V3 = [
  { id: 'cleanup', label: 'Nettoyage Rapide', action: 'Nettoyage Rapide', description: 'Supprime les fichiers temporaires et nettoie les caches utiles.' },
  { id: 'registry', label: 'Registre', action: 'Registre', description: 'Nettoie les entrees de demarrage invalides du registre.' },
  { id: 'boost', label: 'Boost Systeme', action: 'Boost Systeme', description: 'Optimise le demarrage, les processus lourds et la memoire.' },
  { id: 'browser', label: 'Nettoyage Navigateurs', action: null, description: 'Detecte les navigateurs installes et nettoie leur cache.' },
  { id: 'duplicates', label: 'Doublons', action: null, description: 'Repere les fichiers en double par taille et hash.' },
  { id: 'ramboost', label: 'Liberateur RAM', action: null, description: 'Libere rapidement la memoire inactive.' },
  { id: 'gaming', label: 'Mode Gaming', action: null, description: 'Applique des presets gaming pour stabiliser les performances.' },
  { id: 'benchmark', label: 'Benchmark', action: null, description: 'Score lisible sur 100 avec interpretation de profil PC.' },
  { id: 'processes', label: 'Gestionnaire Pro', action: null, description: 'Tri des processus par impact CPU/RAM et arret rapide.' },
  { id: 'security', label: 'Securite & Antivirus', action: null, description: 'Audit rapide antivirus, pare-feu, UAC et secure boot.' },
  { id: 'privacy', label: 'Vie Privee', action: null, description: 'Reglages de confidentialite Windows principaux.' },
  { id: 'uninstaller', label: 'Desinstalleur Pro', action: null, description: 'Tri par impact pour supprimer les applications lourdes.' },
  { id: 'tools', label: 'Outils', action: null, description: 'Outils de demarrage et dossiers systeme utiles.' },
  { id: 'quicktools', label: 'Outils Rapides', action: null, description: 'Raccourcis Windows en un clic.' },
  { id: 'repair', label: 'Reparateur Windows', action: null, description: 'SFC, DISM, CHKDSK et autres commandes de reparation.' },
  { id: 'battery', label: 'Batterie & Energie', action: null, description: 'Etat batterie et profils energie rapides.' },
  { id: 'scheduler', label: 'Maintenance Auto', action: null, description: 'Trois routines automatiques simples a activer.' },
  { id: 'analysis', label: 'Analyse Dossier', action: null, description: 'Analyse des fichiers lourds et catalogue rapide de recherche.' },
  { id: 'windows', label: 'Parametres Windows', action: null, description: 'Raccourcis clairs vers les pages Windows utiles.' },
  { id: 'disk', label: 'Sante des Disques', action: null, description: 'Lecture SMART rapide des disques SSD/HDD.' },
  { id: 'dashboard', label: 'Dashboard', action: null, description: 'Vue globale du systeme et score de confort.' },
  { id: 'network', label: 'Reseau & Vitesse', action: null, description: 'DNS, etat connexion et actions reseau simples.' },
  { id: 'speedtest', label: 'Vitesse Internet', action: null, description: 'Test ping + telechargement en conditions reelles.' },
  { id: 'personalization', label: 'Personnalisation', action: null, description: 'Themes, curseurs et options visuelles.' },
  { id: 'about', label: 'A propos', action: null, description: 'Informations sur le projet et son developpement.' },
];

const MENU_CATEGORIES = [
  {
    id: 'maintenance',
    label: 'Maintenance',
    defaultOpen: true,
    items: ['cleanup', 'registry', 'browser', 'duplicates', 'ramboost'],
  },
  {
    id: 'performance',
    label: 'Performance',
    defaultOpen: false,
    items: ['boost', 'gaming', 'benchmark', 'processes'],
  },
  {
    id: 'security-software',
    label: 'Securite & Logiciels',
    defaultOpen: true,
    items: ['security', 'privacy', 'uninstaller'],
  },
  {
    id: 'system',
    label: 'Systeme',
    defaultOpen: false,
    items: ['tools', 'quicktools', 'repair', 'battery', 'scheduler', 'analysis', 'windows', 'disk'],
  },
  {
    id: 'extras',
    label: 'Extras',
    defaultOpen: false,
    items: ['dashboard', 'network', 'speedtest', 'personalization', 'about'],
  },
];

const QUICK_ACTIONS_V3 = [
  { label: 'Nettoyer les fichiers temporaires', action: 'cleanup' },
  { label: 'Optimiser le demarrage', action: 'boost' },
  { label: 'Nettoyer le registre', action: 'registry' },
];

function loadStoredPreferences() {
  if (typeof window === 'undefined') {
    return defaultPreferences;
  }

  try {
    const rawValue = window.localStorage.getItem('atlas-cleaner-preferences');
    if (!rawValue) {
      return defaultPreferences;
    }

    const parsedPreferences = JSON.parse(rawValue) || {};
    const migratedPreferences = {
      ...defaultPreferences,
      ...parsedPreferences,
    };

    // Migration v2: on repasse le mode performance a off par defaut pour rendre
    // visibles les themes/curseurs apres la refonte visuelle.
    if (!parsedPreferences.preferencesVersion || parsedPreferences.preferencesVersion < 2) {
      migratedPreferences.performanceMode = false;
      migratedPreferences.preferencesVersion = 2;
    }

    return migratedPreferences;
  } catch (error) {
    return {
      ...defaultPreferences,
      preferencesVersion: 2,
    };
  }
}

function formatSpeed(speed) {
  if (!speed && speed !== 0) {
    return 'N/A';
  }

  return typeof speed === 'number' ? `${speed} GHz` : speed;
}

function formatDateTime(value) {
  if (!value) {
    return 'N/A';
  }

  try {
    return new Date(value).toLocaleString('fr-FR');
  } catch (error) {
    return value;
  }
}

function formatBytes(value) {
  if (!value && value !== 0) {
    return 'N/A';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = Number(value);
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size.toFixed(unitIndex === 0 ? 0 : 2)} ${units[unitIndex]}`;
}

function getGpuSourceLabel(systemInfo) {
  if (systemInfo.gpu?.source === 'gpu-driver') {
    return 'GPU via pilote graphique';
  }

  if (systemInfo.gpu?.source === 'standard') {
    return 'Capteurs standards Windows';
  }

  return systemInfo.fans?.source || 'Source non precisee';
}

function getImportanceBadgeClass(level) {
  if (level === 'critique') {
    return 'border-red-500/35 bg-red-500/10 text-red-200';
  }

  if (level === 'important') {
    return 'border-amber-500/35 bg-amber-500/10 text-amber-200';
  }

  if (level === 'faible') {
    return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200';
  }

  return 'border-electric-blue/35 bg-electric-blue/10 text-electric-blue';
}

function getImportanceLabel(level) {
  if (level === 'critique') {
    return 'Critique';
  }

  if (level === 'important') {
    return 'Important';
  }

  if (level === 'faible') {
    return 'Faible';
  }

  return 'Normal';
}

function buildHealthAssessment(systemInfo, totalAlerts) {
  const cpu = Number(systemInfo.cpu?.load || 0);
  const ram = Number(systemInfo.memory?.percentage || 0);
  const disk = Number(systemInfo.disk?.percentage || 0);
  const cpuTemp = Number(systemInfo.temperatures?.cpu || 0);
  const factors = [];
  let penalty = 0;

  if (cpu >= 85) {
    penalty += 18;
    factors.push({ title: 'CPU tres charge', impact: 18, detail: 'Le processeur est fortement sollicite en ce moment.' });
  } else if (cpu >= 65) {
    penalty += 9;
    factors.push({ title: 'CPU modere', impact: 9, detail: 'Le processeur travaille deja pas mal.' });
  } else if (cpu >= 45) {
    penalty += 3;
    factors.push({ title: 'CPU actif', impact: 3, detail: 'Le processeur est actif mais pas forcement inquietant.' });
  }

  if (ram >= 90) {
    penalty += 16;
    factors.push({ title: 'RAM presque pleine', impact: 16, detail: 'La memoire vive est proche de la saturation.' });
  } else if (ram >= 75) {
    penalty += 8;
    factors.push({ title: 'RAM chargee', impact: 8, detail: 'Plusieurs applications utilisent deja une bonne partie de la RAM.' });
  } else if (ram >= 60) {
    penalty += 3;
    factors.push({ title: 'RAM moyenne', impact: 3, detail: 'La RAM reste confortable mais commence a se remplir.' });
  }

  if (disk >= 95) {
    penalty += 18;
    factors.push({ title: 'Disque presque plein', impact: 18, detail: "Le disque systeme manque d'espace libre." });
  } else if (disk >= 85) {
    penalty += 10;
    factors.push({ title: 'Disque charge', impact: 10, detail: "Le stockage systeme commence a etre serre." });
  } else if (disk >= 75) {
    penalty += 4;
    factors.push({ title: 'Disque correct', impact: 4, detail: "Le disque reste utilisable, mais l'espace libre baisse." });
  }

  if (cpuTemp >= 95) {
    penalty += 18;
    factors.push({ title: 'Temperature critique', impact: 18, detail: 'Le CPU chauffe fortement. Cette valeur peut varier selon le capteur utilise.' });
  } else if (cpuTemp >= 85) {
    penalty += 10;
    factors.push({ title: 'Temperature elevee', impact: 10, detail: 'Le CPU est chaud mais pas forcement en danger immediat.' });
  } else if (cpuTemp >= 75) {
    penalty += 5;
    factors.push({ title: 'Temperature surveillee', impact: 5, detail: 'Le CPU est deja chaud. Un autre logiciel peut afficher une valeur differente selon le capteur lu.' });
  }

  if (totalAlerts >= 3) {
    penalty += 12;
    factors.push({ title: 'Plusieurs alertes', impact: 12, detail: "Plusieurs points du systeme meritent un coup d'oeil." });
  } else if (totalAlerts > 0) {
    penalty += 6;
    factors.push({ title: 'Quelques alertes', impact: 6, detail: "Il y a au moins un point a verifier, mais ce n'est pas une panne automatique." });
  }

  const score = Math.max(35, Math.min(100, Math.round(100 - penalty)));

  return {
    score: score,
    factors: factors,
    summary:
      factors.length === 0
        ? 'Le systeme parait confortable sur les capteurs actuellement visibles.'
        : "Le score est un indicateur de confort global, pas un diagnostic de panne.",
  };
}

function PremiumDropdown(props) {
  const {
    mode,
    value,
    onChange,
    options,
    categoryOrder,
    performanceMode,
  } = props;
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const dropdownRef = useRef(null);
  const groupedOptions = groupByCategory(options, categoryOrder);
  const orderedCategories = useMemo(() => {
    const categories = Array.isArray(categoryOrder) ? [...categoryOrder] : [];
    Object.keys(groupedOptions).forEach((category) => {
      if (!categories.includes(category)) {
        categories.push(category);
      }
    });
    return categories;
  }, [categoryOrder, groupedOptions]);
  const currentOption = options.find(function findOption(option) {
    return option.id === value;
  }) || options[0];

  useEffect(function closeOnOutsideClick() {
    const handleOutsideClick = function handleOutsideClick(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return function cleanupOutsideClick() {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  const normalizedQuery = String(query || '').trim().toLowerCase();

  return (
    <div className="theme-dropdown-container" ref={dropdownRef}>
      <button
        className="theme-dropdown-trigger btn-atlas"
        onClick={() => setIsOpen(!isOpen)}
      >
        {mode === 'theme' ? (
          <span
            className="theme-preview-mini"
            style={{ background: currentOption.accent || '#8b5cf6' }}
          />
        ) : (
          <span
            className="theme-preview-mini cursor-preview-mini"
            style={{ color: currentOption.accent || '#e2e8f0' }}
          >
            {currentOption.symbol || '•'}
          </span>
        )}
        <span className="dropdown-trigger-label">
          {currentOption.label}
        </span>
        <svg
          className={`dropdown-arrow ${isOpen ? 'open' : ''}`}
          width="12"
          height="12"
          viewBox="0 0 12 12"
        >
          <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="2" fill="none" />
        </svg>
      </button>

      {isOpen && (
        <div className="theme-dropdown-menu">
          <div className="dropdown-search-wrap">
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={mode === 'theme' ? 'Rechercher un theme...' : 'Rechercher un curseur...'}
              className="dropdown-search"
            />
          </div>
          {orderedCategories.map(function renderCategory(category) {
            const categoryItems = (groupedOptions[category] || []).filter(function filterCategoryOption(option) {
              if (!normalizedQuery) {
                return true;
              }

              return (
                option.label.toLowerCase().includes(normalizedQuery) ||
                option.id.toLowerCase().includes(normalizedQuery) ||
                option.description.toLowerCase().includes(normalizedQuery)
              );
            });

            if (categoryItems.length === 0) {
              return null;
            }

            return (
              <div key={category} className="dropdown-category">
                <div className="category-header">{category}</div>
                {categoryItems.map(function renderCategoryItem(option) {
                  return (
                    <div
                      key={option.id}
                      className={`dropdown-item ${value === option.id ? 'active' : ''}`}
                      onClick={() => {
                        onChange(option.id);
                        setIsOpen(false);
                      }}
                    >
                      {mode === 'theme' ? (
                        <div
                          className="item-preview"
                          style={{ background: option.accent || '#8b5cf6' }}
                        />
                      ) : (
                        <div
                          className="item-preview cursor-item-preview"
                          style={{ color: option.accent || '#e2e8f0' }}
                        >
                          {option.symbol || '•'}
                        </div>
                      )}
                      <div className="item-info">
                        <span className="item-name">{option.label}</span>
                        <span className="item-description">{option.description}</span>
                        {performanceMode && mode === 'theme' && (
                          <span className="item-warning">Mode performance: effets lourds reduits</span>
                        )}
                      </div>
                      {value === option.id && <span className="item-check">✓</span>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SidebarCategoryMenu(props) {
  const { categories, itemsById, activeMenu, onSelect } = props;
  const [openCategories, setOpenCategories] = useState(() => {
    const initial = {};
    categories.forEach((category) => {
      initial[category.id] = !!category.defaultOpen;
    });
    return initial;
  });

  const toggleCategory = (categoryId) => {
    setOpenCategories((previous) => ({
      ...previous,
      [categoryId]: !previous[categoryId],
    }));
  };

  return (
    <div className="space-y-2 py-2">
      {categories.map((category) => (
        <div key={category.id}>
          <button
            onClick={() => toggleCategory(category.id)}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[11px] font-bold uppercase tracking-[0.15em] text-slate-500"
          >
            <span>{category.label}</span>
            <span className={`text-[10px] transition-transform ${openCategories[category.id] ? 'rotate-90' : ''}`}>
              ▶
            </span>
          </button>

          {openCategories[category.id] && (
            <div className="space-y-1 pb-2">
              {category.items.map((itemId) => {
                const item = itemsById[itemId];
                if (!item) {
                  return null;
                }
                const isActive = activeMenu === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelect(item.id)}
                    className={`w-full rounded-lg px-4 py-2 text-left text-sm transition-all ${
                      isActive
                        ? 'border-l-2 border-electric-blue bg-electric-blue/15 font-semibold text-white'
                        : 'border-l-2 border-transparent text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function ThemeBackgroundAnimation(props) {
  const { themeId, animationsActive, lightweight } = props;

  if (!animationsActive || lightweight) {
    return (
      <div
        className={`bg-animation bg-theme-${themeId} is-lightweight`}
        style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}
      >
        <div className="atlas-bg-core-glow" />
        <div className="atlas-bg-theme-layer" />
      </div>
    );
  }

  const animationConfig = getThemeAnimation(themeId);
  const plasma = animationConfig.plasma || {};

  return (
    <div
      className={`bg-animation bg-theme-${themeId}`}
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0, opacity: animationConfig.opacity ?? 0.2 }}
    >
      <PlasmaWave
        key="plasma-bg"
        colors={plasma.colors || ['#8b5cf6', '#06b6d4']}
        speed1={plasma.speed1 ?? 0.05}
        speed2={plasma.speed2 ?? 0.05}
        dir2={plasma.dir2 ?? 1}
        focalLength={plasma.focalLength ?? 0.8}
        bend1={plasma.bend1 ?? 1}
        bend2={plasma.bend2 ?? 0.5}
        rotationDeg={plasma.rotationDeg ?? 0}
        xOffset={plasma.xOffset ?? 0}
        yOffset={plasma.yOffset ?? 0}
      />
    </div>
  );
}

const StableBackground = memo(
  function StableBackground(props) {
    const { themeId, active, lite, visible } = props;
    if (!visible) {
      return null;
    }
    return (
      <ThemeBackgroundAnimation
        themeId={themeId}
        animationsActive={active}
        lightweight={lite}
      />
    );
  },
  function areEqual(previous, next) {
    return (
      previous.themeId === next.themeId &&
      previous.active === next.active &&
      previous.lite === next.lite &&
      previous.visible === next.visible
    );
  },
);

function usePerformanceModeDetection() {
  const detectLowEnd = () => {
    if (typeof window === 'undefined') {
      return true;
    }

    const memory = typeof navigator.deviceMemory === 'number'
      ? Number(navigator.deviceMemory)
      : null;
    const cores = typeof navigator.hardwareConcurrency === 'number'
      ? Number(navigator.hardwareConcurrency)
      : null;
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      return true;
    }
    if (memory !== null && cores !== null) {
      return memory <= 4 && cores <= 4;
    }
    return false;
  };

  const [isLowEndDevice, setIsLowEndDevice] = useState(detectLowEnd);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    setIsLowEndDevice(detectLowEnd());
  }, []);

  return isLowEndDevice;
}

const Dashboard = () => {
  const [cpuLoad, setCpuLoad] = useState(0);
  const [ramUsage, setRamUsage] = useState(0);
  const [diskUsage, setDiskUsage] = useState(0);
  const [activeMenu, setActiveMenu] = useState('cleanup');
  const [cleaningStatus, setCleaningStatus] = useState({
    action: '',
    status: 'idle',
    progress: 0,
    message: '',
  });
  const [systemInfo, setSystemInfo] = useState(defaultSystemInfo);
  const [cleanDetails, setCleanDetails] = useState(null);
  const [isElectron, setIsElectron] = useState(false);
  const [systemError, setSystemError] = useState('');
  const [securityStatus, setSecurityStatus] = useState(null);
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securityError, setSecurityError] = useState('');
  const [securityTab, setSecurityTab] = useState('audit');
  const [threats, setThreats] = useState([]);
  const [threatsLoading, setThreatsLoading] = useState(false);
  const [threatFixingId, setThreatFixingId] = useState('');
  const [threatMessage, setThreatMessage] = useState('');
  const [availableDrives, setAvailableDrives] = useState([]);
  const [selectedDrive, setSelectedDrive] = useState('');
  const [shortcutCleaning, setShortcutCleaning] = useState(false);
  const [shortcutResult, setShortcutResult] = useState(null);
  const [shortcutMessage, setShortcutMessage] = useState('');
  const [toolsData, setToolsData] = useState(defaultToolsData);
  const [toolsLoading, setToolsLoading] = useState(false);
  const [toolMessage, setToolMessage] = useState('');
  const [boostData, setBoostData] = useState(defaultBoostData);
  const [boostLoading, setBoostLoading] = useState(false);
  const [boostMessage, setBoostMessage] = useState('');
  const [actionInFlight, setActionInFlight] = useState('');
  const [folderAnalysis, setFolderAnalysis] = useState(defaultFolderAnalysis);
  const [folderLoading, setFolderLoading] = useState(false);
  const [folderMessage, setFolderMessage] = useState('');
  const [sortField, setSortField] = useState('size');
  const [sortDir, setSortDir] = useState('desc');
  const [fastCatalog, setFastCatalog] = useState(defaultFastCatalog);
  const [fastCatalogQuery, setFastCatalogQuery] = useState('');
  const [fastCatalogLoading, setFastCatalogLoading] = useState(false);
  const [fastCatalogMessage, setFastCatalogMessage] = useState('');
  const [windowsSettings, setWindowsSettings] = useState([]);
  const [windowsMessage, setWindowsMessage] = useState('');
  const [preferences, setPreferences] = useState(loadStoredPreferences);
  const appliedThemeVarsRef = useRef([]);
  const lowEndDevice = usePerformanceModeDetection();

  const activeMenuItem = MENU_ITEMS_V3.find((item) => item.id === activeMenu) || MENU_ITEMS_V3[0];
  const menuItemsById = MENU_ITEMS_V3.reduce((accumulator, item) => {
    accumulator[item.id] = item;
    return accumulator;
  }, {});
  const canRunActiveAction = isElectron && !!activeMenuItem.action;
  const totalAlerts = (systemInfo.insights?.alertCount || 0) + (securityStatus?.alerts?.length || 0);
  const selectedTheme = getThemeOption(preferences.theme);
  const centerSpanClass = preferences.showInsightsPanel ? 'lg:col-span-6' : 'lg:col-span-9';
  const pagePaddingClass = preferences.compactMode ? 'p-4' : 'p-6';
  const gridGapClass = preferences.compactMode ? 'gap-6' : 'gap-8';
  const lowEndHardware =
    lowEndDevice ||
    (
      (systemInfo.memory?.total || 0) > 0 &&
      (systemInfo.cpu?.cores || 0) > 0 &&
      (systemInfo.memory?.total || 0) <= 4.5 &&
      (systemInfo.cpu?.cores || 0) <= 4
    );
  const forcePerformanceMode = preferences.performanceMode;
  const heavyEffectsDisabled = forcePerformanceMode || lowEndHardware;
  const backgroundEffectsEnabled = preferences.showBackgroundEffects;
  const animationsActive = preferences.animationsEnabled && !heavyEffectsDisabled;
  const buttonGlowEnabled = preferences.buttonGlow && !heavyEffectsDisabled;
  const ambientGridEnabled =
    preferences.showAmbientGrid &&
    !heavyEffectsDisabled &&
    activeMenu === 'personalization';
  const buttonTransitionClass = animationsActive
    ? 'transition-all hover:scale-105 active:scale-95'
    : '';
  const orbPulseClass = animationsActive ? 'animate-pulse-slow' : '';
  const themeBackgroundProps = useMemo(
    () => ({
      themeId: selectedTheme.id,
      active: preferences.showBackgroundEffects !== false && preferences.animationsEnabled,
      visible: preferences.showBackgroundEffects !== false,
      lightweight: heavyEffectsDisabled,
    }),
    [heavyEffectsDisabled, preferences.animationsEnabled, preferences.showBackgroundEffects, selectedTheme.id],
  );
  const sortedFolderEntries = useMemo(() => {
    const entries = Array.isArray(folderAnalysis.entries) ? [...folderAnalysis.entries] : [];
    if (entries.length === 0) {
      return [];
    }
    return entries.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'date') {
        comparison =
          new Date(b.modifiedAt || 0).getTime() - new Date(a.modifiedAt || 0).getTime();
      } else if (sortField === 'name') {
        comparison = String(a.name || '').localeCompare(String(b.name || ''), 'fr', {
          sensitivity: 'base',
        });
      } else if (sortField === 'type') {
        const extA = String(a.extension || a.ext || '').toLowerCase();
        const extB = String(b.extension || b.ext || '').toLowerCase();
        comparison = extA.localeCompare(extB, 'fr', { sensitivity: 'base' });
      } else {
        comparison = Number(b.size || 0) - Number(a.size || 0);
      }
      return sortDir === 'asc' ? -comparison : comparison;
    });
  }, [folderAnalysis.entries, sortDir, sortField]);
  const healthAssessment = buildHealthAssessment(systemInfo, totalAlerts);
  const loaderWorking =
    !!actionInFlight ||
    cleaningStatus.status === 'starting' ||
    cleaningStatus.status === 'running';
  const loaderProgress = Number(cleaningStatus.progress || 0);
  const loaderProgressLabel = String(cleaningStatus.message || '');

  useEffect(() => {
    const hasElectronBridge = !!window.electronAPI;
    setIsElectron(hasElectronBridge);

    if (!hasElectronBridge) {
      console.warn("Electron API non disponible - certaines fonctionnalités seront limitées");
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('atlas-cleaner-preferences', JSON.stringify(preferences));
    } catch (error) {
      console.warn('Impossible de sauvegarder les préférences locales.', error);
    }
  }, [preferences]);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    const root = document.documentElement;
    root.setAttribute('data-atlas-theme', preferences.theme || 'midnight');
    root.setAttribute('data-theme-animation', selectedTheme.id);

    const previousVars = Array.isArray(appliedThemeVarsRef.current)
      ? appliedThemeVarsRef.current
      : [];
    previousVars.forEach((cssVarName) => {
      root.style.removeProperty(cssVarName);
    });

    const nextVars = selectedTheme?.vars && typeof selectedTheme.vars === 'object'
      ? Object.entries(selectedTheme.vars)
      : [];

    nextVars.forEach(([cssVarName, cssVarValue]) => {
      root.style.setProperty(String(cssVarName), String(cssVarValue));
    });

    appliedThemeVarsRef.current = nextVars.map(([cssVarName]) => String(cssVarName));

    if (selectedTheme?.glow) {
      root.style.setProperty('--atlas-glow-rgb', String(selectedTheme.glow));
    } else {
      root.style.removeProperty('--atlas-glow-rgb');
    }
  }, [preferences.theme, selectedTheme.glow, selectedTheme.id, selectedTheme.vars]);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    const LIGHT_THEMES = ['light', 'sand', 'pearl', 'marble', 'cloud'];
    const root = document.documentElement;
    if (LIGHT_THEMES.includes(preferences.theme)) {
      root.classList.add('atlas-theme-light-bg');
    } else {
      root.classList.remove('atlas-theme-light-bg');
    }
  }, [preferences.theme]);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    const root = document.documentElement;
    root.classList.toggle('atlas-lite-mode', heavyEffectsDisabled);
    root.setAttribute('data-performance-mode', heavyEffectsDisabled ? 'lite' : 'full');
  }, [heavyEffectsDisabled]);

  useEffect(() => {
    if (typeof window === 'undefined' || !lowEndHardware) {
      return;
    }

    const guardKey = 'atlas-auto-low-end-profile-v2';
    if (window.localStorage.getItem(guardKey) === '1') {
      return;
    }

    setPreferences((previous) => ({
      ...previous,
      performanceMode: true,
      animationsEnabled: false,
      showBackgroundEffects: false,
      showAmbientGrid: false,
      buttonGlow: false,
    }));
    window.localStorage.setItem(guardKey, '1');
  }, [lowEndHardware]);

  useEffect(() => {
    if (typeof window === 'undefined' || lowEndHardware) {
      return;
    }

    if (window.localStorage.getItem('atlas-auto-low-end-profile-v1') !== '1') {
      return;
    }

    setPreferences((previous) => ({
      ...previous,
      performanceMode: false,
      animationsEnabled: true,
      showBackgroundEffects: true,
      buttonGlow: true,
    }));
    window.localStorage.removeItem('atlas-auto-low-end-profile-v1');
  }, [lowEndHardware]);

  useEffect(() => {
    if (!window.electronAPI) {
      return undefined;
    }

    const unsubscribe = window.electronAPI.onSystemInfo((data) => {
      if (data.error) {
        console.error('Erreur système:', data.error);
        setSystemError(data.error);
        return;
      }

      setSystemError('');
      setSystemInfo((previous) => ({ ...previous, ...data }));

      if (data.cpu && typeof data.cpu.load === 'number') {
        setCpuLoad(data.cpu.load);
      }

      if (data.memory && data.memory.total > 0) {
        setRamUsage(data.memory.percentage || 0);
      }

      if (data.disk && data.disk.total > 0) {
        setDiskUsage(data.disk.percentage || 0);
      }
    });

    window.electronAPI.getSystemInfo();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  useEffect(() => {
    if (!window.electronAPI) {
      return undefined;
    }

    const unsubscribeStartClean = window.electronAPI.onStartCleanReply((data) => {
      setCleaningStatus((previous) => ({ ...previous, ...data }));

      if (data.status === 'started') {
        setCleanDetails(null);
      }

      if ((data.status === 'completed' || data.status === 'partial') && data.details) {
        setCleanDetails(data.details);

        if (data.action === 'system-boost') {
          setBoostData((previous) => ({
            ...previous,
            ...data.details,
          }));
          setBoostMessage(data.message || '');
        }
      }
    });

    const unsubscribeProgress = window.electronAPI.onProgressUpdate((data) => {
      setCleaningStatus((previous) => ({
        ...previous,
        progress: data.progress,
        message: data.message || previous.message,
      }));
    });

    return () => {
      if (unsubscribeStartClean) {
        unsubscribeStartClean();
      }

      if (unsubscribeProgress) {
        unsubscribeProgress();
      }
    };
  }, []);

  useEffect(() => {
    if (!String(actionInFlight || '').startsWith('clean:')) {
      return;
    }
    if (
      cleaningStatus.status === 'completed' ||
      cleaningStatus.status === 'partial' ||
      cleaningStatus.status === 'error'
    ) {
      setActionInFlight('');
    }
  }, [actionInFlight, cleaningStatus.status]);

  useEffect(() => {
    if (!isElectron || activeMenu !== 'security') {
      return;
    }

    let cancelled = false;

    const runSecurityAudit = async () => {
      setSecurityLoading(true);
      setSecurityError('');

      try {
        const result = await window.electronAPI.getSecurityStatus();
        if (!cancelled) {
          setSecurityStatus(result);
        }
      } catch (error) {
        if (!cancelled) {
          setSecurityError(error.message || 'Audit de sécurité impossible.');
        }
      } finally {
        if (!cancelled) {
          setSecurityLoading(false);
        }
      }
    };

    if (!securityStatus) {
      runSecurityAudit();
    }

    return () => {
      cancelled = true;
    };
  }, [activeMenu, isElectron, securityStatus]);

  useEffect(() => {
    if (!isElectron || activeMenu !== 'security' || !window.electronAPI?.getDrives) {
      return;
    }

    let cancelled = false;

    const loadDrives = async () => {
      try {
        const drives = await window.electronAPI.getDrives();
        if (!cancelled) {
          const nextDrives = Array.isArray(drives) ? drives : [];
          setAvailableDrives(nextDrives);
          if (!selectedDrive && nextDrives.length > 0) {
            setSelectedDrive(String(nextDrives[0].letter || ''));
          }
        }
      } catch (error) {
        if (!cancelled) {
          setShortcutMessage(error.message || 'Impossible de lire les lecteurs.');
        }
      }
    };

    loadDrives();

    return () => {
      cancelled = true;
    };
  }, [activeMenu, isElectron, selectedDrive]);

  useEffect(() => {
    if (
      !isElectron ||
      activeMenu !== 'security' ||
      securityTab !== 'threats' ||
      threatsLoading ||
      threats.length > 0
    ) {
      return;
    }
    scanSecurityThreats();
  }, [activeMenu, isElectron, securityTab, threats.length, threatsLoading]);

  useEffect(() => {
    if (!isElectron || activeMenu !== 'tools') {
      return;
    }

    let cancelled = false;

    const loadToolsData = async () => {
      setToolsLoading(true);

      try {
        const result = await window.electronAPI.getStartupEntries();
        if (!cancelled) {
          setToolsData(result);
        }
      } catch (error) {
        if (!cancelled) {
          setToolMessage(error.message || 'Impossible de charger les outils.');
        }
      } finally {
        if (!cancelled) {
          setToolsLoading(false);
        }
      }
    };

    if (!toolsData.summary) {
      loadToolsData();
    }

    return () => {
      cancelled = true;
    };
  }, [activeMenu, isElectron, toolsData.summary]);

  useEffect(() => {
    if (!isElectron || activeMenu !== 'boost') {
      return;
    }

    let cancelled = false;

    const loadBoostData = async () => {
      setBoostLoading(true);

      try {
        const result = await window.electronAPI.getBoostPreview();
        if (!cancelled) {
          setBoostData(result);
        }
      } catch (error) {
        if (!cancelled) {
          setBoostMessage(error.message || 'Impossible de charger le diagnostic boost.');
        }
      } finally {
        if (!cancelled) {
          setBoostLoading(false);
        }
      }
    };

    if (!boostData.memory) {
      loadBoostData();
    }

    return () => {
      cancelled = true;
    };
  }, [activeMenu, boostData.memory, isElectron]);

  useEffect(() => {
    if (!isElectron || activeMenu !== 'windows' || windowsSettings.length > 0) {
      return;
    }

    let cancelled = false;

    const loadWindowsSettings = async () => {
      try {
        const result = await window.electronAPI.getWindowsSettings();
        if (!cancelled) {
          setWindowsSettings(result);
        }
      } catch (error) {
        if (!cancelled) {
          setWindowsMessage(error.message || 'Impossible de charger les reglages Windows.');
        }
      }
    };

    loadWindowsSettings();

    return () => {
      cancelled = true;
    };
  }, [activeMenu, isElectron, windowsSettings.length]);

  useEffect(() => {
    if (!isElectron || activeMenu !== 'analysis' || !window.electronAPI) {
      return;
    }

    if (fastCatalog.results.length > 0 || fastCatalogLoading) {
      return;
    }

    let cancelled = false;

    const preloadFastCatalog = async () => {
      setFastCatalogLoading(true);
      try {
        const result = await window.electronAPI.searchFastFileCatalog({
          path: fastCatalog.rootPath || 'C:\\',
          query: '',
          limit: 120,
        });

        if (!cancelled) {
          setFastCatalog(result);
          setFastCatalogMessage(
            `Catalogue rapide pret (${result.totalFiles || 0} fichiers indexes).`,
          );
        }
      } catch (error) {
        if (!cancelled) {
          setFastCatalogMessage(error.message || 'Impossible de preparer le catalogue rapide.');
        }
      } finally {
        if (!cancelled) {
          setFastCatalogLoading(false);
        }
      }
    };

    preloadFastCatalog();

    return () => {
      cancelled = true;
    };
  }, [activeMenu, isElectron, fastCatalog.rootPath, fastCatalog.results.length, fastCatalogLoading]);

  const statsData = [
    { label: 'CPU', value: cpuLoad, unit: '%' },
    { label: 'RAM', value: ramUsage, unit: '%' },
    { label: 'DISK', value: diskUsage, unit: '%' },
  ];

  const refreshSecurityStatus = async () => {
    if (!window.electronAPI) {
      return;
    }

    setSecurityLoading(true);
    setSecurityError('');

    try {
      const result = await window.electronAPI.getSecurityStatus();
      setSecurityStatus(result);
    } catch (error) {
      setSecurityError(error.message || 'Audit de sécurité impossible.');
    } finally {
      setSecurityLoading(false);
    }
  };

  const scanSecurityThreats = async () => {
    if (!window.electronAPI?.scanThreats) {
      return;
    }

    setThreatsLoading(true);
    setThreatMessage('');
    try {
      const result = await window.electronAPI.scanThreats();
      setThreats(Array.isArray(result) ? result : []);
      const detectedCount = Array.isArray(result)
        ? result.filter((item) => !!item.detected).length
        : 0;
      setThreatMessage(
        detectedCount > 0
          ? `${detectedCount} menace(s) detectee(s).`
          : 'Aucune menace active detectee.',
      );
    } catch (error) {
      setThreatMessage(error.message || 'Analyse des menaces impossible.');
    } finally {
      setThreatsLoading(false);
    }
  };

  const handleThreatFix = async (threat) => {
    if (!window.electronAPI?.applyThreatFix || !threat?.id || !threat?.hasFix) {
      return;
    }

    setThreatFixingId(threat.id);
    try {
      const result = await window.electronAPI.applyThreatFix(threat.id);
      setThreatMessage(
        result?.success
          ? result.message || 'Correctif applique.'
          : result?.error || 'Correctif impossible.',
      );
      await scanSecurityThreats();
    } catch (error) {
      setThreatMessage(error.message || 'Correctif impossible.');
    } finally {
      setThreatFixingId('');
    }
  };

  const handleShortcutVirusCleanup = async () => {
    if (!window.electronAPI?.removeShortcutVirus || !selectedDrive) {
      return;
    }

    setShortcutCleaning(true);
    setShortcutResult(null);
    setShortcutMessage('');
    try {
      const result = await window.electronAPI.removeShortcutVirus(selectedDrive);
      setShortcutResult(result);
      if (!result?.success) {
        setShortcutMessage(result?.error || 'Nettoyage impossible.');
      } else {
        setShortcutMessage(`Nettoyage termine sur ${result.drive || selectedDrive}.`);
      }
    } catch (error) {
      setShortcutMessage(error.message || 'Nettoyage impossible.');
    } finally {
      setShortcutCleaning(false);
    }
  };

  const handleSortChange = (fieldId) => {
    if (sortField === fieldId) {
      setSortDir((previous) => (previous === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortField(fieldId);
    setSortDir('desc');
  };

  const refreshToolsData = async () => {
    if (!window.electronAPI) {
      return;
    }

    setToolsLoading(true);
    setToolMessage('');

    try {
      const result = await window.electronAPI.getStartupEntries();
      setToolsData(result);
    } catch (error) {
      setToolMessage(error.message || 'Impossible de charger les outils.');
    } finally {
      setToolsLoading(false);
    }
  };

  const refreshBoostData = async () => {
    if (!window.electronAPI) {
      return;
    }

    setBoostLoading(true);
    setBoostMessage('');

    try {
      const result = await window.electronAPI.getBoostPreview();
      setBoostData(result);
    } catch (error) {
      setBoostMessage(error.message || 'Impossible de charger le diagnostic boost.');
    } finally {
      setBoostLoading(false);
    }
  };

  const handleOpenWindowsPage = async (pageId) => {
    if (!window.electronAPI) {
      return;
    }

    const result = await window.electronAPI.openWindowsSettingsPage(pageId);
    setWindowsMessage(result.message || '');
  };

  const handlePowerMode = async (modeId) => {
    if (!window.electronAPI) {
      return;
    }

    setActionInFlight(`power:${modeId}`);

    try {
      const result = await window.electronAPI.setPowerMode(modeId);
      setWindowsMessage(result.message || '');
      if (result.success) {
        await refreshBoostData();
      }
    } finally {
      setActionInFlight('');
    }
  };

  const handleChooseFolder = async () => {
    if (!window.electronAPI) {
      return;
    }

    const selected = await window.electronAPI.chooseFolderForAnalysis();
    if (!selected || selected.cancelled || !selected.path) {
      return;
    }

    setFolderLoading(true);
    setFolderMessage('');

    try {
      const isRootDrive = /^[a-z]:\\?$/i.test(selected.path.trim());
      setFastCatalog((previous) => ({
        ...previous,
        rootPath: selected.path,
      }));

      if (isRootDrive) {
        setFolderAnalysis({
          ...defaultFolderAnalysis,
          rootPath: selected.path,
          warnings: [
            {
              path: selected.path,
              message:
                "La racine complete du disque utilise le mode catalogue rapide pour rester fluide. Utilise un sous-dossier pour une analyse complete.",
            },
          ],
          source: 'atlas-fast-drive-mode',
          scannedAt: new Date().toISOString(),
        });
        setFastCatalogMessage('Construction du catalogue rapide en cours...');
        const fastResult = await window.electronAPI.searchFastFileCatalog({
          path: selected.path,
          query: '',
          limit: 120,
        });
        setFastCatalog(fastResult);
        setFastCatalogMessage(
          `Catalogue rapide pret (${fastResult.totalFiles || 0} fichiers indexes).`,
        );
      } else {
        const result = await window.electronAPI.analyzeFolder({
          path: selected.path,
          sortBy: sortField || 'size',
          descending: sortDir !== 'asc',
        });
        setFolderAnalysis(result);
      }
    } catch (error) {
      setFolderMessage(error.message || "Impossible d'analyser ce dossier.");
    } finally {
      setFolderLoading(false);
    }
  };

  const handleOpenSystemPath = async (pathKind) => {
    if (!window.electronAPI) {
      setToolMessage("Cette fonctionnalité nécessite l'application Electron.");
      return;
    }

    const result = await window.electronAPI.openSystemPath(pathKind);
    setToolMessage(
      result.success
        ? `Ouverture demandée : ${result.path}`
        : `Ouverture impossible : ${result.message}`,
    );
  };

  const handleRunFastCatalogSearch = async (customQuery) => {
    if (!window.electronAPI) {
      return;
    }

    const rootPath = folderAnalysis.rootPath || fastCatalog.rootPath || 'C:\\';
    const queryValue = typeof customQuery === 'string' ? customQuery : fastCatalogQuery;
    setFastCatalogLoading(true);

    try {
      const result = await window.electronAPI.searchFastFileCatalog({
        path: rootPath,
        query: queryValue,
        limit: 120,
      });
      setFastCatalog(result);
      setFastCatalogMessage(
        `Catalogue rapide: ${result.totalFiles || 0} fichiers indexes (${result.results?.length || 0} affiches).`,
      );
    } catch (error) {
      setFastCatalogMessage(error.message || 'Impossible de lire le catalogue rapide.');
    } finally {
      setFastCatalogLoading(false);
    }
  };

  const handleOpenFileLocation = async (targetPath) => {
    if (!window.electronAPI || !targetPath) {
      return;
    }

    const result = await window.electronAPI.openFileLocation(targetPath);
    if (result?.message) {
      setFolderMessage(result.message);
    }
  };

  const updatePreference = (key, value) => {
    setPreferences((previous) => {
      const nextPreferences = {
        ...previous,
        [key]: value,
      };

      const selectedAnimatedTheme = key === 'theme';
      if (selectedAnimatedTheme && nextPreferences.performanceMode) {
        nextPreferences.performanceMode = false;
      }

      return nextPreferences;
    });
  };

  const runThemeFlashTransition = () => {
    if (typeof document === 'undefined' || !document.body) {
      return;
    }

    const flashNode = document.createElement('div');
    flashNode.className = 'atlas-theme-flash';
    document.body.appendChild(flashNode);

    window.setTimeout(() => {
      flashNode.remove();
    }, 430);
  };

  const handleThemePreferenceChange = (themeId) => {
    if (themeId && themeId !== preferences.theme) {
      runThemeFlashTransition();
    }
    updatePreference('theme', themeId);
  };

  const resetPreferences = () => {
    setPreferences(defaultPreferences);
  };

  const handleTerminateProcess = async (processInfo) => {
    if (!window.electronAPI || !processInfo?.pid) {
      return;
    }

    if (
      processInfo.safetyLevel === 'warning' &&
      !window.confirm(
        `${processInfo.name} est marque comme important.\n\n${processInfo.cautionMessage || "Son arret peut perturber Windows ou fermer une fonction utile."}\n\nVoulez-vous continuer ?`,
      )
    ) {
      return;
    }

    setActionInFlight(`process:${processInfo.pid}`);

    try {
      const result = await window.electronAPI.terminateProcess({
        pid: processInfo.pid,
        confirmImportant: processInfo.safetyLevel === 'warning',
      });
      setBoostMessage(result.message || '');

      if (result.success) {
        await refreshBoostData();
        window.electronAPI.getSystemInfo();
      }
    } finally {
      setActionInFlight('');
    }
  };

  const handleDisableStartupEntry = async (entry, source) => {
    if (!window.electronAPI || !entry?.id) {
      return;
    }

    if (
      entry.safetyLevel === 'warning' &&
      !window.confirm(
        `${entry.name} semble important.\n\n${entry.cautionMessage || "Le retirer du demarrage peut desactiver une fonction utile."}\n\nVoulez-vous le retirer du demarrage ?`,
      )
    ) {
      return;
    }

    setActionInFlight(`startup:${entry.id}`);

    try {
      const result = await window.electronAPI.disableStartupEntry({
        id: entry.id,
        confirmImportant: entry.safetyLevel === 'warning',
      });

      if (source === 'tools') {
        setToolMessage(result.message || '');
        await refreshToolsData();
      } else {
        setBoostMessage(result.message || '');
        await refreshBoostData();
      }
    } finally {
      setActionInFlight('');
    }
  };

  const logAtlasAction = (type, label, details = null) => {
    try {
      const key = 'atlas-history';
      const rawValue = window.localStorage.getItem(key);
      const current = rawValue ? JSON.parse(rawValue) : [];
      const nextEntry = {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        type: type || 'feature',
        label: label || 'Action Atlas',
        details: details || null,
        timestamp: new Date().toISOString(),
      };
      const next = [nextEntry, ...(Array.isArray(current) ? current : [])].slice(0, 250);
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch (error) {
      // Ignore history persistence errors.
    }
  };

  const handleMenuSelect = (menuId) => {
    const item = menuItemsById[menuId] || activeMenuItem;
    setActiveMenu(item.id);
    logAtlasAction('feature:navigation', `Navigation: ${item.label}`);
  };

  const handleCleanAction = (actionId) => {
    const targetItem = menuItemsById[actionId];
    const actionLabel = targetItem?.action || targetItem?.label || String(actionId || '');
    const normalizedId = String(actionId || '').toLowerCase();
    setActionInFlight(`clean:${normalizedId || 'action'}`);

    if (targetItem) {
      setActiveMenu(targetItem.id);
    }

    setCleaningStatus({ action: actionLabel, status: 'starting', progress: 0, message: 'Initialisation...' });
    setCleanDetails(null);

    if (!window.electronAPI) {
      setCleaningStatus({
        action: actionLabel,
        status: 'error',
        progress: 0,
        message: "Cette action nécessite l'application Electron.",
      });
      setActionInFlight('');
      return;
    }

    const normalizedAction = String(actionLabel || '').toLowerCase();

    if (normalizedId === 'cleanup' || normalizedAction.includes('nettoyage')) {
      setCleaningStatus({
        action: actionLabel,
        status: 'starting',
        progress: 5,
        message: 'Initialisation du nettoyage...',
      });
      window.electronAPI.startQuickClean();
      logAtlasAction('quick-clean', 'Execution nettoyage rapide');
      return;
    }

    if (normalizedId === 'registry' || normalizedAction.includes('registre')) {
      setCleaningStatus({
        action: actionLabel,
        status: 'starting',
        progress: 5,
        message: 'Initialisation du nettoyage registre...',
      });
      window.electronAPI.startRegistryClean();
      logAtlasAction('registry-clean', 'Execution nettoyage registre');
      return;
    }

    if (normalizedId === 'boost' || normalizedAction.includes('boost')) {
      setCleaningStatus({
        action: actionLabel,
        status: 'starting',
        progress: 5,
        message: 'Initialisation du boost systeme...',
      });
      window.electronAPI.startSystemBoost();
      logAtlasAction('system-boost', 'Execution boost systeme');
      return;
    }

    setCleaningStatus({
      action: actionLabel,
      status: 'error',
      progress: 0,
      message: "Cette section ne declenche pas encore d'action.",
    });
    setActionInFlight('');
  };

  const getStatusColor = () => {
    if (cleaningStatus.status === 'completed') {
      return 'text-green-400';
    }

    if (cleaningStatus.status === 'partial') {
      return 'text-amber-300';
    }

    if (cleaningStatus.status === 'error') {
      return 'text-red-400';
    }

    return 'text-electric-blue';
  };

  const getTemperatureColor = (temp, max) => {
    const ratio = temp / max;

    if (ratio < 0.5) {
      return 'text-green-400';
    }

    if (ratio < 0.75) {
      return 'text-neon-cyan';
    }

    if (ratio < 0.9) {
      return 'text-orange-400';
    }

    return 'text-red-500';
  };

  const getSafetyBadgeClass = (level) => {
    if (level === 'protected') {
      return 'border-red-500/30 bg-red-500/10 text-red-200';
    }

    if (level === 'warning') {
      return 'border-amber-500/30 bg-amber-500/10 text-amber-200';
    }

    return 'border-green-500/30 bg-green-500/10 text-green-200';
  };

  const renderCleanDetails = () => {
    if (!cleanDetails) {
      return null;
    }

    const startupEntries = cleanDetails.startup?.entries || [];
    const startupSummary = cleanDetails.startup?.summary;
    const topProcesses = cleanDetails.processes || [];
    const recommendations = cleanDetails.recommendations || [];
    const registryEntries = cleanDetails.invalidEntries || [];
    const failureMessages = new Map(
      (cleanDetails.failures || []).map((failure) => [failure.name, failure.message]),
    );

    return (
      <div className="mt-4 p-4 bg-anthracite rounded-lg border border-dark-border space-y-3">
        <h4 className="text-xs font-bold text-electric-blue uppercase tracking-widest">Résultats</h4>

        {cleanDetails.warning && (
          <p className="text-sm text-amber-300">{cleanDetails.warning}</p>
        )}

        {cleanDetails.requiresAdmin && (
          <p className="text-sm text-orange-300">
            Certaines opérations ont échoué faute de droits administrateur.
          </p>
        )}

        {cleanDetails.filesDeleted !== undefined && (
          <p className="text-sm text-slate-300">
            Éléments supprimés :{' '}
            <span className="text-green-400">{cleanDetails.filesDeleted}</span>
          </p>
        )}

        {cleanDetails.spaceFreed !== undefined && (
          <p className="text-sm text-slate-300">
            Espace libéré : <span className="text-green-400">{cleanDetails.spaceFreed} KB</span>
          </p>
        )}

        {cleanDetails.keysScanned !== undefined && (
          <p className="text-sm text-slate-300">
            Clés analysées : <span className="text-electric-blue">{cleanDetails.keysScanned}</span>
          </p>
        )}

        {cleanDetails.keysInvalid !== undefined && (
          <p className="text-sm text-slate-300">
            Clés invalides : <span className="text-electric-blue">{cleanDetails.keysInvalid}</span>
          </p>
        )}

        {cleanDetails.keysFixed !== undefined && (
          <p className="text-sm text-slate-300">
            Clés corrigées : <span className="text-green-400">{cleanDetails.keysFixed}</span>
          </p>
        )}

        {cleanDetails.keysSkipped !== undefined && (
          <p className="text-sm text-slate-300">
            Entrées ignorées : <span className="text-slate-200">{cleanDetails.keysSkipped}</span>
          </p>
        )}

        {cleanDetails.boost?.summary && (
          <p className="text-sm text-slate-300">{cleanDetails.boost.summary}</p>
        )}

        {cleanDetails.memory && (
          <p className="text-sm text-slate-300">
            Mémoire utilisée :{' '}
            <span className="text-electric-blue">
              {cleanDetails.memory.usedGb} / {cleanDetails.memory.totalGb} GB ({cleanDetails.memory.percentage}%)
            </span>
          </p>
        )}

        {cleanDetails.powerPlan && (
          <div className="rounded-lg border border-dark-border/80 bg-black/20 px-3 py-3 text-sm text-slate-300">
            <p>
              Plan d'alimentation :{' '}
              <span className="text-electric-blue">
                {cleanDetails.powerPlan.after || cleanDetails.powerPlan.before || 'Inconnu'}
              </span>
            </p>
            {cleanDetails.powerPlan.before && cleanDetails.powerPlan.after && (
              <p className="mt-1 text-slate-400">Avant : {cleanDetails.powerPlan.before}</p>
            )}
          </div>
        )}

        {cleanDetails.backupFiles?.length > 0 && (
          <div className="rounded-lg border border-dark-border/80 bg-black/20 px-3 py-3 text-sm text-slate-300">
            <p>
              Sauvegardes registre créées :{' '}
              <span className="text-electric-blue">{cleanDetails.backupFiles.length}</span>
            </p>
            <p className="mt-1 text-slate-400 truncate" title={cleanDetails.backupDirectory}>
              {cleanDetails.backupDirectory}
            </p>
          </div>
        )}

        {startupSummary && (
          <div className="rounded-lg border border-dark-border/80 bg-black/20 px-3 py-3">
            <h5 className="text-xs font-bold uppercase tracking-widest text-slate-300">
              Démarrage Windows
            </h5>
            <div className="mt-2 grid grid-cols-1 gap-2 text-sm text-slate-300">
              <p>
                Entrées détectées :{' '}
                <span className="text-electric-blue">{startupSummary.totalEntries}</span>
              </p>
              <p>
                Registre : <span className="text-electric-blue">{startupSummary.registryEntries}</span>
              </p>
              <p>
                Dossiers démarrage :{' '}
                <span className="text-electric-blue">{startupSummary.folderEntries}</span>
              </p>
            </div>
          </div>
        )}

        {registryEntries.length > 0 && (
          <div className="space-y-2 pt-1">
            <h5 className="text-xs font-bold uppercase tracking-widest text-slate-300">
              Entrées registre ciblées
            </h5>
            {registryEntries.slice(0, 6).map((entry) => (
              <div
                key={`${entry.location}-${entry.name}`}
                className="rounded-lg border border-dark-border/80 bg-black/20 px-3 py-2 text-xs"
              >
                <p className="font-semibold text-slate-100">{entry.name}</p>
                <p className="mt-1 text-slate-400 break-all">{entry.location}</p>
                {entry.resolvedPath && (
                  <p className="mt-1 text-red-300 break-all">{entry.resolvedPath}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {startupEntries.length > 0 && (
          <div className="space-y-2 pt-1">
            <h5 className="text-xs font-bold uppercase tracking-widest text-slate-300">
              Applications au démarrage
            </h5>
            {startupEntries.slice(0, 6).map((entry) => (
              <div
                key={entry.id || `${entry.name}-${entry.command}`}
                className="flex items-start justify-between gap-4 rounded-lg border border-dark-border/80 bg-black/20 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-100">{entry.name}</p>
                  <p className="mt-1 text-slate-400">{entry.category} · {entry.source}</p>
                </div>
                <div className="text-right text-slate-400">
                  <p>{entry.scope}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {topProcesses.length > 0 && (
          <div className="space-y-2 pt-1">
            <h5 className="text-xs font-bold uppercase tracking-widest text-slate-300">
              Processus lourds
            </h5>
            {topProcesses.slice(0, 5).map((processInfo) => (
              <div
                key={`${processInfo.name}-${processInfo.pid}`}
                className="flex items-start justify-between gap-4 rounded-lg border border-dark-border/80 bg-black/20 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-100">{processInfo.name}</p>
                  <p className="mt-1 text-slate-400">PID {processInfo.pid}</p>
                </div>
                <div className="text-right">
                  <p className="text-electric-blue">{processInfo.memoryMb} MB</p>
                  <p className="text-slate-400">{processInfo.cpu}% CPU</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {recommendations.length > 0 && (
          <div className="rounded-lg border border-neon-cyan/25 bg-neon-cyan/10 p-3">
            <h5 className="text-xs font-bold uppercase tracking-widest text-neon-cyan">
              Recommandations
            </h5>
            <div className="mt-2 space-y-2 text-sm text-slate-100">
              {recommendations.map((recommendation) => (
                <p key={recommendation}>{recommendation}</p>
              ))}
            </div>
          </div>
        )}

        {cleanDetails.operations?.length > 0 && (
          <div className="space-y-2 pt-1">
            {cleanDetails.operations.map((operation) => (
              <div
                key={operation.name}
                className="flex items-start justify-between gap-4 rounded-lg border border-dark-border/80 bg-black/20 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-100">{operation.name}</p>
                  {failureMessages.get(operation.name) && (
                    <p className="mt-1 text-slate-400">{failureMessages.get(operation.name)}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className={operation.success ? 'text-green-400' : 'text-red-400'}>
                    {operation.success ? 'OK' : 'Echec'}
                  </p>
                  {operation.cleanedCount > 0 && (
                    <p className="text-slate-400">{operation.cleanedCount} element(s)</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {cleanDetails.failures?.length > 0 && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
            <h5 className="text-xs font-bold uppercase tracking-widest text-red-300">Echecs</h5>
            <div className="mt-2 space-y-2 text-sm text-red-100">
              {cleanDetails.failures.map((failure) => (
                <p key={`${failure.name}-${failure.message}`}>
                  <span className="font-semibold">{failure.name}</span> : {failure.message}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderOperationStatus = () => {
    const isRunning =
      String(actionInFlight || '').startsWith('clean:') ||
      cleaningStatus.status === 'starting' ||
      cleaningStatus.status === 'running' ||
      cleaningStatus.status === 'started';
    const hasFinalState =
      cleaningStatus.status === 'completed' ||
      cleaningStatus.status === 'partial' ||
      cleaningStatus.status === 'error';

    if (!isRunning && !hasFinalState) {
      return null;
    }

    const progressValue = Math.max(0, Math.min(100, Number(cleaningStatus.progress || 0)));
    const operationsCount = Array.isArray(cleanDetails?.operations)
      ? cleanDetails.operations.length
      : 0;
    const freedMb = Number(cleanDetails?.spaceFreed || 0) / 1024;

    return (
      <div className="mt-8 w-full max-w-2xl">
        {isRunning && (
          <>
            <div className={`mb-2 text-center text-sm font-medium ${getStatusColor()}`}>
              {cleaningStatus.message || 'Nettoyage en cours...'}
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-dark-border">
              <div
                className="h-2.5 rounded-full bg-gradient-to-r from-electric-blue to-neon-cyan transition-all duration-300"
                style={{ width: `${progressValue}%` }}
              />
            </div>
          </>
        )}

        {!isRunning && hasFinalState && (
          <div className="rounded-xl border border-dark-border bg-black/20 px-4 py-3 text-sm">
            <p className={getStatusColor()}>
              {cleaningStatus.message || `${cleaningStatus.action || 'Operation'} terminee.`}
            </p>
            {cleanDetails?.filesDeleted !== undefined && (
              <p className="mt-1 text-slate-300">
                Elements traites: <span className="text-green-400">{cleanDetails.filesDeleted}</span>
              </p>
            )}
            {Number.isFinite(freedMb) && freedMb > 0 && (
              <p className="mt-1 text-slate-300">
                Espace libere: <span className="text-electric-blue">{freedMb.toFixed(1)} MB</span>
              </p>
            )}
            {operationsCount > 0 && (
              <p className="mt-1 text-slate-400">
                {operationsCount} operation{operationsCount > 1 ? 's' : ''} executee
                {operationsCount > 1 ? 's' : ''}.
              </p>
            )}
          </div>
        )}

        {renderCleanDetails()}
      </div>
    );
  };

  const renderDashboardCenter = () => (
    <div className={`${centerSpanClass} flex flex-col items-center justify-center py-8`}>
      <div className="relative">
        {backgroundEffectsEnabled && (
          <div className={`absolute inset-0 rounded-full bg-gradient-to-r from-electric-blue/30 to-neon-cyan/30 blur-xl ${orbPulseClass}`}></div>
        )}

        <div className="relative z-10 w-72 h-72">
          <ThemeLoader
            themeId={selectedTheme.id}
            score={isElectron ? healthAssessment.score : 85}
            isWorking={loaderWorking}
            progressPercent={loaderProgress}
            progressLabel={loaderProgressLabel}
          />
        </div>

      </div>

      <button
        className={`mt-12 px-10 py-4 text-white font-bold rounded-full shadow-lg uppercase tracking-widest text-sm ${
          canRunActiveAction
                  ? `theme-action-button bg-gradient-to-r from-electric-blue to-blue-700 hover:from-neon-cyan hover:to-blue-500 shadow-electric-blue/30 ${buttonTransitionClass}`
            : 'bg-slate-700/60 shadow-none opacity-60 cursor-not-allowed'
        }`}
        onClick={() => canRunActiveAction && handleCleanAction(activeMenu)}
        disabled={!canRunActiveAction}
      >
        {!isElectron
          ? 'REQUIERT ELECTRON'
          : activeMenuItem.action
            ? `LANCER ${activeMenuItem.action}`
            : 'SECTION INFORMATIVE'}
      </button>

      <p className="mt-4 text-center text-sm text-slate-400 max-w-lg">
        {activeMenuItem.description}
      </p>

      <div className="mt-6 w-full max-w-2xl rounded-2xl border border-dark-border bg-black/20 px-5 py-4 text-left">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-white">Pourquoi ce score ?</p>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Indice explicatif</p>
        </div>
        <p className="mt-2 text-sm text-slate-300">{healthAssessment.summary}</p>
        <div className="mt-4 space-y-2">
          {healthAssessment.factors.length > 0 ? (
            healthAssessment.factors.map((factor) => (
              <div
                key={factor.title}
                className="rounded-xl border border-dark-border bg-black/20 px-4 py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-white">{factor.title}</p>
                  <span className="text-xs text-amber-200">-{factor.impact} pts</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{factor.detail}</p>
              </div>
            ))
          ) : (
            <p className="text-sm text-green-400">Aucun facteur fort ne degrade actuellement le score.</p>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Ce score aide a comprendre le confort general du PC. Il ne veut pas dire que l'ordinateur est en panne.
        </p>
      </div>

      <div className="flex space-x-8 mt-10">
        <div className="text-center">
          <div className="text-2xl font-bold text-electric-blue">
            {systemInfo.insights?.processCount || '--'}
          </div>
          <div className="text-xs text-slate-400 uppercase tracking-widest">Processus</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-neon-cyan">
            {systemInfo.insights?.runningServices || '--'}
          </div>
          <div className="text-xs text-slate-400 uppercase tracking-widest">Services</div>
        </div>
        <div className="text-center">
          <div className={`text-2xl font-bold ${totalAlerts > 0 ? 'text-amber-300' : 'text-green-400'}`}>
            {totalAlerts}
          </div>
          <div className="text-xs text-slate-400 uppercase tracking-widest">Alertes</div>
        </div>
      </div>

      {renderOperationStatus()}
    </div>
  );

  const renderRegistryPanel = () => {
    const registryResult = cleanDetails?.keysScanned !== undefined ? cleanDetails : null;

    return (
      <div className={`${centerSpanClass} py-6`}>
        <div className="stats-card">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-black text-white tracking-tight">Nettoyage du registre</h2>
              <p className="text-sm text-slate-400 mt-1">
                Cette section ne nettoie pas tout le registre Windows. Elle se concentre
                uniquement sur les entrees de demarrage cassées ou orphelines.
              </p>
            </div>
            <button
              className={`rounded-full px-6 py-3 text-sm font-semibold text-white ${
                canRunActiveAction
                  ? `theme-action-button bg-gradient-to-r from-electric-blue to-blue-700 ${buttonTransitionClass}`
                  : 'bg-slate-700/60 opacity-60 cursor-not-allowed'
              }`}
              onClick={() => canRunActiveAction && handleCleanAction('registry')}
              disabled={!canRunActiveAction}
            >
              Lancer l'analyse
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Ce qui est verifie</p>
              <p className="mt-2 text-sm text-slate-200">
                Les cles Windows qui lancent des logiciels au demarrage.
              </p>
            </div>
            <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Ce qui est retire</p>
              <p className="mt-2 text-sm text-slate-200">
                Uniquement les references vers des fichiers manquants ou deja supprimes.
              </p>
            </div>
            <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Securite</p>
              <p className="mt-2 text-sm text-slate-200">
                Une sauvegarde `.reg` est creee avant toute suppression.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-electric-blue/20 bg-electric-blue/10 p-4 text-sm text-slate-100">
            <p>
              A quoi cela sert : eviter que Windows cherche au demarrage des programmes qui n'existent
              plus, ce qui peut provoquer des erreurs discretes, des temps de chargement inutiles ou
              des messages fantomes.
            </p>
          </div>

          {registryResult && (
            <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                Dernier resultat
              </h3>
              <div className="mt-3 grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
                <p className="rounded-xl border border-dark-border bg-black/20 px-3 py-3 text-slate-200">
                  Analysees : <span className="text-electric-blue">{registryResult.keysScanned}</span>
                </p>
                <p className="rounded-xl border border-dark-border bg-black/20 px-3 py-3 text-slate-200">
                  Invalides : <span className="text-amber-300">{registryResult.keysInvalid}</span>
                </p>
                <p className="rounded-xl border border-dark-border bg-black/20 px-3 py-3 text-slate-200">
                  Corrigees : <span className="text-green-400">{registryResult.keysFixed}</span>
                </p>
                <p className="rounded-xl border border-dark-border bg-black/20 px-3 py-3 text-slate-200">
                  Sauvegardes : <span className="text-electric-blue">{registryResult.backupFiles?.length || 0}</span>
                </p>
              </div>

              {registryResult.invalidEntries?.length > 0 && (
                <div className="mt-4 space-y-3">
                  {registryResult.invalidEntries.slice(0, 8).map((entry) => (
                    <div
                      key={`${entry.location}-${entry.name}`}
                      className="rounded-xl border border-dark-border bg-black/20 px-4 py-3 text-sm"
                    >
                      <p className="font-semibold text-white">{entry.name}</p>
                      <p className="mt-1 text-slate-400 break-all">{entry.location}</p>
                      {entry.resolvedPath && (
                        <p className="mt-1 text-red-300 break-all">{entry.resolvedPath}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {renderOperationStatus()}
        </div>
      </div>
    );
  };

  const renderBoostPanel = () => (
    <div className={`${centerSpanClass} py-6`}>
      <div className="stats-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">Boost systeme</h2>
            <p className="text-sm text-slate-400 mt-1">
              Analyse la RAM, les processus lourds et les applications au demarrage, puis te laisse agir directement.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className={`rounded-full border border-electric-blue/40 px-5 py-2 text-sm font-semibold text-electric-blue ${buttonTransitionClass}`}
              onClick={refreshBoostData}
              disabled={!isElectron || boostLoading}
            >
              {boostLoading ? 'Analyse...' : 'Rafraichir'}
            </button>
            <button
              className={`rounded-full px-5 py-2 text-sm font-semibold text-white ${
                canRunActiveAction
                  ? `theme-action-button bg-gradient-to-r from-electric-blue to-blue-700 ${buttonTransitionClass}`
                  : 'bg-slate-700/60 opacity-60 cursor-not-allowed'
              }`}
              onClick={() => canRunActiveAction && handleCleanAction('boost')}
              disabled={!canRunActiveAction}
            >
              Optimisation legere
            </button>
          </div>
        </div>

        {boostMessage && (
          <div className="mt-4 rounded-xl border border-electric-blue/20 bg-electric-blue/10 px-4 py-3 text-sm text-slate-100">
            {boostMessage}
          </div>
        )}

        {boostData.memory && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Memoire</p>
              <p className="mt-2 text-3xl font-black text-electric-blue">{boostData.memory.percentage}%</p>
              <p className="mt-1 text-xs text-slate-400">
                {boostData.memory.usedGb} / {boostData.memory.totalGb} GB
              </p>
            </div>
            <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">CPU</p>
              <p className="mt-2 text-3xl font-black text-neon-cyan">{boostData.telemetry?.cpuLoad || 0}%</p>
              <p className="mt-1 text-xs text-slate-400">
                Temperature: {Math.round(boostData.telemetry?.cpuTemp || 0)} degres
              </p>
            </div>
            <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Demarrage</p>
              <p className="mt-2 text-3xl font-black text-green-400">{boostData.startup.summary?.totalEntries || 0}</p>
              <p className="mt-1 text-xs text-slate-400">logiciels detectes</p>
            </div>
            <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Alertes</p>
              <p className="mt-2 text-3xl font-black text-amber-300">{boostData.alerts.length}</p>
              <p className="mt-1 text-xs text-slate-400">
                Plan: {boostData.powerPlan?.name || 'Inconnu'}
              </p>
            </div>
          </div>
        )}

        {boostData.alerts.length > 0 && (
          <div className="mt-6 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-amber-200">
              Alertes expliquees
            </h3>
            <div className="mt-3 space-y-3">
              {boostData.alerts.map((alert) => (
                <div key={alert.id} className="rounded-xl border border-amber-500/20 bg-black/20 px-4 py-3">
                  <p className="font-semibold text-amber-100">{alert.title}</p>
                  <p className="mt-1 text-sm text-slate-300">{alert.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {boostData.processes.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                Processus lourds
              </h3>
              <p className="text-xs text-slate-400">
                Tu peux les arreter ici si ce sont des applications normales.
              </p>
            </div>

            <div className="mt-3 space-y-3">
              {boostData.processes.map((processInfo) => (
                <div
                  key={`${processInfo.name}-${processInfo.pid}`}
                  className="rounded-xl border border-dark-border bg-black/20 px-4 py-4"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-white">{processInfo.name}</p>
                        <span className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.2em] ${getSafetyBadgeClass(processInfo.safetyLevel)}`}>
                          {processInfo.safetyLevel === 'protected'
                            ? 'Protege'
                            : processInfo.safetyLevel === 'warning'
                              ? 'Attention'
                              : 'Normal'}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-300">{processInfo.purpose}</p>
                      <p className="mt-2 text-xs text-slate-400">
                        PID {processInfo.pid} · {processInfo.category} · {processInfo.memoryMb} MB · {processInfo.cpu}% CPU
                      </p>
                      {processInfo.cautionMessage && (
                        <p className="mt-2 text-xs text-amber-200">{processInfo.cautionMessage}</p>
                      )}
                    </div>

                    <button
                      className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] ${
                        processInfo.canTerminate
                          ? 'border-electric-blue/40 text-electric-blue hover:border-electric-blue hover:bg-electric-blue/10'
                          : 'border-slate-700 text-slate-500 cursor-not-allowed'
                      } ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
                      onClick={() => processInfo.canTerminate && handleTerminateProcess(processInfo)}
                      disabled={!processInfo.canTerminate || actionInFlight === `process:${processInfo.pid}`}
                    >
                      {actionInFlight === `process:${processInfo.pid}` ? 'Arret...' : 'Arreter'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {boostData.startup.entries.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                Logiciels au demarrage
              </h3>
              <p className="text-xs text-slate-400">
                Tu peux les retirer du demarrage sans desinstaller le logiciel.
              </p>
            </div>

            <div className="mt-3 space-y-3">
              {boostData.startup.entries.slice(0, 8).map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-dark-border bg-black/20 px-4 py-4"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-white">{entry.name}</p>
                        <span className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.2em] ${getSafetyBadgeClass(entry.safetyLevel)}`}>
                          {entry.safetyLevel === 'protected'
                            ? 'Protege'
                            : entry.safetyLevel === 'warning'
                              ? 'Attention'
                              : 'Normal'}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-300">{entry.purpose}</p>
                      <p className="mt-2 text-xs text-slate-400">
                        {entry.category} · {entry.source} · {entry.scope}
                      </p>
                      {entry.cautionMessage && (
                        <p className="mt-2 text-xs text-amber-200">{entry.cautionMessage}</p>
                      )}
                    </div>

                    <button
                      className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] ${
                        entry.canDisable
                          ? 'border-electric-blue/40 text-electric-blue hover:border-electric-blue hover:bg-electric-blue/10'
                          : 'border-slate-700 text-slate-500 cursor-not-allowed'
                      } ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
                      onClick={() => entry.canDisable && handleDisableStartupEntry(entry, 'boost')}
                      disabled={!entry.canDisable || actionInFlight === `startup:${entry.id}`}
                    >
                      {actionInFlight === `startup:${entry.id}` ? 'Retrait...' : 'Retirer du demarrage'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {boostData.recommendations.length > 0 && (
          <div className="mt-6 rounded-2xl border border-neon-cyan/25 bg-neon-cyan/10 p-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-neon-cyan">
              Conseils simples
            </h3>
            <div className="mt-3 space-y-2 text-sm text-slate-100">
              {boostData.recommendations.map((recommendation) => (
                <p key={recommendation}>{recommendation}</p>
              ))}
            </div>
          </div>
        )}

        {renderOperationStatus()}
      </div>
    </div>
  );

  const renderToolsPanel = () => (
    <div className={`${centerSpanClass} py-6`}>
      <div className="stats-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">Outils système</h2>
            <p className="text-sm text-slate-400 mt-1">
              Accès rapide aux dossiers utiles et aperçu du démarrage Windows.
            </p>
          </div>
          <button
            className={`rounded-full border border-electric-blue/40 px-5 py-2 text-sm font-semibold text-electric-blue ${buttonTransitionClass}`}
            onClick={refreshToolsData}
            disabled={!isElectron || toolsLoading}
          >
            {toolsLoading ? 'Chargement...' : 'Rafraîchir'}
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            className="rounded-2xl border border-dark-border bg-black/20 p-4 text-left hover:border-electric-blue/40"
            onClick={() => handleOpenSystemPath('temp')}
          >
            <p className="text-sm font-semibold text-white">Ouvrir le dossier TEMP</p>
            <p className="mt-1 text-xs text-slate-400">Pratique pour vérifier ce qui est nettoyé.</p>
          </button>
          <button
            className="rounded-2xl border border-dark-border bg-black/20 p-4 text-left hover:border-electric-blue/40"
            onClick={() => handleOpenSystemPath('startupUser')}
          >
            <p className="text-sm font-semibold text-white">Démarrage utilisateur</p>
            <p className="mt-1 text-xs text-slate-400">Ouvre le dossier startup du compte actuel.</p>
          </button>
          <button
            className="rounded-2xl border border-dark-border bg-black/20 p-4 text-left hover:border-electric-blue/40"
            onClick={() => handleOpenSystemPath('startupCommon')}
          >
            <p className="text-sm font-semibold text-white">Démarrage commun</p>
            <p className="mt-1 text-xs text-slate-400">Ouvre le dossier partagé pour tous les utilisateurs.</p>
          </button>
          <button
            className="rounded-2xl border border-dark-border bg-black/20 p-4 text-left hover:border-electric-blue/40"
            onClick={() => handleOpenSystemPath('registryBackups')}
          >
            <p className="text-sm font-semibold text-white">Sauvegardes registre</p>
            <p className="mt-1 text-xs text-slate-400">Accès direct aux exports créés avant nettoyage.</p>
          </button>
        </div>

        {toolMessage && (
          <div className="mt-4 rounded-xl border border-electric-blue/20 bg-electric-blue/10 px-4 py-3 text-sm text-slate-200">
            {toolMessage}
          </div>
        )}

        {toolsData.summary && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Entrées</p>
              <p className="mt-2 text-3xl font-black text-electric-blue">{toolsData.summary.totalEntries}</p>
            </div>
            <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Registre</p>
              <p className="mt-2 text-3xl font-black text-neon-cyan">{toolsData.summary.registryEntries}</p>
            </div>
            <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Dossiers</p>
              <p className="mt-2 text-3xl font-black text-green-400">{toolsData.summary.folderEntries}</p>
            </div>
          </div>
        )}

        {toolsData.summary?.categoryBreakdown?.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {toolsData.summary.categoryBreakdown.slice(0, 5).map((category) => (
              <span
                key={category.name}
                className="rounded-full border border-electric-blue/25 bg-electric-blue/10 px-3 py-1 text-[11px] uppercase tracking-[0.2em] text-electric-blue"
              >
                {category.name} {category.count}
              </span>
            ))}
          </div>
        )}

        {toolsData.entries.length > 0 && (
          <div className="mt-6 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
              Aperçu du démarrage
            </h3>
            {toolsData.entries.slice(0, 8).map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-dark-border bg-black/20 px-4 py-3 text-sm"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{entry.name}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {entry.category} · {entry.source}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-electric-blue">{entry.scope}</span>
                    <button
                      className={`rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] ${
                        entry.canDisable
                          ? 'border-electric-blue/40 text-electric-blue hover:border-electric-blue hover:bg-electric-blue/10'
                          : 'border-slate-700 text-slate-500 cursor-not-allowed'
                      } ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
                      onClick={() => entry.canDisable && handleDisableStartupEntry(entry, 'tools')}
                      disabled={!entry.canDisable || actionInFlight === `startup:${entry.id}`}
                    >
                      {actionInFlight === `startup:${entry.id}` ? 'Retrait...' : 'Retirer'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {toolsData.warnings?.length > 0 && (
          <div className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {toolsData.warnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderSecurityPanel = () => (
    <div className={`${centerSpanClass} py-6`}>
      <div className="stats-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">Audit sécurité</h2>
            <p className="text-sm text-slate-400 mt-1">
              Vérifie l’état des principales protections Windows.
            </p>
          </div>
          <button
            className={`rounded-full border border-electric-blue/40 px-5 py-2 text-sm font-semibold text-electric-blue ${buttonTransitionClass}`}
            onClick={refreshSecurityStatus}
            disabled={!isElectron || securityLoading}
          >
            {securityLoading ? 'Analyse...' : 'Rafraîchir'}
          </button>
        </div>

        {securityError && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {securityError}
          </div>
        )}

        {securityStatus && (
          <>
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Antivirus</p>
                <p className="mt-2 text-sm text-white">
                  {securityStatus.antivirusNames.length > 0
                    ? securityStatus.antivirusNames.join(', ')
                    : 'Aucun détecté'}
                </p>
              </div>
              <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Dernier audit</p>
                <p className="mt-2 text-sm text-white">{formatDateTime(securityStatus.lastCheckedAt)}</p>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4 text-sm text-slate-300">
              <p className="font-semibold text-white">Comment lire cette page</p>
              <p className="mt-2">
                Vert signifie que la protection est active. Ambre signifie qu'une fonction est limitee
                ou qu'un autre antivirus prend probablement le relai. Rouge signifie qu'une protection
                importante semble vraiment coupee.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Defender</p>
                <p className={`mt-2 text-sm ${securityStatus.defender.realtimeEnabled ? 'text-green-400' : 'text-amber-300'}`}>
                  {securityStatus.defender.realtimeEnabled ? 'Protection temps réel active' : 'Protection temps réel désactivée'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Protection web: {securityStatus.defender.smartScreenLikeProtection ? 'active' : 'limitée'}
                </p>
              </div>

              <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Pare-feu</p>
                {securityStatus.firewall.profiles.map((profile) => (
                  <p
                    key={profile.Name}
                    className={`mt-2 text-sm ${profile.Enabled ? 'text-green-400' : 'text-red-400'}`}
                  >
                    {profile.Name}: {profile.Enabled ? 'activé' : 'désactivé'}
                  </p>
                ))}
              </div>

              <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">UAC</p>
                <p className={`mt-2 text-sm ${securityStatus.uac.enabled ? 'text-green-400' : 'text-red-400'}`}>
                  {securityStatus.uac.enabled ? 'Activé' : 'Désactivé'}
                </p>
              </div>

              <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Secure Boot</p>
                <p className={`mt-2 text-sm ${
                  securityStatus.secureBoot.supported
                    ? securityStatus.secureBoot.enabled
                      ? 'text-green-400'
                      : 'text-amber-300'
                    : 'text-slate-400'
                }`}>
                  {!securityStatus.secureBoot.supported
                    ? 'Non disponible'
                    : securityStatus.secureBoot.enabled
                      ? 'Activé'
                      : 'Désactivé'}
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                Alertes sécurité
              </h3>
              <div className="mt-3 space-y-2 text-sm">
                {securityStatus.alerts.length > 0 ? (
                  securityStatus.alerts.map((alert) => (
                    <p key={alert} className="text-amber-200">
                      {alert}
                    </p>
                  ))
                ) : (
                  <p className="text-green-400">Aucune alerte critique détectée.</p>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );

  const renderSecurityPanelV2 = () => {
    const detectedThreats = threats.filter((item) => !!item.detected);
    const tabs = [
      { id: 'audit', label: 'Audit' },
      { id: 'threats', label: 'Menaces' },
      { id: 'shortcut', label: 'Virus Raccourci' },
    ];

    return (
      <div className={`${centerSpanClass} py-6`}>
        <div className="stats-card">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-black text-white tracking-tight">Securite Windows</h2>
              <p className="text-sm text-slate-400 mt-1">
                Audit des protections, scan des menaces courantes et outil anti-virus raccourci.
              </p>
            </div>
            {securityTab === 'audit' && (
              <button
                className={`rounded-full border border-electric-blue/40 px-5 py-2 text-sm font-semibold text-electric-blue ${buttonTransitionClass}`}
                onClick={refreshSecurityStatus}
                disabled={!isElectron || securityLoading}
              >
                {securityLoading ? 'Analyse...' : 'Rafraichir'}
              </button>
            )}
            {securityTab === 'threats' && (
              <button
                className={`rounded-full border border-electric-blue/40 px-5 py-2 text-sm font-semibold text-electric-blue ${buttonTransitionClass}`}
                onClick={scanSecurityThreats}
                disabled={!isElectron || threatsLoading}
              >
                {threatsLoading ? 'Scan...' : 'Scanner'}
              </button>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] ${
                  securityTab === tab.id
                    ? 'border-electric-blue/40 bg-electric-blue/10 text-electric-blue'
                    : 'border-dark-border bg-black/20 text-slate-300'
                }`}
                onClick={() => setSecurityTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {securityError && (
            <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {securityError}
            </div>
          )}

          {securityTab === 'audit' && securityStatus && (
            <>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Antivirus</p>
                  <p className="mt-2 text-sm text-white">
                    {securityStatus.antivirusNames.length > 0
                      ? securityStatus.antivirusNames.join(', ')
                      : 'Non identifie automatiquement'}
                  </p>
                </div>
                <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Dernier audit</p>
                  <p className="mt-2 text-sm text-white">{formatDateTime(securityStatus.lastCheckedAt)}</p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Defender</p>
                  <p className={`mt-2 text-sm ${securityStatus.defender.realtimeEnabled ? 'text-green-400' : 'text-amber-300'}`}>
                    {securityStatus.defender.realtimeEnabled ? 'Protection temps reel active' : 'Protection temps reel inactive'}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Protection web: {securityStatus.defender.smartScreenLikeProtection === null
                      ? 'indisponible'
                      : securityStatus.defender.smartScreenLikeProtection
                        ? 'active'
                        : 'limitee'}
                  </p>
                </div>

                <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Pare-feu</p>
                  {securityStatus.firewall.profiles.length > 0 ? (
                    securityStatus.firewall.profiles.map((profile) => (
                      <p
                        key={profile.Name}
                        className={`mt-2 text-sm ${profile.Enabled ? 'text-green-400' : 'text-red-400'}`}
                      >
                        {profile.Name}: {profile.Enabled ? 'active' : 'desactive'}
                      </p>
                    ))
                  ) : (
                    <p className="mt-2 text-sm text-slate-400">Statut indisponible</p>
                  )}
                </div>

                <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">UAC</p>
                  <p className={`mt-2 text-sm ${
                    securityStatus.uac.enabled === null
                      ? 'text-slate-400'
                      : securityStatus.uac.enabled
                        ? 'text-green-400'
                        : 'text-red-400'
                  }`}>
                    {securityStatus.uac.enabled === null
                      ? 'Indisponible'
                      : securityStatus.uac.enabled
                        ? 'Active'
                        : 'Desactive'}
                  </p>
                </div>

                <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Secure Boot</p>
                  <p className={`mt-2 text-sm ${
                    securityStatus.secureBoot.supported
                      ? securityStatus.secureBoot.enabled
                        ? 'text-green-400'
                        : 'text-amber-300'
                      : 'text-slate-400'
                  }`}>
                    {!securityStatus.secureBoot.supported
                      ? 'Non disponible'
                      : securityStatus.secureBoot.enabled
                        ? 'Active'
                        : 'Desactive'}
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  Alertes securite
                </h3>
                <div className="mt-3 space-y-2 text-sm">
                  {securityStatus.alerts.length > 0 ? (
                    securityStatus.alerts.map((alert) => (
                      <p key={alert} className="text-amber-200">
                        {alert}
                      </p>
                    ))
                  ) : (
                    <p className="text-green-400">Aucune alerte critique detectee.</p>
                  )}

                  {securityStatus.notes?.map((note) => (
                    <p key={note} className="text-slate-400">
                      {note}
                    </p>
                  ))}
                </div>
              </div>
            </>
          )}

          {securityTab === 'threats' && (
            <div className="mt-6">
              {threatMessage && (
                <div className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
                  detectedThreats.length > 0
                    ? 'border-amber-500/25 bg-amber-500/10 text-amber-200'
                    : 'border-green-500/25 bg-green-500/10 text-green-300'
                }`}>
                  {threatMessage}
                </div>
              )}

              {threats.length === 0 && !threatsLoading ? (
                <div className="rounded-2xl border border-dark-border bg-black/20 p-6 text-center text-slate-400">
                  Lance un scan pour verifier les menaces courantes.
                </div>
              ) : (
                <div className="space-y-3">
                  {threats.map((threat) => (
                    <div
                      key={threat.id}
                      className={`rounded-xl border px-4 py-4 ${
                        threat.detected
                          ? 'border-red-500/30 bg-red-500/10'
                          : 'border-green-500/25 bg-green-500/10'
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className={`text-sm font-semibold ${threat.detected ? 'text-red-300' : 'text-green-300'}`}>
                            {threat.name}
                          </p>
                          <p className="mt-1 text-xs text-slate-300">{threat.symptom}</p>
                          <p className="mt-2 break-all rounded-md border border-dark-border bg-black/25 px-3 py-2 text-xs text-slate-300">
                            {threat.detail || 'Aucun detail.'}
                          </p>
                        </div>
                        {threat.detected && threat.hasFix ? (
                          <button
                            className="rounded-full border border-red-500/35 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-red-300 disabled:opacity-60"
                            onClick={() => handleThreatFix(threat)}
                            disabled={threatFixingId === threat.id}
                          >
                            {threatFixingId === threat.id ? 'Correction...' : 'Corriger'}
                          </button>
                        ) : (
                          <span className="text-[10px] uppercase tracking-[0.18em] text-slate-500">
                            {threat.detected ? 'Action manuelle' : 'OK'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {securityTab === 'shortcut' && (
            <div className="mt-6">
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4">
                <p className="text-sm font-semibold text-amber-200">Comprendre le virus raccourci</p>
                <p className="mt-2 text-xs leading-6 text-slate-200">
                  Ce malware masque les vrais fichiers d une cle USB et cree des raccourcis .lnk.
                  L outil ci-dessous restaure les attributs puis supprime les raccourcis malveillants.
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {availableDrives.length > 0 ? (
                  availableDrives.map((drive) => (
                    <button
                      key={drive.letter}
                      className={`rounded-xl border px-4 py-3 text-left ${
                        selectedDrive === drive.letter
                          ? 'border-electric-blue/45 bg-electric-blue/10 text-electric-blue'
                          : 'border-dark-border bg-black/20 text-slate-200'
                      }`}
                      onClick={() => setSelectedDrive(drive.letter)}
                    >
                      <p className="text-sm font-semibold">{drive.letter}:</p>
                      <p className="mt-1 text-xs text-slate-400">{drive.freeGB} GB libres</p>
                    </button>
                  ))
                ) : (
                  <p className="text-sm text-slate-400">Aucun lecteur detecte.</p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  className="rounded-full border border-red-500/35 bg-red-500/10 px-5 py-2 text-sm font-semibold text-red-300 disabled:opacity-60"
                  onClick={handleShortcutVirusCleanup}
                  disabled={!selectedDrive || shortcutCleaning}
                >
                  {shortcutCleaning ? 'Nettoyage...' : `Nettoyer ${selectedDrive || 'lecteur'}`}
                </button>
                <button
                  className="rounded-full border border-dark-border bg-black/20 px-4 py-2 text-xs text-slate-300"
                  onClick={async () => {
                    if (!window.electronAPI?.getDrives) {
                      return;
                    }
                    const drives = await window.electronAPI.getDrives();
                    setAvailableDrives(Array.isArray(drives) ? drives : []);
                  }}
                >
                  Rafraichir les lecteurs
                </button>
              </div>

              {shortcutMessage && (
                <div className="mt-4 rounded-xl border border-electric-blue/25 bg-electric-blue/10 px-4 py-3 text-sm text-slate-100">
                  {shortcutMessage}
                </div>
              )}

              {shortcutResult?.steps?.length > 0 && (
                <div className="mt-4 rounded-2xl border border-dark-border bg-black/20 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                    Resultat des operations
                  </h3>
                  <div className="mt-3 space-y-2">
                    {shortcutResult.steps.map((step, index) => (
                      <p
                        key={`${step.label}-${index}`}
                        className={`text-sm ${step.ok ? 'text-green-300' : 'text-amber-200'}`}
                      >
                        {step.ok ? 'OK' : 'Info'} - {step.label}
                        {step.error ? ` (${step.error})` : ''}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderFolderAnalysisPanel = () => (
    <div className={`${centerSpanClass} py-6`}>
      <div className="stats-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">Analyse de dossier</h2>
            <p className="text-sm text-slate-400 mt-1">
              Choisis un dossier pour voir les fichiers les plus lourds, trier les elements et reperer rapidement ce qui prend de la place.
            </p>
          </div>
          <button
            className={`theme-action-button rounded-full px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-electric-blue to-blue-700 ${buttonTransitionClass}`}
            onClick={handleChooseFolder}
            disabled={!isElectron || folderLoading}
          >
            {folderLoading ? 'Analyse...' : 'Choisir un dossier'}
          </button>
        </div>

        {folderMessage && (
          <div className="mt-4 rounded-xl border border-electric-blue/20 bg-electric-blue/10 px-4 py-3 text-sm text-slate-100">
            {folderMessage}
          </div>
        )}

        <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-white">Catalogue rapide type moteur de recherche</p>
              <p className="mt-1 text-xs text-slate-400">
                Recherche presque instantanee dans les fichiers indexes, puis double clic pour ouvrir l'emplacement.
              </p>
            </div>
            <button
              className={`rounded-full border border-electric-blue/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-electric-blue ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
              onClick={() => handleRunFastCatalogSearch(fastCatalogQuery)}
              disabled={!isElectron || fastCatalogLoading}
            >
              {fastCatalogLoading ? 'Indexation...' : 'Rechercher'}
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={fastCatalogQuery}
              onChange={(event) => setFastCatalogQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  handleRunFastCatalogSearch(fastCatalogQuery);
                }
              }}
              placeholder="Ex: .dll, unreal, steam, setup, backup..."
              className="w-full rounded-xl border border-dark-border bg-black/30 px-4 py-2 text-sm text-slate-100 outline-none focus:border-electric-blue/50"
            />
            <button
              className={`rounded-xl border border-dark-border bg-black/30 px-4 py-2 text-sm text-slate-200 ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
              onClick={() => handleRunFastCatalogSearch('')}
              disabled={!isElectron || fastCatalogLoading}
            >
              Tout afficher
            </button>
          </div>

          {fastCatalogMessage && (
            <p className="mt-3 text-xs text-slate-300">{fastCatalogMessage}</p>
          )}

          {fastCatalog.results?.length > 0 && (
            <div className="mt-4 space-y-2 max-h-[360px] overflow-auto pr-1">
              {fastCatalog.results.map((entry) => (
                <div
                  key={entry.absolutePath}
                  className="rounded-xl border border-dark-border bg-black/20 px-4 py-3"
                  onDoubleClick={() => handleOpenFileLocation(entry.absolutePath)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      handleOpenFileLocation(entry.absolutePath);
                    }
                  }}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-white">{entry.name}</p>
                        <span className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.2em] ${getImportanceBadgeClass(entry.importance)}`}>
                          {getImportanceLabel(entry.importance)}
                        </span>
                      </div>
                      <p className="mt-1 break-all text-xs text-slate-400">{entry.relativePath}</p>
                      <p className="mt-1 text-xs text-slate-300">{entry.purpose}</p>
                      {entry.cautionMessage && (
                        <p className="mt-1 text-xs text-amber-200">{entry.cautionMessage}</p>
                      )}
                    </div>
                    <div className="text-right text-xs text-slate-300">
                      <p>{entry.kind === 'directory' ? 'Dossier' : formatBytes(entry.size)}</p>
                      <p className="mt-1">{formatDateTime(entry.modifiedAt)}</p>
                      <button
                        className={`mt-2 rounded-full border border-electric-blue/35 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-electric-blue ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
                        onClick={() => handleOpenFileLocation(entry.absolutePath)}
                      >
                        Ouvrir
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {folderAnalysis.rootPath && (
          <>
            <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Dossier analyse</p>
              <p className="mt-2 break-all text-sm text-white">{folderAnalysis.rootPath}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-400">
                <span>Source: {folderAnalysis.source || 'atlas-folder-analysis'}</span>
                <span>Analyse: {formatDateTime(folderAnalysis.scannedAt)}</span>
              </div>
            </div>

            {folderAnalysis.warnings?.length > 0 && (
              <div className="mt-4 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-amber-200">
                  Dossiers ou fichiers ignores
                </h3>
                <div className="mt-3 space-y-2 text-xs text-slate-200">
                  {folderAnalysis.warnings.slice(0, 6).map((warning) => (
                    <p key={`${warning.path}-${warning.message}`}>
                      {warning.path} : {warning.message}
                    </p>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Fichiers</p>
                <p className="mt-2 text-3xl font-black text-electric-blue">{folderAnalysis.totals?.files || 0}</p>
              </div>
              <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Dossiers</p>
                <p className="mt-2 text-3xl font-black text-neon-cyan">{folderAnalysis.totals?.directories || 0}</p>
              </div>
              <div className="rounded-2xl border border-dark-border bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Poids total des fichiers</p>
                <p className="mt-2 text-3xl font-black text-green-400">{formatBytes(folderAnalysis.totals?.bytes || 0)}</p>
              </div>
            </div>

            {folderAnalysis.topLevel?.length > 0 && (
              <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  Dossiers principaux les plus lourds
                </h3>
                <div className="mt-3 space-y-2">
                  {folderAnalysis.topLevel.map((entry) => (
                    <div
                      key={entry.name}
                      className="rounded-xl border border-dark-border bg-black/20 px-4 py-3"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-white">{entry.name}</p>
                            <span className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.2em] ${getImportanceBadgeClass(entry.importance)}`}>
                              {getImportanceLabel(entry.importance)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-300">{entry.purpose}</p>
                        </div>
                        <div className="text-right text-xs text-slate-300">
                          <p>{formatBytes(entry.bytes || 0)}</p>
                          <p className="mt-1">
                            {entry.files || 0} fichiers · {entry.directories || 0} dossiers
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {folderAnalysis.source !== 'atlas-fast-drive-mode' ? (
              <div className="mt-6 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs uppercase tracking-[0.14em] text-slate-500">
                  Trier
                </span>
                {[
                  { id: 'size', label: 'Taille' },
                  { id: 'date', label: 'Date' },
                  { id: 'name', label: 'Nom' },
                  { id: 'type', label: 'Type' },
                ].map((sortOption) => (
                  <button
                    key={sortOption.id}
                    className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] ${
                      sortField === sortOption.id
                        ? 'border-electric-blue/40 bg-electric-blue/10 text-electric-blue'
                        : 'border-dark-border bg-black/20 text-slate-300'
                    } ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
                    onClick={() => handleSortChange(sortOption.id)}
                    disabled={folderLoading}
                  >
                    {sortOption.label}
                    {sortField === sortOption.id && (
                      <span className="ml-1">{sortDir === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </button>
                ))}
                <span className="ml-auto text-xs text-slate-500">
                  {sortedFolderEntries.length} element{sortedFolderEntries.length > 1 ? 's' : ''}
                </span>
              </div>
            ) : (
              <p className="mt-6 text-xs text-slate-400">
                Mode disque complet: utilise le catalogue rapide ci-dessus pour naviguer sans surcharge CPU.
              </p>
            )}

            {folderAnalysis.extensions.length > 0 && (
              <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  Extensions les plus lourdes
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {folderAnalysis.extensions.map((extension) => (
                    <span
                      key={extension.extension}
                      className="rounded-full border border-electric-blue/25 bg-electric-blue/10 px-3 py-1 text-[11px] text-electric-blue"
                    >
                      {extension.extension} · {formatBytes(extension.bytes)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {sortedFolderEntries.length > 0 && (
              <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  Elements trouves
                </h3>
                <div className="mt-3 space-y-2 max-h-[520px] overflow-auto pr-1">
                  {sortedFolderEntries.map((entry) => (
                    <div
                      key={entry.absolutePath}
                      className="rounded-xl border border-dark-border bg-black/20 px-4 py-3"
                      onDoubleClick={() => handleOpenFileLocation(entry.absolutePath)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          handleOpenFileLocation(entry.absolutePath);
                        }
                      }}
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-white">{entry.name}</p>
                            <span className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.2em] ${getImportanceBadgeClass(entry.importance)}`}>
                              {getImportanceLabel(entry.importance)}
                            </span>
                          </div>
                          <p className="mt-1 break-all text-xs text-slate-400">{entry.relativePath}</p>
                          <p className="mt-1 text-xs text-slate-300">{entry.purpose}</p>
                          {entry.cautionMessage && (
                            <p className="mt-1 text-xs text-amber-200">{entry.cautionMessage}</p>
                          )}
                        </div>
                        <div className="text-right text-xs text-slate-300">
                          <p>{entry.kind === 'directory' ? 'Dossier' : formatBytes(entry.size)}</p>
                          <p className="mt-1">{formatDateTime(entry.modifiedAt)}</p>
                          <button
                            className={`mt-2 rounded-full border border-electric-blue/35 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-electric-blue ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
                            onClick={() => handleOpenFileLocation(entry.absolutePath)}
                          >
                            Ouvrir
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-4 text-xs text-slate-500">
              Note: l'espace peut differer de Windows (compression NTFS, points de restauration, permissions, fichiers systeme caches).
            </p>
          </>
        )}
      </div>
    </div>
  );

  const renderWindowsSettingsPanel = () => (
    <div className={`${centerSpanClass} py-6`}>
      <div className="stats-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">Parametres Windows guides</h2>
            <p className="text-sm text-slate-400 mt-1">
              Raccourcis simples vers les reglages utiles de Windows, avec modes energie en un clic.
            </p>
          </div>
        </div>

        {windowsMessage && (
          <div className="mt-4 rounded-xl border border-electric-blue/20 bg-electric-blue/10 px-4 py-3 text-sm text-slate-100">
            {windowsMessage}
          </div>
        )}

        <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
            Modes d'alimentation
          </h3>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { id: 'performance', title: 'Haute performance', text: 'Le PC privilegie la reactivite et les performances.' },
              { id: 'balanced', title: 'Equilibre', text: 'Compromis entre chauffe, bruit, autonomie et fluidite.' },
              { id: 'saver', title: 'Economie', text: 'Le PC consomme moins et chauffe moins.' },
            ].map((mode) => (
              <button
                key={mode.id}
                className={`rounded-2xl border border-dark-border bg-black/20 p-4 text-left ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
                onClick={() => handlePowerMode(mode.id)}
                disabled={actionInFlight === `power:${mode.id}`}
              >
                <p className="text-sm font-semibold text-white">{mode.title}</p>
                <p className="mt-2 text-xs text-slate-400">{mode.text}</p>
                <p className="mt-3 text-[11px] uppercase tracking-[0.2em] text-electric-blue">
                  {actionInFlight === `power:${mode.id}` ? 'Application...' : 'Appliquer'}
                </p>
              </button>
            ))}
          </div>
        </div>

        {windowsSettings.length > 0 && (
          <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
              Reglages Windows utiles
            </h3>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
              {windowsSettings.map((setting) => (
                <button
                  key={setting.id}
                  className={`rounded-2xl border border-dark-border bg-black/20 p-4 text-left ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
                  onClick={() => handleOpenWindowsPage(setting.id)}
                >
                  <p className="text-sm font-semibold text-white">{setting.label}</p>
                  <p className="mt-2 text-xs text-slate-400">{setting.description}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4 text-sm text-slate-300">
          <p className="font-semibold text-white">Secure Boot et options avancees</p>
          <p className="mt-2">
            Desactiver Secure Boot ne peut pas etre force proprement depuis Windows. Il faut passer par le BIOS ou l'UEFI.
            Le bouton Recuperation t'ouvre justement la page Windows qui permet d'aller vers ces options.
          </p>
        </div>
      </div>
    </div>
  );

  const renderPersonalizationPanel = () => (
    <div className={`${centerSpanClass} py-6`}>
      <div className="stats-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">Personnalisation</h2>
            <p className="text-sm text-slate-400 mt-1">
              Ces réglages sont enregistrés localement dans l’application.
            </p>
          </div>
          <button
            className={`rounded-full border border-electric-blue/40 px-5 py-2 text-sm font-semibold text-electric-blue ${buttonTransitionClass}`}
            onClick={resetPreferences}
          >
            Réinitialiser
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2 rounded-2xl border border-dark-border bg-black/20 p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-white">Themes visuels</p>
                <p className="mt-1 text-xs text-slate-400">
                  {themeOptions.length} themes classes par categories avec preview live.
                </p>
              </div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-electric-blue">
                Actuel : {selectedTheme.label}
              </p>
            </div>

            <div className="mt-4">
              <PremiumDropdown
                mode="theme"
                value={preferences.theme}
                onChange={handleThemePreferenceChange}
                options={themeOptions}
                categoryOrder={themeCategoryOrder}
                performanceMode={preferences.performanceMode}
              />
            </div>
            <p className="mt-3 text-xs text-slate-400">{selectedTheme.description}</p>
          </div>

          <div className="md:col-span-2 rounded-2xl border border-dark-border bg-black/20 p-4">
            <CursorManager />
          </div>

          <button
            className={`rounded-2xl border p-4 text-left ${
              preferences.compactMode
                ? 'border-electric-blue/40 bg-electric-blue/10'
                : 'border-dark-border bg-black/20'
            }`}
            onClick={() => updatePreference('compactMode', !preferences.compactMode)}
          >
            <p className="text-sm font-semibold text-white">Mode compact</p>
            <p className="mt-1 text-xs text-slate-400">
              Réduit les espacements pour afficher plus d’informations.
            </p>
          </button>

          <button
            className={`rounded-2xl border p-4 text-left ${
              preferences.showBackgroundEffects
                ? 'border-electric-blue/40 bg-electric-blue/10'
                : 'border-dark-border bg-black/20'
            }`}
            onClick={() => updatePreference('showBackgroundEffects', !preferences.showBackgroundEffects)}
          >
            <p className="text-sm font-semibold text-white">Effets d’arrière-plan</p>
            <p className="mt-1 text-xs text-slate-400">
              Active ou masque les halos lumineux en fond.
            </p>
          </button>

          <button
            className={`rounded-2xl border p-4 text-left ${
              preferences.animationsEnabled
                ? 'border-electric-blue/40 bg-electric-blue/10'
                : 'border-dark-border bg-black/20'
            }`}
            onClick={() => updatePreference('animationsEnabled', !preferences.animationsEnabled)}
          >
            <p className="text-sm font-semibold text-white">Animations</p>
            <p className="mt-1 text-xs text-slate-400">
              Coupe les rotations et transitions si tu préfères une interface plus sobre.
            </p>
          </button>

          <button
            className={`rounded-2xl border p-4 text-left ${
              preferences.showInsightsPanel
                ? 'border-electric-blue/40 bg-electric-blue/10'
                : 'border-dark-border bg-black/20'
            }`}
            onClick={() => updatePreference('showInsightsPanel', !preferences.showInsightsPanel)}
          >
            <p className="text-sm font-semibold text-white">Panneau latéral</p>
            <p className="mt-1 text-xs text-slate-400">
              Affiche ou masque les cartes de télémétrie matérielle à droite.
            </p>
          </button>

          <button
            className={`rounded-2xl border p-4 text-left ${
              preferences.performanceMode
                ? 'border-electric-blue/40 bg-electric-blue/10'
                : 'border-dark-border bg-black/20'
            }`}
            onClick={() => updatePreference('performanceMode', !preferences.performanceMode)}
          >
            <p className="text-sm font-semibold text-white">Mode performance (anti-lag)</p>
            <p className="mt-1 text-xs text-slate-400">
              Coupe les effets lourds (animations intensives, curseur custom et fonds complexes) pour rester fluide sur PC modestes.
            </p>
          </button>

          <button
            className={`rounded-2xl border p-4 text-left ${
              preferences.buttonGlow
                ? 'border-electric-blue/40 bg-electric-blue/10'
                : 'border-dark-border bg-black/20'
            }`}
            onClick={() => updatePreference('buttonGlow', !preferences.buttonGlow)}
          >
            <p className="text-sm font-semibold text-white">Halo au survol</p>
            <p className="mt-1 text-xs text-slate-400">
              Ajoute un halo lumineux autour des boutons quand tu les survoles.
            </p>
          </button>

          <button
            className={`rounded-2xl border p-4 text-left ${
              preferences.showAmbientGrid
                ? 'border-electric-blue/40 bg-electric-blue/10'
                : 'border-dark-border bg-black/20'
            }`}
            onClick={() => updatePreference('showAmbientGrid', !preferences.showAmbientGrid)}
          >
            <p className="text-sm font-semibold text-white">Grille ambiante</p>
            <p className="mt-1 text-xs text-slate-400">
              Ajoute un motif de fond discret pour donner plus de relief a l'interface.
            </p>
          </button>
        </div>

        <div className="mt-6 rounded-2xl border border-dark-border bg-black/20 p-4 text-sm text-slate-300">
          <p className="font-semibold text-white">Etat actuel de fluidite</p>
          <p className="mt-2">
            {heavyEffectsDisabled
              ? "Les effets lourds sont reduits pour garder l'application reactive."
              : "Le rendu visuel complet est actif (animations, fond thematique et curseur anime)."}
          </p>
          {lowEndHardware && (
            <p className="mt-2 text-xs text-amber-300">
              Detection materielle: profil PC modeste active (4 Go RAM et 4 coeurs ou moins, ou preference systeme "reduced motion"). Les effets les plus couteux restent limites automatiquement.
            </p>
          )}
        </div>
      </div>
    </div>
  );

  const renderFeatureContainer = (content) => (
    <div className={`${centerSpanClass} py-6`}>
      <Suspense
        fallback={(
          <div className="stats-card">
            <ThemeLoader
              themeId={selectedTheme.id}
              loading
              progress={35}
              statusLabel="Chargement de la section..."
            />
          </div>
        )}
      >
        {content}
      </Suspense>
    </div>
  );

  const renderFeatureDashboard = () =>
    renderFeatureContainer(
      <AtlasDashboard
        systemInfo={systemInfo}
        onLogAction={logAtlasAction}
      />,
    );

  const renderFeatureGaming = () =>
    renderFeatureContainer(<AtlasGamingMode onLogAction={logAtlasAction} />);

  const renderFeatureNetwork = () =>
    renderFeatureContainer(<AtlasNetworkManager onLogAction={logAtlasAction} />);

  const renderFeaturePrivacy = () =>
    renderFeatureContainer(<AtlasPrivacyCenter onLogAction={logAtlasAction} />);

  const renderFeatureScheduler = () =>
    renderFeatureContainer(<AtlasScheduler onLogAction={logAtlasAction} />);

  const renderFeatureBenchmark = () =>
    renderFeatureContainer(
      <AtlasBenchmark systemInfo={systemInfo} onLogAction={logAtlasAction} />,
    );

  const renderFeatureBrowser = () =>
    renderFeatureContainer(<AtlasBrowserCleaner onLogAction={logAtlasAction} />);

  const renderFeatureUninstaller = () =>
    renderFeatureContainer(<AtlasUninstaller onLogAction={logAtlasAction} />);

  const renderFeatureProcesses = () =>
    renderFeatureContainer(
      <AtlasProcessManager systemInfo={systemInfo} onLogAction={logAtlasAction} />,
    );

  const renderFeatureBattery = () =>
    renderFeatureContainer(
      <AtlasBatteryManager systemInfo={systemInfo} onLogAction={logAtlasAction} />,
    );

  const renderFeatureDuplicates = () =>
    renderFeatureContainer(<AtlasDuplicateFinder onLogAction={logAtlasAction} />);

  const renderFeatureRepair = () =>
    renderFeatureContainer(<AtlasRepair />);

  const renderFeatureRamBoost = () =>
    renderFeatureContainer(<AtlasRamBoost systemInfo={systemInfo} />);

  const renderFeatureSpeedTest = () =>
    renderFeatureContainer(<AtlasSpeedTest />);

  const renderFeatureDisk = () =>
    renderFeatureContainer(<AtlasDiskHealth />);

  const renderFeatureQuickTools = () =>
    renderFeatureContainer(<AtlasQuickTools />);

  const renderCenterContent = () => {
    if (activeMenu === 'cleanup') {
      return renderDashboardCenter();
    }

    if (activeMenu === 'registry') {
      return renderRegistryPanel();
    }

    if (activeMenu === 'boost') {
      return renderBoostPanel();
    }

    if (activeMenu === 'tools') {
      return renderToolsPanel();
    }

    if (activeMenu === 'security') {
      return renderSecurityPanelV2();
    }

    if (activeMenu === 'analysis') {
      return renderFolderAnalysisPanel();
    }

    if (activeMenu === 'windows') {
      return renderWindowsSettingsPanel();
    }

    if (activeMenu === 'personalization') {
      return renderPersonalizationPanel();
    }

    if (activeMenu === 'about') {
      return renderFeatureContainer(<AtlasAbout />);
    }

    if (activeMenu === 'dashboard') {
      return renderFeatureDashboard();
    }

    if (activeMenu === 'gaming') {
      return renderFeatureGaming();
    }

    if (activeMenu === 'network') {
      return renderFeatureNetwork();
    }

    if (activeMenu === 'privacy') {
      return renderFeaturePrivacy();
    }

    if (activeMenu === 'scheduler') {
      return renderFeatureScheduler();
    }

    if (activeMenu === 'benchmark') {
      return renderFeatureBenchmark();
    }

    if (activeMenu === 'browser') {
      return renderFeatureBrowser();
    }

    if (activeMenu === 'uninstaller') {
      return renderFeatureUninstaller();
    }

    if (activeMenu === 'processes') {
      return renderFeatureProcesses();
    }

    if (activeMenu === 'battery') {
      return renderFeatureBattery();
    }

    if (activeMenu === 'duplicates') {
      return renderFeatureDuplicates();
    }

    if (activeMenu === 'repair') {
      return renderFeatureRepair();
    }

    if (activeMenu === 'ramboost') {
      return renderFeatureRamBoost();
    }

    if (activeMenu === 'speedtest') {
      return renderFeatureSpeedTest();
    }

    if (activeMenu === 'disk') {
      return renderFeatureDisk();
    }

    if (activeMenu === 'quicktools') {
      return renderFeatureQuickTools();
    }

    return renderDashboardCenter();
  };

  return (
    <div className={`atlas-shell min-h-screen text-slate-200 font-sans ${pagePaddingClass}`}>
      {ambientGridEnabled && <div className="pointer-events-none fixed inset-0 ambient-grid opacity-20"></div>}

      {backgroundEffectsEnabled && !heavyEffectsDisabled && (
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className={`theme-blob theme-blob-primary absolute top-1/4 left-1/4 w-72 h-72 blur-[72px] rounded-full ${animationsActive ? 'animate-float' : ''}`}></div>
          <div
            className={`theme-blob theme-blob-secondary absolute bottom-1/3 right-1/3 w-64 h-64 blur-[72px] rounded-full ${animationsActive ? 'animate-float' : ''}`}
            style={{ animationDelay: '2s' }}
          ></div>
        </div>
      )}
      <StableBackground
        themeId={themeBackgroundProps.themeId}
        active={themeBackgroundProps.active}
        lite={themeBackgroundProps.lightweight}
        visible={themeBackgroundProps.visible}
      />

      <main className="relative z-10 max-w-7xl mx-auto">
        <header className="flex justify-between items-center mb-10 py-4 border-b border-dark-border">
          <div>
            <h1 className="text-4xl font-black tracking-tighter bg-gradient-to-r from-electric-blue to-neon-cyan bg-clip-text text-transparent">
              ATLAS-CLEANER
            </h1>
            <p className="text-sm text-slate-400 mt-1">Système d'optimisation avancé pour Windows</p>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center">
              <div
                className={`w-3 h-3 rounded-full mr-2 animate-pulse ${isElectron ? 'bg-green-500' : 'bg-orange-500'}`}
              ></div>
              <span className={`text-xs font-mono ${isElectron ? 'text-green-400' : 'text-orange-400'}`}>
                {isElectron ? 'EN LIGNE' : 'MODE NAVIGATEUR'}
              </span>
            </div>
          </div>
        </header>

        {!isElectron && (
          <div className="mb-6 p-4 bg-orange-500/20 border border-orange-500/50 rounded-lg">
            <p className="text-orange-200 text-sm">
              Mode navigateur détecté. Pour des raisons de sécurité, les fonctions de nettoyage
              nécessitent l'application Electron.
              <br />
              Lancez <code className="bg-black/30 px-2 py-1 rounded">npm run dev</code> pour
              démarrer avec Electron.
            </p>
          </div>
        )}

        {isElectron && !systemInfo.runtime?.isElevated && (
          <div className="mb-6 p-4 bg-amber-500/15 border border-amber-500/40 rounded-lg">
            <p className="text-amber-200 text-sm">
              L'application tourne sans privilèges administrateur. Les opérations Windows sensibles
              pourront échouer tant que la fenêtre Electron n'est pas lancée en mode administrateur.
            </p>
          </div>
        )}

        {systemError && (
          <div className="mb-6 p-4 bg-red-500/15 border border-red-500/40 rounded-lg">
            <p className="text-red-200 text-sm">
              Impossible de récupérer les informations système : {systemError}
            </p>
          </div>
        )}

        <div className={`grid grid-cols-1 lg:grid-cols-12 ${gridGapClass}`}>
          <div className="lg:col-span-3 space-y-3">
            <SidebarCategoryMenu
              categories={MENU_CATEGORIES}
              itemsById={menuItemsById}
              activeMenu={activeMenu}
              onSelect={handleMenuSelect}
            />

            <div className="mt-8 rounded-2xl border border-dark-border bg-black/20 p-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
                Section active
              </h3>
              <p className="text-sm text-slate-300">{activeMenuItem.description}</p>
            </div>

            <div className="mt-8 pt-6 border-t border-dark-border">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">
                Actions Rapides
              </h3>
              <div className="space-y-2">
                {QUICK_ACTIONS_V3.map((action) => (
                  <button
                    key={action.label}
                    className={`w-full text-left px-4 py-3 rounded-lg border transition-all text-sm ${
                      isElectron
                        ? 'bg-anthracite hover:bg-electric-blue/20 border-dark-border hover:border-electric-blue/50'
                        : 'bg-anthracite/50 border-dark-border/60 text-slate-500 cursor-not-allowed'
                    } ${buttonGlowEnabled ? 'button-glow-soft' : ''}`}
                    onClick={() => isElectron && handleCleanAction(action.action)}
                    disabled={!isElectron}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <PanelTransition panelKey={activeMenu || 'home'} className={centerSpanClass}>
            {renderCenterContent()}
          </PanelTransition>

          {preferences.showInsightsPanel && (
            <div className="lg:col-span-3 right-panel">
              <div className="stats-card">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">
                  Etat du materiel
                </h3>
                <div className="space-y-6">
                  {statsData.map((stat) => (
                    <div key={stat.label}>
                      <div className="flex justify-between text-xs mb-2 font-mono">
                        <span>{stat.label}</span>
                        <span className="text-electric-blue">
                          {stat.value}
                          {stat.unit}
                        </span>
                      </div>
                      <div className="progress-bar-container">
                        <div className="progress-bar-fill" style={{ width: `${stat.value}%` }}></div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 pt-6 border-t border-dark-border">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
                    Temperatures
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>CPU</span>
                        <span
                          className={getTemperatureColor(
                            systemInfo.temperatures?.cpu || 0,
                            systemInfo.temperatures?.max || 80,
                          )}
                        >
                          {systemInfo.temperatures?.cpu
                            ? `${Math.round(systemInfo.temperatures.cpu)} degres`
                            : '--'}
                        </span>
                      </div>
                      <div className="w-full bg-dark-border rounded-full h-1.5">
                        <div
                          className="bg-gradient-to-r from-electric-blue to-neon-cyan h-1.5 rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(
                              ((systemInfo.temperatures?.cpu || 0) /
                                (systemInfo.temperatures?.max || 80)) *
                                100,
                              100,
                            )}%`,
                          }}
                        ></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span>GPU</span>
                        <span className={getTemperatureColor(systemInfo.temperatures?.gpu || 0, 90)}>
                          {systemInfo.temperatures?.gpu
                            ? `${Math.round(systemInfo.temperatures.gpu)} degres`
                            : '--'}
                        </span>
                      </div>
                      <div className="w-full bg-dark-border rounded-full h-1.5">
                        <div
                          className="bg-gradient-to-r from-electric-blue to-neon-cyan h-1.5 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(((systemInfo.temperatures?.gpu || 0) / 90) * 100, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl border border-dark-border bg-black/20 px-3 py-3 text-xs text-slate-400">
                    <p>Source capteurs : {getGpuSourceLabel(systemInfo)}.</p>
                    <p className="mt-2">
                      Les utilitaires constructeurs peuvent afficher d'autres valeurs car ils utilisent parfois des capteurs internes non exposes via les API standard Windows.
                    </p>
                  </div>
                </div>
              </div>

              <div className="stats-card mt-6">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
                  GPU et capteurs
                </h3>
                <div className="text-xs space-y-2">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-400">GPU:</span>
                    <span className="text-electric-blue truncate max-w-[150px]" title={systemInfo.gpu?.model || 'Indisponible'}>
                      {systemInfo.gpu?.model || 'Indisponible'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Charge:</span>
                    <span>{systemInfo.gpu?.utilization || 0}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">VRAM:</span>
                    <span>
                      {systemInfo.gpu?.memoryTotal
                        ? `${Math.round(systemInfo.gpu?.memoryUsed || 0)} / ${Math.round(systemInfo.gpu.memoryTotal)} MB`
                        : 'Indisponible'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-400">Pilote:</span>
                    <span className="truncate max-w-[150px]" title={systemInfo.gpu?.driverVersion || 'Indisponible'}>
                      {systemInfo.gpu?.driverVersion || 'Indisponible'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Source:</span>
                    <span>{getGpuSourceLabel(systemInfo)}</span>
                  </div>
                </div>
              </div>

              <div className="stats-card mt-6">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
                  Systeme
                </h3>
                <div className="text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-400">CPU:</span>
                    <span className="text-electric-blue truncate max-w-[150px]" title={systemInfo.cpu?.brand}>
                      {systemInfo.cpu?.brand || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Vitesse:</span>
                    <span>{formatSpeed(systemInfo.cpu?.speed)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Coeurs:</span>
                    <span>{systemInfo.cpu?.cores || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">OS:</span>
                    <span>{systemInfo.os?.distro || systemInfo.os?.platform || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Memoire:</span>
                    <span>{systemInfo.memory?.total ? `${systemInfo.memory.total} GB` : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Disque:</span>
                    <span>{systemInfo.disk?.total ? `${systemInfo.disk.total} GB` : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Mode:</span>
                    <span>{systemInfo.runtime?.packaged ? 'Package' : 'Developpement'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Admin:</span>
                    <span className={systemInfo.runtime?.isElevated ? 'text-green-400' : 'text-amber-300'}>
                      {systemInfo.runtime?.isElevated ? 'Oui' : 'Non'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Services:</span>
                    <span>{systemInfo.insights?.runningServices || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Processus:</span>
                    <span>{systemInfo.insights?.processCount || 0}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
