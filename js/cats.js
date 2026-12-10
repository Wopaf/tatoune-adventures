'use strict';

/* =====================================================================
 *  Les deux chats (en bas à gauche de l'écran, pendant la partie)
 *  - le chat roux dort tout le temps (respiration + « z z z ») ;
 *  - le chat gris est réveillé : ses yeux suivent le curseur, il cligne,
 *    remue la queue et commente la partie dans une petite bulle.
 *
 *  game.js appelle : catReset() au début d'une partie, catEvent(nom) quand
 *  il se passe quelque chose, catsUpdate(dt) à chaque image, drawCats() au rendu.
 * ===================================================================== */
const CAT_LINE = '#15161d';

/* Répliques par événement. Une réplique est tirée au hasard. */
const CAT_LINES = {
  start:    ['C\'est parti ! Je surveille tes arrières.', 'Bonne chance ! Moi je reste là, au chaud.', 'Allez, montre-leur qui est le patron !'],
  wave:     ['Encore une vague ? Ils ne se fatiguent jamais…', 'Vague suivante. Tu tiens le coup ?', 'Ils sont de plus en plus nombreux, non ?'],
  boss:     ['Attention, un gros arrive !', 'Oh oh… celui-là a l\'air méchant.', 'Boss en vue ! Je me cache derrière le canapé.'],
  final:    ['C\'est Valentin ! Courage !', 'Le Techno-Sorcier en personne… vas-y, Tatoune !'],
  bossdown: ['Bien joué ! Il est tombé !', 'Bravo ! Je savais que tu y arriverais.', 'Trop fort ! Il a mangé la poussière.'],
  lowhp:    ['Attention, tu n\'as presque plus de vie !', 'Cherche un cœur, vite !', 'Aïe aïe aïe… fais attention !'],
  hit:      ['Ouille !', 'Esquive avec Espace !', 'Ça pique, hein ?'],
  heal:     ['Miam, un cœur !', 'Ça va mieux ?'],
  box:      ['Un coffre ! Je veux voir ce qu\'il y a dedans !', 'Ooh, un coffre tout brillant !'],
  levelup:  ['Niveau supérieur ! Choisis bien.', 'Tu deviens de plus en plus fort !'],
  kills:    ['Quel carnage ! Continue comme ça.', 'Tu en as déjà eu une sacrée pile !', 'Impressionnant !'],
  idle:     ['Tu fais une pause ? Ils arrivent…', 'Hé ! Bouge un peu !'],
  chat:     ['Il ronfle encore, celui-là…', 'Tu crois qu\'il y a des croquettes après ?', 'Je pourrais t\'aider, mais j\'ai la flemme.',
             'Chut… ne réveille pas mon frère.', 'Tu vises bien, pour un humain.', 'Miaou. Enfin… je veux dire : bravo.'],
};
/* Priorité : les événements importants passent même si le chat vient de parler */
const CAT_PRIORITY = { boss: 1, final: 1, bossdown: 1, lowhp: 1 };
/* Chance de commenter un événement courant (pour ne pas parler tout le temps) */
const CAT_CHANCE = { wave: 0.5, hit: 0.12, heal: 0.6, levelup: 0.35, kills: 1, box: 1, idle: 1, chat: 1, start: 1 };
const CAT_GAP = 9;            // secondes minimum entre deux répliques normales
const CAT_SAME_GAP = 25;      // secondes minimum avant de répéter le même événement
const CAT_SHOW = 3.6;         // durée d'affichage d'une bulle

const cat = { since: 99, last: {}, bubbleT: 0, chatT: 0, blinkT: 3, eyes: { x: 0, y: 0 } };
const catBubble = document.getElementById('cat-bubble');

function catReset() {
  cat.since = 99; cat.last = {}; cat.bubbleT = 0;
  cat.chatT = rand(35, 55);
  catBubble.classList.add('hidden');
  setTimeout(() => catEvent('start'), 1200);
}

function catEvent(name) {
  if (!G || state !== 'playing' || !CAT_LINES[name]) return;
  const prio = CAT_PRIORITY[name];
  if (!prio) {
    if (cat.since < CAT_GAP) return;
    if (Math.random() > (CAT_CHANCE[name] ?? 1)) return;
  }
  if (G.time - (cat.last[name] ?? -99) < (prio ? 6 : CAT_SAME_GAP)) return;
  cat.last[name] = G.time;
  cat.since = 0;
  cat.bubbleT = CAT_SHOW;
  catBubble.textContent = pick(CAT_LINES[name]);
  catBubble.classList.remove('hidden');
  catBubble.style.animation = 'none'; void catBubble.offsetWidth; catBubble.style.animation = '';
}

function catsUpdate(dt) {
  cat.since += dt;
  if (cat.bubbleT > 0) {
    cat.bubbleT -= dt;
    if (cat.bubbleT <= 0) catBubble.classList.add('hidden');
  }
  // Bavardage de temps en temps, et remarque si Tatoune reste immobile
  cat.chatT -= dt;
  if (cat.chatT <= 0) { cat.chatT = rand(40, 70); catEvent('chat'); }
  if (player && player.moving) player.catIdle = 0;
  else if (player) {
    player.catIdle = (player.catIdle || 0) + dt;
    if (player.catIdle > 7) { player.catIdle = -20; catEvent('idle'); }
  }
}

function catHideBubble() { catBubble.classList.add('hidden'); cat.bubbleT = 0; }

/* ---------- Dessin ---------- */
function catEar(x, y, s, dir, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.55 * dir, y + s * 0.2);
  ctx.lineTo(x + s * 0.1 * dir, y - s * 0.75);
  ctx.lineTo(x + s * 0.55 * dir, y + s * 0.05);
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

/* Chat roux endormi, roulé en boule (x, y = sol au centre du chat ; k = échelle) */
function drawSleepyCat(x, y, k, t) {
  const breathe = 1 + Math.sin(t * 1.8) * 0.045;
  ctx.lineWidth = 2.4 * k; ctx.strokeStyle = CAT_LINE; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Ombre
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(x, y, 46 * k, 7 * k, 0, 0, TAU); ctx.fill();
  // Corps (respire)
  ctx.fillStyle = '#f0a04b';
  ctx.beginPath(); ctx.ellipse(x + 6 * k, y - 20 * k * breathe, 40 * k, 20 * k * breathe, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // Rayures
  ctx.strokeStyle = '#c9742b'; ctx.lineWidth = 3 * k;
  for (const dx of [6, 18, 30]) {
    ctx.beginPath(); ctx.moveTo(x + dx * k, y - 38 * k * breathe); ctx.quadraticCurveTo(x + (dx + 5) * k, y - 28 * k, x + dx * k, y - 20 * k); ctx.stroke();
  }
  // Queue enroulée devant
  ctx.strokeStyle = CAT_LINE; ctx.lineWidth = 11 * k;
  ctx.beginPath(); ctx.moveTo(x + 42 * k, y - 10 * k); ctx.quadraticCurveTo(x + 10 * k, y + 4 * k, x - 26 * k, y - 6 * k); ctx.stroke();
  ctx.strokeStyle = '#f0a04b'; ctx.lineWidth = 6.5 * k;
  ctx.stroke();
  ctx.strokeStyle = CAT_LINE; ctx.lineWidth = 2.4 * k;
  // Tête posée sur les pattes
  const hx = x - 26 * k, hy = y - 22 * k;
  catEar(hx - 9 * k, hy - 10 * k, 13 * k, -1, '#f0a04b');
  catEar(hx + 8 * k, hy - 12 * k, 13 * k, 1, '#f0a04b');
  ctx.fillStyle = '#f0a04b';
  ctx.beginPath(); ctx.ellipse(hx, hy, 17 * k, 15 * k, -0.15, 0, TAU); ctx.fill(); ctx.stroke();
  // Yeux fermés + nez
  ctx.lineWidth = 2 * k;
  ctx.beginPath(); ctx.arc(hx - 7 * k, hy - 1 * k, 4 * k, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(hx + 6 * k, hy - 2 * k, 4 * k, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#ff8fab';
  ctx.beginPath(); ctx.moveTo(hx - 3 * k, hy + 5 * k); ctx.lineTo(hx + 2 * k, hy + 5 * k); ctx.lineTo(hx - 0.5 * k, hy + 8 * k); ctx.closePath(); ctx.fill();
  // « z z z » qui montent
  ctx.font = `italic 900 ${14 * k}px 'Exo 2', sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    const p = ((t * 0.45 + i / 3) % 1);
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
    ctx.fillStyle = '#9fd8ff';
    ctx.font = `italic 900 ${(10 + p * 10) * k}px 'Exo 2', sans-serif`;
    ctx.fillText('z', hx + (6 + p * 22) * k, hy - (22 + p * 38) * k);
  }
  ctx.globalAlpha = 1;
}

/* Chat gris assis, réveillé : les yeux suivent le curseur (x, y = sol au centre) */
function drawAwakeCat(x, y, k, t) {
  ctx.lineWidth = 2.4 * k; ctx.strokeStyle = CAT_LINE; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const fur = '#8f9bb0', dark = '#6d778a';
  // Ombre
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(x, y, 30 * k, 6 * k, 0, 0, TAU); ctx.fill();
  // Queue qui remue
  const sway = Math.sin(t * 2.4) * 10 * k;
  ctx.lineWidth = 11 * k;
  ctx.beginPath(); ctx.moveTo(x + 16 * k, y - 8 * k); ctx.quadraticCurveTo(x + 44 * k, y - 10 * k, x + 38 * k + sway, y - 46 * k); ctx.stroke();
  ctx.strokeStyle = fur; ctx.lineWidth = 6.5 * k; ctx.stroke();
  ctx.strokeStyle = CAT_LINE; ctx.lineWidth = 2.4 * k;
  // Corps assis
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(x, y - 26 * k, 24 * k, 27 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9dee8'; // poitrail clair
  ctx.beginPath(); ctx.ellipse(x, y - 22 * k, 11 * k, 17 * k, 0, 0, TAU); ctx.fill();
  // Pattes avant
  ctx.fillStyle = '#d9dee8';
  for (const dx of [-8, 8]) { ctx.beginPath(); ctx.ellipse(x + dx * k, y - 3 * k, 7 * k, 5 * k, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  // Tête
  const hx = x, hy = y - 62 * k;
  catEar(hx - 13 * k, hy - 12 * k, 15 * k, -1, fur);
  catEar(hx + 13 * k, hy - 12 * k, 15 * k, 1, fur);
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(hx, hy, 22 * k, 19 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = dark; ctx.lineWidth = 2.6 * k; // rayures du front
  for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(hx + dx * k, hy - 18 * k); ctx.lineTo(hx + dx * 0.8 * k, hy - 11 * k); ctx.stroke(); }
  ctx.strokeStyle = CAT_LINE;
  // Yeux : suivent le curseur, clignent de temps en temps
  const dx = mouse.x - hx, dy = mouse.y - hy, d = Math.hypot(dx, dy) || 1;
  const tx = (dx / d) * 3.6 * k * Math.min(1, d / 120), ty = (dy / d) * 3.2 * k * Math.min(1, d / 120);
  cat.eyes.x += (tx - cat.eyes.x) * 0.3; cat.eyes.y += (ty - cat.eyes.y) * 0.3;
  const blink = (t % 4.2) < 0.13;
  for (const ex of [-8.5, 8.5]) {
    const cx = hx + ex * k, cy = hy - 1 * k;
    if (blink) {
      ctx.lineWidth = 2 * k;
      ctx.beginPath(); ctx.moveTo(cx - 5 * k, cy); ctx.lineTo(cx + 5 * k, cy); ctx.stroke();
      continue;
    }
    ctx.lineWidth = 1.6 * k;
    ctx.fillStyle = '#c6f36b';
    ctx.beginPath(); ctx.ellipse(cx, cy, 6 * k, 6.5 * k, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = CAT_LINE;
    ctx.beginPath(); ctx.ellipse(cx + cat.eyes.x, cy + cat.eyes.y, 2.3 * k, 4.6 * k, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(cx + cat.eyes.x - 1.2 * k, cy + cat.eyes.y - 2 * k, 1.1 * k, 0, TAU); ctx.fill();
  }
  // Nez, bouche, moustaches
  ctx.fillStyle = '#ff8fab';
  ctx.beginPath(); ctx.moveTo(hx - 3 * k, hy + 6 * k); ctx.lineTo(hx + 3 * k, hy + 6 * k); ctx.lineTo(hx, hy + 9.5 * k); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 1.5 * k;
  ctx.beginPath(); ctx.moveTo(hx, hy + 9.5 * k); ctx.quadraticCurveTo(hx - 3 * k, hy + 13 * k, hx - 6 * k, hy + 11 * k); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx, hy + 9.5 * k); ctx.quadraticCurveTo(hx + 3 * k, hy + 13 * k, hx + 6 * k, hy + 11 * k); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.1 * k;
  for (const s of [-1, 1]) {
    for (const wy of [-1.5, 2.5]) {
      ctx.beginPath(); ctx.moveTo(hx + s * 9 * k, hy + 7 * k); ctx.lineTo(hx + s * 27 * k, hy + (7 + wy * 1.6) * k); ctx.stroke();
    }
  }
  return { headX: hx, headTop: hy - 26 * k };
}

/* Dessin des deux chats, en coordonnées écran (appelé à la fin du rendu) */
function drawCats() {
  const k = clamp(Math.min(VW, VH * 1.6) / 1500, 0.6, 1.05);
  const t = performance.now() / 1000;
  const groundY = VH - 16 * k;
  ctx.save();
  drawSleepyCat(70 * k, groundY, k, t);
  const head = drawAwakeCat(160 * k, groundY, k, t);
  ctx.restore();
  // La bulle se place au-dessus du chat réveillé
  catBubble.style.left = Math.max(8, head.headX - 28 * k) + 'px';
  catBubble.style.bottom = (VH - head.headTop + 10) + 'px';
}
