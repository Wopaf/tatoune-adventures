'use strict';

/* =====================================================================
 *  L'ordinateur de Valentin (grand bureau au centre du repère)
 *  Démarrage façon hacker -> code à 6 chiffres (3 essais, sinon bloqué)
 *  -> bureau : « Mes projets maléfiques », Corbeille, Invite de commandes.
 *  Dans le terminal, « Désactiver le Convertisseur Convex Temporel » -> Oui
 *  lance la fin du jeu (dialogue de la famille, puis crédits).
 * ===================================================================== */
// Code d'accès : la réponse à l'énigme (6 chiffres)
const PC_CODE = '123456';
const PC_TRIES = 3;

const pcEl = $('pc');
const pcView = $('pc-view');
let pcTimers = [];
let pcKeyHandler = null;

const pcLater = (fn, ms) => { const t = setTimeout(fn, ms); pcTimers.push(t); return t; };
function pcClearTimers() { for (const t of pcTimers) clearTimeout(t); pcTimers = []; }

/* Petites icônes du bureau (SVG) */
const PC_ICONS = {
  folder: '<svg viewBox="0 0 48 48"><path d="M4 12h15l4 5h21v23H4z" fill="#ffb02e" stroke="#05060d" stroke-width="2.5" stroke-linejoin="round"/><path d="M4 19h40v21H4z" fill="#ffd166" stroke="#05060d" stroke-width="2.5" stroke-linejoin="round"/></svg>',
  trash: '<svg viewBox="0 0 48 48"><path d="M12 15h24l-2.5 27h-19z" fill="#9aa7d6" stroke="#05060d" stroke-width="2.5" stroke-linejoin="round"/><path d="M9 11h30v5H9zM19 7h10v4H19z" fill="#c7d0f2" stroke="#05060d" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 21v15M28 21v15" stroke="#05060d" stroke-width="2.5" stroke-linecap="round"/></svg>',
  terminal: '<svg viewBox="0 0 48 48"><rect x="4" y="8" width="40" height="32" rx="3" fill="#0b0f24" stroke="#22e4ff" stroke-width="2.5"/><path d="M11 18l7 6-7 6" fill="none" stroke="#22e4ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 31h13" stroke="#ff2e88" stroke-width="3" stroke-linecap="round"/></svg>',
  unlock: '<svg viewBox="0 0 48 48"><rect x="6" y="20" width="36" height="24" rx="3" fill="#ffe23f" stroke="#05060d" stroke-width="2.5" stroke-linejoin="round"/><path d="M15 20v-6a9 9 0 0 1 17.5-3" fill="none" stroke="#05060d" stroke-width="4" stroke-linecap="round"/><path d="M15 20v-6a9 9 0 0 1 17.5-3" fill="none" stroke="#c7d0f2" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="31" r="3.5" fill="#05060d"/><path d="M24 33v5" stroke="#05060d" stroke-width="3" stroke-linecap="round"/></svg>',
  file: '<svg viewBox="0 0 48 48"><path d="M10 4h20l9 9v31H10z" fill="#e9edff" stroke="#05060d" stroke-width="2.5" stroke-linejoin="round"/><path d="M30 4v9h9" fill="#c7d0f2" stroke="#05060d" stroke-width="2.5" stroke-linejoin="round"/><path d="M16 22h17M16 28h17M16 34h11" stroke="#7c4dff" stroke-width="2.5" stroke-linecap="round"/><rect x="14" y="8" width="10" height="8" rx="1" fill="#ff2e88"/></svg>',
};

/* ---------- Ouverture / fermeture ---------- */
function openComputer() {
  const L = G && G.lair;
  if (!L) return;
  state = 'computer';
  mouse.down = false;
  lairActionBtn.classList.add('hidden');
  pcEl.classList.remove('hidden');
  pcBoot();
}

function closeComputer() {
  pcClearTimers();
  pcSetKeys(null);
  pcEl.classList.add('hidden');
  pcEl.classList.remove('arcade');
  pcView.innerHTML = '';
  if (pcArcade) { pcArcade = false; document.querySelector('.pc-brand').textContent = 'VALENTIN·TECH'; }
  if (state === 'computer') state = 'playing';
}

/* Borne d'arcade du bac à sable (sandbox.js) : le même écran, avec un seul jeu ouvert.
 * Fermer la fenêtre du jeu éteint la borne. game : 'mines' | 'snake' */
let pcArcade = false;
function openArcade(game) {
  state = 'computer';
  mouse.down = false;
  pcArcade = true;
  pcEl.classList.remove('hidden');
  pcEl.classList.add('arcade');
  document.querySelector('.pc-brand').textContent = 'TATOUNE·ARCADE';
  pcView.className = 'pc-view desk';
  pcView.innerHTML = `
    <div class="pc-desktop">
      <div class="pc-wall"><span>ARCADE</span></div>
      <div class="pc-windows" id="pc-windows"></div>
      <div class="pc-taskbar">
        <span class="pc-task" id="pc-task"></span>
        <span class="pc-clock" id="pc-clock"></span>
      </div>
    </div>`;
  pcClock();
  if (game === 'snake') pcSnake(); else pcMines();
}

function pcSetKeys(fn) { pcKeyHandler = fn; }
window.addEventListener('keydown', e => {
  if (state !== 'computer' || !pcKeyHandler) return;
  pcKeyHandler(e);
});
$('pc-close').onclick = () => { if (!G?.lair?.finale) closeComputer(); };

/* ---------- 1. Démarrage ---------- */
function pcBoot() {
  pcClearTimers();
  pcSetKeys(null);
  pcView.className = 'pc-view hack';
  pcView.innerHTML = `
    <div class="pc-boot">
      <div class="pc-logo glitch" data-text="VALENTIN-OS">VALENTIN-OS</div>
      <div class="pc-ver">v6.66 · noyau techno-sorcier</div>
      <div class="pc-log" id="pc-log"></div>
      <div class="pc-progress"><i id="pc-bar"></i></div>
      <div class="pc-pct" id="pc-pct">0%</div>
    </div>`;
  const lines = [
    '> Initialisation du noyau temporel.......... <b>OK</b>',
    '> Connexion au Convertisseur convex temporel... <b>OK</b>',
    '> Synchronisation de la boucle n°' + (1000 + (SAVE.stats.wins || 0) * 7) + '..... <b>OK</b>',
    '> Chargement des clones........... <b>1 337 unités</b>',
    '> Pare-feu anti-Tatoune........... <em>ACTIF</em>',
    '> Vérification de l\'identité de l\'opérateur...',
  ];
  const log = $('pc-log');
  lines.forEach((l, i) => pcLater(() => { log.insertAdjacentHTML('beforeend', `<div>${l}</div>`); }, 250 + i * 380));
  const dur = 250 + lines.length * 380 + 300;
  const t0 = performance.now();
  const tick = () => {
    const k = Math.min(1, (performance.now() - t0) / dur);
    const bar = $('pc-bar'), pct = $('pc-pct');
    if (!bar) return;
    bar.style.width = (k * 100).toFixed(0) + '%';
    pct.textContent = Math.floor(k * 100) + '%';
    if (k < 1) pcLater(tick, 30);
    else pcLater(pcDesktop, 350);
  };
  tick();
}

/* ---------- 2. Code d'accès de l'invite de commandes ---------- */
// L'invite de commandes est protégée : 6 chiffres, 3 essais, sinon elle est bloquée pour la visite
function pcAuthBox() {
  const box = $('pc-auth');
  if (box) box.className = 'pc-auth hack';
  return box;
}
function pcLogin() {
  const L = G.lair, box = pcAuthBox();
  if (!box) return;
  L.pcTries = L.pcTries ?? PC_TRIES;
  box.innerHTML = `
    <div class="pc-login">
      <div class="pc-lock">${ico('lock')}</div>
      <div class="pc-title glitch" data-text="ACCÈS RESTREINT">ACCÈS RESTREINT</div>
      <div class="pc-sub">Entrez le code d'accès à 6 chiffres</div>
      <div class="pc-slots" id="pc-slots">${'<span></span>'.repeat(6)}</div>
      <input id="pc-input" class="pc-input" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="Code à 6 chiffres">
      <div class="pc-msg" id="pc-msg"></div>
      <div class="pc-tries" id="pc-tries"></div>
      <button id="pc-ok" class="pc-btn">Valider</button>
    </div>`;
  const input = $('pc-input'), slots = [...$('pc-slots').children];
  const showTries = () => { $('pc-tries').innerHTML = `Essais restants : ${'<b>■</b>'.repeat(L.pcTries)}${'<i>■</i>'.repeat(PC_TRIES - L.pcTries)}`; };
  const paint = () => {
    const v = input.value;
    slots.forEach((s, i) => { s.textContent = v[i] || ''; s.classList.toggle('cur', i === v.length); });
  };
  showTries();
  paint();
  input.oninput = () => { input.value = input.value.replace(/\D/g, '').slice(0, 6); paint(); };
  box.onclick = () => input.focus();
  const submit = () => {
    if (!input.isConnected) { pcDesktopKeys(); return; } // fenêtre fermée ou remplacée
    const v = input.value;
    if (v.length < 6) { pcMsg('Le code comporte 6 chiffres.', 'warn'); return; }
    if (v === PC_CODE) { pcGranted(); return; }
    L.pcTries--;
    showTries();
    input.value = '';
    paint();
    const lg = box.querySelector('.pc-login');
    lg.classList.remove('shake'); void lg.offsetWidth; lg.classList.add('shake');
    if (L.pcTries <= 0) { pcLater(pcLocked, 700); pcMsg('CODE INVALIDE', 'bad'); return; }
    pcMsg(`CODE INVALIDE · ${L.pcTries} essai${L.pcTries > 1 ? 's' : ''} restant${L.pcTries > 1 ? 's' : ''}`, 'bad');
    input.focus();
  };
  $('pc-ok').onclick = e => { e.stopPropagation(); submit(); };
  pcSetKeys(e => {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') submit();
    else if (e.code === 'Escape') closeComputer();
  });
  pcLater(() => input.focus(), 50);
}
function pcMsg(text, kind) {
  const m = $('pc-msg');
  if (m) { m.textContent = text; m.className = 'pc-msg ' + kind; }
}

// Trop d'erreurs : l'invite de commandes est bloquée pour toute la visite
function pcLocked() {
  G.lair.pcLocked = true;
  const box = pcAuthBox();
  if (!box) return;
  box.classList.add('locked');
  box.innerHTML = `
    <div class="pc-login">
      <div class="pc-lock bad">${ico('lock')}</div>
      <div class="pc-title bad glitch" data-text="TERMINAL BLOQUÉ">TERMINAL BLOQUÉ</div>
      <div class="pc-sub">Trop de tentatives. L'invite de commandes est verrouillée.<br>Une alerte a été envoyée à Valentin le Techno-Sorcier.</div>
    </div>`;
  pcDesktopKeys();
}

function pcGranted() {
  G.lair.pcUnlocked = true;
  const box = pcAuthBox();
  if (!box) return;
  box.innerHTML = `
    <div class="pc-login">
      <div class="pc-lock ok">${ico('lock-open')}</div>
      <div class="pc-title ok glitch" data-text="ACCÈS AUTORISÉ">ACCÈS AUTORISÉ</div>
      <div class="pc-sub">Bienvenue, Valentin.</div>
    </div>`;
  pcSetKeys(null);
  pcLater(() => { if (box.isConnected) pcOpenTerminal(); else pcDesktopKeys(); }, 1200);
}

/* ---------- 3. Bureau ---------- */
function pcClock() {
  const c = $('pc-clock');
  if (!c) return;
  const d = new Date();
  c.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} · boucle ∞`;
  pcLater(pcClock, 10000);
}
function pcDesktop() {
  pcView.className = 'pc-view desk';
  pcView.innerHTML = `
    <div class="pc-desktop">
      <div class="pc-wall"><span>VALENTIN-OS</span></div>
      <div class="pc-icons">
        <button class="pc-icon" data-app="projects">${PC_ICONS.folder}<span>Mes projets maléfiques</span></button>
        <button class="pc-icon" data-app="photos">${PC_ICONS.folder}<span>Photos maléfiques</span></button>
        <button class="pc-icon" data-app="trash">${PC_ICONS.trash}<span>Corbeille</span></button>
        <button class="pc-icon" data-app="terminal">${PC_ICONS.terminal}<span>Invite de commandes</span></button>
        <button class="pc-icon" data-app="sandbox">${PC_ICONS.unlock}<span>Débloqué Bac à sable</span></button>
      </div>
      <div class="pc-windows" id="pc-windows"></div>
      <div class="pc-taskbar">
        <button class="pc-start" id="pc-start">${ico('top-hat')} Démarrer</button>
        <div class="pc-startmenu hidden" id="pc-startmenu">
          <div class="pc-sm-head">${ico('top-hat')} Valentin</div>
          <button data-app="mines"><span class="pc-sm-ico">💣</span> Démineur</button>
          <button data-app="snake"><span class="pc-sm-ico">🐍</span> Snake</button>
          <hr>
          <button data-app="projects">${PC_ICONS.folder} Mes projets maléfiques</button>
          <button data-app="photos">${PC_ICONS.folder} Photos maléfiques</button>
          <button data-app="terminal">${PC_ICONS.terminal} Invite de commandes</button>
          <button data-app="sandbox">${PC_ICONS.unlock} Débloqué Bac à sable</button>
          <button data-app="trash">${PC_ICONS.trash} Corbeille</button>
        </div>
        <span class="pc-task" id="pc-task"></span>
        <span class="pc-clock" id="pc-clock"></span>
      </div>
    </div>`;
  pcClock();
  for (const b of pcView.querySelectorAll('.pc-icon')) b.ondblclick = b.onclick = () => pcOpenApp(b.dataset.app);
  $('pc-start').onclick = e => { e.stopPropagation(); $('pc-startmenu').classList.toggle('hidden'); };
  for (const b of $('pc-startmenu').querySelectorAll('button')) b.onclick = () => pcOpenApp(b.dataset.app);
  pcView.querySelector('.pc-desktop').addEventListener('pointerdown', e => { if (!e.target.closest('#pc-startmenu, #pc-start')) pcCloseStart(); });
  pcSetKeys(e => { if (e.code === 'Escape') closeComputer(); });
}

/* Fenêtre (une seule à la fois) : taille fixe, centrée, déplaçable par sa barre de titre */
function pcWindow(title, icon, body, cls = '', size = { w: 620, h: 380 }) {
  const w = $('pc-windows');
  pcCloseStart();
  w.innerHTML = `
    <div class="pc-win ${cls}">
      <div class="pc-win-bar"><span class="pc-win-ico">${icon}</span><span>${title}</span><button class="pc-win-x" title="Fermer">✕</button></div>
      <div class="pc-win-body">${body}</div>
    </div>`;
  const win = w.querySelector('.pc-win');
  const W = w.clientWidth, H = w.clientHeight;
  const ww = Math.min(size.w, W - 20), wh = Math.min(size.h, H - 20);
  win.style.width = ww + 'px'; win.style.height = wh + 'px';
  win.style.left = Math.round((W - ww) / 2) + 'px'; win.style.top = Math.round((H - wh) / 2) + 'px';
  // Déplacement à la souris (la fenêtre reste dans l'écran)
  const bar = win.querySelector('.pc-win-bar');
  bar.addEventListener('pointerdown', e => {
    if (e.target.closest('.pc-win-x')) return;
    e.preventDefault();
    bar.setPointerCapture(e.pointerId);
    const ox = e.clientX - win.offsetLeft, oy = e.clientY - win.offsetTop;
    const move = ev => {
      win.style.left = clamp(ev.clientX - ox, -ww + 80, w.clientWidth - 80) + 'px';
      win.style.top = clamp(ev.clientY - oy, 0, w.clientHeight - 30) + 'px';
    };
    const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.classList.remove('drag'); };
    bar.classList.add('drag');
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
  });
  $('pc-task').innerHTML = `<span class="pc-win-ico">${icon}</span> ${title}`;
  win.querySelector('.pc-win-x').onclick = () => {
    if (pcArcade) { closeComputer(); return; } // borne d'arcade : on l'éteint
    pcClearTimers();
    w.innerHTML = '';
    $('pc-task').innerHTML = '';
    pcClock();
    pcDesktopKeys();
  };
  return win;
}
function pcCloseStart() { $('pc-startmenu')?.classList.add('hidden'); }
function pcDesktopKeys() { pcSetKeys(e => { if (e.code === 'Escape') closeComputer(); }); }

function pcOpenApp(app) {
  pcClearTimers();
  if (app === 'projects') {
    const files = ['MechaChaton', 'Laser Orbital', 'Programme Pirate'];
    const win = pcWindow('Mes projets maléfiques', PC_ICONS.folder, `
      <div class="pc-explorer">
        <div class="pc-ex-side"><b>Ce PC</b><span>Bureau</span><span class="on">Mes projets maléfiques</span><span>Téléchargements</span><span>Plans_secrets</span></div>
        <div class="pc-ex-main">
          <div class="pc-ex-path">C:\\Valentin\\Mes projets maléfiques</div>
          <div class="pc-ex-files">${files.map(f => `<button class="pc-file">${PC_ICONS.file}<span>${f}</span></button>`).join('')}</div>
          <div class="pc-ex-status" id="pc-status">${files.length} éléments</div>
        </div>
      </div>`);
    for (const f of win.querySelectorAll('.pc-file')) {
      f.onclick = f.ondblclick = () => {
        const s = $('pc-status');
        s.textContent = `Impossible d'ouvrir « ${f.textContent.trim()} » : fichier chiffré par Valentin.`;
        s.className = 'pc-ex-status bad';
        f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
      };
    }
    pcDesktopKeys();
  } else if (app === 'trash') {
    pcWindow('Corbeille', PC_ICONS.trash, `
      <div class="pc-explorer">
        <div class="pc-ex-main">
          <div class="pc-ex-path">C:\\Corbeille</div>
          <div class="pc-ex-empty">La corbeille est vide.<br><small>Valentin ne jette jamais rien : il recycle tout en clones.</small></div>
        </div>
      </div>`);
    pcDesktopKeys();
  } else if (app === 'photos') {
    pcPhotos();
  } else if (app === 'mines') {
    pcMines();
  } else if (app === 'snake') {
    pcSnake();
  } else if (app === 'sandbox') {
    pcUnlockSandbox();
  } else if (app === 'terminal') {
    const L = G.lair;
    if (L.pcUnlocked) { pcOpenTerminal(); return; }
    pcWindow('Invite de commandes', PC_ICONS.terminal, '<div class="pc-auth hack" id="pc-auth"></div>', 'term', { w: 720, h: 500 });
    if (L.pcLocked) pcLocked();
    else pcLogin();
  }
}

/* ---------- Programme « Débloqué Bac à sable » : débloque le mode Bac à sable (modes.js) ---------- */
function pcUnlockSandbox() {
  pcWindow('Débloqué Bac à sable', PC_ICONS.unlock, '<div class="pc-term" id="pc-term"></div>', 'term', { w: 620, h: 340 });
  const term = $('pc-term');
  const lines = SAVE.sandboxUnlocked ? [
    '<span class="pc-ps">C:\\Valentin&gt;</span> debloque_bac_a_sable.exe',
    '<span class="pc-ok">✔ Le mode Bac à sable est déjà débloqué.</span>',
    'Retrouve-le dans « Lancer une partie ».',
  ] : [
    '<span class="pc-ps">C:\\Valentin&gt;</span> debloque_bac_a_sable.exe',
    'Recherche du module « Bac à sable »..........',
    'Contournement du verrou de Valentin..........',
    '<span class="pc-bar-txt">[██████████] 100%</span>',
    '<span class="pc-hl">MODE BAC À SABLE : DÉBLOQUÉ</span>',
    '<span class="pc-ok">Salle de jeux et salle d\'entraînement disponibles dans « Lancer une partie ».</span>',
  ];
  let i = 0;
  const next = () => {
    if (!$('pc-term')) return;
    if (i >= lines.length) {
      if (!SAVE.sandboxUnlocked) {
        SAVE.sandboxUnlocked = true;
        persist();
        playSfx('levelup');
        toast(`${ico('gamepad-2')} Mode <b>Bac à sable</b> débloqué !`, 'ok');
      }
      return;
    }
    term.insertAdjacentHTML('beforeend', `<div class="pc-line">${lines[i++]}</div>`);
    term.scrollTop = term.scrollHeight;
    pcLater(next, SAVE.sandboxUnlocked ? 120 : 380);
  };
  next();
  pcDesktopKeys();
}

/* ---------- 4. Invite de commandes ---------- */
function pcOpenTerminal() {
  pcWindow('Invite de commandes', PC_ICONS.terminal, '<div class="pc-term" id="pc-term"></div>', 'term', { w: 720, h: 440 });
  pcTerminal();
}
function pcTerminal() {
  const term = $('pc-term');
  const print = (lines, done, speed = 110) => {
    pcSetKeys(e => { if (e.code === 'Escape') closeComputer(); });
    let i = 0;
    const next = () => {
      if (!$('pc-term')) return;
      if (i >= lines.length) { done && done(); return; }
      term.insertAdjacentHTML('beforeend', `<div class="pc-line">${lines[i++]}</div>`);
      term.scrollTop = term.scrollHeight;
      pcLater(next, speed);
    };
    next();
  };
  // Propose des choix numérotés (clic ou touches 1, 2, 3)
  const ask = (options, onPick) => {
    const box = document.createElement('div');
    box.className = 'pc-choices';
    box.innerHTML = options.map((o, i) => `<button class="pc-choice" data-i="${i}"><b>[${i + 1}]</b> ${o}</button>`).join('');
    term.appendChild(box);
    term.scrollTop = term.scrollHeight;
    let picked = false;
    const pick = i => {
      if (picked || !options[i]) return;
      picked = true;
      for (const b of box.querySelectorAll('.pc-choice')) b.disabled = true;
      box.querySelector(`[data-i="${i}"]`).classList.add('on');
      term.insertAdjacentHTML('beforeend', `<div class="pc-line"><span class="pc-ps">C:\\Valentin&gt;</span> ${i + 1}</div>`);
      onPick(i);
    };
    for (const b of box.querySelectorAll('.pc-choice')) b.onclick = () => pick(+b.dataset.i);
    pcSetKeys(e => {
      const d = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
      if (d !== undefined) pick(d);
      else if (e.code === 'Escape') closeComputer();
    });
  };
  const menu = () => {
    print(['', '<span class="pc-hl">=== CONSOLE DE CONTRÔLE DU REPÈRE ===</span>', 'Choisissez une opération :'], () => ask([
      'Déclencher le PistoLaser Orbital',
      'Lancer le Convertisseur Convex Temporel',
      'Désactiver le Convertisseur Convex Temporel',
    ], i => [laser, launch, disable][i]()));
  };
  const laser = () => {
    print(['', '<span class="pc-warn">⚠ PistoLaser Orbital : en attente de confirmation.</span>'], () => ask([
      'Validation du PistoLaser Orbital',
      'Annuler le déclenchement du PistoLaser Orbital',
    ], i => print([i === 0
      ? '<span class="pc-ok">✔ Validation enregistrée. Le PistoLaser Orbital est prêt… mais aucune cible n\'est définie.</span>'
      : '<span class="pc-ok">✔ Déclenchement du PistoLaser Orbital annulé.</span>'], menu)));
  };
  const launch = () => {
    print(['', 'Voulez-vous lancer le Convertisseur Convex Temporel ?', 'Tout reviendra au début de la boucle temporelle.'], () => ask(['Oui', 'Non'],
      i => print([i === 0
        ? '<span class="pc-warn">Le Convertisseur Convex Temporel est déjà en marche. La boucle temporelle est active.</span>'
        : '<span class="pc-ok">✔ Opération annulée.</span>'], menu)));
  };
  const disable = () => {
    print(['', 'Voulez-vous désactiver le Convertisseur Convex Temporel ?', 'Aucune boucle temporelle ne se lancera plus automatiquement.'], () => ask(['Oui', 'Non'], i => {
      if (i === 1) { print(['<span class="pc-ok">✔ Opération annulée.</span>'], menu); return; }
      G.lair.finale = true;
      print([
        'Arrêt du module temporel..........',
        '<span class="pc-bar-txt">[██████████] 100%</span>',
        '<span class="pc-hl">CONVERTISSEUR CONVEX TEMPOREL : HORS LIGNE</span>',
        '<span class="pc-ok">La boucle temporelle est rompue.</span>',
      ], () => pcLater(() => { closeComputer(); startFinale(); }, 1600), 420);
    }));
  };
  print([
    'VALENTIN-OS [version 6.66.1337]',
    '(c) Techno-Sorcellerie Industries. Tous droits maléfiques réservés.',
    '',
    '<span class="pc-ps">C:\\Valentin&gt;</span> cd repere',
    '<span class="pc-ps">C:\\Valentin\\repere&gt;</span> console.exe --admin',
    'Chargement de la console de contrôle...',
  ], menu, 160);
}

/* ---------- 5. Fin du jeu ---------- */
// La famille vient entourer Tatoune, dialogue de félicitations, puis crédits
function startFinale() {
  const L = G.lair;
  L.finale = true;
  L.cutscene = true;
  L.finaleT = 0;
  L.dialogueStarted = true; // pas de dialogue d'indice ensuite
  if (!L.freed) { L.freed = true; L.freeT = 99; } // les capsules s'ouvrent d'un coup
  L.family.forEach((f, i) => {
    const a = -Math.PI / 2 + (i / L.family.length) * TAU;
    f.sx = f.x; f.sy = f.y;
    f.tx = player.x + Math.cos(a) * 130;
    f.ty = player.y + Math.sin(a) * 110;
  });
  G.shake = 14;
  showBanner('Le convertisseur est désactivé !');
}

function updateFinale(dt) {
  const L = G.lair;
  if (!L.finale || L.finaleDialogue) return;
  L.finaleT += dt;
  const k = clamp(L.finaleT / 1.6, 0, 1), e = 1 - (1 - k) * (1 - k);
  for (const f of L.family) { f.x = f.sx + (f.tx - f.sx) * e; f.y = f.sy + (f.ty - f.sy) * e; }
  if (L.finaleT >= 2) {
    L.finaleDialogue = true;
    startDialogue({ lines: [
      ['capucine', 'Tatoune… Tu as réussi. La machine est vraiment éteinte !'],
      ['therese', "Plus de boucle, plus de retour en arrière. Valentin ne pourra plus jamais remonter le temps."],
      ['jeje', "Tu l'as battu encore, et encore, et encore… sans jamais abandonner. Quel champion !"],
      ['adelaide', "Et tu as résolu l'énigme. Je savais que tu y arriverais."],
      ['loanne', "On est tellement fiers de toi, Tatoune. Merci de nous avoir ramenés."],
      ['tatoune', "C'est vous qui m'avez donné la force de continuer. On rentre à la maison ?"],
      ['capucine', "On rentre à la maison !"],
    ] }, () => {
      showOnly(null);
      SAVE.converterOff = true; // le jeu est terminé
      persist();
      showCredits();
    });
  }
}

function showCredits() {
  state = 'credits';
  const el = $('credits');
  el.classList.remove('hidden', 'roll');
  void el.offsetWidth;
  el.classList.add('roll');
  pcLater(() => $('credits-continue').classList.add('show'), 4000);
}
$('credits-continue').onclick = () => {
  $('credits').classList.add('hidden');
  $('credits-continue').classList.remove('show');
  ui.hud.classList.remove('lair');
  state = 'playing';
  G.lair = null;
  gameOver();
};

/* ---------- Mini-jeu : Démineur (9 × 9, 10 mines) ---------- */
function pcMines() {
  const N = 9, MINES = 10, CELL = 30;
  const win = pcWindow('Démineur', '<span class="pc-sm-ico">💣</span>', `
    <div class="pc-game">
      <div class="pc-game-bar"><span id="mn-left">💣 ${MINES}</span><button class="pc-btn small" id="mn-new">🙂 Nouvelle partie</button><span id="mn-time">⏱ 0</span></div>
      <div class="mn-grid" id="mn-grid" style="grid-template-columns: repeat(${N}, ${CELL}px)"></div>
      <div class="pc-game-msg" id="mn-msg">Clic gauche : révéler · clic droit : drapeau</div>
    </div>`, 'game', { w: N * CELL + 60, h: N * CELL + 150 });
  let cells, started, over, revealed, t0, flags;
  const grid = $('mn-grid');
  const at = (x, y) => (x >= 0 && y >= 0 && x < N && y < N ? cells[y * N + x] : null);
  const around = c => { const r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = at(c.x + dx, c.y + dy); if (n && n !== c) r.push(n); } return r; };
  const reset = () => {
    pcClearTimers(); pcClock();
    cells = []; started = false; over = false; revealed = 0; flags = 0;
    grid.innerHTML = '';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const el = document.createElement('button');
      el.className = 'mn-cell';
      const c = { x, y, mine: false, n: 0, open: false, flag: false, el };
      el.onclick = () => open(c);
      el.oncontextmenu = e => { e.preventDefault(); flag(c); };
      cells.push(c); grid.appendChild(el);
    }
    $('mn-left').textContent = `💣 ${MINES}`; $('mn-time').textContent = '⏱ 0';
    $('mn-new').textContent = '🙂 Nouvelle partie';
    $('mn-msg').textContent = 'Clic gauche : révéler · clic droit : drapeau';
    $('mn-msg').className = 'pc-game-msg';
  };
  const place = first => { // la première case et ses voisines ne sont jamais minées
    const safe = new Set([first, ...around(first)]);
    let k = 0;
    while (k < MINES) { const c = cells[Math.floor(Math.random() * cells.length)]; if (!c.mine && !safe.has(c)) { c.mine = true; k++; } }
    for (const c of cells) c.n = around(c).filter(n => n.mine).length;
    started = true; t0 = performance.now();
    const tick = () => { if (over) return; $('mn-time').textContent = '⏱ ' + Math.floor((performance.now() - t0) / 1000); pcLater(tick, 500); };
    tick();
  };
  const open = c => {
    if (over || c.open || c.flag) return;
    if (!started) place(c);
    c.open = true; revealed++;
    c.el.classList.add('open');
    if (c.mine) {
      over = true; c.el.classList.add('boom');
      for (const m of cells) if (m.mine) { m.el.textContent = '💣'; m.el.classList.add('open'); }
      $('mn-new').textContent = '😵 Rejouer';
      $('mn-msg').textContent = 'BOUM ! Une mine de Valentin…'; $('mn-msg').className = 'pc-game-msg bad';
      return;
    }
    if (c.n) { c.el.textContent = c.n; c.el.dataset.n = c.n; }
    else for (const n of around(c)) open(n);
    if (!over && revealed === N * N - MINES) {
      over = true;
      $('mn-new').textContent = '😎 Rejouer';
      $('mn-msg').textContent = 'Gagné ! Toutes les mines sont désamorcées.'; $('mn-msg').className = 'pc-game-msg ok';
    }
  };
  const flag = c => {
    if (over || c.open) return;
    c.flag = !c.flag; flags += c.flag ? 1 : -1;
    c.el.textContent = c.flag ? '🚩' : '';
    $('mn-left').textContent = `💣 ${MINES - flags}`;
  };
  $('mn-new').onclick = reset;
  reset();
  pcDesktopKeys();
  return win;
}

/* ---------- Mini-jeu : Snake (flèches ou ZQSD) ---------- */
function pcSnake() {
  const COLS = 22, ROWS = 16, C = 20;
  pcWindow('Snake', '<span class="pc-sm-ico">🐍</span>', `
    <div class="pc-game">
      <div class="pc-game-bar"><span id="sn-score">Score : 0</span><button class="pc-btn small" id="sn-new">Rejouer</button><span id="sn-best">Record : ${SAVE.snakeBest || 0}</span></div>
      <canvas id="sn-canvas" class="sn-canvas" width="${COLS * C}" height="${ROWS * C}"></canvas>
      <div class="pc-game-msg" id="sn-msg">Flèches ou ZQSD pour diriger le serpent</div>
    </div>`, 'game', { w: COLS * C + 40, h: ROWS * C + 140 });
  const cv = $('sn-canvas'), g = cv.getContext('2d');
  let snake, dir, next, food, score, over;
  const place = () => {
    do food = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
    while (snake.some(p => p.x === food.x && p.y === food.y));
  };
  const draw = () => {
    g.fillStyle = '#03040b'; g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = 'rgba(34,228,255,0.06)';
    for (let x = 0; x <= COLS; x++) { g.beginPath(); g.moveTo(x * C, 0); g.lineTo(x * C, cv.height); g.stroke(); }
    for (let y = 0; y <= ROWS; y++) { g.beginPath(); g.moveTo(0, y * C); g.lineTo(cv.width, y * C); g.stroke(); }
    g.fillStyle = '#ff2e88'; g.shadowColor = '#ff2e88'; g.shadowBlur = 10;
    g.beginPath(); g.arc(food.x * C + C / 2, food.y * C + C / 2, C * 0.35, 0, TAU); g.fill();
    g.shadowColor = '#22e4ff';
    snake.forEach((p, i) => {
      g.fillStyle = i === 0 ? '#ffffff' : `rgba(34,228,255,${1 - i / (snake.length + 6)})`;
      g.fillRect(p.x * C + 2, p.y * C + 2, C - 4, C - 4);
    });
    g.shadowBlur = 0;
  };
  const step = () => {
    if (over || !$('sn-canvas')) return;
    dir = next;
    const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (h.x < 0 || h.y < 0 || h.x >= COLS || h.y >= ROWS || snake.some(p => p.x === h.x && p.y === h.y)) {
      over = true;
      if (score > (SAVE.snakeBest || 0)) { SAVE.snakeBest = score; persist(); $('sn-best').textContent = 'Record : ' + score; }
      $('sn-msg').textContent = `Perdu ! Score : ${score}. Espace ou « Rejouer » pour recommencer.`; $('sn-msg').className = 'pc-game-msg bad';
      draw();
      return;
    }
    snake.unshift(h);
    if (h.x === food.x && h.y === food.y) { score++; $('sn-score').textContent = 'Score : ' + score; place(); }
    else snake.pop();
    draw();
    pcLater(step, Math.max(60, 130 - score * 3));
  };
  const reset = () => {
    pcClearTimers(); pcClock();
    snake = [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }];
    dir = next = { x: 1, y: 0 }; score = 0; over = false;
    $('sn-score').textContent = 'Score : 0';
    $('sn-msg').textContent = 'Flèches ou ZQSD pour diriger le serpent'; $('sn-msg').className = 'pc-game-msg';
    place(); draw();
    pcLater(step, 400);
  };
  const DIRS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  pcSetKeys(e => {
    const d = DIRS[e.code];
    if (d) {
      e.preventDefault();
      if (d[0] !== -dir.x || d[1] !== -dir.y) next = { x: d[0], y: d[1] }; // pas de demi-tour
    } else if (e.code === 'Space' && over) reset();
    else if (e.code === 'Escape') closeComputer();
  });
  $('sn-new').onclick = e => { e.currentTarget.blur(); reset(); };
  reset();
}

/* ---------- Dossier « Photos maléfiques » et visionneuse ---------- */
const PC_PHOTOS = ['assets/img1.jpg', 'assets/img2.jpg', 'assets/img3.jpg'];
const photoName = src => src.split('/').pop();

function pcPhotos() {
  const win = pcWindow('Photos maléfiques', PC_ICONS.folder, `
    <div class="pc-explorer">
      <div class="pc-ex-side"><b>Ce PC</b><span>Bureau</span><span>Mes projets maléfiques</span><span class="on">Photos maléfiques</span><span>Téléchargements</span></div>
      <div class="pc-ex-main">
        <div class="pc-ex-path">C:\\Valentin\\Photos maléfiques</div>
        <div class="pc-ex-files">${PC_PHOTOS.map((src, i) => `
          <button class="pc-file pc-photo" data-i="${i}"><img src="${src}" alt="" draggable="false"><span>${photoName(src)}</span></button>`).join('')}</div>
        <div class="pc-ex-status">${PC_PHOTOS.length} éléments · double-clic pour ouvrir</div>
      </div>
    </div>`, '', { w: 640, h: 400 });
  for (const b of win.querySelectorAll('.pc-photo')) b.onclick = b.ondblclick = () => pcViewer(+b.dataset.i);
  pcDesktopKeys();
}

// Visionneuse : photo en grand, flèches pour passer à la suivante, retour au dossier
function pcViewer(i) {
  const win = pcWindow(`${photoName(PC_PHOTOS[i])} – Visionneuse`, '<span class="pc-sm-ico">🖼️</span>', `
    <div class="pc-viewer">
      <div class="pc-vw-stage"><img id="pc-vw-img" src="${PC_PHOTOS[i]}" alt="" draggable="false"></div>
      <div class="pc-vw-bar">
        <button class="pc-btn small" id="pc-vw-back">⟵ Dossier</button>
        <button class="pc-btn small" id="pc-vw-prev" title="Précédente (←)">◀</button>
        <span id="pc-vw-count">${i + 1} / ${PC_PHOTOS.length}</span>
        <button class="pc-btn small" id="pc-vw-next" title="Suivante (→)">▶</button>
      </div>
    </div>`, 'viewer', { w: 960, h: 600 });
  const show = k => {
    i = (k + PC_PHOTOS.length) % PC_PHOTOS.length;
    $('pc-vw-img').src = PC_PHOTOS[i];
    $('pc-vw-count').textContent = `${i + 1} / ${PC_PHOTOS.length}`;
    win.querySelector('.pc-win-bar span:nth-child(2)').textContent = `${photoName(PC_PHOTOS[i])} – Visionneuse`;
    $('pc-task').innerHTML = `<span class="pc-win-ico"><span class="pc-sm-ico">🖼️</span></span> ${photoName(PC_PHOTOS[i])}`;
  };
  $('pc-vw-prev').onclick = () => show(i - 1);
  $('pc-vw-next').onclick = () => show(i + 1);
  $('pc-vw-back').onclick = pcPhotos;
  pcSetKeys(e => {
    if (e.code === 'ArrowLeft') show(i - 1);
    else if (e.code === 'ArrowRight') show(i + 1);
    else if (e.code === 'Escape') closeComputer();
  });
}
