'use strict';

/* =====================================================================
 *  Histoire : lore et dialogues de début de partie
 *  Variables utilisables dans les dialogues :
 *    {villain} nom du méchant · {weapon} arme choisie · {best} meilleure vague · {final} vague du boss final
 * ===================================================================== */
const VILLAIN_NAME = 'Valentin le Techno-Sorcier';

const SPEAKERS = {
  tatoune: { name: 'Tatoune', side: 'left' },
  mechant: { name: VILLAIN_NAME, side: 'right' },
  // Famille libérée (repère de Valentin) : portrait dessiné comme en jeu
  loane: { name: 'Loane', side: 'left', ally: true }, // l'équipière : toujours à gauche de Tatoune
  capucine: { name: 'Capucine', side: 'right', key: 'runner' },
  adelaide: { name: 'Adélaïde', side: 'right', key: 'shooter' },
  therese: { name: 'Thérèse', side: 'right', key: 'therese' },
  jeje: { name: 'Jéjé', side: 'right', key: 'jeje' },
};

/* ---------- Code secret : 4 clés USB remises dans le repère de Valentin ----------
 * Une clé par victoire contre Valentin, dans cet ordre. key = membre de la famille (ENEMY_TYPES),
 * part = morceau du code de l'ordinateur. Mis bout à bout, ils donnent PC_CODE (computer.js) : 5 8 42 37. */
const CLUES = [
  { key: 'runner',  name: 'Capucine', part: '5' },
  { key: 'shooter', name: 'Adélaïde', part: '8' },
  { key: 'therese', name: 'Thérèse',  part: '42' },
  { key: 'jeje',    name: 'Jéjé',     part: '37' },
];
// Picto clé USB (dessiné ici : la bibliothèque de pictos n'en a pas)
const USB_SVG = `<svg class="usb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="7" y="9" width="10" height="13" rx="2"/><path d="M9 9V3h6v6"/><path d="M11 5.5h0M13 5.5h0"/><path d="M10 15h4"/></svg>`;
// Code assemblé avec les clés déjà récupérées : « 5 · 8 · ?? · ?? »
const usbCodeSoFar = found => CLUES.map((c, i) => i < found ? c.part : '?'.repeat(c.part.length)).join(' · ');

/* ---------- Lore (affiché dans l'encyclopédie, onglet Histoire) ---------- */
const LORE = [
  {
    title: '<svg class="ico i-house"><use href="#i-house"/></svg> Avant',
    text: `Au bout d'un petit chemin bordé de tilleuls vivait une famille bruyante, joyeuse et un peu trop nombreuse pour la table du salon.
    <b>Tatoune</b> en était le cœur battant : toujours là pour un coup de main, une bêtise ou un fou rire.`,
  },
  {
    title: '<svg class="ico i-top-hat"><use href="#i-top-hat"/></svg> Valentin le Techno-Sorcier',
    text: `On l'appelle <b>Valentin le Techno-Sorcier</b>. Inventeur brillant, mi-ingénieur mi-magicien, il vit enfermé dans son laboratoire sous la colline.
    De sa fenêtre, il observe la famille de Tatoune : chacun y excelle dans un domaine, et tous sont heureux.
    Pour Valentin, c'est à la fois une aubaine et une insulte : des originaux parfaits pour ses clones… et des rires qu'il ne supporte plus d'entendre.
    <i>« Je les copierai encore et encore. Et plus personne ne rira dans cette maison. »</i>`,
  },
  {
    title: '<svg class="ico i-flask-conical"><use href="#i-flask-conical"/></svg> La Fabrique',
    text: `Pendant une nuit d'orage, <b>${VILLAIN_NAME}</b> a enlevé toute la famille de Tatoune et l'a plongée dans un profond sommeil, enfermée dans des capsules de verre.
    Grâce à sa machine, le <b>Duplicateur</b>, il copie chaque membre de la famille encore et encore.
    Les copies ont le même visage, la même voix… mais le regard vide. Elles n'obéissent qu'à un seul ordre : <b>anéantir Tatoune</b>.`,
  },
  {
    title: '<svg class="ico i-sparkles"><use href="#i-sparkles"/></svg> Les éclats de souvenirs',
    text: `Quand une copie est vaincue, elle se dissout en <b>éclats de souvenirs</b> : un rire, un repas de famille, une dispute pour la télécommande…
    En les ramassant, Tatoune se rappelle pourquoi il faut se battre, et gagne en puissance à chaque niveau.
    Certains souvenirs résonnent entre eux et se renforcent les uns les autres.`,
  },
  {
    title: '<svg class="ico i-coins"><use href="#i-coins"/></svg> Le Brocanteur',
    text: `Les copies laissent derrière elles des <b>pièces</b> tombées des rouages de la Fabrique.
    Un vieil ami de la famille, le <b>Brocanteur</b>, les échange contre des armes et de l'équipement.
    Il ne pose jamais de questions, mais il glisse toujours un bonbon à la menthe dans chaque commande.`,
  },
  {
    title: '<svg class="ico i-users"><use href="#i-users"/></svg> La famille clonée',
    text: `<b>Loane</b>, toujours partante pour tout : elle a échappé aux capsules et se bat à tes côtés.<br>
    <b>Les Mini Valentin</b>, petites copies du Techno-Sorcier, imprimées par centaines chaque nuit.<br>
    <b>Capucine</b>, la plus jeune cousine de Tatoune et Loane, toujours pressée, toujours la première partout.<br>
    <b>Adélaïde</b>, leur autre cousine, championne incontestée du lance-pierre aux fêtes de famille : sa copie vise juste… et loin.<br>
    <b>Thérèse</b>, leur tante, cheffe de la tribu. Même copiée, les petits se rassemblent autour d'elle.<br>
    <b>Jéjé</b>, leur père, un costaud, ancien rugbyman. Sa copie ne connaît qu'un réglage : <i>foncer</i>.`,
  },
  {
    title: '<svg class="ico i-target"><use href="#i-target"/></svg> La quête',
    text: `Chaque copie détruite affaiblit le Duplicateur. Si Tatoune tient assez longtemps face aux vagues,
    la Fabrique finira par s'enrayer… et le chemin vers les capsules, sous la colline, s'ouvrira.
    Tatoune et Loane sont prêts : <b>toujours partants pour l'aventure !</b>`,
  },
  {
    title: '<svg class="ico i-zap"><use href="#i-zap"/></svg> Le combat final',
    text: `Quand Tatoune survit assez longtemps, <b>Valentin le Techno-Sorcier</b> descend lui-même dans l'arène, enveloppé de son aura néon.
    Spirales de projectiles, téléportations, renforts de clones… et quand il est à bout, il passe en <b>surcharge</b>.
    Chaque défaite le rend plus prudent : la fois suivante, il attend <b>une vague de plus</b> avant de se montrer, le temps de renforcer son armée.`,
  },
];

/* ---------- Dialogues de début de partie ----------
 * first : dialogue de la toute première partie
 * cond  : condition d'apparition (reçoit les stats de sauvegarde)
 */
const DIALOGUES = [
  {
    id: 'intro', first: true,
    lines: [
      ['mechant', 'Tiens, tiens… Tatoune. Je t\'attendais.'],
      ['loane', 'Et moi, tu m\'attendais aussi ?'],
      ['mechant', 'Loane ?! Comment es-tu sortie de ta capsule ?'],
      ['loane', 'Tu as oublié de fermer le couvercle. Comme d\'habitude.'],
      ['tatoune', 'Où est le reste de ma famille ?!'],
      ['mechant', 'En sécurité. Endormie dans mes capsules, sous la colline. Ils ne manquent de rien… sauf de toi.'],
      ['tatoune', 'Libère-les tout de suite !'],
      ['mechant', 'Les libérer ? Je les ai améliorés ! Regarde : un Mini Valentin, deux Mini Valentin… cent Mini Valentin ! Une armée qui obéit, enfin.'],
      ['tatoune', 'Ce ne sont que des copies. Ma vraie famille, je vais la chercher.'],
      ['loane', 'On va la chercher. Je viens avec toi, et j\'ai la même arme que toi.'],
      ['mechant', 'Alors survis, Tatoune. Mon armée t\'attend… et elle a tes yeux.'],
    ],
  },
  {
    id: 'again',
    cond: s => s.runs >= 1,
    lines: [
      ['mechant', 'Encore toi ? Tu ne lâches donc jamais rien ?'],
      ['tatoune', 'Jamais quand il s\'agit de ma famille.'],
      ['loane', 'Et moi non plus, au cas où tu m\'aurais oubliée.'],
      ['mechant', 'Parfait. J\'ai imprimé deux cents Mini Valentin cette nuit. Ils ont hâte de te serrer dans leurs bras.'],
      ['tatoune', 'Ils serrent un peu trop fort, tes copies.'],
    ],
  },
  {
    id: 'weapon',
    cond: s => s.runs >= 1,
    lines: [
      ['mechant', '{weapon} ? Sérieusement ? Contre mon armée ?'],
      ['tatoune', 'Ça a très bien marché la dernière fois.'],
      ['mechant', 'La dernière fois, je n\'avais pas encore réglé le Duplicateur sur « vitesse maximale ».'],
      ['tatoune', 'Alors je tirerai plus vite.'],
      ['loane', 'Et moi, je tirerai juste à côté. Ça fait deux {weapon}.'],
    ],
  },
  {
    id: 'record',
    cond: s => s.bestWave >= 2,
    lines: [
      ['mechant', 'Vague {best}… c\'est ton record, n\'est-ce pas ? Pathétique.'],
      ['tatoune', 'Aujourd\'hui, je fais mieux.'],
      ['mechant', 'C\'est ce que tu dis à chaque fois.'],
      ['tatoune', 'Et à chaque fois, je reviens.'],
      ['loane', 'On revient. À deux, ce record ne tiendra pas longtemps.'],
    ],
  },
  {
    id: 'why',
    cond: s => s.runs >= 2,
    lines: [
      ['tatoune', 'Pourquoi tu fais tout ça ?'],
      ['mechant', 'Parce que ta famille est exceptionnelle. Chacun est le meilleur dans son domaine : des originaux parfaits pour mes clones.'],
      ['mechant', 'Et puis vous êtes tous tellement… heureux. Ça m\'insupporte. Mes copies, elles, ne rient jamais.'],
      ['tatoune', 'Nous, on rit. Et on est toujours partants pour l\'aventure !'],
      ['loane', 'Même quand l\'aventure, c\'est te battre. Tu vas t\'en rendre compte.'],
      ['mechant', 'Belles paroles. Voyons combien de vagues elles tiennent.'],
    ],
  },
  {
    id: 'capucine',
    cond: s => s.runs >= 1,
    lines: [
      ['mechant', 'Mes Capucines sont mes préférées. Petites, rapides, obéissantes.'],
      ['tatoune', 'Ma cousine Capucine, la vraie, n\'a jamais obéi à personne.'],
      ['mechant', '… J\'ai corrigé ce défaut.'],
      ['loane', 'Corrigé ? On va la retrouver, la vraie. Avec tous ses défauts.'],
    ],
  },
  {
    id: 'adelaide',
    cond: s => s.bestWave >= 3,
    lines: [
      ['tatoune', 'Ma cousine Adélaïde ne ferait jamais de mal à une mouche.'],
      ['mechant', 'La vraie, peut-être. La mienne vise les mouches. Et toi.'],
      ['tatoune', 'Elle visait déjà mal au lance-pierre, ton clone n\'y changera rien.'],
      ['mechant', 'Elle visait mal ? … Je vais vérifier les réglages.'],
      ['loane', 'Pendant que tu vérifies, nous, on s\'occupe de tes copies.'],
    ],
  },
  {
    id: 'therese',
    cond: s => s.bestWave >= 5,
    lines: [
      ['tatoune', 'Tu as cloné tante Thérèse… Tu n\'as donc aucune limite ?'],
      ['mechant', 'Elle fait une générale parfaite. Les petites Capucines l\'écoutent au doigt et à l\'œil.'],
      ['tatoune', 'La vraie Thérèse t\'aurait déjà privé de dessert pour dix ans.'],
      ['mechant', 'Heureusement, la mienne ne fait pas de desserts. Seulement des cercles de projectiles.'],
      ['loane', 'Tata va être furieuse quand elle saura ça. Et elle saura.'],
    ],
  },
  {
    id: 'jeje',
    cond: s => s.bestWave >= 10,
    lines: [
      ['mechant', 'As-tu croisé la copie de ton père ? Je l\'ai réglé sur « charge ». Uniquement « charge ».'],
      ['tatoune', 'Mon vrai père sait au moins freiner.'],
      ['mechant', 'Les freins étaient en option. Je n\'ai pas pris l\'option.'],
      ['loane', 'Pas de freins ? Alors on s\'écarte, et il fonce dans le mur.'],
    ],
  },
  {
    id: 'tired',
    cond: s => s.runs >= 4,
    lines: [
      ['mechant', 'Combien de fois vas-tu encore revenir, Tatoune ?'],
      ['tatoune', 'Autant de fois qu\'il le faudra.'],
      ['mechant', 'Ma Fabrique tourne jour et nuit. Mes copies ne se fatiguent jamais.'],
      ['tatoune', 'Moi non plus.'],
      ['loane', 'Et nous, on est deux.'],
    ],
  },
  {
    id: 'final',
    cond: s => s.runs >= 1 && s.wins === 0,
    lines: [
      ['mechant', 'Tiens bon jusqu\'à la vague {final}, Tatoune… et je viendrai m\'occuper de toi en personne.'],
      ['tatoune', 'Enfin ! J\'en ai assez de tes copies.'],
      ['mechant', 'Prépare-toi. Mes sorts et mes machines ne pardonnent pas.'],
      ['loane', 'On t\'attendra de pied ferme. Toutes tes copies d\'abord, toi ensuite.'],
    ],
  },
  {
    id: 'revenge',
    cond: s => s.wins >= 1,
    lines: [
      ['mechant', 'Tu m\'as battu, je l\'admets. Mais un Techno-Sorcier apprend de ses erreurs.'],
      ['tatoune', 'Et pourtant, ma famille est toujours dans tes capsules.'],
      ['mechant', 'Cette fois, je n\'arriverai qu\'à la vague {final}. D\'ici là, mon armée t\'aura usé jusqu\'à l\'os.'],
      ['tatoune', 'Je t\'attendrai. Comme la dernière fois.'],
      ['loane', 'On t\'attendra. Et cette fois encore, on ira chercher la famille ensemble.'],
    ],
  },
];

const DIALOGUE_KEY = 'tatoune.lastDialogue';

function pickDialogue() {
  const s = SAVE.stats;
  if (s.runs === 0) return DIALOGUES.find(d => d.first);
  let last = null;
  try { last = localStorage.getItem(DIALOGUE_KEY); } catch { /* rien */ }
  let pool = DIALOGUES.filter(d => !d.first && (!d.cond || d.cond(s)) && d.id !== last);
  if (!pool.length) pool = DIALOGUES.filter(d => !d.first && (!d.cond || d.cond(s)));
  if (!pool.length) return DIALOGUES.find(d => d.first);
  const d = pick(pool);
  try { localStorage.setItem(DIALOGUE_KEY, d.id); } catch { /* rien */ }
  return d;
}

function fillVars(text) {
  return text
    .replaceAll('{villain}', VILLAIN_NAME)
    .replaceAll('{weapon}', weapon ? weapon.name : 'Cette arme')
    .replaceAll('{best}', SAVE.stats.bestWave)
    .replaceAll('{final}', SAVE.finalWave);
}

/* ---------- Lecteur de dialogue ---------- */
const dlg = {
  el: $('dialogue'), name: $('dlg-name'), text: $('dlg-text'),
  pLeft: $('dlg-left'), pRight: $('dlg-right'), pLoane: $('dlg-loane-p'),
  lines: [], i: 0, shown: 0, full: '', timer: null, onDone: null,
};

/* Portrait de Tatoune : le personnage du jeu avec le chapeau et la tenue équipés.
 * Taille choisie pour une tête de 94 px de haut, comme le portrait de Valentin. */
function drawDialogueTatoune() {
  const c = $('dlg-tatoune'), W = 150, H = 192, dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = W * dpr; c.height = H * dpr;
  c.style.width = W + 'px'; c.style.height = H + 'px';
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawPlayerPreview(g, W, H, 0);
}

/* Portrait d'un membre de la famille (dialogue du repère) : dessiné comme en jeu, taille normale */
function drawDialogueFamily(key) {
  const c = $('dlg-family'), W = 150, H = 192, dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = W * dpr; c.height = H * dpr;
  c.style.width = W + 'px'; c.style.height = H + 'px';
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawFamilyPreview(g, key, W, H);
}

/* Portrait de Loane, à gauche de Tatoune, avec l'équipement choisi dans la page Personnages */
function drawDialogueLoane() {
  const c = $('dlg-loane'), W = 150, H = 192, dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = W * dpr; c.height = H * dpr;
  c.style.width = W + 'px'; c.style.height = H + 'px';
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawPlayerPreview(g, W, H, 0, loaneHat(), loaneOutfit(), loaneGlasses(), 'loane');
}

/* Portrait de Valentin : dessiné exactement comme en jeu (cape, haut-de-forme, lunettes, aura),
 * tourné vers Tatoune à gauche */
function drawDialogueValentin() {
  const c = $('dlg-valentin'), W = 170, H = 200, dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = W * dpr; c.height = H * dpr;
  c.style.width = W + 'px'; c.style.height = H + 'px';
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawEnemyPreview(g, 'valentin', W, H, 0, { x: -120, y: 20 });
}

function startDialogue(dialogue, onDone) {
  drawDialogueValentin();
  drawDialogueTatoune();
  drawDialogueLoane();
  // Dialogue avec la famille (repère de Valentin) : le portrait de droite reste celui de la famille
  // pendant tout le dialogue, même quand Tatoune ou Loane parlent (plus de Valentin grisé)
  const fam = dialogue.lines.map(([w]) => SPEAKERS[w]).find(sp => sp && sp.key);
  dlg.pRight.classList.toggle('family', !!fam);
  if (fam) drawDialogueFamily(fam.key);
  dlg.lines = dialogue.lines;
  dlg.i = 0;
  dlg.onDone = onDone;
  state = 'dialogue';
  showOnly(dlg.el);
  showLine();
}

function showLine() {
  const [who, raw] = dlg.lines[dlg.i];
  const sp = SPEAKERS[who];
  dlg.full = fillVars(raw);
  dlg.shown = 0;
  dlg.name.textContent = sp.name;
  dlg.name.className = 'dlg-name ' + sp.side + (who === 'loane' ? ' loane' : '');
  dlg.pLeft.classList.toggle('active', who === 'tatoune');
  dlg.pLoane.classList.toggle('active', who === 'loane');
  dlg.pRight.classList.toggle('active', sp.side === 'right');
  // Membre de la famille qui parle : son portrait s'affiche à droite (à la place de Valentin)
  if (sp.key) drawDialogueFamily(sp.key);
  dlg.text.textContent = '';
  clearInterval(dlg.timer);
  dlg.timer = setInterval(() => {
    dlg.shown++;
    dlg.text.textContent = dlg.full.slice(0, dlg.shown);
    if (dlg.shown >= dlg.full.length) clearInterval(dlg.timer);
  }, 28);
}

function advanceDialogue() {
  if (state !== 'dialogue') return;
  if (dlg.shown < dlg.full.length) {      // termine la ligne d'un coup
    clearInterval(dlg.timer);
    dlg.shown = dlg.full.length;
    dlg.text.textContent = dlg.full;
    return;
  }
  dlg.i++;
  if (dlg.i < dlg.lines.length) showLine();
  else endDialogue();
}

function endDialogue() {
  clearInterval(dlg.timer);
  const done = dlg.onDone;
  dlg.onDone = null;
  if (done) done();
}

dlg.el.addEventListener('click', e => {
  if (e.target.id === 'dlg-skip') endDialogue();
  else advanceDialogue();
});
