'use strict';

/* =====================================================================
 *  Didacticiel : une courte partie guidée, avec le vrai moteur de jeu (game.js).
 *  Toujours disponible : bandeau au-dessus des modes de jeu (écran « Choisis ton mode de jeu »).
 *  Pensé pour les enfants : il prend son temps.
 *   - chaque étape commence par une grande fiche d'explication ; le jeu attend
 *     que le joueur clique « J'ai compris » (ou Entrée / Espace / A) ;
 *   - une étape n'est validée que quand le joueur a vraiment fait l'action ;
 *   - Loane ne tire pas avant la dernière vague (sinon elle ferait le travail à sa place) ;
 *   - on vise d'abord des cibles immobiles, puis des clones qui avancent lentement.
 *  Pas de vagues automatiques, Tatoune ne peut pas mourir, rien n'est compté
 *  dans les statistiques ni dans les scores.
 * ===================================================================== */
const TUTO_DONE_PAUSE = 1.6; // s : « Bravo ! » affiché avant l'étape suivante

// Ennemis du didacticiel, en éventail autour de Tatoune, à la distance d.
// still : immobiles (cibles d'entraînement) ; slow : multiplicateur de vitesse
function tutoSpawn(t, keys, d, { still = false, slow = 1, arc = TAU, from = rand(0, TAU) } = {}) {
  keys.forEach((key, i) => {
    const a = from + (arc >= TAU ? (i / keys.length) * TAU : (i / Math.max(1, keys.length - 1) - 0.5) * arc);
    const e = spawnEnemy(key, player.x + Math.cos(a) * d, player.y + Math.sin(a) * d);
    if (!e) return;
    e.speed = still ? 0 : e.speed * slow;
    t.foes.push(e);
  });
}
const tutoAlive = t => t.foes.filter(e => !e.dead).length;
const upgradeCount = () => Object.values(G.upgrades).reduce((a, b) => a + b, 0);
const DIRS = [['up', '↑', 'en haut'], ['left', '←', 'à gauche'], ['down', '↓', 'en bas'], ['right', '→', 'à droite']];
// Pose un bonus (potion « heart », aimant « magnet », coffre « box ») à la distance d de Tatoune, dans la direction a.
// Renvoie l'objet : il passe à dead = true quand Tatoune le ramasse.
function tutoPickup(kind, d, a) {
  const p = { x: player.x + Math.cos(a) * d, y: player.y + Math.sin(a) * d, kind, t: 0 };
  pushPickup(p);
  return p;
}

const TUTO_STEPS = [
  {
    title: 'Se déplacer',
    get intro() {
      return `Voici Tatoune, au milieu de l'écran. Pour le faire marcher, ${ctl(`utilise les touches
      <kbd>Z</kbd> <kbd>Q</kbd> <kbd>S</kbd> <kbd>D</kbd> ou les flèches du clavier`, 'utilise le <b>joystick gauche</b> (ou la croix)')}.<br>Essaie d'aller <b>en haut, en bas, à gauche et à droite</b>.`;
    },
    text: 'Va dans les 4 directions :',
    say: 'Bouge un peu, que je voie !',
    start(t) { t.lx = player.x; t.ly = player.y; t.d = { up: 0, down: 0, left: 0, right: 0 }; },
    extra: () => `<div class="tuto-dirs">${DIRS.map(([k, a]) => `<span data-d="${k}">${a}</span>`).join('')}</div>`,
    update(t) {
      const dx = player.x - t.lx, dy = player.y - t.ly;
      t.lx = player.x; t.ly = player.y;
      if (Math.abs(dx) > Math.abs(dy)) t.d[dx > 0 ? 'right' : 'left'] += Math.abs(dx);
      else if (dy) t.d[dy > 0 ? 'down' : 'up'] += Math.abs(dy);
      let n = 0;
      for (const [k] of DIRS) {
        const ok = t.d[k] >= 160;
        n += ok;
        document.querySelector(`.tuto-dirs [data-d="${k}"]`)?.classList.toggle('ok', ok);
      }
      return n / 4;
    },
  },
  {
    title: 'Viser',
    get intro() {
      return ctl(`Le <b>viseur</b> suit ta souris : bouge la souris pour viser.<br>
      Pour tirer, <b>reste appuyé sur le clic gauche</b>.<br>`, `Le <b>viseur</b> tourne autour de Tatoune : vise avec le <b>joystick droit</b>.<br>
      Pour tirer, <b>reste appuyé sur <kbd>R2</kbd></b> (ou <kbd>R1</kbd>).<br>`)
        + 'Trois Mini Valentin en carton sont apparus. Ils ne bougent pas : vise-les et détruis-les tous les trois !';
    },
    get text() {
      return ctl('Vise avec la souris et reste appuyé sur le clic gauche pour tirer.', 'Vise avec le joystick droit et reste appuyé sur <kbd>R2</kbd> pour tirer.')
        + ' Détruis les 3 cibles immobiles.';
    },
    say: 'Vise bien, ils ne bougent pas !',
    start(t) {
      t.foes = [];
      tutoSpawn(t, ['minival', 'minival', 'minival'], 340, { still: true, arc: 2.2, from: -Math.PI / 2 });
      t.n = t.foes.length;
    },
    update(t) { return 1 - tutoAlive(t) / t.n; },
  },
  {
    title: 'Cibles en mouvement',
    get intro() {
      return `Bravo ! Maintenant, trois clones vont <b>marcher vers toi</b>, doucement.<br>
      Vise-les ${ctl('avec la souris', 'avec le joystick droit')} et tire avant qu'ils ne te touchent.
      S'ils arrivent trop près, recule ${ctl('avec <kbd>Z</kbd> <kbd>Q</kbd> <kbd>S</kbd> <kbd>D</kbd>', 'avec le joystick gauche')} tout en tirant !`;
    },
    text: 'Détruis les 3 clones qui avancent. Tu peux reculer en tirant.',
    say: 'Ils arrivent, vise-les !',
    start(t) {
      t.foes = [];
      tutoSpawn(t, ['minival', 'minival', 'minival'], 560, { slow: 0.45 });
      t.n = t.foes.length;
    },
    update(t) { return 1 - tutoAlive(t) / t.n; },
  },
  {
    title: 'Le chargeur',
    intro: `Regarde le <b>cercle autour de ton viseur</b> : ce sont les balles de ton chargeur.
      Chaque tir en utilise une.<br>Quand le chargeur est vide, <b>Tatoune recharge tout seul</b> :
      le cercle se remplit, et pendant ce temps tu ne peux pas tirer.<br>
      Tire jusqu'à vider ton chargeur et regarde-le se recharger !`,
    text: 'Tire jusqu\'à vider ton chargeur (le cercle autour du viseur), puis attends le rechargement automatique.',
    say: 'Vide ton chargeur !',
    start(t) { t.reloading = false; t.reloaded = false; player.ammo = magSize(); player.reloadT = 0; },
    update(t) {
      if (player.reloadT > 0) t.reloading = true;
      else if (t.reloading) t.reloaded = true;
      if (t.reloaded) return 1;
      return t.reloading ? 0.7 + 0.3 * (1 - player.reloadT / player.reloadDur) : 0.7 * (1 - player.ammo / magSize());
    },
  },
  {
    id: 'xp',
    title: "Ramasser l'XP",
    intro: `Quand un ennemi est détruit, il laisse des <b>orbes d'expérience</b> (XP).<br>
      Marche dessus pour les ramasser : la <b>barre bleue sous tes points de vie</b> se remplit.
      Quand elle est pleine, tu montes de niveau !<br>Des orbes sont apparues autour de toi : va les chercher.`,
    text: "Marche sur les orbes d'XP pour les ramasser et remplir la barre bleue.",
    say: 'Ramasse les orbes !',
    start(t) {
      // Les orbes ne donnent pas d'XP dans le didacticiel : ici, la barre se remplit d'un sixième par orbe
      // ramassée (tutoOrb), et la dernière fait monter de niveau
      t.got = 0; t.need = TUTO_XP_ORBS; t.leveled = false;
      player.xp = 0;
      for (let i = 0; i < TUTO_XP_ORBS; i++) {
        const a = (i / TUTO_XP_ORBS) * TAU;
        addOrb({ x: player.x + Math.cos(a) * 280, y: player.y + Math.sin(a) * 280, v: 1, vx: 0, vy: 0, attract: false, sp: 0, n: 1 });
      }
    },
    update(t) { return t.leveled ? 1 : t.got / t.need; },
  },
  {
    // Pas de fiche : la consigne s'affiche en même temps que les cartes d'atouts (tutoBeforeLevelUp)
    title: 'Choisir un atout',
    get text() {
      return 'Tu as gagné un niveau ! Lis les 3 cartes et ' + ctl('clique sur celle que tu préfères (ou touches <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>)',
        'choisis celle que tu préfères avec le joystick gauche, puis appuie sur <kbd>A</kbd>') + '. Ton atout te rend plus fort jusqu\'à la fin de la partie.';
    },
    say: 'Choisis bien ton atout !',
    noIntro: true,
    start(t) { t.n = upgradeCount(); },
    update(t) { return upgradeCount() > t.n && G.pendingLevels <= 0 ? 1 : 0; },
  },
  {
    title: 'Le gadget',
    intro: `En bas de l'écran, le <b>losange</b> est ton gadget : un pouvoir spécial.<br>
      Appuie sur <kbd>Espace</kbd> pour l'utiliser.<br>
      Ensuite, il lui faut un peu de temps pour se recharger : le contour du losange se remplit.
      Quand il est plein, tu peux le réutiliser.`,
    text: 'Appuie sur <kbd>Espace</kbd> pour utiliser ton gadget, puis attends qu\'il se recharge et utilise-le encore une fois.',
    say: 'Essaie ton gadget !',
    start(t) { player.gadgetCd = 0; t.uses = 0; t.wasReady = true; },
    update(t) {
      const ready = player.gadgetCd <= 0 && player.dashT <= 0;
      if (t.wasReady && !ready) t.uses++;
      t.wasReady = ready;
      // Le didacticiel raccourcit la recharge pour ne pas faire attendre
      if (t.uses === 1 && player.gadgetCd > 2.5) player.gadgetCd = 2.5;
      return t.uses / 2;
    },
  },
  {
    title: 'Mode Automatique',
    get intro() {
      return `Tu peux aussi laisser Tatoune <b>viser et tirer tout seul</b> : appuie sur <kbd>T</kbd>.<br>
      Il vise alors l'ennemi le plus proche et tire en continu : tu n'as plus qu'à te déplacer.<br>
      Active le Mode Automatique, laisse-le détruire les 2 cibles, puis <b>rappuie sur <kbd>T</kbd></b> pour revenir à la visée ${ctl('avec la souris', 'au joystick droit')}.`;
    },
    text: '',
    say: 'Laisse Tatoune viser !',
    start(t) {
      setAutoAim(false);
      t.foes = [];
      tutoSpawn(t, ['minival', 'minival'], 380, { still: true, arc: 1.6, from: Math.PI / 2 });
      t.n = t.foes.length; t.phase = 0;
    },
    update(t) {
      if (t.phase === 0 && autoAim) t.phase = 1;
      if (t.phase === 1 && !tutoAlive(t)) t.phase = 2;
      if (t.phase === 2 && !autoAim) t.phase = 3;
      $('tuto-text').innerHTML = [
        'Appuie sur <kbd>T</kbd> pour activer le Mode Automatique.',
        'Mode Automatique activé ! Tatoune tire tout seul : laisse-le détruire les 2 cibles.',
        `Bravo ! Rappuie sur <kbd>T</kbd> pour revenir à la visée ${ctl('avec la souris', 'au joystick droit')}.`,
        `Tu es revenu à la visée ${ctl('avec la souris', 'au joystick droit')}.`,
      ][t.phase];
      return t.phase === 1 ? 1 / 3 + (1 / 3) * (1 - tutoAlive(t) / t.n) : t.phase / 3;
    },
  },
  {
    title: 'La potion de soin',
    intro: `Aïe, Tatoune a perdu des <b>points de vie</b> (PV) : regarde la barre en bas de l'écran.<br>
      Pour te soigner, ramasse les <b>potions roses avec un cœur</b>. Les ennemis en laissent tomber de temps en temps.<br>
      Une potion est apparue près de toi : marche dessus !`,
    text: 'Marche sur la potion rose pour regagner des PV.',
    say: 'Une potion, vite !',
    start(t) {
      player.hp = Math.max(1, Math.round(S.maxHp * 0.45));
      t.item = tutoPickup('heart', 260, -Math.PI / 4);
    },
    update(t) { return t.item.dead ? 1 : 0; },
  },
  {
    title: "L'aimant",
    intro: `Des <b>orbes d'XP</b> sont tombées loin de toi, un peu partout.<br>
      L'<b>aimant</b> noir et jaune les attire <b>toutes</b> vers toi d'un coup, même celles que tu ne vois pas !<br>
      Ramasse l'aimant et regarde les orbes arriver.`,
    text: "Ramasse l'aimant noir et jaune : toutes les orbes d'XP viennent vers toi.",
    say: "Prends l'aimant !",
    start(t) {
      // Orbes loin de Tatoune (hors de portée de ramassage) ; dans le didacticiel, elles ne donnent pas d'XP
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.3;
        addOrb({ x: player.x + Math.cos(a) * 560, y: player.y + Math.sin(a) * 560, v: 1, vx: 0, vy: 0, attract: false, sp: 0, n: 1 });
      }
      t.orbs = n;
      t.item = tutoPickup('magnet', 240, Math.PI * 0.75);
    },
    update(t) {
      if (!t.item.dead) return 0;
      const left = G.orbs.filter(o => !o.dead).length;
      return t.orbs ? 0.5 + 0.5 * (1 - Math.min(1, left / t.orbs)) : 1; // validée quand les orbes sont arrivées
    },
  },
  {
    title: 'Les coffres',
    intro: `Quand tu bats un <b>boss</b>, il laisse un <b>coffre</b> blindé. Ramasse-le avant la fin de la partie !<br>
      Tu pourras l'ouvrir ensuite depuis le menu : il contient des pièces, et parfois un chapeau, une tenue ou des lunettes.<br>
      Voici un <b>coffre d'entraînement</b> (il ne compte pas pour de vrai) : va le chercher.`,
    text: "Ramasse le coffre d'entraînement.",
    say: 'Un coffre ! Va le chercher !',
    start(t) { t.item = tutoPickup('box', 280, Math.PI / 2); },
    update(t) { return t.item.dead ? 1 : 0; },
  },
  {
    title: 'La vraie bataille',
    intro: `Dernière épreuve : des clones arrivent <b>de tous les côtés</b> ! Cette fois,
      Loane, ton équipière, tire avec toi.<br>Si un clone te touche, tu perds des <b>PV</b>
      (la barre en bas de l'écran). Une <b>potion</b> t'attend à côté de toi si besoin.<br>
      Détruis tous les clones !`,
    text: "Détruis tous les clones avec l'aide de Loane. Ramasse la potion si tu perds des PV.",
    say: 'On les repousse ensemble !',
    allyFire: true,
    start(t) {
      t.foes = [];
      tutoSpawn(t, ['minival', 'runner', 'minival', 'runner', 'minival', 'minival'], Math.hypot(WW, WH) / 2 + 40, { slow: 0.7 });
      t.n = t.foes.length;
      pushPickup({ x: player.x + 140, y: player.y - 60, kind: 'heart', t: 0 });
    },
    update(t) { return 1 - tutoAlive(t) / t.n; },
  },
  {
    title: 'Bravo !',
    intro: `Tu connais maintenant tout l'essentiel !<br>
      En mode Histoire, les vagues de clones deviennent de plus en plus fortes, et des <b>boss</b> arrivent toutes les 5 vagues.<br>
      Avec les <b>pièces</b> gagnées, achète de nouvelles armes et des améliorations dans la Boutique et la page Personnages.`,
    get text() { return `Tu es prêt ! ${ctl('Clique sur', 'Choisis')} « Terminer le didacticiel » pour choisir ton mode de jeu.`; },
    say: 'Tu es prêt, Tatoune !',
    allyFire: true,
    final: true,
    start() {},
    update() { return 1; },
  },
];

const tutoPanel = $('tuto-panel');
const tutoIntro = $('tuto-intro');

function startTutorial() {
  gameMode = 'tutorial';
  newRun(WEAPONS.find(isWeaponUnlocked) || WEAPONS[0]);
  G.tuto = { step: -1, foes: [], next: 0 };
  setAutoAim(false);
  mouse.down = false;
  ui.wave.textContent = 'Didacticiel';
  tutoGo(0);
}

function tutoGo(i) {
  const t = G.tuto, st = TUTO_STEPS[i];
  t.step = i;
  t.next = 0;
  t.allyFire = !!st.allyFire;
  $('tuto-step').textContent = `Étape ${i + 1} / ${TUTO_STEPS.length}`;
  $('tuto-title').textContent = st.title;
  $('tuto-text').innerHTML = st.text + (st.extra ? st.extra() : '');
  $('tuto-fill').style.width = '0%';
  $('tuto-finish').classList.toggle('hidden', !st.final);
  tutoPanel.classList.remove('done', 'pop');
  void tutoPanel.offsetWidth; // relance l'animation d'apparition
  tutoPanel.classList.add('pop');
  if (st.noIntro) { st.start(t); allySay(st.say); return; }
  // Fiche d'explication : le jeu attend que le joueur ait lu
  mouse.down = false;
  $('ti-step').textContent = `Étape ${i + 1} / ${TUTO_STEPS.length}`;
  $('ti-title').textContent = st.title;
  $('ti-text').innerHTML = st.intro;
  $('ti-go').innerHTML = st.final ? `${ico('check')} Terminer le didacticiel` : `${ico('play')} J'ai compris, à moi !`;
  state = 'tutointro';
  showOnly(tutoIntro);
  $('ti-go').focus({ preventScroll: true });
}

// Passage clavier ↔ manette (gamepad.js) : les consignes affichées changent de touches
function tutoRefreshTexts() {
  if (!G || !G.tuto || G.tuto.step < 0) return;
  const st = TUTO_STEPS[G.tuto.step];
  if (state === 'tutointro' && st.intro) $('ti-text').innerHTML = st.intro;
  if (st.text) $('tuto-text').innerHTML = st.text + (st.extra ? st.extra() : '');
}

// Fiche lue : l'étape commence
function tutoIntroGo() {
  if (state !== 'tutointro' || !G || !G.tuto) return;
  const t = G.tuto, st = TUTO_STEPS[t.step];
  if (st.final) { finishTutorial(); return; }
  mouse.down = false;
  showOnly(null);
  state = 'playing';
  st.start(t);
  allySay(st.say);
  showBanner(st.title);
}

// Appelé par update() (game.js) à la place des vagues
function updateTutorial(dt) {
  const t = G.tuto, st = TUTO_STEPS[t.step];
  ui.wave.textContent = 'Didacticiel';
  if (t.next > 0) { // étape réussie : « Bravo ! » un instant avant la suivante
    t.next -= dt;
    if (t.next <= 0) tutoGo(t.step + 1);
    return;
  }
  const k = clamp(st.update(t, dt), 0, 1);
  $('tuto-fill').style.width = (k * 100).toFixed(0) + '%';
  if (k >= 1 && !st.final) {
    t.next = TUTO_DONE_PAUSE;
    tutoPanel.classList.add('done');
    showBanner('Bravo !');
    playSfx('levelup');
  }
}

/* Orbe d'XP ramassée pendant le didacticiel (updateOrbs, game.js) : elle ne donne pas d'XP.
 * Seule exception, l'étape « Ramasser l'XP » : chaque orbe remplit un peu la barre, la dernière fait monter de niveau. */
const TUTO_XP_ORBS = 6;
function tutoOrb(o) {
  const t = G.tuto, st = TUTO_STEPS[t.step];
  if (!st || st.id !== 'xp' || t.leveled) return;
  t.got = Math.min(t.need, t.got + o.n);
  if (t.got < t.need) { player.xp = player.xpNext * t.got / t.need; return; }
  t.leveled = true;
  player.xp = 0;
  player.level++;
  player.xpNext = xpFor(player.level);
  G.pendingLevels++; // ouvre les cartes d'atouts (et tutoBeforeLevelUp passe à « Choisir un atout »)
}

// Loane ne tire qu'à la dernière vague (companion.js)
const tutoAllyHolds = () => !!(G && G.tuto && !G.tuto.allyFire);

// Appelé par update() (game.js) juste avant l'écran de montée de niveau :
// pendant l'étape de l'XP, on passe tout de suite à « Choisir un atout » (la consigne s'affiche avec les cartes)
function tutoBeforeLevelUp() {
  const t = G.tuto;
  if (TUTO_STEPS[t.step].id === 'xp') tutoGo(t.step + 1);
}

// Tatoune ne peut pas mourir pendant le didacticiel (appelé par gameOver)
function tutoRevive() {
  player.hp = S.maxHp;
  player.iframes = 1.5;
  addText(player.x, player.y - 40, 'PV restaurés', '#7dff6a', 20);
  allySay('Ouf ! Je t\'ai soigné, fais attention !');
}

/* Après la cinématique de la première partie en mode Histoire (startGame, game.js) : on propose le didacticiel.
 * Non : la partie continue (onNo). Oui : didacticiel, puis la partie en mode Histoire avec la même arme (finishTutorial). */
let tutoThenStory = null; // arme de la partie en mode Histoire à lancer à la fin du didacticiel
function offerTutorial(w, onNo) {
  mouse.down = false;
  state = 'tutooffer';
  showOnly($('tuto-offer'));
  $('to-yes').focus({ preventScroll: true });
  $('to-yes').onclick = e => {
    e.currentTarget.blur();
    if (state !== 'tutooffer') return;
    tutoThenStory = w;
    playMusic('game');
    startTutorial();
  };
  $('to-no').onclick = e => {
    e.currentTarget.blur();
    if (state !== 'tutooffer') return;
    onNo();
  };
}

// Fin du didacticiel : on passe directement au choix du mode, ou à la partie en mode Histoire s'il a été proposé après la cinématique
function finishTutorial() {
  SAVE.tutorialDone = true;
  persist();
  const w = tutoThenStory;
  if (w) {
    tutoThenStory = null;
    mouse.down = false;
    gameMode = 'story';
    launchRun(w, null, true); // game.js : volet noir, puis la partie (sans rejouer la cinématique)
    toast(`${ico('graduation-cap')} Didacticiel terminé : en route pour l'aventure !`, 'ok');
    return;
  }
  leaveTutorial('modeselect');
  toast(`${ico('graduation-cap')} Didacticiel terminé : à toi de jouer !`, 'ok');
}

function leaveTutorial(screen = 'menu') {
  tutoThenStory = null;
  mouse.down = false;
  endRunView();
  openScreen(screen);
}

$('tuto-finish').onclick = e => { e.currentTarget.blur(); if (G && G.tuto) finishTutorial(); };
$('ti-go').onclick = e => { e.currentTarget.blur(); tutoIntroGo(); };
$('ti-quit').onclick = e => { e.currentTarget.blur(); if (G && G.tuto) leaveTutorial(); };

/* ---------- Bandeau du didacticiel, au-dessus des modes de jeu ---------- */
$('tuto-card').onclick = startTutorial;
$('tuto-card').onkeydown = e => { if (e.target.id === 'tc-replay') return; if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); startTutorial(); } };
// Revoir la cinématique d'introduction (cinematic.js), puis retour au choix du mode
$('tc-replay').onclick = e => { e.stopPropagation(); e.currentTarget.blur(); playCinematic(() => openScreen('modeselect')); };
