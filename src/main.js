import './styles/main.css';
import { DEMO_PRODUCTS } from './data/demoProducts.js';
import { analyzeForPregnancy } from './engine/pregnancyAnalyzer.js';
import { fetchProductByBarcode, searchProductsByName } from './engine/openFoodFacts.js';
import {
  loadProfile,
  saveProfile,
  loadHistory,
  saveHistory,
  loadFavorites,
  saveFavorites,
} from './services/storage.js';
import { startCameraScanner, stopCameraScanner } from './services/scanner.js';

const ALLERGY_OPTIONS = [
  { key: 'gluten', label: 'Gluten' },
  { key: 'lactose', label: 'Lait / Lactose' },
  { key: 'nuts', label: 'Fruits à coque' },
  { key: 'peanuts', label: 'Arachides' },
  { key: 'eggs', label: 'Œufs' },
];

const state = {
  tab: 'scan', // 'scan' | 'history' | 'profile'
  profile: loadProfile(),
  history: loadHistory(),
  favorites: loadFavorites(),
  historyFilter: 'all', // 'all' | 'fav' | 'autorise' | 'precaution' | 'interdit'
  scannerOpen: false,
  searchOpen: false,
  cameraError: null,
  selectedProduct: null,
  searchQuery: '',
  searchResults: DEMO_PRODUCTS,
  loadingMessage: null,
  errorMessage: null,
};

// Pré-remplir 3 scans initiaux si l'historique est vide pour illustrer immédiatement
if (state.history.length === 0) {
  state.history = [
    { product: DEMO_PRODUCTS[2], scannedAt: Date.now() - 1000 * 60 * 45 },
    { product: DEMO_PRODUCTS[0], scannedAt: Date.now() - 1000 * 60 * 180 },
    { product: DEMO_PRODUCTS[6], scannedAt: Date.now() - 1000 * 60 * 60 * 12 },
  ];
  saveHistory(state.history);
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function recordScan(product) {
  state.history = [
    { product, scannedAt: Date.now() },
    ...state.history.filter((h) => h.product.barcode !== product.barcode),
  ];
  saveHistory(state.history);
  state.selectedProduct = product;
  state.scannerOpen = false;
  state.searchOpen = false;
  state.errorMessage = null;
  stopCameraScanner();
  render();
}

async function handleBarcodeLookup(code) {
  const clean = String(code || '').trim();
  if (!clean) return;
  state.loadingMessage = `Analyse du code ${clean}…`;
  state.errorMessage = null;
  render();

  try {
    const product = await fetchProductByBarcode(clean);
    state.loadingMessage = null;
    if (!product) {
      state.errorMessage = `Aucun produit trouvé pour le code-barres ${clean}. Essayez un autre code ou la recherche par nom.`;
      render();
      return;
    }
    recordScan(product);
  } catch {
    state.loadingMessage = null;
    state.errorMessage = `Connexion Open Food Facts indisponible pour ${clean}. Vous pouvez tester les produits de la base locale.`;
    render();
  }
}

async function openScannerModal() {
  state.scannerOpen = true;
  state.searchOpen = false;
  state.cameraError = null;
  state.errorMessage = null;
  render();

  setTimeout(() => {
    const readerEl = document.getElementById('camera-reader');
    if (!readerEl) return;
    startCameraScanner(
      'camera-reader',
      (decodedCode) => {
        stopCameraScanner();
        handleBarcodeLookup(decodedCode);
      },
      () => {
        state.cameraError =
          'Caméra non disponible ou autorisation refusée. Saisissez un code-barres ci-dessous ou choisissez un produit exemple.';
        render();
      }
    );
  }, 80);
}

function closeModals() {
  stopCameraScanner();
  state.scannerOpen = false;
  state.searchOpen = false;
  state.selectedProduct = null;
  state.loadingMessage = null;
  state.errorMessage = null;
  render();
}

function toggleFavorite(barcode) {
  if (state.favorites.includes(barcode)) {
    state.favorites = state.favorites.filter((b) => b !== barcode);
  } else {
    state.favorites = [barcode, ...state.favorites];
  }
  saveFavorites(state.favorites);
  render();
}

function formatRelativeTime(ts) {
  const diffMin = Math.max(1, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  const diffD = Math.round(diffH / 24);
  return `Il y a ${diffD} j`;
}

function renderHeader() {
  const titles = {
    scan: 'Accueil bumb',
    history: 'Historique',
    profile: 'Mon profil',
  };
  const toxoBadge = state.profile.toxoImmune ? 'Toxo +' : 'Toxo −';
  const diabBadge = state.profile.gestationalDiabetes ? ' · Diabète' : '';

  return `
    <header class="top-bar">
      <h1 class="top-bar-title">${titles[state.tab]}</h1>
      <button class="profile-chip" id="btn-header-profile" title="Modifier mon profil grossesse">
        <span>T${state.profile.trimester} · ${toxoBadge}${diabBadge}</span>
      </button>
    </header>
  `;
}

function renderScanTab() {
  const featured = DEMO_PRODUCTS.slice(0, 6);
  const cardsHtml = featured
    .map((prod) => {
      const analysis = analyzeForPregnancy(prod, state.profile);
      return `
        <button class="quick-card" data-demo-barcode="${prod.barcode}">
          <div class="quick-card-top">
            <span class="quick-emoji">${prod.emoji}</span>
            <span class="status-dot" style="background:${analysis.verdict.color}" title="${analysis.verdict.label}"></span>
          </div>
          <div class="quick-name">${escapeHtml(prod.name)}</div>
          <div class="quick-brand">${escapeHtml(analysis.verdict.label)}</div>
        </button>
      `;
    })
    .join('');

  return `
    <section class="home-hero">
      <img src="./bumb-logo-transparent.png" alt="Logo bumb" class="bumb-logo-img" />
      <h2 class="hero-headline">Savoir si c'est bon pour vous et bébé</h2>
      <p class="hero-subtitle">Scannez un produit alimentaire pour vérifier</p>
      <button class="btn-scan-primary" id="btn-open-scanner">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/>
          <path d="M7 8v8M10 8v8M13 8v8M17 8v8"/>
        </svg>
        <span>scanner un produit</span>
      </button>
      <div class="secondary-actions">
        <button class="btn-secondary" id="btn-open-search">
          <span>🔎 Rechercher</span>
        </button>
        <button class="btn-secondary" id="btn-manual-code">
          <span>⌨️ Code-barres</span>
        </button>
      </div>
    </section>

    <div class="section-header">
      <h3 class="section-title">Tester rapidement un produit</h3>
      <span class="section-hint">16 exemples + Open Food Facts</span>
    </div>
    <div class="quick-grid">
      ${cardsHtml}
    </div>
  `;
}

function renderHistoryTab() {
  const filters = [
    { key: 'all', label: `Tous (${state.history.length})` },
    { key: 'fav', label: `Favoris (${state.favorites.length})` },
    { key: 'autorise', label: 'Autorisé' },
    { key: 'precaution', label: 'Précaution' },
    { key: 'interdit', label: 'Interdit' },
  ];

  const enriched = state.history.map((item) => ({
    ...item,
    analysis: analyzeForPregnancy(item.product, state.profile),
    isFav: state.favorites.includes(item.product.barcode),
  }));

  const filtered = enriched.filter((item) => {
    if (state.historyFilter === 'all') return true;
    if (state.historyFilter === 'fav') return item.isFav;
    if (state.historyFilter === 'interdit') {
      return item.analysis.verdict.key === 'interdit' || item.analysis.verdict.key === 'deconseille';
    }
    return item.analysis.verdict.key === state.historyFilter;
  });

  const rowsHtml =
    filtered.length === 0
      ? `<div class="empty-state">Aucun produit dans cette catégorie pour l’instant. Scannez un article pour commencer !</div>`
      : filtered
          .map(
            ({ product, scannedAt, analysis, isFav }) => `
          <button class="product-row" data-history-barcode="${product.barcode}">
            <div class="product-thumb">
              ${
                product.image
                  ? `<img src="${escapeHtml(product.image)}" alt="" />`
                  : `<span>${product.emoji || '🛒'}</span>`
              }
            </div>
            <div class="product-meta">
              <div class="product-title">${isFav ? '❤️ ' : ''}${escapeHtml(product.name)}</div>
              <div class="product-sub">${escapeHtml(product.brand)} · ${formatRelativeTime(scannedAt)}</div>
            </div>
            <span class="verdict-badge" style="background:${analysis.verdict.bg};color:${analysis.verdict.color};border:1px solid ${analysis.verdict.border}">
              ${analysis.verdict.label}
            </span>
          </button>
        `
          )
          .join('');

  return `
    <div class="filter-row">
      ${filters
        .map(
          (f) => `
          <button class="filter-pill ${state.historyFilter === f.key ? 'active' : ''}" data-filter="${f.key}">
            ${f.label}
          </button>
        `
        )
        .join('')}
    </div>
    <div class="product-list">${rowsHtml}</div>
  `;
}

function renderProfileTab() {
  const p = state.profile;
  return `
    <div class="profile-card">
      <h2>Votre trimestre de grossesse</h2>
      <div class="trimester-grid">
        ${[1, 2, 3]
          .map(
            (t) => `
            <button class="trimester-btn ${p.trimester === t ? 'active' : ''}" data-trimester="${t}">
              ${t === 1 ? '1er trim.' : `${t}e trim.`}
            </button>
          `
          )
          .join('')}
      </div>
    </div>

    <div class="profile-card">
      <h2>Suivi médical personnalisé</h2>
      <div class="toggle-row">
        <div>
          <div class="toggle-label">Immunisée contre la toxoplasmose</div>
          <div class="toggle-desc">Adapte automatiquement les alertes sur les crudités, salades et viandes.</div>
        </div>
        <button class="switch ${p.toxoImmune ? 'on' : ''}" id="toggle-toxo" aria-label="Immunisée toxoplasmose"></button>
      </div>
      <div class="toggle-row">
        <div>
          <div class="toggle-label">Diabète gestationnel</div>
          <div class="toggle-desc">Alerte renforcée sur les sucres simples et pics glycémiques.</div>
        </div>
        <button class="switch ${p.gestationalDiabetes ? 'on' : ''}" id="toggle-diabetes" aria-label="Diabète gestationnel"></button>
      </div>
    </div>

    <div class="profile-card">
      <h2>Allergies & intolérances</h2>
      <div class="allergy-chips">
        ${ALLERGY_OPTIONS.map(
          (a) => `
          <button class="allergy-chip ${p.allergies.includes(a.key) ? 'active' : ''}" data-allergy="${a.key}">
            ${escapeHtml(a.label)}
          </button>
        `
        ).join('')}
      </div>
    </div>

    <div class="profile-card">
      <h2>Les 5 réflexes grossesse (ANSES)</h2>
      <div class="toggle-desc" style="font-size:13px;line-height:1.55;color:#2C4034">
        • <strong>Zéro alcool</strong> pendant toute la grossesse.<br/>
        • <strong>Listériose :</strong> évitez lait cru, pâtes molles, poissons fumés/crus, rillettes.<br/>
        • <strong>Toxoplasmose :</strong> lavez soigneusement fruits/légumes et cuisez la viande à cœur.<br/>
        • <strong>Caféine :</strong> limitez à 200 mg/jour (~2 tasses de café).<br/>
        • <strong>Poissons :</strong> 2 fois/semaine bien cuits, en évitant espadon/requin et en limitant le thon.
      </div>
    </div>

    <div class="disclaimer-box">
      <strong>Information médicale :</strong> bumb analyse la composition déclarée des produits selon les recommandations publiques françaises (ANSES / Santé Publique France). Cette application est un outil d'aide au quotidien et ne remplace pas le suivi de votre sage-femme ou médecin.
    </div>
  `;
}

function renderScannerModal() {
  if (!state.scannerOpen) return '';
  return `
    <div class="sheet-backdrop" id="modal-backdrop">
      <div class="sheet-panel">
        <div class="sheet-header">
          <h3 class="sheet-title">Scanner un produit</h3>
          <button class="icon-btn" id="btn-close-modal" aria-label="Fermer">✕</button>
        </div>

        <div class="camera-frame">
          <div id="camera-reader"></div>
          ${
            state.cameraError
              ? `<div class="camera-fallback">${escapeHtml(state.cameraError)}</div>`
              : `<div class="scan-line"></div>`
          }
        </div>

        <form class="search-box" id="barcode-form">
          <input
            type="text"
            inputmode="numeric"
            id="barcode-input"
            class="text-input"
            placeholder="Code-barres EAN (ex: 3017620422003)"
          />
          <button type="submit" class="btn-go">Vérifier</button>
        </form>

        ${
          state.loadingMessage
            ? `<div class="disclaimer-box" style="margin-bottom:10px">${escapeHtml(state.loadingMessage)}</div>`
            : ''
        }
        ${
          state.errorMessage
            ? `<div class="disclaimer-box" style="background:#FEECEC;border-color:#F7BDBD;color:#DC2626;margin-bottom:10px">${escapeHtml(state.errorMessage)}</div>`
            : ''
        }

        <div class="section-header" style="margin-top:8px">
          <span class="section-title">Ou simuler un scan :</span>
        </div>
        <div class="filter-row">
          ${DEMO_PRODUCTS.slice(0, 8)
            .map(
              (p) => `
              <button class="filter-pill" data-demo-barcode="${p.barcode}">
                ${p.emoji} ${escapeHtml(p.name.split(' ').slice(0, 3).join(' '))}
              </button>
            `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}

function renderSearchModal() {
  if (!state.searchOpen) return '';
  const listHtml = state.searchResults
    .map((p) => {
      const analysis = analyzeForPregnancy(p, state.profile);
      return `
        <button class="product-row" data-search-barcode="${p.barcode}">
          <div class="product-thumb">
            ${p.image ? `<img src="${escapeHtml(p.image)}" alt="" />` : `<span>${p.emoji || '🛒'}</span>`}
          </div>
          <div class="product-meta">
            <div class="product-title">${escapeHtml(p.name)}</div>
            <div class="product-sub">${escapeHtml(p.brand)} · ${escapeHtml(p.source)}</div>
          </div>
          <span class="verdict-badge" style="background:${analysis.verdict.bg};color:${analysis.verdict.color};border:1px solid ${analysis.verdict.border}">
            ${analysis.verdict.label}
          </span>
        </button>
      `;
    })
    .join('');

  return `
    <div class="sheet-backdrop" id="modal-backdrop">
      <div class="sheet-panel">
        <div class="sheet-header">
          <h3 class="sheet-title">Rechercher un produit</h3>
          <button class="icon-btn" id="btn-close-modal" aria-label="Fermer">✕</button>
        </div>
        <form class="search-box" id="search-form">
          <input
            type="search"
            id="search-input"
            class="text-input"
            value="${escapeHtml(state.searchQuery)}"
            placeholder="Ex: camembert, saumon, yaourt, thon..."
          />
          <button type="submit" class="btn-go">OK</button>
        </form>
        <div class="product-list">${listHtml}</div>
      </div>
    </div>
  `;
}

function renderProductSheet() {
  if (!state.selectedProduct) return '';
  const prod = state.selectedProduct;
  const analysis = analyzeForPregnancy(prod, state.profile);
  const v = analysis.verdict;
  const isFav = state.favorites.includes(prod.barcode);

  return `
    <div class="sheet-backdrop" id="modal-backdrop">
      <div class="sheet-panel">
        <div class="sheet-header">
          <div style="display:flex;align-items:center;gap:10px;min-width:0">
            <div class="product-thumb" style="width:44px;height:44px">
              ${prod.image ? `<img src="${escapeHtml(prod.image)}" alt="" />` : `<span>${prod.emoji || '🛒'}</span>`}
            </div>
            <div style="min-width:0">
              <div class="product-title">${escapeHtml(prod.name)}</div>
              <div class="product-sub">${escapeHtml(prod.brand)}${prod.quantity ? ` · ${escapeHtml(prod.quantity)}` : ''}</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-shrink:0">
            <button class="icon-btn" id="btn-toggle-fav" title="Ajouter aux favoris">${isFav ? '❤️' : '🤍'}</button>
            <button class="icon-btn" id="btn-close-modal" aria-label="Fermer">✕</button>
          </div>
        </div>

        <div class="verdict-hero" style="background:${v.bg};border-color:${v.border};color:${v.color}">
          <div class="score-circle" style="background:${v.color}">
            <span class="score-num">${analysis.score}</span>
            <span class="score-sub">/100</span>
          </div>
          <div class="verdict-text">
            <h3>${v.label} — ${v.headline}</h3>
            <p>${v.shortDesc}</p>
          </div>
        </div>

        ${
          analysis.alerts.length > 0
            ? `
          <div class="detail-section">
            <h4>Points de vigilance (${analysis.alerts.length})</h4>
            ${analysis.alerts
              .map(
                (a) => `
              <div class="alert-item">
                <div class="alert-icon">${a.icon}</div>
                <div>
                  <div class="alert-title">${escapeHtml(a.title)}</div>
                  <div class="alert-reason">${escapeHtml(a.reason)}</div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        `
            : ''
        }

        ${
          analysis.alternatives.length > 0
            ? `
          <div class="detail-section">
            <h4>Alternatives sûres recommandées</h4>
            <div class="alt-box">
              <ul>
                ${analysis.alternatives.map((alt) => `<li>${escapeHtml(alt)}</li>`).join('')}
              </ul>
            </div>
          </div>
        `
            : ''
        }

        ${
          analysis.positives.length > 0
            ? `
          <div class="detail-section">
            <h4>Points positifs pour la grossesse</h4>
            <div class="alt-box">
              <ul>
                ${analysis.positives.map((pos) => `<li>${escapeHtml(pos)}</li>`).join('')}
              </ul>
            </div>
          </div>
        `
            : ''
        }

        ${
          analysis.tips.length > 0
            ? `
          <div class="detail-section">
            <h4>Conseil personnalisé</h4>
            <div class="ingredients-box" style="color:#2C4034">
              ${analysis.tips.map((t) => `• ${escapeHtml(t)}`).join('<br/>')}
            </div>
          </div>
        `
            : ''
        }

        <div class="detail-section">
          <h4>Ingrédients analysés (${escapeHtml(prod.source || 'Open Food Facts')})</h4>
          <div class="ingredients-box">${escapeHtml(prod.ingredients)}</div>
        </div>

        <div class="detail-section">
          <div class="disclaimer-box">
            En cas de doute ou de pathologie particulière, demandez toujours l’avis de votre sage-femme ou médecin.
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderBottomNav() {
  return `
    <nav class="bottom-nav" aria-label="Navigation principale">
      <button class="nav-item ${state.tab === 'scan' ? 'active' : ''}" data-tab="scan">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/>
          <path d="M7 12h10"/>
        </svg>
        <span>Scan</span>
      </button>
      <button class="nav-item ${state.tab === 'history' ? 'active' : ''}" data-tab="history">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>
          <path d="M3 3v5h5"/>
          <path d="M12 7v5l3 2"/>
        </svg>
        <span>Historique</span>
      </button>
      <button class="nav-item ${state.tab === 'profile' ? 'active' : ''}" data-tab="profile">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="8" r="4"/>
          <path d="M4 20c1.6-3.6 4.8-5 8-5s6.4 1.4 8 5"/>
        </svg>
        <span>Profil</span>
      </button>
    </nav>
  `;
}

function attachEvents() {
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      render();
    });
  });

  document.getElementById('btn-header-profile')?.addEventListener('click', () => {
    state.tab = 'profile';
    render();
  });

  document.getElementById('btn-open-scanner')?.addEventListener('click', openScannerModal);
  document.getElementById('btn-manual-code')?.addEventListener('click', openScannerModal);
  document.getElementById('btn-open-search')?.addEventListener('click', () => {
    state.searchOpen = true;
    state.searchQuery = '';
    state.searchResults = DEMO_PRODUCTS;
    render();
    document.getElementById('search-input')?.focus();
  });

  document.querySelectorAll('[data-demo-barcode]').forEach((el) => {
    el.addEventListener('click', () => {
      const found = DEMO_PRODUCTS.find((p) => p.barcode === el.dataset.demoBarcode);
      if (found) recordScan(found);
    });
  });

  document.querySelectorAll('[data-history-barcode]').forEach((el) => {
    el.addEventListener('click', () => {
      const found = state.history.find((h) => h.product.barcode === el.dataset.historyBarcode);
      if (found) {
        state.selectedProduct = found.product;
        render();
      }
    });
  });

  document.querySelectorAll('[data-search-barcode]').forEach((el) => {
    el.addEventListener('click', () => {
      const found = state.searchResults.find((p) => p.barcode === el.dataset.searchBarcode);
      if (found) recordScan(found);
    });
  });

  document.querySelectorAll('[data-filter]').forEach((el) => {
    el.addEventListener('click', () => {
      state.historyFilter = el.dataset.filter;
      render();
    });
  });

  document.querySelectorAll('[data-trimester]').forEach((el) => {
    el.addEventListener('click', () => {
      state.profile.trimester = Number(el.dataset.trimester);
      saveProfile(state.profile);
      render();
    });
  });

  document.getElementById('toggle-toxo')?.addEventListener('click', () => {
    state.profile.toxoImmune = !state.profile.toxoImmune;
    saveProfile(state.profile);
    render();
  });

  document.getElementById('toggle-diabetes')?.addEventListener('click', () => {
    state.profile.gestationalDiabetes = !state.profile.gestationalDiabetes;
    saveProfile(state.profile);
    render();
  });

  document.querySelectorAll('[data-allergy]').forEach((el) => {
    el.addEventListener('click', () => {
      const key = el.dataset.allergy;
      if (state.profile.allergies.includes(key)) {
        state.profile.allergies = state.profile.allergies.filter((a) => a !== key);
      } else {
        state.profile.allergies = [...state.profile.allergies, key];
      }
      saveProfile(state.profile);
      render();
    });
  });

  document.getElementById('btn-close-modal')?.addEventListener('click', closeModals);
  document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModals();
  });

  document.getElementById('btn-toggle-fav')?.addEventListener('click', () => {
    if (state.selectedProduct) toggleFavorite(state.selectedProduct.barcode);
  });

  document.getElementById('barcode-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('barcode-input');
    if (input?.value) handleBarcodeLookup(input.value);
  });

  document.getElementById('search-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('search-input');
    state.searchQuery = input?.value || '';
    state.searchResults = await searchProductsByName(state.searchQuery);
    render();
  });
}

function render() {
  const app = document.getElementById('app');
  let mainContent = '';
  if (state.tab === 'scan') mainContent = renderScanTab();
  else if (state.tab === 'history') mainContent = renderHistoryTab();
  else mainContent = renderProfileTab();

  app.innerHTML = `
    <div class="app-shell">
      ${renderHeader()}
      <main class="main-scroll">
        ${mainContent}
      </main>
      ${renderBottomNav()}
    </div>
    ${renderScannerModal()}
    ${renderSearchModal()}
    ${renderProductSheet()}
  `;

  attachEvents();
}

// Enregistrement du Service Worker pour l'installation PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
