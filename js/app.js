/* Logique du portfolio (routage, rendu des pages). Le contenu est dans content/portfolio.json. */
(function () {
  var data = null;
  var app = document.getElementById("app");
  var routes = {};

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function fmtDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? m[3] + "/" + m[2] + "/" + m[1] : (iso || "");
  }
  function statusPill(s) {
    if (s === "rendu") return '<span class="pill done">Rendu</span>';
    if (s === "en-cours") return '<span class="pill live">En cours</span>';
    return '<span class="pill todo">À venir</span>';
  }
  function figs(list) {
    if (!list || !list.length) return "";
    var cls = list.length === 3 ? " n3" : "";
    return '<div class="figs' + cls + '">' + list.map(function (f) {
      return '<div class="fig"><span class="val">' + esc(f.valeur) + '</span><span class="lab">' + esc(f.label) + '</span></div>';
    }).join("") + "</div>";
  }
  function firstImage(p) {
    for (var i = 0; i < (p.parties || []).length; i++) {
      var im = p.parties[i].images || [];
      for (var j = 0; j < im.length; j++) if (/contraintes-4x/.test(im[j].src)) return im[j].src;
    }
    for (var k = 0; k < (p.parties || []).length; k++) {
      if ((p.parties[k].images || []).length) return p.parties[k].images[0].src;
    }
    return p.image || "";
  }

  function groups() { return (data.entreprises || []).concat(data.semestres); }
  function buildRoutes() {
    routes = { accueil: { view: "home" }, ensam: { view: "am" }, projets: { view: "am" } };
    groups().forEach(function (s) {
      routes[s.id] = { view: s.type === "entreprise" ? "ent" : "sem", s: s };
      (s.projets || []).forEach(function (p) {
        var pk = s.id + "-" + p.id;
        routes[pk] = { view: "proj", s: s, p: p };
        (p.parties || []).forEach(function (pa) {
          routes[pk + "-" + pa.id] = { view: "proj", s: s, p: p, part: pa.id };
        });
      });
      // Aperçus non publiés (liés nulle part) : #apercu-<semestre>-<projet>
      // - projets en attente (s.aVenir)
      // - projets publiés qui ont des parties en préparation (p.partiesAVenir)
      (s.aVenir || []).concat(s.projets || []).forEach(function (p) {
        var draft = (s.aVenir || []).indexOf(p) >= 0;
        if (!draft && !(p.partiesAVenir || []).length) return;
        var prev = Object.assign({}, p, { parties: (p.parties || []).concat(p.partiesAVenir || []), _apercu: true });
        var ak = "apercu-" + s.id + "-" + p.id;
        routes[ak] = { view: "proj", s: s, p: prev };
        prev.parties.forEach(function (pa) { routes[ak + "-" + pa.id] = { view: "proj", s: s, p: prev, part: pa.id }; });
      });
    });
  }

  function renderTabs(active, page) {
    document.getElementById("mainnav").innerHTML =
      '<a href="#accueil"' + (page === "home" ? ' aria-current="page"' : "") + ">Accueil</a>" +
      "";
    var ents = (data.entreprises || []).map(function (e) {
      var cur = active === e.id ? ' aria-current="page"' : "";
      return '<a class="tab tab-ent"' + (entVars(e) ? ' style="' + entVars(e) + '"' : "") + ' href="#' + e.id + '"' + cur + ' title="' + esc(e.nom + ", " + e.periode) + '">' + esc(e.onglet || e.nom) + "</a>";
    }).join("");
    var sems = data.semestres.map(function (s, i) {
      var cur = active === s.id ? ' aria-current="page"' : "";
      var empty = (s.projets || []).length ? "" : " empty";
      return '<a class="tab' + empty + '" href="#' + s.id + '"' + cur + ' title="' + esc((s.carte || s.nom) + ", " + s.periode) + '" aria-label="' + esc(s.carte || s.nom) + '">S' + (i + 1) + "</a>";
    }).join("");
    document.getElementById("tabs").innerHTML =
      (ents ? '<div class="tg tg-ent" role="group" aria-label="Alternance de BUT"><span class="tg-l">BUT</span>' + ents + "</div>" : "") +
      '<div class="tg tg-am" role="group" aria-label="Arts et Métiers"><a class="tg-l" href="#ensam"' + (page === "am" ? ' aria-current="page"' : "") + '><span class="full">Arts et Métiers</span><span class="short">A&amp;M</span></a>' + sems + "</div>";
  }

  function allTags() {
    var comp = [], tools = [];
    groups().forEach(function (s) {
      (s.projets || []).forEach(function (p) {
        (p.parties || []).forEach(function (pa) {
          (pa.competences || []).forEach(function (c) { if (comp.indexOf(c) < 0) comp.push(c); });
          (pa.outils || []).forEach(function (t) { if (tools.indexOf(t) < 0) tools.push(t); });
        });
      });
    });
    return { comp: comp, tools: tools };
  }

  function aiTag() { return ""; } // mention IA regroupée dans le pied de page (demande de Yann)
  function media(m, cls) {
    if (!m) return "";
    if (m.video) return '<video class="' + (cls || "") + '" autoplay muted loop playsinline preload="metadata" poster="' + esc(m.image) + '" aria-label="' + esc(m.alt) + '"><source src="' + esc(m.video) + '" type="video/mp4"></video>';
    return '<img decoding="async" class="' + (cls || "") + '" src="' + esc(m.image) + '" alt="' + esc(m.alt) + '">';
  }
  function lc(t) { t = String(t || ""); return t.charAt(0).toLowerCase() + t.slice(1); }
  function semProgress(s) {
    if (!s.debut || !s.fin) return 0;
    var a = Date.parse(s.debut), b = Date.parse(s.fin);
    return Math.max(0, Math.min(1, (Date.now() - a) / (b - a)));
  }
  function currentProject() {
    var cur = null, last = null;
    data.semestres.forEach(function (s) { (s.projets || []).forEach(function (p) { last = { s: s, p: p }; if (s.statut === "en-cours") cur = { s: s, p: p }; }); });
    return cur || last;
  }

  // ---- Mise en plan animée du pied (accueil)
  // Unités : mm. Repère : x vers la pointe, y vers le haut ; Y écran = 125 - y.
  var L_ANKLE = 30, L_TOE = 220, F_TARGET = 23.2;
  function bladeY(x, f) { // flèche de poutre encastrée en x = L_ANKLE, chargée en pointe
    var L = L_TOE - L_ANKLE, s = Math.max(0, x - L_ANKLE);
    return f * s * s * (3 * L - s) / (2 * L * L * L);
  }
  function deformPath(f) {
    var pts = [];
    for (var i = 0; i <= 24; i++) { var x = L_ANKLE + (L_TOE - L_ANKLE) * i / 24; pts.push(x.toFixed(1) + "," + (125 - bladeY(x, f)).toFixed(2)); }
    return "M" + pts.join(" L");
  }
  function drawingSVG(p) {
    var t = (p && p.titreCourt) || "Pied prothétique";
    return '<svg class="drawing" viewBox="-40 -14 300 224" role="img" aria-label="Mise en plan du pied prothétique, vue de profil, cotée en millimètres. La lame fléchit de 23,2 mm sous la charge de marche.">' +
      '<defs><pattern id="hx" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="#80276c" stroke-width=".5" stroke-opacity=".5"/></pattern>' +
      '<marker id="ar" viewBox="0 0 6 6" refX="5.5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L6,3 L0,6 z" fill="#6a6370"/></marker>' +
      '<marker id="arg" viewBox="0 0 6 6" refX="5.5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L6,3 L0,6 z" fill="#c27c00"/></marker></defs>' +
      // axes de construction
      '<g class="d-axis"><line x1="20.5" y1="-8" x2="20.5" y2="134" pathLength="1"/><line x1="-30" y1="125" x2="250" y2="125" pathLength="1"/></g>' +
      // pièce
      '<path class="d-fill" d="M0,125 L220,125 L220,118.5 L34,106 Q30,106 30,102 L30,34 L75,34 L75,15 L11,15 L11,106 L0,119 Z" fill="url(#hx)"/>' +
      '<path class="d-part" pathLength="1" d="M0,125 L220,125 L220,118.5 L34,106 Q30,106 30,102 L30,34 L75,34 L75,15 L11,15 L11,106 L0,119 Z"/>' +
      '<g class="d-hidden"><line x1="34" y1="15" x2="34" y2="34" pathLength="1"/><line x1="40" y1="15" x2="40" y2="34" pathLength="1"/><line x1="56" y1="15" x2="56" y2="34" pathLength="1"/><line x1="62" y1="15" x2="62" y2="34" pathLength="1"/></g>' +
      // cotes
      '<g class="d-dims"><g class="d-dim"><line x1="0" y1="129" x2="0" y2="146"/><line x1="220" y1="126" x2="220" y2="146"/><line x1="1" y1="143" x2="219" y2="143" marker-start="url(#ar)" marker-end="url(#ar)"/><text x="110" y="140.5">220</text></g>' +
        '<g class="d-dim"><line x1="10" y1="15" x2="-24" y2="15"/><line x1="-1" y1="125" x2="-24" y2="125"/><line x1="-20" y1="16" x2="-20" y2="124" marker-start="url(#ar)" marker-end="url(#ar)"/><text x="-23" y="72" transform="rotate(-90 -23 72)">110</text></g>' +
        '<g class="d-dim"><line x1="11" y1="13" x2="11" y2="4"/><line x1="30" y1="33" x2="30" y2="4"/><line x1="12" y1="6" x2="29" y2="6" marker-start="url(#ar)" marker-end="url(#ar)"/><text x="20.5" y="2.5">19</text></g>' +
        '<g class="d-dim"><line x1="221" y1="118.5" x2="238" y2="118.5"/><line x1="221" y1="125" x2="238" y2="125"/><text x="241" y="124" text-anchor="start">6,5</text></g></g>' +
      // charge et déformée
      '<g class="d-load"><line x1="236" y1="156" x2="222.5" y2="129" stroke="#c27c00" stroke-width="1.1" marker-end="url(#arg)"/><text x="239" y="160" text-anchor="middle">F = 270 N</text></g>' +
      '<path class="d-def" id="d-def" d="' + deformPath(0) + '"/>' +
      '<g class="d-fl"><line id="d-fl-line" x1="214" y1="125" x2="214" y2="125"/><text id="d-fl-txt" x="208" y="98" text-anchor="end">f = 0,0 mm</text></g>' +
      // cartouche
      '<g class="d-cart"><rect x="96" y="166" width="132" height="42"/><line x1="96" y1="180" x2="228" y2="180"/><line x1="96" y1="194" x2="228" y2="194"/><line x1="170" y1="180" x2="170" y2="208"/>' +
        '<text class="t" x="100" y="176">Pied prothétique, version A</text>' +
        '<text x="100" y="189.5">PLA, FDM (YZ)</text><text x="174" y="189.5">Cotes en mm</text>' +
        '<text x="100" y="203.5">Y. Leduc, V. Bulliard</text><text x="174" y="203.5">Arts et Métiers</text></g>' +
      "</svg>";
  }
  var drawTimer = null;
  function playDrawing(box) {
    if (!box) return;
    var path = box.querySelector("#d-def"), ln = box.querySelector("#d-fl-line"), tx = box.querySelector("#d-fl-txt");
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.classList.remove("go"); void box.offsetWidth; box.classList.add("go");
    if (drawTimer) cancelAnimationFrame(drawTimer);
    function set(f) {
      path.setAttribute("d", deformPath(f));
      var yt = 125 - bladeY(214, f);
      ln.setAttribute("y2", yt.toFixed(2));
      tx.textContent = "f = " + f.toFixed(1).replace(".", ",") + " mm";
      tx.setAttribute("y", Math.min(112, yt - 5).toFixed(1));
    }
    if (reduce) { set(F_TARGET); return; }
    set(0);
    var start = null, delay = 2300, dur = 1600;
    function step(ts) {
      if (start === null) start = ts;
      var k = Math.max(0, Math.min(1, (ts - start - delay) / dur));
      var e = 1 - Math.pow(1 - k, 3); // décélération, comme une charge qui se stabilise
      set(F_TARGET * e);
      if (k < 1) drawTimer = requestAnimationFrame(step);
    }
    drawTimer = requestAnimationFrame(step);
  }

  function rulerHTML() {
    var t0 = Date.parse(data.semestres[0].debut), t1 = Date.parse(data.semestres[data.semestres.length - 1].fin);
    var now = Math.max(0, Math.min(1, (Date.now() - t0) / (t1 - t0)));
    var segs = data.semestres.map(function (s, i) {
      var pr = semProgress(s), n = (s.projets || []).length;
      var state = pr >= 1 ? "done" : (pr > 0 ? "live" : "next");
      return '<a class="rs ' + state + '" href="#' + s.id + '" aria-label="' + esc((s.carte || s.nom) + ", " + s.periode) + '">' +
        '<span class="rs-num">S' + (i + 1) + "</span>" +
        '<span class="rs-bar"><span style="--p:' + pr.toFixed(3) + '"></span></span>' +
        '<span class="rs-per">' + esc(s.periode) + "</span>" +
        '<span class="rs-what">' + (n ? s.projets.map(function (p) { return esc(p.titreCourt || p.titre); }).join("<br>") : "À venir") + "</span></a>";
    }).join("");
    return '<div class="ruler"><div class="ruler-scale" aria-hidden="true"></div><span class="ruler-now" style="left:' + (now * 100).toFixed(2) + '%"><span>Aujourd\'hui</span></span>' + segs + "</div>" +
      '<div class="ruler-years" aria-hidden="true"><span>1re année, 2026 – 2027</span><span>2e année, 2027 – 2028</span><span>3e année, 2028 – 2029</span></div>';
  }

  // ---- Accueil v4 : en-tête vidéo, séquence « De la feuille à la pièce », essai en direct
  function storyHTML(st, key) {
    if (!st || !st.etapes) return "";
    var imgs = st.etapes.map(function (e, i) {
      return '<img decoding="async" class="st-img' + (i === 0 ? " on" : "") + '" data-i="' + i + '" src="' + esc(e.image) + '" alt="' + esc(e.alt) + '"' + (i > 1 ? ' loading="lazy"' : "") + ">";
    }).join("");
    var ticks = st.etapes.map(function (e, i) { return '<span class="st-tick' + (i === 0 ? " on" : "") + '" data-i="' + i + '"></span>'; }).join("");
    var chapters = st.etapes.map(function (e, i) {
      return '<article class="chapter" data-i="' + i + '">' +
        '<img decoding="async" class="ch-img" src="' + esc(e.image) + '" alt="" loading="lazy" aria-hidden="true">' +
        '<span class="ch-n">' + pad(i + 1) + '</span><h3>' + esc(e.titre) + "</h3><p>" + esc(e.texte) + "</p>" +
        (e.chiffre ? '<p class="ch-fig"><strong>' + esc(e.chiffre.valeur) + "</strong>" + esc(e.chiffre.label) + "</p>" : "") +
        (e.statut ? '<p class="ch-status">' + esc(e.statut) + "</p>" : "") +
        (e.partie ? '<a class="ch-link" href="#' + key + "-" + esc(e.partie) + '">Voir l\'étape dans le dossier</a>' : "") +
        "</article>";
    }).join("");
    return '<section class="story" aria-labelledby="h-story"><div class="story-head"><h2 id="h-story">' + esc(st.titre) + '</h2><p class="lead">' + esc(st.intro) + "</p></div>" +
      '<div class="story-grid"><div class="st-stage" aria-hidden="true"><div class="st-frame">' + imgs + '</div><div class="st-ticks">' + ticks + "</div></div>" +
      '<div class="st-chapters">' + chapters + "</div></div></section>";
  }
  function initStory() {
    var chs = document.querySelectorAll(".chapter");
    if (!chs.length || !("IntersectionObserver" in window)) return;
    var imgs = document.querySelectorAll(".st-img"), ticks = document.querySelectorAll(".st-tick");
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var i = e.target.getAttribute("data-i");
        chs.forEach(function (c) { c.classList.toggle("on", c.getAttribute("data-i") === i); });
        imgs.forEach(function (m) { m.classList.toggle("on", m.getAttribute("data-i") === i); });
        ticks.forEach(function (t) { t.classList.toggle("on", +t.getAttribute("data-i") <= +i); });
        document.querySelectorAll(".st-frame").forEach(syncFrame);
      });
    }, { rootMargin: "-45% 0px -45% 0px" });
    chs.forEach(function (c) { io.observe(c); });
    chs[0].classList.add("on");
  }

  function labHTML() {
    return '<section class="lab" aria-labelledby="h-lab"><div class="lab-text"><h2 id="h-lab">Chargez le pied</h2>' +
      '<p class="lead">La version A, calculée pour un enfant de 27 kg. Faites varier la masse : la flèche suit, et la contrainte à quatre fois le poids se rapproche de la limite du PLA imprimé.</p>' +
      '<div class="ctl"><label for="lab-m">Masse de l\'enfant <output id="lab-mo"></output></label><input type="range" id="lab-m" min="15" max="40" step="0.5" value="27"></div>' +
      '<dl class="lab-read"><div><dt>Flèche en pointe</dt><dd id="lab-f"></dd></div><div><dt>Contrainte à 4 × le poids</dt><dd id="lab-s"></dd></div><div><dt>Marge sur Re = 94 MPa</dt><dd id="lab-k"></dd></div></dl>' +
      '<p class="small">Ordres de grandeur issus du calcul de poutre du projet (78 MPa à 27 kg), proportionnels à la charge. La simulation donne 87,8 MPa : le vrai coin concentre plus les contraintes.</p>' +
      '<button type="button" class="replay" id="replay">Rejouer le tracé</button></div>' +
      '<figure class="hero-drawing" id="hero-drawing">' + drawingSVG(currentProject() && currentProject().p) + "</figure></section>";
  }
  function setDeflection(box, f) {
    box.querySelector("#d-def").setAttribute("d", deformPath(f));
    box.querySelector("#d-fl-line").setAttribute("y2", (125 - bladeY(214, f)).toFixed(2));
    var t2 = box.querySelector("#d-fl-txt"); t2.textContent = "f = " + f.toFixed(1).replace(".", ",") + " mm"; t2.setAttribute("y", Math.min(112, 125 - bladeY(214, f) - 5).toFixed(1));
  }
  function initLab() {
    var box = document.getElementById("hero-drawing"); if (!box) return;
    var m = document.getElementById("lab-m");
    function upd(animate) {
      var mv = parseFloat(m.value), f = F_TARGET * mv / 27, s = 78 * mv / 27, k = 94 / s;
      document.getElementById("lab-mo").textContent = fr(mv, 1) + " kg";
      document.getElementById("lab-f").textContent = fr(f, 1) + " mm";
      document.getElementById("lab-s").textContent = fr(s, 0) + " MPa";
      var kd = document.getElementById("lab-k"); kd.textContent = fr(k, 2); kd.className = k < 1 ? "bad" : (k < 1.1 ? "warn" : "");
      var lt = box.querySelector(".d-load text"); if (lt) lt.textContent = "F = " + Math.round(mv * 10) + " N";
      if (!animate) setDeflection(box, f);
    }
    m.addEventListener("input", function () { if (drawTimer) cancelAnimationFrame(drawTimer); upd(false); });
    upd(true);
    var played = false;
    function go() { if (played) return; played = true; playDrawing(box); }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { go(); io.disconnect(); } }, { threshold: .4 });
      io.observe(box);
    } else { go(); }
    document.getElementById("replay").addEventListener("click", function () { m.value = 27; upd(true); playDrawing(box); });
  }

  function rulerObserve() {
    var ru = document.querySelector(".ruler");
    if (!ru) return;
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { ru.classList.add("in"); io.disconnect(); } }); }, { threshold: .35 });
      io.observe(ru);
    } else { ru.classList.add("in"); }
  }
  // Variables de couleur d'une entreprise (champ "couleurs" : fond, texte, fonce, doux, teinte, bord)
  function entVars(g) {
    var c = g && g.couleurs; if (!c) return "";
    return ["fond", "texte", "fonce", "doux", "teinte", "bord"].filter(function (k) { return c[k]; }).map(function (k) { return "--e-" + k + ":" + c[k]; }).join(";");
  }
  function projCardHTML(g, p, big) {
    var c = p.couverture || p.hero || {};
    return '<a class="pcard' + (g.theme === "scorpe" ? " t-scorpe" : "") + (g.type === "entreprise" ? " t-ent" : "") + (big ? " big" : "") + '"' + (entVars(g) ? ' style="' + entVars(g) + '"' : "") + ' href="#' + g.id + "-" + p.id + '">' +
      '<span class="pc-pic">' + (c.image ? '<img decoding="async" loading="lazy" src="' + esc(c.image) + '" alt="' + esc(c.alt) + '">' : "") + "</span>" +
      '<span class="pc-body"><span class="pc-where">' + esc(g.carte || g.nom) + ", " + esc(lc(p.periode)) + "</span>" +
      '<span class="pc-title">' + esc(p.titre) + '</span><span class="pc-sub">' + esc(p.sousTitre) + '</span><span class="pc-go">Ouvrir le projet</span></span></a>';
  }

  function viewHome() {
    var pr = data.profil, t = allTags();
    var h = pr.hero || {};
    var cells = (pr.parcours || []).map(function (c) {
      var ce = (data.entreprises || []).filter(function (e) { return e.theme === c.theme || e.id === c.theme; })[0];
      return '<li' + (c.theme ? ' class="t-' + esc(c.theme) + (ce ? " t-ent" : "") + '"' : "") + (ce && entVars(ce) ? ' style="' + entVars(ce) + '"' : "") + '><span class="k">' + esc(c.periode) + '</span><span class="v">' + esc(c.intitule) + "</span>" + (c.detail ? '<span class="d">' + esc(c.detail) + "</span>" : "") + "</li>";
    }).join("");
    var links = (pr.liens || []).map(function (l) { return '<a class="btn" href="' + esc(l.url) + '" rel="noopener">' + esc(l.label) + "</a>"; }).join("");
    var feats = [];
    groups().forEach(function (g) { (g.projets || []).forEach(function (p) { if (p.phare) feats.push(projCardHTML(g, p, true)); }); });
    var bref = (pr.enBref || []).map(function (b) { return '<div class="bref-item"><dt>' + esc(b.k) + "</dt><dd>" + esc(b.v) + "</dd></div>"; }).join("");
    app.innerHTML =
      '<section class="hero4">' +
        '<div class="h4-media">' + (h.video ? '<video class="h4-vid" autoplay muted playsinline preload="auto" poster="' + esc(h.image) + '" aria-label="' + esc(h.alt) + '"><source src="' + esc(h.video) + '" type="video/mp4"></video>' : '<img class="h4-vid" src="' + esc(h.image) + '" alt="' + esc(h.alt) + '">') + "</div>" +
        '<div class="h4-text"><div class="h4-name"><h1 class="mega">' + pr.nom.split(" ").map(function (w) { return '<span class="cw">' + esc(w) + "</span>"; }).join(" ") + '<span class="dot">.</span></h1><svg class="cotes" aria-hidden="true"></svg></div>' +
          '<p class="lead-short">' + esc(pr.accroche) + (pr.accrocheSuite ? " <em>" + esc(pr.accrocheSuite) + "</em>" : "") + "</p>" +
          '<div class="cta"><a class="btn primary" href="#ensam">Arts et Métiers</a><a class="btn" href="#scorpe">SCORPE</a><a class="btn" href="#accueil" data-scroll="parcours">Mon parcours</a>' + links + "</div></div>" +
      "</section>" +
      (bref ? '<dl class="bref-grid">' + bref + "</dl>" : "") +
      '<section class="sec" aria-labelledby="h-feat"><div class="sec-head"><h2 id="h-feat">Projets phares</h2><p>Deux projets, deux contextes : l\'entreprise et l\'école.</p></div><div class="pcards">' + feats.join("") + '</div><p class="more"><a class="btn" href="#ensam">Arts et Métiers : les six semestres</a><a class="btn" href="#scorpe">SCORPE : l\'alternance de BUT</a></p></section>' +
      (pr.frise ? friseHTML(pr.frise) : '<section class="sec" id="parcours"><div class="sec-head"><h2>Parcours</h2></div><ol class="path">' + cells + "</ol></section>") +
      '<section class="sec"><div class="sec-head"><h2>Compétences</h2><p>Reprises des projets, mises à jour automatiquement.</p></div>' + skillGroups(t) + "</section>";
    drawCotes(true);
    var sc = app.querySelector(".fz-scroll"), nw = sc && sc.querySelector(".fz-now");
    if (sc && nw && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = Math.max(0, nw.offsetLeft - sc.clientWidth * .55);
  }

  // Frise de l'accueil : formation et entreprise sur deux pistes, expérience calculée à la date du jour
  function ymd(s, end) { var p = s.split("-"); return end ? new Date(+p[0], +p[1], 0, 23, 59) : new Date(+p[0], +p[1] - 1, 1); }
  function moisEntre(a, b) { return Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) + (b.getDate() >= a.getDate() ? 0 : -1) + 0); }
  function dureeTxt(m) {
    var a = Math.floor(m / 12), r = m % 12, t = [];
    if (a) t.push(a + (a > 1 ? " ans" : " an"));
    if (r) t.push(r + " mois");
    return t.join(" et ") || "0 mois";
  }
  function friseHTML(fz) {
    var A = ymd(fz.debut), B = ymd(fz.fin, true), now = new Date(), span = B - A;
    var pos = function (d) { return Math.max(0, Math.min(100, (d - A) / span * 100)); };
    var expNow = 0, expEnd = 0, ent = (fz.pistes || []).filter(function (p) { return p.nom === "Entreprise"; })[0];
    (ent ? ent.barres : []).forEach(function (b) {
      var a = ymd(b.de), z = ymd(b.a, true);
      expEnd += moisEntre(a, new Date(z.getTime() + 864e5));
      if (now > a) expNow += moisEntre(a, now < z ? now : new Date(z.getTime() + 864e5));
    });
    var years = [], y0 = A.getFullYear(), y1 = B.getFullYear();
    for (var y = y0; y < y1; y++) years.push('<span style="left:' + pos(new Date(y, 8, 1)) + '%">' + y + "–" + String(y + 1).slice(2) + "</span>");
    var tNow = pos(now);
    var lanes = (fz.pistes || []).map(function (p) {
      return '<div class="fz-lane"><span class="fz-lname">' + esc(p.nom) + '</span><div class="fz-track">' + p.barres.map(function (b) {
        var a = ymd(b.de), z = ymd(b.a, true), l = pos(a), w = pos(z) - l;
        var done = Math.max(0, Math.min(100, (now - a) / (z - a) * 100));
        var e = b.entreprise ? (data.entreprises || []).filter(function (x) { return x.id === b.entreprise; })[0] : null;
        var cls = "fz-bar" + (b.theme === "am" ? " am" : "") + (e ? " t-ent" : "") + (!b.theme && !e ? " neutral" : "");
        var st = "left:" + l + "%;width:" + w + "%;--done:" + done.toFixed(1) + "%" + (e && entVars(e) ? ";" + entVars(e) : "");
        var dur = b.duree || dureeTxt(moisEntre(a, new Date(z.getTime() + 864e5)));
        var sem = b.semestres ? '<span class="fz-sem" aria-hidden="true">' + [1, 2, 3, 4, 5, 6].map(function (i) { return "<i></i>"; }).join("") + "</span>" : "";
        var inner = '<span class="fz-fill" aria-hidden="true"></span>' + sem + '<span class="fz-txt"><b>' + esc(b.court || b.titre) + '</b><span>' + esc(dur) + (b.detail ? ", " + esc(b.detail) : "") + "</span></span>";
        var lab = esc(b.titre + ", " + dur + (b.detail ? ", " + b.detail : ""));
        return b.lien ? '<a class="' + cls + '" style="' + st + '" href="' + esc(b.lien) + '" aria-label="' + lab + '" title="' + lab + '">' + inner + "</a>"
                      : '<div class="' + cls + '" style="' + st + '" title="' + lab + '">' + inner + "</div>";
      }).join("") + "</div></div>";
    }).join("");
    return '<section class="sec fz" id="parcours" aria-labelledby="h-fz">' +
      '<div class="fz-head"><div class="sec-head"><h2 id="h-fz">Parcours et expérience</h2><p>Cinq ans d\'alternance au total : la formation et l\'entreprise avancent en même temps.</p></div>' +
        '<div class="fz-count"><p class="fz-big">' + esc(dureeTxt(expNow)) + '</p><p class="fz-lbl">d\'expérience en entreprise, en alternance</p><p class="fz-end">' + esc(dureeTxt(expEnd)) + " au diplôme, en " + B.getFullYear() + "</p></div></div>" +
      '<div class="fz-scroll"><div class="fz-chart"><div class="fz-years">' + years.join("") + "</div>" + lanes +
        (tNow > 0 && tNow < 100 ? '<div class="fz-now" style="left:calc(var(--lname) + (100% - var(--lname)) * ' + (tNow / 100).toFixed(4) + ')"><span>aujourd\'hui</span></div>' : "") +
      "</div></div></section>";
  }

  // Cotation du nom, comme sur un plan : largeur de chaque mot et hauteur du titre, en mm à l'écran.
  var cotesDone = false;
  function drawCotes(anim) {
    var go = function () {
      var wrap = app.querySelector(".h4-name"); if (!wrap) return;
      var svg = wrap.querySelector(".cotes"), h1 = wrap.querySelector("h1"), box = svg.getBoundingClientRect();
      var PX2MM = 25.4 / 96, f1 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      var play = anim && !cotesDone && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var out = "";
      function L(x1, y1, x2, y2, d) { var len = Math.hypot(x2 - x1, y2 - y1).toFixed(1); return '<line' + (play ? ' class="draw" style="--len:' + len + ";--d:" + d + 's"' : "") + ' x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>'; }
      function T(x, y, txt, d, rot) { return '<text' + (play ? ' class="lbl" style="--d:' + d + 's"' : "") + ' x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="middle"' + (rot ? ' transform="rotate(-90 ' + x.toFixed(1) + " " + y.toFixed(1) + ')"' : "") + ">" + txt + "</text>"; }
      var words = h1.querySelectorAll(".cw"), firstTop = null;
      words.forEach(function (w, i) {
        var r = w.getBoundingClientRect(), a = r.left - box.left, b = r.right - box.left;
        if (firstTop === null) firstTop = r.top;
        var above = Math.abs(r.top - firstTop) < 4, d = .15 + i * .2;
        var cap = r.top - box.top + r.height * .16, base = r.bottom - box.top - r.height * .1;
        var gapA = (cap - (r.top - box.top - 4)) * 2 / 3, gapB = ((r.bottom - box.top + 16) - base) * 2 / 3;
        var y = above ? cap - gapA : base + gapB;
        var from = above ? cap - 2 : base + 2;
        out += L(a, from, a, y + (above ? -6 : 6), d) + L(b, from, b, y + (above ? -6 : 6), d);
        out += L(a, y, b, y, d + .2) + L(a, y - 5, a, y + 5, d + .2) + L(b, y - 5, b, y + 5, d + .2);
        out += T((a + b) / 2, above ? y - 7 : y + 15, f1.format((b - a) * PX2MM), d + .7);
      });
      var hr = h1.getBoundingClientRect(), x = -16, y1 = hr.top - box.top + hr.height * .1, y2 = hr.bottom - box.top - hr.height * .06;
      if (box.left > 30) out += L(x, y1, x, y2, .5) + L(x - 5, y1, x + 5, y1, .5) + L(x - 5, y2, x + 5, y2, .5) + T(x - 7, (y1 + y2) / 2, f1.format((y2 - y1) * PX2MM), 1.1, true);
      svg.innerHTML = out;
      if (play) cotesDone = true;
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
  }
  var cotesT;
  window.addEventListener("resize", function () { clearTimeout(cotesT); cotesT = setTimeout(function () { drawCotes(false); }, 150); });

  function viewAM() {
    var s0 = data.semestres[0], first = s0 && (s0.projets || [])[0];
    var key = first ? s0.id + "-" + first.id : "";
    var semCards = data.semestres.map(function (s) {
      return (s.projets || []).map(function (p) { return projCardHTML(s, p); }).join("") +
        (s.aVenir || []).map(function (p) { return soonCardHTML(s, p); }).join("");
    }).join("");
    var am = data.ecole || {};
    app.innerHTML =
      '<nav class="crumbs" aria-label="Fil d\'Ariane"><a href="#accueil">Accueil</a><span aria-hidden="true">/</span><span>Arts et Métiers</span></nav>' +
      '<header class="ent-head am-head"><p class="ent-word am-word" aria-hidden="true">Arts et Métiers</p><div><p class="eyebrow">' + esc(am.periode || "") + ", " + esc(am.role || "") + "</p><h1>" + esc(am.titre || "Arts et Métiers") + '</h1><p class="lead">' + esc(am.intro || "") + "</p>" +
        (am.faits ? '<dl class="facts ent-facts">' + am.faits.map(function (f) { return "<div><dt>" + esc(f.k) + "</dt><dd>" + esc(f.v) + "</dd></div>"; }).join("") + "</dl>" : "") + "</div></header>" +
      '<section class="sec" aria-labelledby="h-sem"><div class="sec-head"><h2 id="h-sem">Six semestres, de S1 à S6</h2><p>Chaque semestre a sa page, complétée au fil des projets.</p></div>' + rulerHTML() + (semCards ? carouHTML(semCards) : "") + "</section>" +
      (first ? storyHTML(first.recitCourt || first.recit, key) : "") +
      (first ? '<div class="story-cta"><a class="btn primary" href="#' + key + '">Ouvrir le dossier complet du projet</a><span class="small">' + esc(first.equipe) + (first.encadrant ? ", encadré par " + esc(first.encadrant) : "") + "</span></div>" : "");
    rulerObserve();
    initStory();
    initCarou();
  }

  // Projets à venir : emplacements prêts (data.semestres[i].aVenir), visibles mais pas cliquables
  function soonCardHTML(s, p) {
    var c = p.couverture || p.hero || {};
    return '<div class="pcard soon" aria-disabled="true">' +
      '<span class="pc-pic">' + (c.image ? '<img decoding="async" loading="lazy" src="' + esc(c.image) + '" alt="">' : "") + '<span class="pc-badge">À venir</span></span>' +
      '<span class="pc-body"><span class="pc-where">' + esc(s.carte || s.nom) + ", " + esc(lc(s.periode)) + "</span>" +
      '<span class="pc-title">' + esc(p.titreCarte || "Projet à venir") + '</span><span class="pc-sub">' + esc(p.sousTitreCarte || "Ce projet sera ajouté pendant le semestre.") + "</span></span></div>";
  }
  function carouHTML(cards) {
    return '<div class="carou"><button type="button" class="cr-btn cr-prev" aria-label="Projet précédent"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<div class="cr-track" tabindex="0" role="group" aria-label="Projets par semestre">' + cards + "</div>" +
      '<button type="button" class="cr-btn cr-next" aria-label="Projet suivant"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>';
  }
  function initCarou() {
    document.querySelectorAll(".carou").forEach(function (c) {
      var tr = c.querySelector(".cr-track"), pv = c.querySelector(".cr-prev"), nx = c.querySelector(".cr-next");
      var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      function step() { var k = tr.children[0], g = parseFloat(getComputedStyle(tr).columnGap) || 0; return k ? k.getBoundingClientRect().width + g : tr.clientWidth; }
      function upd() {
        pv.disabled = tr.scrollLeft <= 2;
        nx.disabled = tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 2;
        c.classList.toggle("static", pv.disabled && nx.disabled);
      }
      pv.addEventListener("click", function () { tr.scrollBy({ left: -step(), behavior: calm ? "auto" : "smooth" }); });
      nx.addEventListener("click", function () { tr.scrollBy({ left: step(), behavior: calm ? "auto" : "smooth" }); });
      tr.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") { e.preventDefault(); nx.click(); } if (e.key === "ArrowLeft") { e.preventDefault(); pv.click(); } });
      tr.addEventListener("scroll", upd, { passive: true });
      window.addEventListener("resize", upd);
      upd();
    });
  }

  function viewEnt(e) {
    var html = '<nav class="crumbs" aria-label="Fil d\'Ariane"><a href="#accueil">Accueil</a><span aria-hidden="true">/</span><span>' + esc(e.onglet || e.nom) + "</span></nav>" +
      '<header class="ent-head"><p class="ent-word" aria-hidden="true">' + esc(e.onglet || e.nom) + '</p><div><p class="eyebrow">' + esc(e.periode) + ", " + esc(e.role) + "</p><h1>" + esc(e.titre) + '</h1><p class="lead">' + esc(e.intro) + "</p>" +
      (e.faits ? '<dl class="facts ent-facts">' + e.faits.map(function (f) { return "<div><dt>" + esc(f.k) + "</dt><dd>" + esc(f.v) + "</dd></div>"; }).join("") + "</dl>" : "") + "</div></header>" +
      (e.video ? '<div class="ent-band"><video autoplay muted loop playsinline preload="metadata" poster="' + esc(e.poster) + '" aria-label="' + esc(e.videoAlt) + '"><source src="' + esc(e.video) + '" type="video/mp4"></video></div>' : "") +
      '<div class="pcards">' + (e.projets || []).map(function (p, i) { return projCardHTML(e, p, i === 0); }).join("") + "</div>";
    app.innerHTML = html;
  }

  function skillGroups(t) {
    var groups = (data.profil.groupesCompetences || []).map(function (g) { return { nom: g.nom, items: [] }; });
    var other = { nom: "Autres", items: [] };
    t.comp.forEach(function (c) {
      var g = (data.profil.groupesCompetences || []).findIndex(function (x) { return x.items.indexOf(c) >= 0; });
      (g >= 0 ? groups[g] : other).items.push(c);
    });
    if (other.items.length) groups.push(other);
    return '<div class="sk-grid">' + groups.filter(function (g) { return g.items.length; }).map(function (g) {
      return '<div class="sk"><h3>' + esc(g.nom) + '</h3><ul>' + g.items.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul></div>";
    }).join("") + '</div><p class="tools"><strong>Outils et normes</strong> ' + t.tools.map(esc).join(", ") + "</p>";
  }

  function viewSem(s) {
    var i = data.semestres.indexOf(s), pr = semProgress(s);
    var html = '<nav class="crumbs" aria-label="Fil d\'Ariane"><a href="#accueil">Accueil</a><span aria-hidden="true">/</span><a href="#ensam">Arts et Métiers</a><span aria-hidden="true">/</span><span>' + esc(s.nom) + "</span></nav>" +
      '<header class="sem-head"><span class="sem-big" aria-hidden="true">S' + (i + 1) + '</span><div><p class="am-mark"><span class="am-dot" aria-hidden="true"></span>Arts et Métiers, Programme Grande École</p><p class="eyebrow">' + esc(s.annee) + ", " + esc(s.periode) + "</p><h1>" + esc(s.nom) + "</h1>" + (s.intro ? '<p class="lead">' + esc(s.intro) + "</p>" : "") +
      '<div class="rs-bar big"><span style="--p:' + pr.toFixed(3) + '"></span></div><p class="small">' + (pr >= 1 ? "Semestre terminé" : pr > 0 ? "En cours, " + Math.round(pr * 100) + " % du semestre écoulé" : "Ce semestre n'a pas encore commencé") + "</p></div></header>";
    if (!(s.projets || []).length) {
      html += '<div class="empty-state"><span class="sem-ghost" aria-hidden="true">S' + (i + 1) + '</span><div><strong>Pas encore de projet ici</strong><p>Les projets du semestre ' + (i + 1) + " seront ajoutés au fil de l'année.</p></div></div>";
    } else {
      html += '<div class="proj-list">' + s.projets.map(function (p) {
        var c = p.couverture || p.hero || {};
        return '<a class="proj-card" href="#' + s.id + "-" + p.id + '"><div class="pic">' + (c.image ? '<img src="' + esc(c.image) + '" alt="' + esc(c.alt) + '">' + aiTag() : "") + '</div><div class="body"><p class="eyebrow">' + esc(p.periode) + ", " + (p.parties || []).length + " étapes</p><h2>" + esc(p.titre) + "</h2><p>" + esc(p.sousTitre) + '</p><p class="small">' + esc(p.equipe) + (p.encadrant ? ", encadré par " + esc(p.encadrant) : "") + '</p><span class="go">Ouvrir le dossier</span></div></a>';
      }).join("") + "</div>";
    }
    app.innerHTML = html;
  }

  function viewPart(pa, i, key) {
    var imgs = (pa.images || []).map(function (im) {
      return '<figure class="shot"><button type="button" data-lb="' + esc(im.src) + '" data-cap="' + esc(im.legende) + '" aria-label="Agrandir l\'image"><img src="' + esc(im.src) + '" alt="' + esc(im.legende) + '" loading="lazy"></button><figcaption>' + esc(im.legende) + "</figcaption></figure>";
    }).join("");
    var model = pa.modele3d ? '<div class="viewer"><model-viewer data-b64="' + esc(pa.modele3d.src) + '" data-fallback="' + esc(pa.modele3d.fallback || "") + '" camera-controls auto-rotate auto-rotate-delay="0" rotation-per-second="14deg" shadow-intensity="0.6" exposure="1.05" interaction-prompt="none" alt="' + esc(pa.modele3d.legende) + '"></model-viewer><span class="cap">' + esc(pa.modele3d.legende) + "</span></div>" : "";
    var comp = (pa.competences || []).map(function (c) { return '<span class="chip">' + esc(c) + "</span>"; }).join("");
    var tools = (pa.outils || []).map(function (c) { return '<span class="chip tool">' + esc(c) + "</span>"; }).join("");
    var deliv = (pa.livrables || []).map(function (l) {
      return "<li><span>" + esc(l.titre) + '</span><span class="dt">' + esc(l.date) + "</span>" + statusPill(l.statut) + "</li>";
    }).join("");
    var ban = pa.banniere ? '<div class="part-ban"><img decoding="async" src="' + esc(pa.banniere.image) + '" alt="' + esc(pa.banniere.alt) + '" loading="lazy">' + aiTag("Illustration IA") + "</div>" : "";
    return '<article class="part" id="' + key + '" aria-labelledby="' + key + '-t">' + ban +
      '<header class="part-head"><span class="n" aria-hidden="true">' + pad(i + 1) + '</span><div><h2 id="' + key + '-t">' + esc(pa.titre) + '</h2><p class="part-sub"><span>' + esc(pa.module) + "</span><span>" + esc(pa.date) + "</span></p></div></header>" +
      '<div class="part-body">' +
        (pa.enBref ? '<p class="bref">' + esc(pa.enBref) + "</p>" : "") +
        '<div class="txt">' + (pa.texte || []).map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>" +
        figs(pa.chiffres) + (pa.calculateur === "poutre-pied" ? calcHTML() : "") + model +
        (imgs ? '<div class="gallery">' + imgs + "</div>" : "") +
        ((comp || tools) ? '<div class="tags"><div><h3>Compétences</h3><div class="skills">' + comp + "</div></div>" + (tools ? '<div><h3>Outils et normes</h3><div class="skills">' + tools + "</div></div>" : "<div></div>") + "</div>" : "") +
        (deliv ? '<div class="deliv"><h3>Livrables</h3><ul>' + deliv + "</ul></div>" : "") +
      "</div></article>";
  }

  function viewProj(s, p, partId) {
    var base = (p._apercu ? "apercu-" : "") + s.id + "-" + p.id;
    var prevBloc = null, prevBloc2 = null;
    var steps = (p.parties || []).map(function (pa, i) {
      var lbl = "";
      if (pa.bloc && pa.bloc !== prevBloc) { lbl = '<span class="bloc-lbl">Bloc ' + pa.bloc + "</span>"; prevBloc = pa.bloc; }
      return lbl + '<a href="#' + base + "-" + pa.id + '" data-step="' + base + "-" + pa.id + '"><span class="n">' + pad(i + 1) + "</span><span>" + esc(pa.titre) + "</span></a>";
    }).join("");
    var h = p.hero || {};
    app.innerHTML =
      (p._apercu ? '<p class="apercu-ban" role="note"><strong>Aperçu non publié.</strong> Cette page n\'est liée nulle part sur le site. Les parties en préparation y sont visibles.</p>' : "") +
      '<nav class="crumbs" aria-label="Fil d\'Ariane"><a href="#accueil">Accueil</a><span aria-hidden="true">/</span>' + (s.type === "entreprise" ? "" : '<a href="#ensam">Arts et Métiers</a><span aria-hidden="true">/</span>') + '<a href="#' + s.id + '">' + esc(s.type === "entreprise" ? (s.onglet || s.nom) : s.nom) + '</a><span aria-hidden="true">/</span><span>' + esc(p.titreCourt || p.titre) + "</span></nav>" +
      '<section class="proj-hero">' + (h.image ? '<div class="ph-media">' + media(h) + aiTag(h.note) + "</div>" : "") +
        '<div class="ph-text"><p class="eyebrow">' + esc(s.carte || s.nom) + ", " + esc(lc(p.periode)) + "</p><h1>" + esc(p.titre) + "</h1><p>" + esc(p.sousTitre) + "</p></div></section>" +
      '<section class="proj-intro"><p class="lede">' + esc(p.resume) + '</p><dl class="facts">' +
        "<div><dt>Équipe</dt><dd>" + esc(p.equipe) + "</dd></div>" +
        (p.encadrant ? "<div><dt>" + (s.type === "entreprise" ? "Tuteur" : "Encadrant") + "</dt><dd>" + esc(p.encadrant) + "</dd></div>" : "") +
        "<div><dt>Période</dt><dd>" + esc(p.periode) + "</dd></div>" +
        "<div><dt>Étapes</dt><dd>" + (p.parties || []).length + "</dd></div></dl></section>" +
      figs(p.chiffres) +
      (p.recit && p.recitSurPage ? storyHTML(p.recit, base) : "") +
      planHTML(p, base) +
      '<div class="modebar"><span class="lbl">Niveau de lecture</span><div class="seg" role="group" aria-label="Niveau de lecture"><button type="button" data-mode="court">Version 2 minutes</button><button type="button" data-mode="detail">Version détaillée</button>' + (p.rapport ? '<a class="seg-link" href="' + esc(p.rapport) + '">Rapport complet</a>' : "") + '</div></div>' +
      '<div class="proj-layout" id="proj-layout"><nav class="steps" aria-label="Étapes du projet"><span class="lbl">Étapes du projet</span>' + steps + "</nav>" +
      '<div class="parts">' + (p.parties || []).map(function (pa, i) {
        var band = "";
        if (pa.bloc && pa.bloc !== prevBloc2) { band = '<div class="bloc-band"><span class="b">Bloc ' + pa.bloc + "</span><span>" + esc((p.blocs || {})[pa.bloc] || "") + "</span></div>"; prevBloc2 = pa.bloc; }
        return band + viewPart(pa, i, base + "-" + pa.id);
      }).join("") + "</div></div>";
    watchSteps();
    loadModels();
    if (p.recit && p.recitSurPage) initStory();
    applyMode(getMode());
    initCalc();
    initPlan();
    if (partId) {
      var el = document.getElementById(base + "-" + partId);
      if (el) { el.scrollIntoView(); setTimeout(function () { el.scrollIntoView(); }, 400); }
    } else {
      window.scrollTo(0, 0);
    }
  }

  // ---- Niveau de lecture
  function getMode() { try { return localStorage.getItem("pf-mode") || "detail"; } catch (e) { return "detail"; } }
  function applyMode(m) {
    var lay = document.getElementById("proj-layout");
    if (lay) lay.classList.toggle("court", m === "court");
    document.querySelectorAll(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === m)); });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".seg button");
    if (!b) return;
    var m = b.getAttribute("data-mode");
    try { localStorage.setItem("pf-mode", m); } catch (err) {}
    var ps = document.querySelector(".parts");
    if (ps && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      ps.classList.add("swap");
      setTimeout(function () { applyMode(m); ps.classList.remove("swap"); }, 180);
    } else { applyMode(m); }
  });

  // ---- Plan cliquable
  function planHTML(p, base) {
    var pl = p.plan;
    if (!pl) return "";
    var reps = pl.reperes || [];
    var dots = reps.map(function (r) {
      return '<a class="rep" data-rep="' + esc(r.id) + '" href="#' + base + "-" + esc(r.partie) + '" style="left:' + r.x + "%;top:" + r.y + '%" aria-label="' + esc(r.id + " : " + r.label) + '" title="' + esc(r.label) + '">' + esc(r.id) + "</a>";
    }).join("");
    var leg = reps.map(function (r) {
      var part = (p.parties || []).filter(function (x) { return x.id === r.partie; })[0];
      var idx = (p.parties || []).indexOf(part);
      return '<li><a data-rep="' + esc(r.id) + '" href="#' + base + "-" + esc(r.partie) + '"><span class="k">' + esc(r.id) + "</span><span>" + esc(r.label) + (part ? '<span class="to">Étape ' + pad(idx + 1) + " : " + esc(part.titre) + "</span>" : "") + "</span></a></li>";
    }).join("");
    return '<section class="plan" aria-label="' + esc(pl.titre) + '"><figure class="plan-fig"><div class="inner"><img src="' + esc(pl.image) + '" alt="Vue de profil du pied, cotée en mm">' + dots + "</div></figure>" +
      "<div><h2>" + esc(pl.titre) + '</h2><p class="consigne">' + esc(pl.consigne) + '</p><ul class="legend">' + leg + "</ul></div></section>";
  }
  function initPlan() {
    document.querySelectorAll("[data-rep]").forEach(function (el) {
      var id = el.getAttribute("data-rep");
      function hot(on) { document.querySelectorAll('[data-rep="' + id + '"]').forEach(function (x) { x.classList.toggle("hot", on); }); }
      el.addEventListener("mouseenter", function () { hot(true); });
      el.addEventListener("mouseleave", function () { hot(false); });
      el.addEventListener("focus", function () { hot(true); });
      el.addEventListener("blur", function () { hot(false); });
    });
  }

  // ---- Calculateur poutre (lame droite d'épaisseur constante, encastrée à la cheville)
  function calcHTML() {
    return '<div class="calc" id="calc"><h3>À vous : souple ou solide ?</h3>' +
      '<p class="intro">Changez l\'épaisseur d\'une lame droite, encastrée à la cheville et chargée en pointe. On veut au moins 23,2 mm de flèche sous le poids (8° de plantiflexion) et une contrainte sous Re à 4 fois le poids. Essayez de tenir les deux.</p>' +
      '<div class="calc-grid"><div style="display:grid;gap:14px">' +
        '<div class="ctl"><label for="c-h">Épaisseur de la lame h <output id="o-h"></output></label><input type="range" id="c-h" min="6" max="20" step="0.1" value="11.4"></div>' +
        '<div class="ctl"><label for="c-m">Masse de l\'enfant <output id="o-m"></output></label><input type="range" id="c-m" min="15" max="40" step="0.5" value="27"></div>' +
        '<div class="ctl"><span style="font-size:15px;font-weight:600">Limite du PLA</span><div class="radios"><label><input type="radio" name="c-re" id="c-re1" value="101.3" checked> TD : 101,3 MPa</label><label><input type="radio" name="c-re" id="c-re2" value="94"> Mesurée en YZ : 94 MPa</label></div></div>' +
        '<svg id="c-svg" viewBox="0 0 215 70" role="img" aria-label="Déformée de la lame"></svg>' +
      "</div><div style=\"display:grid;gap:16px\">" +
        '<div class="meter"><div class="row"><span>Flèche en pointe, sous le poids</span><span class="big" id="r-f"></span></div><div class="bar"><div class="fill" id="b-f"></div><div class="tick" id="t-f"></div></div><span class="hint">Trait noir : 23,2 mm visés. Il faut le dépasser.</span></div>' +
        '<div class="meter"><div class="row"><span>Contrainte à 4 × le poids</span><span class="big" id="r-s"></span></div><div class="bar"><div class="fill" id="b-s"></div><div class="tick" id="t-s"></div></div><span class="hint">Trait noir : Re. Il faut rester en dessous.</span></div>' +
        '<div class="verdict" id="r-v" aria-live="polite"></div>' +
      "</div></div>" +
      '<p class="foot">Hypothèses du projet : lame de 165 mm et de 45 mm de large, E = 2 894 MPa, effort m·g (g ≈ 10) incliné de 20°. f = 4·Fy·l³ / (E·b·h³) ; σ = 4·[6·Fy·l / (b·h²) + Fx / (b·h)]. La solution retenue, en L avec une lame conique, sort de ce dilemme : 23,2 mm et 78 MPa.</p></div>';
  }
  function fr(n, d) { return n.toFixed(d).replace(".", ","); }
  function initCalc() {
    var box = document.getElementById("calc");
    if (!box) return;
    var L = 165, B = 45, E = 2894, FT = 23.2;
    var h = document.getElementById("c-h"), m = document.getElementById("c-m");
    function upd() {
      var hv = parseFloat(h.value), mv = parseFloat(m.value);
      var Re = parseFloat(box.querySelector('input[name="c-re"]:checked').value);
      var F = mv * 10, Fy = F * Math.cos(20 * Math.PI / 180), Fx = F * Math.sin(20 * Math.PI / 180);
      var f = 4 * Fy * Math.pow(L, 3) / (E * B * Math.pow(hv, 3));
      var s = 4 * (6 * Fy * L / (B * hv * hv) + Fx / (B * hv));
      document.getElementById("o-h").textContent = fr(hv, 1) + " mm";
      document.getElementById("o-m").textContent = fr(mv, 1) + " kg (" + Math.round(F) + " N)";
      document.getElementById("r-f").textContent = fr(f, 1) + " mm";
      document.getElementById("r-s").textContent = fr(s, 0) + " MPa";
      var fMax = 50, sMax = 300;
      var bf = document.getElementById("b-f"), bs = document.getElementById("b-s");
      bf.style.transform = "scaleX(" + Math.min(1, f / fMax).toFixed(4) + ")"; bf.classList.toggle("bad", f < FT);
      bs.style.transform = "scaleX(" + Math.min(1, s / sMax).toFixed(4) + ")"; bs.classList.toggle("bad", s > Re);
      document.getElementById("t-f").style.left = (FT / fMax * 100) + "%";
      document.getElementById("t-s").style.left = (Re / sMax * 100) + "%";
      var okF = f >= FT, okS = s <= Re, v;
      if (okF && okS) v = "Les deux tiennent : à cette masse, une lame droite suffit.";
      else if (okF) v = "Assez souple, mais à 4 × le poids la lame dépasse Re : elle casse.";
      else if (okS) v = "Elle résiste, mais elle est trop raide : la marche ne sera pas naturelle.";
      else v = "Ni assez souple, ni assez solide.";
      document.getElementById("r-v").textContent = v;
      // dessin : lame encastrée à gauche, échelle 1 mm = 1 unité, déformée vraie grandeur
      var x0 = 18, y0 = 40, n = 30, pts = [];
      for (var i = 0; i <= n; i++) {
        var x = L * i / n, w = f * (x * x * (3 * L - x)) / (2 * L * L * L);
        pts.push((x0 + x).toFixed(1) + "," + (y0 - Math.min(w, 38)).toFixed(1));
      }
      var t = Math.max(1.2, hv / 2);
      document.getElementById("c-svg").innerHTML =
        '<rect x="8" y="' + (y0 - 14) + '" width="10" height="28" fill="#e6e1e8"/>' +
        '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + (x0 + L) + '" y2="' + y0 + '" stroke="#b9b1bd" stroke-width="' + t + '" stroke-dasharray="3 2" opacity=".6"/>' +
        '<polyline points="' + pts.join(" ") + '" fill="none" stroke="' + (okF && okS ? "#00806f" : "#80276c") + '" stroke-width="' + t + '" stroke-linecap="round"/>' +
        '<line x1="' + (x0 + L + 6) + '" y1="' + y0 + '" x2="' + (x0 + L + 6) + '" y2="' + (y0 - FT) + '" stroke="#ffa300" stroke-width="1.2"/>' +
        '<text x="' + (x0 + L + 9) + '" y="' + (y0 - FT / 2 + 2) + '" font-size="6" fill="#7a4b00" font-family="IBM Plex Mono, monospace">23,2</text>' +
        '<text x="' + x0 + '" y="66" font-size="6" fill="#625b69" font-family="IBM Plex Mono, monospace">déformée vraie grandeur, l = 165 mm</text>';
    }
    box.addEventListener("input", upd);
    box.addEventListener("change", upd);
    upd();
  }

  var modelCache = {};
  function modelFallback(mv) {
    var fb = mv.getAttribute("data-fallback");
    var box = mv.parentNode;
    if (!fb) { box.remove(); return; }
    mv.replaceWith(Object.assign(document.createElement("img"), { src: fb, alt: "Modèle 3D du pied (vue de la simulation)" }));
    var cap = box.querySelector(".cap"); if (cap) cap.textContent = "Pied prothétique, version A (vue 3DExperience).";
  }
  var mvLoaded = false;
  function loadModels() {
    if (!mvLoaded && document.querySelector("model-viewer")) {
      mvLoaded = true;
      var sc = document.createElement("script"); sc.type = "module";
      sc.src = "https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer.min.js";
      sc.integrity = "sha384-Ftcjj/GNLxPvzNDftO/oryXB9aGxsGZY9JGqsXG0uUKgQDl9RfDgsx9NJ/4IVNPe"; sc.crossOrigin = "anonymous";
      document.head.appendChild(sc);
    }
    document.querySelectorAll("model-viewer[data-b64]").forEach(function (mv) {
      var src = mv.getAttribute("data-b64");
      mv.addEventListener("error", function () { modelFallback(mv); });
      mv.addEventListener("load", function () {
        try { mv.model.materials.forEach(function (m) { m.pbrMetallicRoughness.setBaseColorFactor([0.30, 0.06, 0.24, 1]); m.pbrMetallicRoughness.setRoughnessFactor(0.55); }); } catch (e) {}
      });
      if (/\.glb$/i.test(src)) { mv.setAttribute("src", src); setTimeout(function () { if (!customElements.get("model-viewer")) modelFallback(mv); }, 8000); return; }
      var p = modelCache[src] || (modelCache[src] = fetch(src).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
        var bin = atob(t.trim()), u = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        return URL.createObjectURL(new Blob([u], { type: "model/gltf-binary" }));
      }));
      p.then(function (url) { mv.setAttribute("src", url); }).catch(function () { modelFallback(mv); });
      setTimeout(function () { if (!customElements.get("model-viewer")) modelFallback(mv); }, 8000);
    });
  }

  var observer = null;
  function watchSteps() {
    if (observer) observer.disconnect();
    if (!("IntersectionObserver" in window)) return;
    var links = document.querySelectorAll(".steps a");
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          links.forEach(function (a) { a.classList.toggle("on", a.getAttribute("data-step") === en.target.id); });
        }
      });
    }, { rootMargin: "-90px 0px -60% 0px" });
    document.querySelectorAll(".part").forEach(function (el) { observer.observe(el); });
  }

  function route() {
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (document.startViewTransition && !reduce && data) { document.startViewTransition(renderRoute); } else { renderRoute(); }
  }
  function renderRoute() {
    var h = (location.hash || "").replace(/^#/, "") || "accueil";
    var r = routes[h] || routes.accueil;
    document.body.classList.toggle("t-scorpe", !!(r.s && r.s.theme === "scorpe"));
    document.body.classList.toggle("t-ent", !!(r.s && r.s.type === "entreprise"));
    ["fond", "texte", "fonce", "doux", "teinte", "bord"].forEach(function (k) {
      var v = r.s && r.s.type === "entreprise" && r.s.couleurs && r.s.couleurs[k];
      if (v) document.body.style.setProperty("--e-" + k, v); else document.body.style.removeProperty("--e-" + k);
    });
    if (r.view === "home") { renderTabs(null, "home"); viewHome(); window.scrollTo(0, 0); }
    else if (r.view === "am") { renderTabs(null, "am"); viewAM(); window.scrollTo(0, 0); }
    else if (r.view === "sem") { renderTabs(r.s.id); viewSem(r.s); window.scrollTo(0, 0); }
    else if (r.view === "ent") { renderTabs(r.s.id); viewEnt(r.s); window.scrollTo(0, 0); }
    else { renderTabs(r.s.id); viewProj(r.s, r.p, r.part); }
    markAI();
    document.title = r.view === "home" ? "Yann Leduc, apprenti ingénieur Arts et Métiers" : r.view === "am" ? "Arts et Métiers, Yann Leduc" : (r.p ? r.p.titre : r.s.nom) + ", Yann Leduc";
  }

  // Repère discret des visuels générés par IA : petit point dans le coin bas droit
  // (violet côté Arts et Métiers, couleur de l'entreprise côté entreprise).
  // Visuel IA = servi par le CDN Higgsfield, ou rapatrié dans media/ia/. Les vraies photos vont ailleurs (img/, media/<entreprise>/).
  var AI_HOST = "d8j0ntlcm91z4.cloudfront.net";
  function isAI(m) {
    var src = m.getAttribute("src") || "";
    if (!src && m.querySelector) { var so = m.querySelector("source"); src = so ? so.getAttribute("src") || "" : ""; }
    return src.indexOf(AI_HOST) >= 0 || src.indexOf("media/ia/") >= 0;
  }
  function aiDot() {
    var d = document.createElement("span");
    d.className = "ai-dot"; d.title = "Visuel généré par IA";
    d.setAttribute("role", "img"); d.setAttribute("aria-label", "Visuel généré par IA");
    return d;
  }
  function syncFrame(f) { var on = f.querySelector(".st-img.on"); f.classList.toggle("ai-on", !!(on && isAI(on))); }
  function markAI() {
    app.querySelectorAll("img, video").forEach(function (m) {
      if (m.closest(".st-frame") || !isAI(m)) return;
      var host = m.parentElement;
      if (m.classList.contains("ch-img")) {
        if (!host.classList.contains("ch-wrap")) { var w = document.createElement("span"); w.className = "ch-wrap"; host.insertBefore(w, m); w.appendChild(m); }
        host = m.parentElement;
      }
      if (host.querySelector(":scope > .ai-dot")) return;
      if (getComputedStyle(host).position === "static") host.style.position = "relative";
      host.appendChild(aiDot());
    });
    app.querySelectorAll(".st-frame").forEach(function (f) { if (!f.querySelector(".ai-dot")) f.appendChild(aiDot()); syncFrame(f); });
  }

  // Barre de lecture
  var prog = document.getElementById("progress");
  window.addEventListener("scroll", function () {
    var h = document.documentElement.scrollHeight - innerHeight;
    prog.style.width = (h > 0 ? Math.min(100, scrollY / h * 100) : 0) + "%";
  }, { passive: true });
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-scroll]");
    if (!a) return;
    var t = document.getElementById(a.getAttribute("data-scroll"));
    if (t) { e.preventDefault(); t.scrollIntoView(); }
  });

  // Lightbox
  var lb = document.getElementById("lb");
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-lb]");
    if (b) {
      document.getElementById("lb-img").src = b.getAttribute("data-lb");
      document.getElementById("lb-img").alt = b.getAttribute("data-cap");
      document.getElementById("lb-cap").textContent = b.getAttribute("data-cap");
      lb.classList.add("open");
      document.getElementById("lb-close").focus();
    } else if (e.target === lb || e.target.id === "lb-close") {
      lb.classList.remove("open");
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") lb.classList.remove("open"); });

  fetch("content/portfolio.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) {
      data = d;
      buildRoutes();
      document.getElementById("foot-right").textContent = "Mis à jour le " + fmtDate(d.maj);
      route();
      window.addEventListener("hashchange", route);
    })
    .catch(function () {
      app.innerHTML = '<div class="empty-state"><strong>Le contenu n\'a pas pu être chargé</strong>Rechargez la page. Si le problème persiste, le fichier de contenu est peut-être en cours de mise à jour.</div>';
    });
})();
