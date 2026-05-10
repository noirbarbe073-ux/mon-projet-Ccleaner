import './loaders.css';

function resolveThemeLoaderId(themeId) {
  const id = String(themeId || 'midnight').toLowerCase();
  const aliases = {
    quantum: 'neon-tokyo',
    light: 'sunset',
    pearl: 'nord',
    velvet: 'dracula',
    marble: 'graphite',
    gold: 'gold-royal',
    noir: 'obsidian',
    rainbow: 'synthwave',
    ice: 'arctic',
    fire: 'thunder',
    bubble: 'ocean',
    cloud: 'aurora',
    crystal: 'ruby',
    amongus: 'crimson',
    sukuna: 'dracula',
    snk: 'thunder',
    jujutsu: 'sololeveling',
  };
  return aliases[id] || id;
}

function renderLoaderShape(themeId) {
  switch (themeId) {
    case 'midnight':
      return (
        <div className="loader-midnight">
          <div className="ring r1" />
          <div className="ring r2" />
          <div className="ring r3" />
          <div className="core" />
        </div>
      );
    case 'violet':
      return (
        <div className="loader-violet">
          <div className="hex h1" />
          <div className="hex h2" />
          <div className="hex h3" />
        </div>
      );
    case 'crimson':
      return (
        <div className="loader-crimson">
          <div className="orbe" />
          <div className="orbit o1">
            <div className="particle" />
          </div>
          <div className="orbit o2">
            <div className="particle" />
          </div>
        </div>
      );
    case 'emerald':
      return (
        <div className="loader-emerald">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={`eface-${n}`} className={`mface f${n}`} />
          ))}
          {[1, 2, 3, 4].map((n) => (
            <div key={`node-${n}`} className={`node n${n}`} />
          ))}
        </div>
      );
    case 'rose':
      return (
        <div className="loader-rose">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={`petal-${n}`} className={`petal p${n}`} />
          ))}
          <div className="pistil" />
        </div>
      );
    case 'amber':
      return (
        <div className="loader-amber">
          <div className="gear g1">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={`tooth-${n}`} className={`tooth t${n}`} />
            ))}
          </div>
          <div className="gear g2" />
        </div>
      );
    case 'ocean':
      return (
        <div className="loader-ocean">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={`bub-${n}`} className={`bub b${n}`} />
          ))}
        </div>
      );
    case 'arctic':
      return (
        <div className="loader-arctic">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={`arm-${n}`} className={`arm a${n}`}>
              <div className="branch-tick bt1" />
              <div className="branch-tick bt2" />
              <div className="branch-tick bt3" />
            </div>
          ))}
          <div className="center-gem" />
        </div>
      );
    case 'sunset':
      return (
        <div className="loader-sunset">
          <div className="ring" />
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={`ray-${n}`} className={`ray ry${n}`} />
          ))}
          <div className="sun-core" />
        </div>
      );
    case 'aurora':
      return (
        <div className="loader-aurora">
          <div className="ribbon rb1" />
          <div className="ribbon rb2" />
          <div className="ribbon rb3" />
          <div className="starfield">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={`star-${n}`} className={`star s${n}`} />
            ))}
          </div>
        </div>
      );
    case 'graphite':
      return (
        <div className="loader-graphite">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={`gface-${n}`} className={`mface mf${n}`} />
          ))}
          <div className="gleam" />
        </div>
      );
    case 'obsidian':
      return (
        <div className="loader-obsidian">
          <div className="f-top" />
          <div className="f-top2" />
          <div className="f-bot" />
          <div className="f-bot2" />
          <div className="core-line" />
        </div>
      );
    case 'cyberlime':
      return (
        <div className="loader-cyberlime">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={`col-${n}`} className={`col c${n}`}>
              <div className="digit">1</div>
              <div className="digit">0</div>
              <div className="digit">1</div>
              <div className="digit">1</div>
              <div className="digit">0</div>
              <div className="digit">0</div>
            </div>
          ))}
        </div>
      );
    case 'ruby':
      return (
        <div className="loader-ruby">
          <div className="crown-top" />
          <div className="crown-t2" />
          <div className="pavilion" />
          <div className="pav2" />
          <div className="girdle" />
        </div>
      );
    case 'sand':
      return (
        <div className="loader-sand">
          <div className="glass-top" />
          <div className="glass-bot" />
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={`grain-${n}`} className={`grain g${n}`} />
          ))}
          <div className="fill-bot" />
        </div>
      );
    case 'neon-tokyo':
      return (
        <div className="loader-neon-tokyo">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={`nring-${n}`} className={`nring nr${n}`} />
          ))}
          <div className="scan" />
        </div>
      );
    case 'matrix':
      return (
        <div className="loader-matrix">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={`mcol-${n}`} className={`mcol mc${n}`}>
              1011010011001011
            </div>
          ))}
        </div>
      );
    case 'synthwave':
      return (
        <div className="loader-synthwave">
          <div className="sun" />
          {[1, 2, 3, 4].map((n) => (
            <div key={`hl-${n}`} className={`hline hl${n}`} />
          ))}
          <div className="grid-plane" />
        </div>
      );
    case 'galaxy':
      return (
        <div className="loader-galaxy">
          <div className="arm a1" />
          <div className="arm a2" />
          <div className="arm a3" />
          <div className="core-g" />
        </div>
      );
    case 'lava':
      return (
        <div className="loader-lava">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={`magma-${n}`} className={`magma m${n}`} />
          ))}
          <div className="base" />
        </div>
      );
    case 'demonslayer':
      return (
        <div className="loader-demonslayer">
          <div className="wave w1" />
          <div className="wave w2" />
          <div className="wave w3" />
          <div className="blade" />
          <div className="droplet d1" />
          <div className="droplet d2" />
          <div className="droplet d3" />
        </div>
      );
    case 'onepiece':
      return (
        <div className="loader-onepiece">
          <div className="ring-outer">
            <div className="mark mk1" />
            <div className="mark mk2" />
            <div className="mark mk3" />
            <div className="mark mk4" />
          </div>
          <div className="dial">
            <div className="needle-n" />
            <div className="needle-s" />
          </div>
        </div>
      );
    case 'sololeveling':
      return (
        <div className="loader-sololeveling">
          <div className="portal-ring pr1" />
          <div className="portal-ring pr2" />
          <div className="portal-ring pr3" />
          <div className="void" />
          <div className="eye" />
        </div>
      );
    case 'mha':
      return (
        <div className="loader-mha">
          <div className="energy-core" />
          <div className="lightning l1"><div className="bolt" /></div>
          <div className="lightning l2"><div className="bolt" /></div>
          <div className="lightning l3"><div className="bolt" /></div>
          <div className="lightning l4"><div className="bolt" /></div>
        </div>
      );
    case 'sakura':
      return (
        <div className="loader-sakura">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={`sp-${n}`} className={`spetal sp${n}`} />
          ))}
          <div className="pistil-s" />
        </div>
      );
    case 'gold-royal':
      return (
        <div className="loader-gold-royal">
          <div className="crown-base" />
          <div className="crown-point cp1" />
          <div className="crown-point cp2" />
          <div className="crown-point cp3" />
          <div className="jewel-orbit">
            <div className="jewel j1" />
            <div className="jewel j2" />
            <div className="jewel j3" />
          </div>
        </div>
      );
    case 'nord':
      return (
        <div className="loader-nord">
          <div className="hex-face hf-top" />
          <div className="hex-face hf-mid" />
          <div className="ice-line il1" />
          <div className="ice-line il2" />
          <div className="ice-line il3" />
          <div className="ice-shard is1" />
          <div className="ice-shard is2" />
          <div className="ice-shard is3" />
          <div className="ice-shard is4" />
        </div>
      );
    case 'dracula':
      return (
        <div className="loader-dracula">
          <div className="rune-ring rr1" />
          <div className="rune-ring rr2" />
          <div className="rune-ring rr3" />
          <div className="void-core" />
        </div>
      );
    case 'blood-moon':
      return (
        <div className="loader-blood-moon">
          <div className="halo h1" />
          <div className="halo h2" />
          <div className="halo h3" />
          <div className="moon-body">
            <div className="crater cr1" />
            <div className="crater cr2" />
            <div className="crater cr3" />
          </div>
        </div>
      );
    case 'thunder':
      return (
        <div className="loader-thunder">
          <div className="pole pole-top" />
          <div className="bolt-main" />
          <div className="arc" />
          <div className="pole pole-bot" />
        </div>
      );
    default:
      return (
        <div className="loader-midnight">
          <div className="ring r1" />
          <div className="ring r2" />
          <div className="ring r3" />
          <div className="core" />
        </div>
      );
  }
}

export default function ThemeLoader(props) {
  const {
    themeId = 'midnight',
    score = 72,
    isWorking = false,
    progressPercent = 0,
    progressLabel = '',
  } = props;

  const resolvedThemeId = resolveThemeLoaderId(themeId);
  const working = !!isWorking;
  const numericScore = Number(score || 0);
  const safeProgress = Math.max(0, Math.min(100, Number(progressPercent || 0)));

  const scoreColor =
    numericScore >= 80 ? '#22c55e' : numericScore >= 60 ? '#f59e0b' : '#ef4444';
  const scoreState = working
    ? 'Analyse en cours...'
    : numericScore >= 80
      ? 'Excellent'
      : numericScore >= 60
        ? 'Correct'
        : 'Attention';

  return (
    <div className="atlas-loader-wrap" aria-hidden="true">
      <div className="atlas-loader-scene" style={{ '--spd': working ? 5 : 1 }}>
        {renderLoaderShape(resolvedThemeId)}
      </div>

      <div className="atlas-loader-score">
        <div className="atlas-loader-score-num" style={{ color: scoreColor }}>
          {Math.round(numericScore)}%
        </div>
        <div className={`atlas-loader-score-label${working ? ' working' : ''}`}>
          Sante Systeme - {scoreState}
        </div>
      </div>

      {working && (
        <div className="atlas-loader-progress">
          <div
            className="atlas-loader-bar"
            style={{ '--loader-accent': 'rgb(var(--atlas-glow-rgb, 79,142,247))' }}
          >
            <div className="atlas-loader-bar-fill" style={{ width: `${safeProgress}%` }} />
          </div>
          {progressLabel && (
            <div className="atlas-loader-progress-label">{progressLabel}</div>
          )}
        </div>
      )}
    </div>
  );
}

