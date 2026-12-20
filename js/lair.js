'use strict';

/* =====================================================================
 *  Fin de partie : le repère secret de Valentin
 *  Après la victoire contre Valentin (ou le code 0159 tapé en jeu, pour tester) :
 *    1. les ennemis disparaissent, un aimant ramasse toute l'XP (sans atout), fondu au noir ;
 *    2. Tatoune arrive dans un couloir et monte jusqu'à une porte coulissante ;
 *    3. le bureau de Valentin : câbles, ordinateurs, écrans, et 4 capsules avec la famille (Loane, elle, accompagne Tatoune) ;
 *    4. le gros bouton rouge « Libérer » : la famille sort et entoure Tatoune, dialogue,
 *       un membre de la famille remet une clé USB avec un morceau du code (encyclopédie > Code secret) ;
 *    5. le téléporteur au fond de la pièce termine la partie (écran de fin habituel).
 *  Sur l'établi, à gauche : l'arme secrète (Lance Canard Robotisé), à récupérer une seule fois (elle n'y est plus ensuite).
 *  Repère du monde : y négatif = vers le haut de l'écran.
 * ===================================================================== */
const LAIR_FADE = 0.9;          // durée (s) du fondu au noir avant le repère
const LAIR = {
  corridorW: 110,               // demi-largeur du couloir
  doorY: -1000,                 // porte (bas de la pièce)
  roomW: 760,                   // demi-largeur de la pièce
  topY: -2200,                  // mur du fond
  start: { x: 0, y: -80 },
  // Bureaux : deux à l'entrée (console : bouton « Désactiver… »), un grand au centre avant le bouton rouge
  desks: [
    { x: -540, y: -1150, w: 300, h: 70, screens: 3 },
    { x: 540, y: -1150, w: 300, h: 70, screens: 3 },
    { x: 0, y: -1380, w: 540, h: 90, screens: 5, console: true }, // ordinateur de Valentin
  ],
  button: { x: 0, y: -1640, w: 76, h: 52, r: 12 }, // pupitre avec un petit bouton rouge
  capsY: -1830, capsW: 104, capsH: 156,
  teleport: { x: 0, y: -2090, r: 58 },
  bench: { x: -560, y: -1560, w: 230, h: 76, s: 0.62 }, // établi avec l'arme secrète (Lance Canard Robotisé) ; s : taille du dessin et de la zone bloquante
  famR: 28,                     // taille de la famille (taille normale, même pour Thérèse et Jéjé)
};
// Ordre dans les capsules (de gauche à droite)
const LAIR_FAMILY = ['runner', 'shooter', 'therese', 'jeje']; // Loane n'est plus prisonnière : c'est l'équipière de Tatoune
const LAIR_SPEAKER = { runner: 'capucine', shooter: 'adelaide', therese: 'therese', jeje: 'jeje' };
const LAIR_CAPS = LAIR_FAMILY.length;
const capsX = i => (i - (LAIR_CAPS - 1) / 2) * 240;

/* Conversations du repère : une différente à chaque visite.
 * Toutes rappellent que l'appareil de Conversion convex temporel fait remonter le temps à Valentin. */
const LAIR_DIALOGUES = [
  [
    ['capucine', 'Tatoune ! Loane ! Vous nous avez trouvés !'],
    ['loane', "On a traversé toute l'armée de Valentin pour vous !"],
    ['tatoune', 'Vous êtes libres ! Venez, on rentre à la maison.'],
    ['adelaide', "Attends… ce n'est pas si simple."],
    ['therese', "{villain} a construit l'appareil de Conversion convex temporel. Tant qu'il fonctionne, rien n'est jamais fini."],
    ['jeje', "Chaque fois qu'il est vaincu, il remonte le temps avec. Et tout recommence."],
    ['adelaide', "C'est pour ça que tu dois le battre encore et encore. On ne sera jamais vraiment libres tant que la machine sera active."],
    ['tatoune', 'Alors il faut la détruire. Comment je fais ?'],
  ],
  [
    ['adelaide', "Encore toi ? Enfin… encore nous, plutôt."],
    ['tatoune', "Vous vous souvenez de la dernière fois ?"],
    ['loane', "Moi oui. Je n'ai jamais quitté Tatoune, la machine ne m'a pas eue."],
    ['therese', "Par morceaux. Comme un rêve qu'on aurait déjà fait. C'est le Convertisseur convex temporel qui fait ça."],
    ['jeje', "Valentin rembobine tout, mais il oublie que nos souvenirs, eux, ne s'effacent pas complètement."],
    ['capucine', "Chaque fois que tu viens, on se rappelle un peu mieux. C'est notre chance !"],
    ['tatoune', "Alors on va s'en servir contre lui."],
  ],
  [
    ['jeje', "Tatoune ! Tu as encore battu ce vieux sorcier en carton !"],
    ['adelaide', "Ne crie pas victoire trop vite. Écoute… tu l'entends ? Le tic-tac de la machine."],
    ['therese', "Le Convertisseur convex temporel se recharge déjà. Dans quelques instants, Valentin sera de retour comme si de rien n'était."],
    ['tatoune', "Et vous, vous retournez dans les capsules ?"],
    ['jeje', "À chaque fois. Mais on ne baisse pas les bras, et toi non plus."],
    ['capucine', "Un jour, on arrêtera ce tic-tac pour de bon."],
    ['loane', "Et d'ici là, je reste aux côtés de Tatoune. Promis."],
  ],
  [
    ['adelaide', "Doucement, je n'ai plus senti mes jambes depuis… depuis quand, d'ailleurs ?"],
    ['therese', "Le temps ne veut plus rien dire ici. Valentin le tord comme il veut, grâce à son Convertisseur."],
    ['tatoune', "Je l'ai battu. Il ne peut pas revenir, cette fois !"],
    ['jeje', "Il revient toujours. La machine le ramène en arrière, juste avant sa défaite."],
    ['adelaide', "Tant qu'elle sera active, tu devras recommencer. Et nous, on restera prisonniers."],
    ['capucine', "Mais on a un plan. Un tout petit plan, en plusieurs morceaux."],
    ['loane', "Un plan ? Racontez, je suis prête !"],
  ],
  [
    ['therese', "Tatoune, mon cœur. Tu as l'air épuisé."],
    ['tatoune', "Ce n'est rien. Je recommencerai autant de fois qu'il le faudra."],
    ['capucine', "C'est exactement ce que Valentin espère : que tu te fatigues avant lui."],
    ['adelaide', "Son Convertisseur convex temporel lui offre une infinité d'essais. Pas à nous."],
    ['jeje', "Alors on va tricher, nous aussi. On a espionné ses ordinateurs pendant qu'il te combattait."],
    ['capucine', "On sait comment l'arrêter. Enfin… presque."],
    ['loane', "Tant que je suis là, personne ne se bat seul. On y arrivera."],
  ],
];
// Remise de l'indice ('giver' = le membre de la famille dont c'est le tour)
const LAIR_GIVE_LINES = [
  [['giver', "Le code de l'ordinateur de Valentin est découpé sur quatre clés USB. On en a chacun caché une. Prends la mienne, et garde-la précieusement."],
   ['tatoune', "Je reviendrai. Autant de fois qu'il le faudra."]],
  [['giver', "Tiens, c'est mon tour. Voici ma clé USB, avec un morceau du code dessus. Ne la perds pas !"],
   ['tatoune', "Promis. On se revoit très vite."]],
  [['giver', "Approche. Valentin ne doit jamais la voir… Voilà ma clé USB."],
   ['tatoune', "Je la garde bien cachée. À la prochaine fois !"]],
  [['giver', "J'ai gardé cette clé USB sur moi pendant tout ce temps dans la capsule. Elle contient un morceau du code : elle est à toi."],
   ['tatoune', "Merci. Je vais tout assembler, je vous le promets."]],
  [['giver', "Une clé USB de plus pour toi. Note bien le code, la machine va bientôt tout remettre à zéro."],
   ['tatoune', "Elle peut remonter le temps, pas effacer ce que je sais."]],
];

const lairActionBtn = $('lair-action');

/* ---------- Lancement de la fin de partie ---------- */
// Code 0159 tapé en jeu (voir TEST_CODE dans menu.js) : fin de partie immédiate pour tester (partie non comptée)
function debugEndRun() {
  if (!G || G.won || G.lair) return;
  G.testEnd = true;
  G.won = true;
  G.victoryT = 1.5;
  for (const o of G.enemies) {
    if (o.dead) continue;
    o.dead = true;
    burst(o.x, o.y, o.type.accent || o.type.color, 6, 160, 3, 0.5);
  }
  G.boss = null;
  ui.bossBar.classList.add('hidden');
  G.ebullets.length = 0;
  showBanner('Fin de partie (test)');
}

// Pendant la célébration : aimant sur toute l'XP, puis fondu au noir et entrée dans le repère
function updateOutro(dt) {
  G.victoryT -= dt;
  player.iframes = Math.max(player.iframes, 0.5);
  for (const o of G.orbs) if (!o.attract) { o.attract = true; o.sp = Math.max(o.sp, XP_PULL_START); }
  G.pendingLevels = 0;
  if (G.victoryT <= 0) {
    G.outroFade = (G.outroFade || 0) + dt;
    if (G.outroFade >= LAIR_FADE) enterLair();
  }
}

function enterLair() {
  playMusic('lair'); // musique du bureau secret (fondu depuis celle de la partie)
  for (const k of ['enemies', 'bullets', 'wells', 'ebullets', 'orbs', 'pickups', 'particles', 'texts', 'rings', 'bolts', 'drones', 'tacs', 'guards', 'collects']) {
    if (Array.isArray(G[k])) G[k].length = 0;
  }
  G.boss = null;
  G.shake = 0;
  G.hurtT = 0; G.freezeT = 0; G.rageT = 0;
  player.x = LAIR.start.x; player.y = LAIR.start.y;
  player.iframes = 0; player.dashT = 0; player.reloadT = 0;
  ally.x = player.x - 50; ally.y = player.y + 40; ally.moving = false; // Loane arrive avec Tatoune, juste à côté d'elle dans le couloir
  mouse.down = false;
  const cables = lairCables(); // câbles qui relient bureaux, pupitre, capsules et machine
  G.lair = {
    t: 0, fadeIn: 1, door: 0, freed: false, freeT: 0, dialogueDone: false, leaving: 0,
    cutscene: false, prompt: null, cables,
    family: LAIR_FAMILY.map((key, i) => ({ key, x: capsX(i), y: LAIR.capsY + 20, tx: 0, ty: 0, sx: 0, sy: 0 })),
  };
  G.cam.x = player.x; G.cam.y = player.y - 120;
  ui.hud.classList.add('lair');
  if (typeof catHideBubble === 'function') catHideBubble();
  showBanner('Le repère de Valentin');
}

/* Câbles : faisceaux fins qui relient les appareils entre eux (extrémités cachées sous les objets) */
function lairCables() {
  const cables = [];
  const capB = i => ({ x: capsX(i), y: LAIR.capsY + LAIR.capsH / 2 + 4 });   // bas d'une capsule
  const capT = i => ({ x: capsX(i), y: LAIR.capsY - LAIR.capsH / 2 - 10 });  // haut d'une capsule
  const [dl, dr, dc] = LAIR.desks, bt = LAIR.button;
  const conv = { x: LAIR.roomW - 170, y: LAIR.topY + 170 };
  // [départ, arrivée, nombre de câbles dans le faisceau]
  const links = [
    [{ x: dl.x + 120, y: dl.y }, { x: dc.x - 230, y: dc.y }, 4],   // bureaux d'entrée -> grand bureau
    [{ x: dr.x - 120, y: dr.y }, { x: dc.x + 230, y: dc.y }, 4],
    [{ x: dl.x + 140, y: dl.y + 10 }, { x: dr.x - 140, y: dr.y + 10 }, 3], // entre les deux bureaux d'entrée
    [{ x: dc.x, y: dc.y - 30 }, { x: bt.x, y: bt.y + 10 }, 5],      // grand bureau -> pupitre
    [{ x: dc.x - 200, y: dc.y - 30 }, capB(0), 3],                 // grand bureau -> capsules des bords
    [{ x: dc.x + 200, y: dc.y - 30 }, capB(3), 3],
    [{ x: dc.x - 90, y: dc.y - 30 }, capB(1), 2],
    [{ x: dc.x + 90, y: dc.y - 30 }, capB(2), 2],
    [{ x: dl.x, y: dl.y - 20 }, capB(0), 2],                       // bureaux d'entrée -> capsules
    [{ x: dr.x, y: dr.y - 20 }, capB(3), 2],
    [{ x: conv.x, y: conv.y + 100 }, { x: capsX(3) + 40, y: LAIR.capsY }, 3], // machine -> capsules
    [{ x: conv.x - 60, y: conv.y + 80 }, { x: capsX(2) + 30, y: LAIR.capsY - 40 }, 2],
    [{ x: conv.x + 40, y: conv.y + 100 }, { x: dr.x + 60, y: dr.y }, 3], // machine -> bureau de droite
  ];
  for (let i = 0; i < LAIR_CAPS; i++) links.push([{ x: bt.x + (i - 1.5) * 8, y: bt.y - 20 }, capB(i), 2]); // pupitre -> chaque capsule
  for (let i = 0; i < LAIR_CAPS; i++) links.push([capT(i), { x: capsX(i) + (i - 1.5) * 14, y: LAIR.topY + 6 }, 2]); // capsules -> mur du fond
  for (let i = 0; i < LAIR_CAPS - 1; i++) links.push([capT(i), capT(i + 1), 1]); // capsules entre elles
  const colors = ['#1b2140', '#241338', '#142336', '#2a1a2e', '#1a1a24'];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [a, b, n] of links) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    const px = -dy / d, py = dx / d; // perpendiculaire
    const sag = (rnd() - 0.5) * d * 0.35;
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * 6;
      cables.push({
        x0: a.x + px * off, y0: a.y + py * off, x1: b.x + px * off * 0.6, y1: b.y + py * off * 0.6,
        cx: (a.x + b.x) / 2 + px * (sag + off * 2.5), cy: (a.y + b.y) / 2 + py * (sag + off * 2.5),
        w: 2.2 + rnd() * 1.6, color: colors[Math.floor(rnd() * colors.length)],
        glow: rnd() < 0.3 ? ['#22e4ff', '#ff2e88', '#7c4dff'][Math.floor(rnd() * 3)] : null, ph: rnd(),
      });
    }
  }
  return cables;
}

/* ---------- Mise à jour ---------- */
// Est-ce que le cercle (x, y, r) tient dans les zones où l'on peut marcher ?
function lairWalkable(x, y, r) {
  const L = G.lair;
  const doorOpen = L.door >= 1;
  const inCorridor = Math.abs(x) <= LAIR.corridorW - r && y <= -r && y >= (doorOpen ? LAIR.doorY - r : LAIR.doorY + r);
  const inRoom = Math.abs(x) <= LAIR.roomW - r && y <= LAIR.doorY - r && y >= LAIR.topY + r;
  if (!inCorridor && !inRoom) return false;
  // Obstacles : bureaux, capsules, bouton
  for (const c of LAIR.desks) {
    if (Math.abs(x - c.x) < c.w / 2 + r && Math.abs(y - c.y) < c.h / 2 + r) return false;
  }
  for (let i = 0; i < LAIR_CAPS; i++) {
    if (Math.abs(x - capsX(i)) < LAIR.capsW / 2 + r && Math.abs(y - LAIR.capsY) < LAIR.capsH / 2 + r * 0.5) return false;
  }
  const b = LAIR.button;
  if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(y - b.y) < b.h / 2 + r) return false;
  const k = LAIR.bench;
  if (Math.abs(x - k.x) < k.w * k.s / 2 + r && Math.abs(y - k.y) < k.h * k.s / 2 + r) return false;
  return true;
}

function updateLair(dt) {
  const L = G.lair;
  L.t += dt;
  L.fadeIn = Math.max(0, L.fadeIn - dt * 1.3);

  // Déplacement (le personnage ne tire pas ici)
  let mx = 0, my = 0;
  if (!L.cutscene && !L.leaving) {
    if (keys.KeyW || keys.ArrowUp) my -= 1;
    if (keys.KeyS || keys.ArrowDown) my += 1;
    if (keys.KeyA || keys.ArrowLeft) mx -= 1;
    if (keys.KeyD || keys.ArrowRight) mx += 1;
    if (!mx && !my) { mx = PAD.move.x; my = PAD.move.y; } // manette (gamepad.js)
  }
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  player.moving = len > 0;
  if (len) { player.lastDx = mx / (len || 1); player.lastDy = my / (len || 1); }
  const sp = PLAYER_SPEED * 0.9;
  const nx = player.x + mx * sp * dt;
  if (lairWalkable(nx, player.y, player.r)) player.x = nx;
  const ny = player.y + my * sp * dt;
  if (lairWalkable(player.x, ny, player.r)) player.y = ny;
  player.aim = Math.atan2(mouse.y - VH / 2, mouse.x - VW / 2);

  // Porte coulissante : s'ouvre quand on approche
  if (player.y < LAIR.doorY + 240 && L.door < 1) {
    if (L.door === 0) playSfx('levelup');
    L.door = Math.min(1, L.door + dt / 0.9);
  }

  updateAllyLair(dt); // Loane suit Tatoune

  // Libération : la vitre remonte, puis la famille vient entourer Tatoune
  updateFinale(dt); // désactivation du convertisseur (computer.js)
  if (L.freed && !L.dialogueStarted) {
    L.freeT += dt;
    const k = clamp((L.freeT - 0.8) / 1.5, 0, 1);
    const e = 1 - (1 - k) * (1 - k);
    for (const f of L.family) {
      f.x = f.sx + (f.tx - f.sx) * e;
      f.y = f.sy + (f.ty - f.sy) * e;
    }
    if (L.freeT >= 2.6) startLairDialogue();
  }

  // Interactions possibles
  L.prompt = null;
  if (!L.cutscene && !L.leaving) {
    const b = LAIR.button;
    if (!L.freed && dist2(player.x, player.y, b.x, b.y) < 120 ** 2) L.prompt = 'free';
    for (const c of LAIR.desks) {
      if (c.console && Math.abs(player.x - c.x) < c.w / 2 + 40 && player.y > c.y && player.y < c.y + c.h / 2 + 110) L.prompt = 'console';
    }
    const k = LAIR.bench;
    if (benchHasDuck() && Math.abs(player.x - k.x) < k.w * k.s / 2 + 60 && Math.abs(player.y - k.y) < k.h * k.s / 2 + 90) L.prompt = 'duck';
    const tp = LAIR.teleport;
    if (L.dialogueDone && dist2(player.x, player.y, tp.x, tp.y) < (tp.r - 10) ** 2) {
      L.leaving = 0.001;
      playSfx('levelup');
    }
  }

  // Convertisseur lancé : retour au début du couloir
  if (L.rewind) {
    L.rewind += dt;
    if (L.rewind >= LAIR_REWIND) { enterLair(); return; }
  }

  // Départ par le téléporteur, puis l'écran de fin habituel
  if (L.leaving) {
    L.leaving += dt;
    if (L.leaving >= 1.3) { leaveLair(); return; }
  }

  // Caméra : suit Tatoune avec douceur
  G.cam.x += (player.x - G.cam.x) * Math.min(1, dt * 6);
  G.cam.y += (player.y - 60 - G.cam.y) * Math.min(1, dt * 6);
}

/* Convertisseur lancé depuis l'ordinateur (computer.js) : flash violet, puis retour au début
 * du couloir, comme à l'arrivée après une victoire (capsules refermées, porte close, nouvelle remise de clé USB) */
const LAIR_REWIND = 1.2; // durée (s) du flash avant le retour au couloir
function rewindLair() {
  const L = G && G.lair;
  if (!L || L.rewind || L.finale) return;
  L.rewind = 0.001;
  L.cutscene = true;
  L.prompt = null;
  lairActionBtn.classList.add('hidden');
  mouse.down = false;
  G.shake = 12;
  playSfx('levelup');
  showBanner('La boucle temporelle recommence…');
}

function leaveLair() {
  ui.hud.classList.remove('lair');
  lairActionBtn.classList.add('hidden');
  G.lair = null;
  gameOver();
}

/* ---------- Interactions ---------- */
function lairInteract() {
  const L = G && G.lair;
  if (!L || state !== 'playing' || !L.prompt) return;
  if (L.prompt === 'free') freeFamily();
  else if (L.prompt === 'console') openComputer(); // ordinateur de Valentin (computer.js)
  else if (L.prompt === 'duck') takeDuckLauncher();
}

/* Arme secrète sur l'établi : récupérée une fois pour toutes (débloquée pour les prochaines parties).
 * Déjà récupérée : l'établi est vide, à cette visite comme aux suivantes. */
const DUCK_ID = 'duck';
const benchHasDuck = () => !SAVE.weapons.includes(DUCK_ID);
function takeDuckLauncher() {
  if (!benchHasDuck()) return;
  unlockWeapon(DUCK_ID); // pastille « nouveau » dans l'encyclopédie, sauvegarde
  const k = LAIR.bench;
  burst(k.x, k.y - 30, '#ffd23f', 22, 260, 4, 0.6);
  burst(k.x, k.y - 30, '#ffffff', 10, 180, 3, 0.4);
  G.shake = 6;
  playSfx('buy');
  showBanner('Arme secrète récupérée : Lance Canard Robotisé !');
}

function freeFamily() {
  const L = G.lair;
  L.freed = true;
  L.freeT = 0;
  L.cutscene = true;
  G.shake = 10;
  playSfx('levelup');
  // Places en cercle autour de Tatoune (la première en haut)
  L.family.forEach((f, i) => {
    const a = -Math.PI / 2 + (i / L.family.length) * TAU;
    f.sx = f.x; f.sy = f.y;
    f.tx = player.x + Math.cos(a) * 130;
    f.ty = player.y + Math.sin(a) * 110;
  });
}

// Dialogue : la famille explique le convertisseur, puis remet un indice (un par victoire)
function startLairDialogue() {
  const L = G.lair;
  L.dialogueStarted = true;
  lairActionBtn.classList.add('hidden');
  const n = SAVE.clues || 0;
  // Une seule clé USB par victoire : après un retour dans le temps (convertisseur relancé), plus de clé
  const rewound = !!G.usbGiven;
  const giver = !rewound && n < CLUES.length ? CLUES[n] : null;
  // Une conversation différente à chaque visite (tour à tour), puis la remise de l'indice
  const visit = SAVE.lairVisits || 0;
  SAVE.lairVisits = visit + 1;
  const lines = LAIR_DIALOGUES[visit % LAIR_DIALOGUES.length].map(l => [...l]);
  if (giver) {
    const who = LAIR_SPEAKER[giver.key];
    for (const l of LAIR_GIVE_LINES[visit % LAIR_GIVE_LINES.length]) lines.push([l[0] === 'giver' ? who : l[0], l[1]]);
  } else if (rewound) {
    lines.push(['therese', "Attends… on vient déjà de vivre ce moment, non ? La clé USB, tu l'as déjà eue."]);
    lines.push(['jeje', "Le Convertisseur a remonté le temps, mais il ne peut pas te rendre une clé de plus. Il faudra battre Valentin à nouveau !"]);
    lines.push(['tatoune', "Compris. Pas de raccourci avec la boucle temporelle."]);
  } else {
    lines.push(['jeje', "Tu as déjà nos quatre clés USB. Mets les morceaux bout à bout et entre le code dans l'ordinateur, Tatoune !"]);
    lines.push(['tatoune', "Compte sur moi. Cette machine ne fera plus tourner l'horloge à l'envers très longtemps."]);
  }
  startDialogue({ lines }, () => {
    showOnly(null);
    state = 'playing';
    L.cutscene = false;
    L.dialogueDone = true;
    if (giver) { SAVE.clues = n + 1; G.usbGiven = true; markNew('riddle', String(n)); } // pastille « nouveau » vers l'encyclopédie
    persist(); // indice et nombre de visites
    if (giver) {
      showBanner(`Clé USB ${n + 1} / ${CLUES.length} obtenue : « ${giver.part} » ! (Encyclopédie › Code secret)`);
    } else {
      showBanner('Le téléporteur est actif');
    }
  });
}

/* ---------- Dessin ---------- */
function renderLair() {
  const L = G.lair;
  const T = performance.now() / 1000;
  ANIM_T = T;
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, VW, VH);
  const shx = (Math.random() - 0.5) * G.shake, shy = (Math.random() - 0.5) * G.shake;
  G.shake = Math.max(0, G.shake - 0.6);
  ctx.save();
  ctx.translate(VW / 2, VH / 2);
  ctx.scale(VIEW_SCALE, VIEW_SCALE);
  ctx.translate(-G.cam.x + shx, -G.cam.y + shy);

  drawLairFloor(T);
  for (const c of L.cables) drawLairCable(c, T);
  drawLairWalls(T);
  drawLairConverter(T);
  drawLairTeleporter(T);
  for (const c of LAIR.desks) drawLairDesk(c, T);
  drawLairBench(T);
  drawLairButton(T);
  for (let i = 0; i < LAIR_CAPS; i++) drawLairCapsule(i, T);
  drawLairDoor(T);

  // Personnages, du plus haut au plus bas
  const actors = [{ y: player.y, draw: drawLairPlayer }, { y: ally.y, draw: () => drawAlly(true) }];
  for (const f of L.family) if (L.freed) actors.push({ y: f.y, draw: () => drawLairFamily(f, true) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  ctx.restore();

  // Vignette sombre
  const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.max(VW, VH) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.7)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);

  // Départ : flash blanc
  if (L.leaving) {
    ctx.fillStyle = `rgba(255,255,255,${clamp(L.leaving / 1.1, 0, 1)})`;
    ctx.fillRect(0, 0, VW, VH);
  }
  // Convertisseur lancé : l'écran se remplit de violet, puis de blanc
  if (L.rewind) {
    const k = clamp(L.rewind / LAIR_REWIND, 0, 1);
    ctx.fillStyle = `rgba(124,77,255,${Math.min(1, k * 1.6) * 0.75})`;
    ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = `rgba(255,255,255,${clamp((k - 0.45) / 0.55, 0, 1)})`;
    ctx.fillRect(0, 0, VW, VH);
  }
  // Arrivée : sortie du noir
  if (L.fadeIn > 0) {
    ctx.fillStyle = `rgba(0,0,0,${L.fadeIn})`;
    ctx.fillRect(0, 0, VW, VH);
  }

  // Bouton d'interface au centre de l'écran
  const label = state === 'playing' && L.prompt === 'free' ? 'Libérer'
    : state === 'playing' && L.prompt === 'console' ? 'Super Ordinateur'
    : state === 'playing' && L.prompt === 'duck' ? 'Récupérer' : null;
  lairActionBtn.classList.toggle('hidden', !label);
  lairActionBtn.classList.toggle('danger', L.prompt === 'free');
  if (label && lairActionBtn.dataset.label !== label) {
    lairActionBtn.dataset.label = label;
    lairActionBtn.querySelector('span').textContent = label;
  }
  if (state === 'playing') drawReticle();
}

function drawLairFloor(T) {
  // Couloir : plaques métalliques, bandes néon sur les côtés, flèches vers le haut
  const cw = LAIR.corridorW;
  ctx.fillStyle = '#10142a';
  ctx.fillRect(-cw, LAIR.doorY, cw * 2, -LAIR.doorY + 60);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = LAIR.doorY; y < 60; y += 80) { ctx.moveTo(-cw, y); ctx.lineTo(cw, y); }
  ctx.stroke();
  for (let k = 0; k < 6; k++) {
    const y = -160 - k * 140 + ((T * 60) % 140);
    if (y < LAIR.doorY + 40) continue;
    ctx.fillStyle = `rgba(34,228,255,${0.12 + 0.08 * Math.sin(T * 3 + k)})`;
    ctx.beginPath(); ctx.moveTo(0, y - 26); ctx.lineTo(34, y + 8); ctx.lineTo(0, y - 6); ctx.lineTo(-34, y + 8); ctx.closePath(); ctx.fill();
  }
  // Pièce : dalles sombres
  const rw = LAIR.roomW;
  ctx.fillStyle = '#0c0f24';
  ctx.fillRect(-rw, LAIR.topY, rw * 2, LAIR.doorY - LAIR.topY);
  ctx.strokeStyle = 'rgba(90,110,255,0.07)'; ctx.lineWidth = 2;
  ctx.beginPath(); // tout le quadrillage en un seul tracé (beaucoup moins de travail qu'une ligne à la fois)
  for (let x = -rw; x <= rw; x += 80) { ctx.moveTo(x, LAIR.topY); ctx.lineTo(x, LAIR.doorY); }
  for (let y = LAIR.topY; y <= LAIR.doorY; y += 80) { ctx.moveTo(-rw, y); ctx.lineTo(rw, y); }
  ctx.stroke();
  // Halo violet au centre de la pièce
  const g = ctx.createRadialGradient(0, -1600, 50, 0, -1600, 900);
  g.addColorStop(0, 'rgba(124,77,255,0.16)');
  g.addColorStop(1, 'rgba(124,77,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-rw, LAIR.topY, rw * 2, LAIR.doorY - LAIR.topY);
}

// Le câble (sa boîte englobante, calculée une fois) touche-t-il la zone visible ?
function lairOnScreen(c) {
  if (!c.box) {
    const xs = [c.x0, c.cx, c.x1], ys = [c.y0, c.cy, c.y1], m = c.w * 2 + 4;
    c.box = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m];
  }
  const hw = VW / 2 / VIEW_SCALE + 40, hh = VH / 2 / VIEW_SCALE + 40, [x0, y0, x1, y1] = c.box;
  return x1 > G.cam.x - hw && x0 < G.cam.x + hw && y1 > G.cam.y - hh && y0 < G.cam.y + hh;
}

function drawLairCable(c, T) {
  if (!lairOnScreen(c)) return; // hors de l'écran : rien à dessiner
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#05060d'; ctx.lineWidth = c.w + 4;
  ctx.beginPath(); ctx.moveTo(c.x0, c.y0); ctx.quadraticCurveTo(c.cx, c.cy, c.x1, c.y1); ctx.stroke();
  ctx.strokeStyle = c.color; ctx.lineWidth = c.w;
  ctx.stroke();
  if (c.glow) {
    // Impulsion lumineuse qui parcourt le câble
    const k = (T * 0.4 + c.ph) % 1;
    const x = (1 - k) * (1 - k) * c.x0 + 2 * (1 - k) * k * c.cx + k * k * c.x1;
    const y = (1 - k) * (1 - k) * c.y0 + 2 * (1 - k) * k * c.cy + k * k * c.y1;
    ctx.fillStyle = c.glow; // lueur sans flou : un grand disque pâle sous le point lumineux
    ctx.globalAlpha = 0.25; circle(x, y, c.w * 1.6); ctx.fill();
    ctx.globalAlpha = 1; circle(x, y, c.w * 0.45); ctx.fill();
  }
  ctx.lineCap = 'butt';
}

function drawLairWalls(T) {
  const cw = LAIR.corridorW, rw = LAIR.roomW, t = 40;
  ctx.fillStyle = '#1a1e38';
  // Murs du couloir
  ctx.fillRect(-cw - t, LAIR.doorY, t, -LAIR.doorY + 60);
  ctx.fillRect(cw, LAIR.doorY, t, -LAIR.doorY + 60);
  // Murs de la pièce
  ctx.fillRect(-rw - t, LAIR.topY - t, rw * 2 + t * 2, t);
  ctx.fillRect(-rw - t, LAIR.topY, t, LAIR.doorY - LAIR.topY + t);
  ctx.fillRect(rw, LAIR.topY, t, LAIR.doorY - LAIR.topY + t);
  ctx.fillRect(-rw, LAIR.doorY, rw - cw, t);
  ctx.fillRect(cw, LAIR.doorY, rw - cw, t);
  // Liserés néon
  // (lueur sans flou : un trait large et pâle sous le trait fin ; le flou coûtait très cher sur toute la pièce)
  const p = 0.6 + 0.4 * Math.sin(T * 2), al = 0.5 * p + 0.2;
  ctx.beginPath(); ctx.moveTo(-cw, 60); ctx.lineTo(-cw, LAIR.doorY + t); ctx.moveTo(cw, 60); ctx.lineTo(cw, LAIR.doorY + t);
  ctx.strokeStyle = `rgba(34,228,255,${al * 0.3})`; ctx.lineWidth = 10; ctx.stroke();
  ctx.strokeStyle = `rgba(34,228,255,${al})`; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = `rgba(255,46,136,${al * 0.3})`; ctx.lineWidth = 10;
  ctx.strokeRect(-rw, LAIR.topY, rw * 2, LAIR.doorY - LAIR.topY);
  ctx.strokeStyle = `rgba(255,46,136,${al})`; ctx.lineWidth = 3;
  ctx.strokeRect(-rw, LAIR.topY, rw * 2, LAIR.doorY - LAIR.topY);
  // Grands écrans au mur du fond (données qui défilent)
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const x = i * 200 - 80, y = LAIR.topY - 34, w = 160, h = 90;
    ctx.fillStyle = '#05060d'; ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    ctx.fillStyle = i % 2 ? '#0b2a3a' : '#2a0b2a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = i % 2 ? 'rgba(34,228,255,0.7)' : 'rgba(255,46,136,0.7)';
    for (let k = 0; k < 6; k++) {
      const lw = ((Math.sin(T * 1.7 + i * 3 + k * 1.3) + 1) / 2) * (w - 20) + 10;
      ctx.fillRect(x + 8, y + 10 + k * 13, lw, 4);
    }
  }
}

// Le Convertisseur convex temporel : grosse machine en haut à droite (décor)
function drawLairConverter(T) {
  const x = LAIR.roomW - 170, y = LAIR.topY + 170;
  ctx.fillStyle = '#05060d'; circle(x, y, 118); ctx.fill();
  ctx.fillStyle = '#151a36'; circle(x, y, 110); ctx.fill();
  for (let k = 0; k < 3; k++) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(T * (0.6 + k * 0.4) * (k % 2 ? -1 : 1));
    ctx.strokeStyle = k === 1 ? '#ff2e88' : '#22e4ff';
    ctx.setLineDash([40, 22]);
    circle(0, 0, 92 - k * 24);
    ctx.globalAlpha = 0.3; ctx.lineWidth = 14; ctx.stroke(); // lueur sans flou
    ctx.globalAlpha = 1; ctx.lineWidth = 6; ctx.stroke();
    ctx.restore();
  }
  ctx.setLineDash([]);
  const p = 0.5 + 0.5 * Math.sin(T * 5);
  ctx.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * p})`;
  circle(x, y, 12 + 4 * p); ctx.fill();
  ctx.font = "italic 900 18px 'Exo 2', 'Segoe UI', sans-serif";
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff2e88';
  ctx.fillText('CONVERTISSEUR CONVEX TEMPOREL', x - 40, y + 140);
}

function drawLairDesk(c, T) {
  const w = c.w, h = c.h, x = c.x - w / 2, y = c.y - h / 2;
  const n = c.screens, gap = (w - 28) / n, sw = Math.min(90, gap - 14);
  // Bureau
  ctx.fillStyle = '#05060d'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#232846'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#2e3459'; ctx.fillRect(x, y, w, 12);
  // Trois écrans
  for (let k = 0; k < n; k++) {
    const sx = x + 14 + k * gap + (gap - sw) / 2, sy = y - 58, sh = 54;
    ctx.fillStyle = '#05060d'; ctx.fillRect(sx - 3, sy - 3, sw + 6, sh + 6);
    const flick = Math.sin(T * 13 + k * 7 + c.x) > 0.96 ? 0.4 : 1;
    ctx.fillStyle = `rgba(10,40,60,${flick})`; ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = k === 1 ? 'rgba(255,46,136,0.85)' : 'rgba(34,228,255,0.85)';
    for (let l = 0; l < 5; l++) {
      const lw = ((Math.sin(T * 2.3 + l + k * 2 + c.x) + 1) / 2) * (sw - 16) + 6;
      ctx.fillRect(sx + 6, sy + 7 + l * 9, lw, 3);
    }
    ctx.fillStyle = '#05060d'; ctx.fillRect(sx + sw / 2 - 4, sy + sh, 8, 8);
  }
  // Claviers
  ctx.fillStyle = '#11142a';
  for (let k = 0; k < n; k++) ctx.fillRect(x + 14 + k * gap + (gap - sw * 0.8) / 2, y + 24, sw * 0.8, 18);
  // Lumière d'interaction
  const L = G.lair;
  if (c.console && L.prompt === 'console' && Math.abs(player.x - c.x) < w / 2 + 40) {
    ctx.strokeStyle = `rgba(34,228,255,${0.5 + 0.4 * Math.sin(T * 6)})`; ctx.lineWidth = 3;
    ctx.strokeRect(x - 8, y - 66, w + 16, h + 74);
  }
}

/* Établi : plateau en bois sur pieds métalliques, étau, outils, pièces de canard robot en vrac,
 * lampe, panneau « PROTOTYPE ». Le Lance Canard Robotisé est posé dessus tant qu'il n'a pas été récupéré. */
function drawLairBench(T) {
  const k = LAIR.bench;
  ctx.save(); // tout l'établi est dessiné à l'échelle k.s, autour de son centre
  ctx.translate(k.x, k.y); ctx.scale(k.s, k.s); ctx.translate(-k.x, -k.y);
  drawLairBenchFull(T);
  ctx.restore();
}
function drawLairBenchFull(T) {
  const k = LAIR.bench, x = k.x - k.w / 2, y = k.y - k.h / 2, w = k.w, h = k.h;
  const has = benchHasDuck(), near = G.lair.prompt === 'duck';
  // Panneau accroché au-dessus, avec les outils
  ctx.fillStyle = '#05060d'; ctx.fillRect(x + 14, y - 92, w - 28, 66);
  ctx.fillStyle = '#1b2140'; ctx.fillRect(x + 17, y - 89, w - 34, 60);
  ctx.fillStyle = '#2a3054';
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) ctx.fillRect(x + 26 + i * 22, y - 82 + j * 14, 3, 3); // trous du panneau
  ctx.strokeStyle = '#9aa3c7'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 40, y - 78); ctx.lineTo(x + 40, y - 40); ctx.stroke(); // tournevis
  ctx.beginPath(); ctx.moveTo(x + 66, y - 76); ctx.lineTo(x + 78, y - 44); ctx.stroke(); // clé
  ctx.lineWidth = 3; circle(x + 64, y - 78, 7); ctx.stroke();
  ctx.fillStyle = '#ff2e88'; ctx.fillRect(x + 35, y - 46, 10, 12);
  ctx.font = "italic 900 13px 'Exo 2', 'Segoe UI', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + 108, y - 74, 98, 24);
  ctx.fillStyle = '#05060d'; ctx.fillText('PROTOTYPE', x + 157, y - 61);
  ctx.lineCap = 'butt';
  // Pieds et plateau
  ctx.fillStyle = '#05060d'; ctx.fillRect(x + 10, y + h - 6, 14, 22); ctx.fillRect(x + w - 24, y + h - 6, 14, 22);
  ctx.fillStyle = '#05060d'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#5a4026'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#6e4f30'; ctx.fillRect(x, y, w, 12);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo(x, y + i * 19); ctx.lineTo(x + w, y + i * 19); } ctx.stroke(); // planches
  // Étau à droite, pièces de canard en vrac à gauche (tête de rechange, engrenages, vis)
  ctx.fillStyle = '#41476b'; ctx.fillRect(x + w - 46, y + 6, 34, 26); ctx.fillStyle = '#9aa3c7'; ctx.fillRect(x + w - 50, y + 12, 42, 6);
  ctx.fillStyle = '#ffd23f'; circle(x + 26, y + 50, 11); ctx.fill(); ctx.strokeStyle = '#05060d'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ff9a1f'; ctx.beginPath(); ctx.moveTo(x + 36, y + 47); ctx.lineTo(x + 46, y + 50); ctx.lineTo(x + 36, y + 54); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff1744'; circle(x + 30, y + 47, 2.5); ctx.fill();
  ctx.save(); ctx.translate(x + 56, y + 58); ctx.rotate(T * 0.8); // engrenage qui tourne doucement
  ctx.fillStyle = '#9aa3c7'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.rect(Math.cos(a) * 8 - 2.5, Math.sin(a) * 8 - 2.5, 5, 5); } ctx.fill();
  circle(0, 0, 7); ctx.fill(); ctx.fillStyle = '#5a4026'; circle(0, 0, 2.5); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#c5cfdb'; for (const [sx, sy] of [[x + 74, y + 40], [x + 80, y + 62], [x + 92, y + 52]]) ctx.fillRect(sx, sy, 6, 3);
  // Lampe d'atelier : lumière jaune pâle sur le plateau (aplat, sans flou)
  ctx.fillStyle = 'rgba(255,226,140,0.08)';
  ctx.beginPath(); ctx.moveTo(k.x - 14, y - 22); ctx.lineTo(k.x + 14, y - 22); ctx.lineTo(k.x + 90, y + h); ctx.lineTo(k.x - 90, y + h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#05060d'; ctx.fillRect(k.x - 16, y - 28, 32, 8);
  ctx.fillStyle = '#ffe28c'; ctx.fillRect(k.x - 12, y - 22, 24, 3);
  if (!has) { // arme déjà récupérée : sa trace dans la poussière
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
    ctx.strokeRect(k.x - 40, k.y - 14, 86, 30); ctx.setLineDash([]);
    return;
  }
  // L'arme posée sur l'établi, qui scintille doucement ; contour lumineux quand on peut la prendre
  const dw = WEAPONS.find(w => w.id === DUCK_ID), s = 52 + Math.sin(T * 2) * 1.5;
  ctx.save();
  ctx.translate(k.x - 6, k.y + 6);
  ctx.rotate(-0.12);
  ctx.scale(s, s);
  drawGunShape(ctx, dw, 2.5 / s);
  ctx.restore();
  const tw = (T * 0.7) % 1;
  if (tw < 0.3) { // reflet qui passe
    ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - Math.abs(tw / 0.15 - 1))})`;
    const sx = k.x - 50 + tw / 0.3 * 110, sy = k.y - 18;
    ctx.beginPath(); ctx.moveTo(sx, sy - 9); ctx.lineTo(sx + 2.5, sy - 2.5); ctx.lineTo(sx + 9, sy); ctx.lineTo(sx + 2.5, sy + 2.5);
    ctx.lineTo(sx, sy + 9); ctx.lineTo(sx - 2.5, sy + 2.5); ctx.lineTo(sx - 9, sy); ctx.lineTo(sx - 2.5, sy - 2.5); ctx.closePath(); ctx.fill();
  }
  if (near) {
    ctx.strokeStyle = `rgba(255,210,63,${0.55 + 0.4 * Math.sin(T * 6)})`; ctx.lineWidth = 3;
    ctx.strokeRect(x - 8, y - 100, w + 16, h + 108);
  }
}

function drawLairButton(T) {
  const b = LAIR.button, L = G.lair, w = b.w, h = b.h;
  const pressed = L.freed, p = 0.5 + 0.5 * Math.sin(T * 5);
  // Ombre au sol
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(b.x, b.y + h / 2 + 4, w * 0.7, 10); ctx.fill();
  // Pupitre : pied plus étroit, plateau incliné
  ctx.fillStyle = '#05060d';
  ctx.beginPath();
  ctx.moveTo(b.x - w * 0.32, b.y + h / 2 + 2); ctx.lineTo(b.x + w * 0.32, b.y + h / 2 + 2);
  ctx.lineTo(b.x + w * 0.22, b.y - h * 0.05); ctx.lineTo(b.x - w * 0.22, b.y - h * 0.05);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b3152';
  ctx.beginPath();
  ctx.moveTo(b.x - w * 0.28, b.y + h / 2 - 1); ctx.lineTo(b.x + w * 0.28, b.y + h / 2 - 1);
  ctx.lineTo(b.x + w * 0.19, b.y - h * 0.05); ctx.lineTo(b.x - w * 0.19, b.y - h * 0.05);
  ctx.closePath(); ctx.fill();
  // Plateau
  ctx.fillStyle = '#05060d'; ctx.fillRect(b.x - w / 2 - 3, b.y - h / 2 - 3, w + 6, h * 0.5 + 6);
  ctx.fillStyle = '#3a4170'; ctx.fillRect(b.x - w / 2, b.y - h / 2, w, h * 0.5);
  ctx.fillStyle = '#4a5390'; ctx.fillRect(b.x - w / 2, b.y - h / 2, w, 5);
  // Voyants du plateau
  for (let k = 0; k < 3; k++) {
    ctx.fillStyle = Math.sin(T * 6 + k * 2) > 0 ? '#22e4ff' : '#0b3a48';
    circle(b.x + w / 2 - 10 - k * 9, b.y - h / 2 + 16, 2.5); ctx.fill();
  }
  // Petit bouton rouge
  const by = b.y - h / 2 + 13;
  ctx.fillStyle = '#05060d'; circle(b.x - 10, by, b.r + 3); ctx.fill();
  ctx.fillStyle = '#5a5f7c'; circle(b.x - 10, by, b.r + 1); ctx.fill();
  if (!pressed) { // lueur sans flou, qui pulse
    ctx.fillStyle = `rgba(255,23,68,${0.18 + 0.14 * p})`;
    circle(b.x - 10, by - 2, b.r * (1.6 + 0.4 * p)); ctx.fill();
  }
  ctx.fillStyle = pressed ? '#7a0b1e' : '#ff1744';
  circle(b.x - 10, by - (pressed ? 0 : 2), b.r * 0.8); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ellipse(b.x - 13, by - (pressed ? 2 : 5), b.r * 0.28, b.r * 0.16); ctx.fill();
}

function drawLairCapsule(i, T) {
  const L = G.lair;
  const x = capsX(i), y = LAIR.capsY, w = LAIR.capsW, h = LAIR.capsH;
  const f = L.family[i];
  // Socle et chapeau métalliques
  ctx.fillStyle = '#05060d';
  ctx.fillRect(x - w / 2 - 10, y + h / 2 - 8, w + 20, 30);
  ctx.fillRect(x - w / 2 - 10, y - h / 2 - 22, w + 20, 30);
  ctx.fillStyle = '#2b3152';
  ctx.fillRect(x - w / 2 - 6, y + h / 2 - 4, w + 12, 22);
  ctx.fillRect(x - w / 2 - 6, y - h / 2 - 18, w + 12, 22);
  // Personnage à l'intérieur (tant qu'il n'est pas sorti)
  const glassUp = L.freed ? clamp(L.freeT / 0.8, 0, 1) : 0;
  if (!L.freed || (L.freeT < 0.8)) drawLairFamily(f, false);
  // Vitre : liquide bleuté + bulles, remonte quand on libère
  const gh = h * (1 - glassUp);
  if (gh > 2) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x - w / 2, y - h / 2, w, gh); ctx.clip();
    ctx.fillStyle = 'rgba(34,228,255,0.16)'; ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = 'rgba(200,250,255,0.35)';
    for (let k = 0; k < 6; k++) {
      const by = y + h / 2 - ((T * 40 + k * 31 + i * 17) % h);
      circle(x - w / 3 + ((k * 23 + i * 11) % (w * 0.66)), by, 2 + (k % 3)); ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(34,228,255,0.3)'; ctx.lineWidth = 9; // lueur sans flou
    ctx.strokeRect(x - w / 2, y - h / 2, w, gh);
    ctx.strokeStyle = '#22e4ff'; ctx.lineWidth = 3;
    ctx.strokeRect(x - w / 2, y - h / 2, w, gh);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x - w / 2 + 8, y - h / 2 + 8, 8, Math.max(0, gh - 16));
  }
  // Voyant
  ctx.fillStyle = L.freed ? '#7dff6a' : (Math.sin(T * 4 + i) > 0 ? '#ff1744' : '#5a0010');
  circle(x, y + h / 2 + 7, 5); ctx.fill();
}

// Membre de la famille (taille normale). out : sorti de la capsule (marche et regarde Tatoune)
function drawLairFamily(f, out) {
  const T = familyType(f.key);
  const dx = player.x - f.x, dy = player.y - f.y, d = Math.hypot(dx, dy) || 1;
  const moving = out && ((G.lair.freed && !G.lair.dialogueStarted && G.lair.freeT > 0.8) || (G.lair.finale && !G.lair.finaleDialogue));
  drawCharacter(f.x, f.y, LAIR.famR, {
    body: T.color, look: LOOKS[f.key] || LOOKS.walker, outline: ENEMY_OUTLINE, headShadow: true,
    lookX: out ? dx / d : 0, lookY: out ? dy / d : 1,
    lineW: ENEMY_LINE_W, moving, walk: walkPhase(f), phase: f.x,
  });
}

function drawLairPlayer() {
  const L = G.lair;
  if (L.leaving > 0.7) return; // dissous par le téléporteur
  const a = player.aim, ax = Math.cos(a), ay = Math.sin(a);
  const r = player.r * 1.15 * CHAR_SCALE;
  const walk = walkPhase(player);
  const hop = player.moving ? Math.abs(Math.sin(walk)) * r * HOP_HEIGHT : 0;
  drawCharacter(player.x, player.y - hop, r, {
    body: TATOUNE_BODY, look: LOOKS.player, hat: equippedHat(), outfit: equippedOutfit(), glasses: equippedGlasses(),
    feet: equippedOutfit().feet, lineW: 2.5, headShadow: true,
    lookX: ax, lookY: ay, walk, groundY: player.y, moving: player.moving, sway: headSway(player),
    ...(h => ({ back: h.back, headSX: h.sx }))(headTurn(player, ay)), // dos de la tête quand on vise vers le haut (game.js)
  });
}

function drawLairTeleporter(T) {
  const tp = LAIR.teleport, on = G.lair.dialogueDone;
  ctx.fillStyle = '#05060d'; circle(tp.x, tp.y, tp.r + 8); ctx.fill();
  ctx.fillStyle = '#1b2040'; circle(tp.x, tp.y, tp.r); ctx.fill();
  const col = on ? '#22e4ff' : '#3a4166';
  ctx.strokeStyle = col;
  for (let k = 0; k < 3; k++) {
    const rr = tp.r * (0.35 + 0.3 * k) + (on ? Math.sin(T * 4 + k) * 3 : 0);
    circle(tp.x, tp.y, rr);
    if (on) { ctx.globalAlpha = 0.3; ctx.lineWidth = 12; ctx.stroke(); ctx.globalAlpha = 1; } // lueur sans flou
    ctx.lineWidth = 4; ctx.stroke();
  }
  if (on) {
    // Colonne de lumière
    const g = ctx.createLinearGradient(0, tp.y - 220, 0, tp.y);
    g.addColorStop(0, 'rgba(34,228,255,0)');
    g.addColorStop(1, `rgba(34,228,255,${0.25 + 0.1 * Math.sin(T * 5)})`);
    ctx.fillStyle = g;
    ctx.fillRect(tp.x - tp.r * 0.8, tp.y - 220, tp.r * 1.6, 220);
    ctx.font = "italic 900 16px 'Exo 2', 'Segoe UI', sans-serif";
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#22e4ff';
    ctx.fillText('SORTIE', tp.x, tp.y + tp.r + 24);
  }
}

function drawLairDoor(T) {
  const L = G.lair, cw = LAIR.corridorW, y = LAIR.doorY, h = 40;
  const open = L.door * L.door * (3 - 2 * L.door) * cw; // glisse dans le mur
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -cw - open : open;
    ctx.fillStyle = '#05060d'; ctx.fillRect(x0 - 2, y - 2, cw + 4, h + 4);
    ctx.fillStyle = '#39406b'; ctx.fillRect(x0, y, cw, h);
    // Bandes de danger
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y + 12, cw, 16); ctx.clip();
    ctx.fillStyle = '#ffe23f'; ctx.fillRect(x0, y + 12, cw, 16);
    ctx.fillStyle = '#05060d';
    for (let k = -2; k < 10; k++) {
      ctx.beginPath();
      ctx.moveTo(x0 + k * 22, y + 28); ctx.lineTo(x0 + k * 22 + 11, y + 12); ctx.lineTo(x0 + k * 22 + 22, y + 12); ctx.lineTo(x0 + k * 22 + 11, y + 28);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Voyant au-dessus : rouge fermé, vert ouvert
  ctx.fillStyle = L.door >= 1 ? '#7dff6a' : '#ff1744';
  ctx.globalAlpha = 0.3; circle(0, y - 14, 15); ctx.fill(); // lueur sans flou
  ctx.globalAlpha = 1; circle(0, y - 14, 7); ctx.fill();
}

/* Portrait d'un membre de la famille pour le dialogue (taille normale, sans les accessoires des clones) */
function drawFamilyPreview(c2d, key, w, h) {
  const savedCtx = ctx, savedT = ANIM_T;
  ctx = c2d;
  ANIM_T = 0;
  try {
    c2d.clearRect(0, 0, w, h);
    const r = 20, scale = (h * 0.94) / (r * 3.35);
    c2d.save();
    c2d.translate(w / 2, h / 2 + r * scale * 0.54);
    c2d.scale(scale, scale);
    const isL = key === 'walker'; // Loane : avec l'équipement choisi dans la page Personnages
    hatLineOverride = ENEMY_LINE_PREVIEW / scale * 1.6;
    drawCharacter(0, 0, r, {
      body: familyType(key).color, look: LOOKS[key] || LOOKS.walker, outline: ENEMY_OUTLINE,
      lineW: ENEMY_LINE_PREVIEW / scale * 1.6, headShadow: true, phase: 0, moving: false,
      ...(isL ? { hat: loaneHat(), outfit: loaneOutfit(), glasses: loaneGlasses(), feet: loaneOutfit()?.feet } : {}),
    });
    hatLineOverride = 0;
    c2d.restore();
  } finally {
    ctx = savedCtx;
    ANIM_T = savedT;
  }
}

lairActionBtn.onclick = () => { lairInteract(); lairActionBtn.blur(); };

/* ---------- Énigmes connues (touche F ou bouton en haut à droite, dans le repère) ---------- */
function toggleCluePanel(open) {
  const panel = $('clue-panel');
  if (open) {
    if (!G || !G.lair || state !== 'playing') return;
    const found = SAVE.clues || 0;
    $('clue-list').innerHTML = `<div class="usb-code"><small>Code de l'ordinateur</small><b>${usbCodeSoFar(found)}</b></div>` +
      CLUES.map((c, i) => i < found
      ? `<div class="clue-row" style="--rc:${enemyBorderColor(familyType(c.key))}">
          <img src="${LOOKS[c.key].head}" alt="" draggable="false">
          <div><small>Clé USB n°${i + 1} · ${c.name}</small><b class="usb-line">${USB_SVG} Morceau du code : <span class="usb-part">${c.part}</span></b></div>
        </div>`
      : `<div class="clue-row locked"><span class="clue-q">?</span><div><small>Clé USB n°${i + 1}</small><b>Pas encore récupérée</b></div></div>`).join('');
    state = 'clues';
    mouse.down = false;
    lairActionBtn.classList.add('hidden');
    panel.classList.remove('hidden');
  } else {
    panel.classList.add('hidden');
    if (state === 'clues') state = 'playing';
  }
}
$('lair-clues-btn').onclick = e => { e.currentTarget.blur(); toggleCluePanel(true); };
$('clue-close').onclick = () => toggleCluePanel(false);
$('clue-panel').addEventListener('pointerdown', e => { if (e.target.id === 'clue-panel') toggleCluePanel(false); });
