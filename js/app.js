/* ═══════════════════════════════════════════════
   BRIQUE FINALE — APP
═══════════════════════════════════════════════ */
'use strict';

/* ── Utilitaire ────────────────────────────── */
var strip = function(s) {
  return s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
};

/* ── Cellules de tableau : arabe, français ou mixte ── */
var AR_RE  = /[\u0600-\u06FF]/;
var LAT_RE = /[A-Za-z\u00C0-\u017F]/;
var AR_RUN = /[\u0600-\u06FF][\u0600-\u06FF\s\u00B7\u2026()+=\u2192\u2190\-\/]*[\u0600-\u06FF]|[\u0600-\u06FF]/g;
var cellKind = function(s) {
  s = (s == null) ? '' : String(s);
  if (AR_RE.test(s) && !LAT_RE.test(s)) return 'ar';
  return AR_RE.test(s) ? 'mix' : 'fr';
};
var cellText = function(s, w) {
  s = (s == null) ? '' : String(s);
  var t = w ? s : strip(s);
  if (cellKind(s) === 'ar') return t.replace(/\u2192/g, '\u2190');  /* flèche dans le sens de lecture arabe */
  if (cellKind(s) !== 'mix') return t;
  return t.replace(AR_RUN, function(m) { return '<span class="ar-in" dir="rtl">' + m.replace(/\u2192/g, '\u2190') + '</span>'; });
};

/* ── Arabe inséré dans une prose française : isolé pour le sens de lecture ──
   Une expression arabe coupée par du gras (<strong>…</strong>) reste un seul bloc. */
var arInline = function(html) {
  html = String(html == null ? '' : html);
  var AR = /[\u0600-\u06FF]/, LAT = /[A-Za-z0-9\u00C0-\u017F«»"'’?!:;.,]/;
  var parts = [];
  html.split(/(<[^>]+>)/).forEach(function(tok, i) {
    if (!tok) return;
    if (i % 2) { parts.push({k: /^<\/?(strong|em|b|i)>$/.test(tok) ? 'tag' : 'block', s: tok}); return; }
    tok.split(/([\u0600-\u06FF][\u0600-\u06FF\s\u00B7\u2026()+=\u2190\u2192\-\/\u060C]*[\u0600-\u06FF]|[\u0600-\u06FF])/).forEach(function(t, j) {
      if (!t) return;
      parts.push({k: (j % 2) ? 'ar' : (/^\s+$/.test(t) ? 'ws' : 'txt'), s: t});
    });
  });
  var out = [], i = 0;
  while (i < parts.length) {
    if (parts[i].k !== 'ar') { out.push(parts[i].s); i++; continue; }
    var j = i, k = i;
    while (k + 1 < parts.length && (parts[k + 1].k === 'ar' || parts[k + 1].k === 'tag' || parts[k + 1].k === 'ws')) {
      k++; if (parts[k].k === 'ar') j = k;
    }
    var st = i, en = j;                             /* englobe les balises voisines */
    while (st > 0 && parts[st - 1].k === 'tag' && !/^<\//.test(parts[st - 1].s) && out.length && out[out.length - 1] === parts[st - 1].s) { st--; out.pop(); }
    while (en + 1 < parts.length && parts[en + 1].k === 'tag' && /^<\//.test(parts[en + 1].s)) en++;
    var seg = parts.slice(st, en + 1), depth = 0, ok = true;
    seg.forEach(function(p) { if (p.k === 'tag') { depth += /^<\//.test(p.s) ? -1 : 1; if (depth < 0) ok = false; } });
    if (ok && depth === 0) {
      out.push('<span class="ar-in" dir="rtl">' + seg.map(function(p) { return p.s; }).join('').replace(/\u2192/g, '\u2190') + '</span>');
    } else {
      seg.forEach(function(p) { out.push(p.k === 'ar' ? '<span class="ar-in" dir="rtl">' + p.s + '</span>' : p.s); });
    }
    i = en + 1;
  }
  return out.join('');
};

/* ── Assemblage des textes ─────────────────── */
var TEXTS = {
  A1:  (typeof A1_TEXTS  !== 'undefined') ? A1_TEXTS  : [],
  A2:  (typeof A2_TEXTS  !== 'undefined') ? A2_TEXTS  : [],
  B1:  (typeof B1_TEXTS  !== 'undefined') ? B1_TEXTS  : [],
  B2:  (typeof B2_TEXTS  !== 'undefined') ? B2_TEXTS  : [],
  C1:  (typeof C1_TEXTS  !== 'undefined') ? C1_TEXTS  : [],
  C2:  (typeof C2_TEXTS  !== 'undefined') ? C2_TEXTS  : [],
  COR: (typeof COR_TEXTS !== 'undefined') ? COR_TEXTS : [],
};

/* ── Vocabulaire thématique par niveau ──────── */
var VOCAB_THEMATIC = {
  A1:  (typeof A1_VOCAB_THEMATIC  !== 'undefined') ? A1_VOCAB_THEMATIC  : [],
  A2:  (typeof A2_VOCAB_THEMATIC  !== 'undefined') ? A2_VOCAB_THEMATIC  : [],
  B1:  (typeof B1_VOCAB_THEMATIC  !== 'undefined') ? B1_VOCAB_THEMATIC  : [],
  B2:  (typeof B2_VOCAB_THEMATIC  !== 'undefined') ? B2_VOCAB_THEMATIC  : [],
  C1:  (typeof C1_VOCAB_THEMATIC  !== 'undefined') ? C1_VOCAB_THEMATIC  : [],
  C2:  (typeof C2_VOCAB_THEMATIC  !== 'undefined') ? C2_VOCAB_THEMATIC  : [],
  COR: (typeof COR_VOCAB_THEMATIC !== 'undefined') ? COR_VOCAB_THEMATIC : [],
};

/* ── Couleurs de niveaux (partagées) ────────── */
var LV_COLORS = {
  A1:'#2e7d32', A2:'#1565c0', B1:'#6a1fb0',
  B2:'#b5400b', C1:'#7b5b00', C2:'#8d1b1b', COR:'#1a5276'
};

/* ── État ──────────────────────────────────── */
var S = {
  level:       'A1',
  textId:      null,
  tk:          true,
  mode:        'texts',   // 'texts' | 'lessons' | 'vocab'
  filterLevel: 'ALL',     // filtre leçons
  vocabFilter: 'ALL',     // filtre vocabulaire
  vocabSearch: '',        // recherche vocabulaire
};

/* ═══════════════════════════════════════════════
   NAVIGATION — fonctions
═══════════════════════════════════════════════ */
function go(level) {
  S.mode   = 'texts';
  S.level  = level;
  S.textId = null;
  renderNav();
  renderMain();
}

function openText(id) {
  S.mode   = 'texts';
  S.textId = id;
  renderMain();
  document.getElementById('main').scrollTop = 0;
}

/* ── Dernière lecture (mémorisée dans le navigateur) ── */
var LAST_KEY = 'madrasa-derniere-lecture';

function getLast() {
  try {
    var L = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
    if (!L || !L.id || !L.level) return null;
    var txt = (TEXTS[L.level] || []).filter(function(x) { return x.id === L.id; })[0];
    if (!txt) return null;            /* texte supprimé ou renommé */
    L.txt = txt;
    return L;
  } catch (e) { return null; }
}

function saveLast(level, id, scroll) {
  try {
    var L = getLast();
    var keep = L && L.level === level && L.id === id;
    localStorage.setItem(LAST_KEY, JSON.stringify({
      level:  level,
      id:     id,
      scroll: (scroll != null) ? scroll : (keep ? (L.scroll || 0) : 0)
    }));
  } catch (e) { /* stockage indisponible : on ignore */ }
}

function goLast() {
  var L = getLast();
  if (!L) return;
  S.mode   = 'texts';
  S.level  = L.level;
  S.textId = L.id;
  renderNav();
  renderMain();
  document.getElementById('main').scrollTop = L.scroll || 0;
}

function goBack() {
  S.textId = null;
  renderMain();
}

function goLessons() {
  S.mode        = 'lessons';
  S.textId      = null;
  S.filterLevel = 'ALL';
  renderNav();
  renderMain();
}

function goVocab() {
  S.mode        = 'vocab';
  S.textId      = null;
  S.vocabFilter = 'ALL';
  S.vocabSearch = '';
  renderNav();
  renderMain();
}

function goBilan() {
  S.mode   = 'bilan';
  S.level  = 'COR';
  S.textId = null;
  renderNav();
  renderMain();
  document.getElementById('main').scrollTop = 0;
}

function openCor(id) {
  S.mode   = 'texts';
  S.level  = 'COR';
  S.textId = id;
  renderNav();
  renderMain();
  document.getElementById('main').scrollTop = 0;
}

function filterSura(q) {
  q = (q || '').trim().toLowerCase();
  var n = 0;
  Array.prototype.forEach.call(document.querySelectorAll('.bil-sura'), function(el) {
    var ok = !q || el.getAttribute('data-k').indexOf(q) !== -1;
    el.style.display = ok ? '' : 'none';
    if (ok) n++;
  });
  var c = document.getElementById('bil-sura-count');
  if (c) c.textContent = n + ' sourate' + (n > 1 ? 's' : '');
}

function filterLessons(lvl) {
  S.filterLevel = lvl;
  document.getElementById('main').scrollTop = 0;
  renderMain();
}

function filterVocab(lvl) {
  S.vocabFilter = lvl;
  S.vocabSearch = '';
  document.getElementById('main').scrollTop = 0;
  renderMain();
}

function vocabType(q) {
  S.vocabSearch = q;
  var tb = document.getElementById('vocab-tbody');
  var ct = document.getElementById('vocab-count');
  if (tb) tb.innerHTML = buildVocabRows();
  if (ct) ct.textContent = getVocabFiltered().length + ' mots';
}

function toggleTk() {
  S.tk = !S.tk;
  /* Optimisation : en mode vocab, on ne re-rend que le tableau */
  if (S.mode === 'vocab' && document.getElementById('vocab-tbody')) {
    document.getElementById('vocab-tbody').innerHTML = buildVocabRows();
    var btn = document.querySelector('.tgl-btn');
    if (btn) {
      btn.className = S.tk ? 'tgl-btn on' : 'tgl-btn';
      btn.innerHTML = '<span class="tgl-ar">' + (S.tk ? 'أَ' : 'ا') + '</span>'
                    + (S.tk ? 'Masquer voyelles' : 'Afficher voyelles');
    }
    return;
  }
  renderMain();
}

/* ═══════════════════════════════════════════════
   RENDU — SIDEBAR
═══════════════════════════════════════════════ */
function renderNav() {
  var levBtns = LEVELS.map(function(l) {
    var a    = ((S.mode === 'texts' || S.mode === 'bilan') && S.level === l.id) ? ' active' : '';
    var pre  = l.id === 'COR'
      ? '<div class="nav-sep nav-cor-sep"><span>✦ قُرْآنِيّ ✦</span></div>'
      : '';
    var extra = l.id === 'COR' ? ' lvl-cor' : '';
    return pre + '<button class="lvl-btn' + a + extra + '" onclick="go(\'' + l.id + '\')">'
         + '<span class="lvl-tag">' + l.id + '</span>'
         + '<span>' + l.name + '</span>'
         + '</button>';
  }).join('');

  var btnLessons = '<button class="lvl-btn rev-btn' + (S.mode === 'lessons' ? ' active' : '') + '" onclick="goLessons()">'
                 + '<span class="lvl-tag">📚</span><span>Révision</span></button>';

  var btnVocab   = '<button class="lvl-btn rev-btn' + (S.mode === 'vocab' ? ' active' : '') + '" onclick="goVocab()">'
                 + '<span class="lvl-tag">📖</span><span>Vocabulaire</span></button>';

  document.getElementById('nav').innerHTML =
    levBtns
    + '<div class="nav-sep"></div>'
    + btnLessons
    + btnVocab;
  renderLast();
}

function renderLast() {
  var box = document.getElementById('last-read');
  if (!box) return;
  var L = getLast();
  if (!L) { box.innerHTML = ''; return; }
  var title = L.txt.titleFr || L.id;
  var here  = S.mode === 'texts' && S.textId === L.id;
  box.innerHTML = '<button class="lvl-btn last-btn' + (here ? ' active' : '') + '" onclick="goLast()"'
                + ' title="Reprendre la lecture : ' + title.replace(/"/g, '&quot;') + '">'
                + '<span class="lvl-tag">🔖</span>'
                + '<span class="last-txt">'
                +   '<span class="last-lbl">Dernière lecture</span>'
                +   '<span class="last-ttl">' + L.level + ' · ' + title + '</span>'
                + '</span>'
                + '</button>';
}

/* ═══════════════════════════════════════════════
   RENDU — ZONE PRINCIPALE
═══════════════════════════════════════════════ */
function renderMain() {
  var el = document.getElementById('main');
  if (S.mode === 'lessons') { el.innerHTML = renderLessons(); return; }
  if (S.mode === 'vocab')   { el.innerHTML = renderVocab();   return; }
  if (S.mode === 'bilan' && typeof COR_BILAN !== 'undefined') { el.innerHTML = renderBilan(); return; }
  if (S.textId) {
    var txts = TEXTS[S.level] || [];
    var txt  = txts.filter(function(x) { return x.id === S.textId; })[0];
    if (txt) { el.innerHTML = renderText(txt); saveLast(S.level, txt.id); renderLast(); return; }
  }
  el.innerHTML = renderOverview();
}

/* ── Vue liste textes ──────────────────────── */
function renderOverview() {
  var lv   = LEVELS.filter(function(l) { return l.id === S.level; })[0];
  var txts = TEXTS[S.level] || [];
  var nb   = txts.length;
  var cards = nb === 0
    ? '<div class="empty">✦ Les textes de ce niveau seront ajoutés prochainement.</div>'
    : '<div class="txt-grid">' + txts.map(function(t) {
        return '<div class="txt-card" onclick="openText(\'' + t.id + '\')">'
             + '<div class="card-ar">' + (S.tk ? t.titleW : t.titleP) + '</div>'
             + '<div class="card-fr">' + t.titleFr + '</div>'
             + '</div>';
      }).join('') + '</div>';
  return '<div class="lv-hd">'
       + '<h2>' + lv.id + ' — ' + lv.name + '</h2>'
       + '<p class="sub">' + lv.ar + ' · ' + nb + ' texte' + (nb !== 1 ? 's' : '') + '</p>'
       + '</div>'
       + (lv.id === 'COR' && typeof COR_BILAN !== 'undefined'
           ? '<div class="bil-banner" onclick="goBilan()">'
             + '<div class="bil-banner-ar">حَصِيلَةُ الْمُسْتَوَى</div>'
             + '<div class="bil-banner-fr"><strong>Bilan du niveau COR</strong> — ' + COR_BILAN.nTexts + ' textes · '
             + String(COR_BILAN.nVocab).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F') + ' mots uniques · les ' + COR_BILAN.nTexts + ' leçons de grammaire · index des '
             + String(COR_BILAN.nVerses).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F') + ' versets cités, sourate par sourate →</div>'
             + '</div>'
           : '')
       + '<div class="sec-lbl">Textes du niveau ' + lv.id + '</div>'
       + cards
       + '<div class="orn">❖ ✦ ❖</div>'
       + '<div class="sec-lbl">Vocabulaire thématique</div>'
       + '<div class="empty">Consultez la section <strong>📖 Vocabulaire</strong> pour réviser tous les mots du niveau ' + lv.id + '.</div>';
}

/* ══════════════════════════════════════════════
   VUE RÉVISION GRAMMATICALE
══════════════════════════════════════════════ */
function renderLessons() {
  var w   = S.tk;
  var lvl = S.filterLevel;
  var all = [];
  LEVELS.forEach(function(lv) {
    (TEXTS[lv.id] || []).forEach(function(txt) { all.push({ lv: lv.id, txt: txt }); });
  });
  var filtered = lvl === 'ALL' ? all : all.filter(function(l) { return l.lv === lvl; });

  var filters = ['ALL','A1','A2','B1','B2','C1','C2','COR'].map(function(f) {
    var on = lvl === f ? ' flt-on' : '';
    var lbl = f === 'ALL' ? 'Tout' : f;
    return '<button class="flt-btn' + on + '" onclick="filterLessons(\'' + f + '\')">' + lbl + '</button>';
  }).join('');

  var cards = filtered.map(function(l) {
    var g   = l.txt.grammar;
    var col = LV_COLORS[l.lv] || '#444';
    var rows = g.table.slice(0, 3).map(function(r) {
      return '<tr>' + [r.v, r.f, r.m, r.fr].map(function(c) {
        var k = cellKind(c);
        var cls = k === 'ar' ? 'rev-ar' : (k === 'mix' ? 'rev-mix' : 'rev-f');
        return '<td class="' + cls + '">' + cellText(c, w) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    var ths = g.gtblHeaders.map(function(h) { return '<th>' + h + '</th>'; }).join('');
    return '<div class="rev-card">'
         + '<div class="rev-card-hd">'
         +   '<span class="rev-badge" style="background:' + col + '">' + l.lv + '</span>'
         +   '<div class="rev-concept">' + g.concept + '</div>'
         + '</div>'
         + '<div class="rev-excerpt ar">' + (w ? g.excerptW : g.excerptP) + '</div>'
         + '<div class="rev-exp">' + arInline(g.exp) + '</div>'
         + '<table class="rev-tbl"><thead><tr>' + ths + '</tr></thead><tbody>' + rows + '</tbody></table>'
         + '<div class="rev-note">' + arInline(g.note) + '</div>'
         + '</div>';
  }).join('');

  return '<div class="rev-hd">'
       + '<div class="rev-hd-top">'
       +   '<div><h2 class="ar">الْمُرَاجَعَةُ النَّحْوِيَّةُ</h2>'
       +   '<p class="sub">Toutes les leçons · A1 → C2 · ' + filtered.length + ' / ' + all.length + ' concepts</p></div>'
       +   '<button class="' + (w ? 'tgl-btn on' : 'tgl-btn') + '" onclick="toggleTk()">'
       +     '<span class="tgl-ar">' + (w ? 'أَ' : 'ا') + '</span>'
       +     (w ? 'Masquer voyelles' : 'Afficher voyelles')
       +   '</button>'
       + '</div>'
       + '<div class="rev-filters">' + filters + '</div>'
       + '</div>'
       + (filtered.length === 0
           ? '<div class="empty">Aucune leçon disponible.</div>'
           : '<div class="rev-grid">' + cards + '</div>');
}

/* ══════════════════════════════════════════════
   VUE VOCABULAIRE — tous les mots A1 → C2
══════════════════════════════════════════════ */
function getAllVocab() {
  var all = [];
  LEVELS.forEach(function(lv) {
    /* Vocabulaire des textes */
    (TEXTS[lv.id] || []).forEach(function(txt) {
      txt.vocabulary.forEach(function(v) {
        all.push({ lv: lv.id, v: v, src: 'texte', theme: null });
      });
    });
    /* Vocabulaire thématique */
    (VOCAB_THEMATIC[lv.id] || []).forEach(function(grp) {
      grp.words.forEach(function(v) {
        all.push({ lv: lv.id, v: v, src: 'thème', theme: grp.theme });
      });
    });
  });
  return all;
}

function getVocabFiltered() {
  var all = getAllVocab();
  var lvl = S.vocabFilter;
  var q   = S.vocabSearch.trim();
  var qL  = q.toLowerCase();
  if (lvl !== 'ALL') all = all.filter(function(e) { return e.lv === lvl; });
  if (q) all = all.filter(function(e) {
    var v = e.v;
    return (v.w    && v.w.includes(q))
        || (v.p    && v.p.includes(q))
        || (v.tr   && v.tr.toLowerCase().includes(qL))
        || (v.fr   && v.fr.toLowerCase().includes(qL))
        || (v.fm   && v.fm.toLowerCase().includes(qL))
        || (v.root && v.root.includes(q));
  });
  return all;
}

function buildVocabRows() {
  var w       = S.tk;
  var entries = getVocabFiltered();
  if (entries.length === 0) {
    return '<tr><td colspan="6" class="voc-empty">Aucun résultat pour cette recherche.</td></tr>';
  }
  return entries.map(function(e) {
    var v   = e.v;
    var col = LV_COLORS[e.lv] || '#444';
    return '<tr>'
         + '<td><span class="rev-badge" style="background:' + col + ';font-size:.62rem;padding:.08rem .38rem">' + e.lv + '</span></td>'
         + '<td class="voc-ar">' + (w ? v.w : v.p) + '</td>'
         + '<td class="voc-tr">' + v.tr + '</td>'
         + '<td class="voc-fr">' + v.fr + '</td>'
         + '<td class="voc-fm">' + v.fm + '</td>'
         + '<td class="voc-root">' + v.root + '</td>'
         + '</tr>';
  }).join('');
}

function renderVocab() {
  var w    = S.tk;
  var all  = getAllVocab();

  /* Boutons filtre avec compteurs */
  var filters = ['ALL','A1','A2','B1','B2','C1','C2','COR'].map(function(f) {
    var on  = S.vocabFilter === f ? ' flt-on' : '';
    var cnt = f === 'ALL' ? all.length : all.filter(function(e){ return e.lv === f; }).length;
    return '<button class="flt-btn' + on + '" onclick="filterVocab(\'' + f + '\')">'
         + (f === 'ALL' ? 'Tout' : f)
         + ' <span class="flt-cnt">(' + cnt + ')</span></button>';
  }).join('');

  return '<div class="rev-hd">'
       + '<div class="rev-hd-top">'
       +   '<div>'
       +     '<h2 class="ar">الْمُعْجَمُ التَّعْلِيمِيُّ</h2>'
       +     '<p class="sub">Tout le vocabulaire · A1 → C2 · '
       +     '<span id="vocab-count">' + getVocabFiltered().length + '</span> mots</p>'
       +   '</div>'
       +   '<button class="' + (w ? 'tgl-btn on' : 'tgl-btn') + '" onclick="toggleTk()">'
       +     '<span class="tgl-ar">' + (w ? 'أَ' : 'ا') + '</span>'
       +     (w ? 'Masquer voyelles' : 'Afficher voyelles')
       +   '</button>'
       + '</div>'
       + '<div class="rev-filters">' + filters + '</div>'
       + '<div class="voc-search-wrap">'
       +   '<input id="vocab-search" class="voc-search" type="text" autocomplete="off"'
       +   ' placeholder="🔍  Rechercher en arabe, translittération, français, racine…"'
       +   ' value="' + S.vocabSearch.replace(/"/g, '&quot;') + '"'
       +   ' oninput="vocabType(this.value)">'
       + '</div>'
       + '</div>'
       + '<div class="voc-table-wrap">'
       +   '<table class="voc-tbl">'
       +   '<thead><tr>'
       +     '<th>Niv.</th>'
       +     '<th>Mot arabe</th>'
       +     '<th>Translittération</th>'
       +     '<th>Traduction française</th>'
       +     '<th>Forme grammaticale</th>'
       +     '<th>Racine</th>'
       +   '</tr></thead>'
       +   '<tbody id="vocab-tbody">' + buildVocabRows() + '</tbody>'
       +   '</table>'
       + '</div>';
}

/* ══════════════════════════════════════════════
   VUE BILAN DU NIVEAU COR
══════════════════════════════════════════════ */
function renderBilan() {
  var B    = COR_BILAN;
  var w    = S.tk;
  var txts = TEXTS.COR || [];
  var num  = function(x) { return String(x).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F'); };
  var esc  = function(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;'); };
  var titleOf = {};
  txts.forEach(function(t) { titleOf[t.id] = t.titleFr; });

  var tiles = [
    [B.nTexts, 'textes'],
    [num(B.nWords), 'mots arabes lus'],
    [num(B.nVocab), 'mots de vocabulaire uniques'],
    [num(B.themCovered) + ' / ' + num(B.themTotal), 'mots du vocabulaire thématique (' + Math.round(100 * B.themCovered / B.themTotal) + ' %)'],
    [B.nSurahs + ' / 114', 'sourates citées'],
    [num(B.nVerses), 'versets distincts cités']
  ];
  var stats = '<div class="bil-stats">' + tiles.map(function(t) {
    return '<div class="bil-tile"><div class="bil-num">' + t[0] + '</div><div class="bil-lbl">' + t[1] + '</div></div>';
  }).join('') + '</div>';

  var rows = txts.map(function(t, i) {
    var parts = t.grammar.concept.split(' — ');
    var ar = parts[0], fr = parts.slice(1).join(' — ');
    return '<tr onclick="openCor(\'' + t.id + '\')">'
         + '<td class="bil-n">' + (i + 1) + '</td>'
         + '<td class="bil-car">' + (w ? ar : strip(ar)) + '</td>'
         + '<td class="bil-cfr">' + arInline(fr) + '</td>'
         + '<td class="bil-txt">' + t.titleFr + '</td>'
         + '</tr>';
  }).join('');
  var lessons = '<table class="bil-tbl"><thead><tr><th>N°</th><th>Notion (arabe)</th><th>Leçon</th><th>Texte</th></tr></thead>'
              + '<tbody>' + rows + '</tbody></table>';

  var cited = {};
  B.index.forEach(function(s) { cited[s.s] = true; });
  var absent = [];
  for (var k = 1; k <= 114; k++) if (!cited[k]) absent.push(k);

  var suras = B.index.map(function(s) {
    var full = s.v.length === s.n;
    var vs = s.v.map(function(v) {
      return '<span class="bil-v"><b>' + v[0] + '</b>' + v[1].map(function(id) {
        return '<a onclick="openCor(\'' + id + '\')" title="' + esc(id + ' · ' + (titleOf[id] || '')) + '">' + id.replace('cor-', '') + '</a>';
      }).join('') + '</span>';
    }).join('');
    return '<details class="bil-sura" data-k="' + esc((s.s + ' ' + s.ar + ' ' + s.tr).toLowerCase()) + '">'
         + '<summary>'
         +   '<span class="bil-sn">' + s.s + '</span>'
         +   '<span class="bil-sar">' + s.ar + '</span>'
         +   '<span class="bil-str">' + s.tr + '</span>'
         +   '<span class="bil-scount' + (full ? ' full' : '') + '">' + s.v.length + ' / ' + s.n + ' versets' + (full ? ' · sourate entière' : '') + '</span>'
         + '</summary>'
         + '<div class="bil-vs">' + vs + '</div>'
         + '</details>';
  }).join('');

  return '<div class="rev-hd">'
       + '<div class="rev-hd-top">'
       +   '<div><h2 class="ar">حَصِيلَةُ الْمُسْتَوَى الْقُرْآنِيِّ</h2>'
       +   '<p class="sub">Bilan du niveau COR · ' + B.nTexts + ' textes, du Coran aux textes d\'étude</p></div>'
       +   '<button class="' + (w ? 'tgl-btn on' : 'tgl-btn') + '" onclick="toggleTk()">'
       +     '<span class="tgl-ar">' + (w ? 'أَ' : 'ا') + '</span>'
       +     (w ? 'Masquer voyelles' : 'Afficher voyelles')
       +   '</button>'
       + '</div>'
       + '</div>'
       + stats
       + '<div class="sec-lbl">Les ' + txts.length + ' leçons de grammaire</div>'
       + '<p class="bil-hint">Cliquez sur une ligne pour ouvrir le texte et sa leçon complète.</p>'
       + lessons
       + '<div class="orn">❖ ✦ ❖</div>'
       + '<div class="sec-lbl">Index des citations coraniques</div>'
       + '<p class="bil-hint">Pour chaque sourate : les versets cités dans les textes du niveau, avec le numéro du texte (cliquable). '
       +   'Sourates absentes : ' + (absent.length ? absent.join(', ') : 'aucune') + '. '
       +   'Les textes d\'étude (cor-50 à cor-60) n\'y figurent que pour leurs citations exactes.</p>'
       + '<div class="voc-search-wrap"><input class="voc-search" type="text" autocomplete="off"'
       +   ' placeholder="🔍  Filtrer : numéro, nom arabe ou translittéré de la sourate…" oninput="filterSura(this.value)">'
       +   ' <span id="bil-sura-count" class="bil-hint">' + B.index.length + ' sourates</span></div>'
       + '<div class="bil-suras">' + suras + '</div>';
}

/* ── Vue texte ─────────────────────────────── */
function renderText(txt) {
  var w = S.tk;
  var arabicHtml = txt.sentences.map(function(sentence) {
    var words = sentence.map(function(g) {
      return '<span class="wg">' + (w ? g.w : strip(g.w))
           + '<span class="tip">' + g.t + '</span></span>';
    }).join(' ');
    return '<div class="ar-sent">' + words + '</div>';
  }).join('');
  var vocabRows = txt.vocabulary.map(function(v) {
    var rt = v.root !== '—' ? '<br><span class="root-tag">' + v.root + '</span>' : '';
    return '<tr>'
         + '<td class="td-ar">' + (w ? v.w : v.p) + '</td>'
         + '<td class="td-tr">' + v.tr + '</td>'
         + '<td>' + v.fr + '</td>'
         + '<td class="td-fm">' + v.fm + rt + '</td>'
         + '</tr>';
  }).join('');
  var gh = txt.grammar.gtblHeaders || ['Col1','Col2','Col3','Col4'];
  var cols = ['v', 'f', 'm', 'fr'];
  var colAr = cols.map(function(c) {
    return txt.grammar.table.every(function(r) { return cellKind(r[c]) === 'ar'; });
  });
  var gramRows = txt.grammar.table.map(function(r) {
    return '<tr>' + cols.map(function(c, i) {
      var k = cellKind(r[c]);
      var cls = k === 'ar' ? 'ar' : (k === 'mix' ? 'mix' : (i === 3 ? 'tr' : 'fr'));
      return '<td class="' + cls + '">' + cellText(r[c], w) + '</td>';
    }).join('') + '</tr>';
  }).join('');
  var thHtml = gh.map(function(h, i) {
    return '<th style="text-align:' + (colAr[i] ? 'right' : 'left') + '">' + h + '</th>';
  }).join('');
  return '<button class="back-btn" onclick="goBack()">← Retour au niveau ' + txt.level + '</button>'
       + '<div class="txt-panel">'
       +   '<div class="txt-panel-hd">'
       +     '<div><div class="txt-title">' + (w ? txt.titleW : txt.titleP) + '</div>'
       +     '<div class="txt-sub">' + txt.titleFr + '</div></div>'
       +     '<button class="' + (w ? 'tgl-btn on' : 'tgl-btn') + '" onclick="toggleTk()">'
       +       '<span class="tgl-ar">' + (w ? 'أَ' : 'ا') + '</span>'
       +       (w ? 'Masquer les voyelles' : 'Afficher les voyelles')
       +     '</button>'
       +   '</div>'
       +   '<div class="hint-bar">'
       +     '<span class="hint-dot hover"></span>Survol → traduction &nbsp;·&nbsp;'
       +     '<span class="hint-dot click"></span>Clic → épingler &nbsp;·&nbsp; Clic ailleurs → fermer'
       +   '</div>'
       +   '<div class="ar-text">' + arabicHtml + '</div>'
       + '</div>'
       + '<div class="orn">❖ ✦ ❖</div>'
       + '<div class="section">'
       +   '<div class="sec-hd"><span class="sec-ico">📖</span>Vocabulaire nouveau</div>'
       +   '<table class="vtbl"><thead><tr>'
       +     '<th>Mot arabe</th><th>Translittération</th><th>Traduction</th><th>Forme &amp; Racine</th>'
       +   '</tr></thead><tbody>' + vocabRows + '</tbody></table>'
       + '</div>'
       + '<div class="section">'
       +   '<div class="sec-hd"><span class="sec-ico">📐</span>Leçon de grammaire</div>'
       +   '<div class="gram-box">'
       +     '<div class="gram-concept">' + txt.grammar.concept + '</div>'
       +     '<div class="gram-excerpt">' + (w ? txt.grammar.excerptW : txt.grammar.excerptP) + '</div>'
       +     '<p class="gram-exp">'       + arInline(txt.grammar.exp)  + '</p>'
       +     '<table class="gtbl"><thead><tr>' + thHtml + '</tr></thead><tbody>' + gramRows + '</tbody></table>'
       +     '<p class="gram-note">'      + arInline(txt.grammar.note) + '</p>'
       +   '</div>'
       + '</div>';
}

/* ═══════════════════════════════════════════════
   CLIC POUR ÉPINGLER
═══════════════════════════════════════════════ */
document.addEventListener('click', function(e) {
  var wg = e.target.closest('.wg');
  if (wg) {
    var was = wg.classList.contains('pinned');
    document.querySelectorAll('.wg.pinned').forEach(function(el) { el.classList.remove('pinned'); });
    if (!was) wg.classList.add('pinned');
  } else {
    document.querySelectorAll('.wg.pinned').forEach(function(el) { el.classList.remove('pinned'); });
  }
}, true);

/* ═══════════════════════════════════════════════
   DERNIÈRE LECTURE — position de défilement
═══════════════════════════════════════════════ */
(function() {
  var timer = null;
  document.getElementById('main').addEventListener('scroll', function() {
    if (S.mode !== 'texts' || !S.textId) return;
    var el = this;
    clearTimeout(timer);
    timer = setTimeout(function() { saveLast(S.level, S.textId, el.scrollTop); }, 400);
  });
}());

/* ═══════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════ */
renderNav();
renderMain();
