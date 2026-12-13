/* Rapport complet du pied prothétique : graphiques interactifs faits main (SVG), sans dépendance.
   Les données sont dans data/rapport-donnees.json. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var COL = ["#80276c", "#ffa300", "#00806f", "#1d1922", "#c0467f", "#4b7bd1", "#8a5600", "#9aa0a6"];

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function fmt(v, d) { return Number(v).toLocaleString("fr-FR", { maximumFractionDigits: d === undefined ? 1 : d, minimumFractionDigits: 0 }); }
  function niceTicks(min, max, n) {
    var span = max - min, step = Math.pow(10, Math.floor(Math.log10(span / n))), err = span / n / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var t = [], v = Math.ceil(min / step) * step;
    for (; v <= max + 1e-9; v += step) t.push(Math.round(v * 1e6) / 1e6);
    return t;
  }

  /* Courbes : séries {nom, couleur, points:[[x,y]...], tirets, epaisseur, bande:[[x,ymin,ymax]]}, axes, repères */
  function courbes(box, cfg) {
    var W = 760, H = 420, m = { l: 62, r: 18, t: 16, b: 52 };
    var wrap = document.createElement("div"); wrap.className = "chart";
    var legend = document.createElement("div"); legend.className = "legend";
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": cfg.titre || "Graphique" });
    wrap.appendChild(svg); wrap.appendChild(legend); box.appendChild(wrap);
    var tip = document.createElement("div"); tip.className = "tip"; wrap.appendChild(tip);
    var hidden = {};
    cfg.series.forEach(function (s) { if (s.cache) hidden[s.nom] = true; });

    function domain() {
      var xs = [], ys = [];
      cfg.series.forEach(function (s) {
        if (hidden[s.nom]) return;
        (s.points || []).forEach(function (p) { xs.push(p[0]); ys.push(p[1]); });
        (s.bande || []).forEach(function (p) { xs.push(p[0]); ys.push(p[1], p[2]); });
      });
      if (!xs.length) { xs = [0, 1]; ys = [0, 1]; }
      return {
        x0: cfg.xmin !== undefined ? cfg.xmin : Math.min.apply(null, xs), x1: cfg.xmax !== undefined ? cfg.xmax : Math.max.apply(null, xs),
        y0: cfg.ymin !== undefined ? cfg.ymin : Math.min(0, Math.min.apply(null, ys)), y1: cfg.ymax !== undefined ? cfg.ymax : Math.max.apply(null, ys) * 1.06
      };
    }
    function draw() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var d = domain();
      var X = function (v) { return m.l + (v - d.x0) / (d.x1 - d.x0) * (W - m.l - m.r); };
      var Y = function (v) { return H - m.b - (v - d.y0) / (d.y1 - d.y0) * (H - m.t - m.b); };
      var g = el("g", { "class": "axes" }, svg);
      niceTicks(d.y0, d.y1, 6).forEach(function (t) {
        el("line", { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), "class": "grid" }, g);
        el("text", { x: m.l - 8, y: Y(t) + 4, "text-anchor": "end" }, g).textContent = fmt(t, 0);
      });
      niceTicks(d.x0, d.x1, 8).forEach(function (t) {
        el("line", { x1: X(t), x2: X(t), y1: H - m.b, y2: H - m.b + 5, "class": "tick" }, g);
        el("text", { x: X(t), y: H - m.b + 20, "text-anchor": "middle" }, g).textContent = fmt(t, 1);
      });
      el("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, "class": "axis" }, g);
      el("text", { x: (m.l + W - m.r) / 2, y: H - 8, "text-anchor": "middle", "class": "lab" }, g).textContent = cfg.xlabel;
      var yl = el("text", { x: 16, y: (m.t + H - m.b) / 2, "text-anchor": "middle", "class": "lab", transform: "rotate(-90 16 " + (m.t + H - m.b) / 2 + ")" }, g);
      yl.textContent = cfg.ylabel;
      (cfg.reperes || []).forEach(function (r) {
        if (r.y !== undefined) {
          el("line", { x1: m.l, x2: W - m.r, y1: Y(r.y), y2: Y(r.y), "class": "ref" }, svg);
          el("text", { x: W - m.r - 4, y: Y(r.y) - 6, "text-anchor": "end", "class": "reflab" }, svg).textContent = r.texte;
        }
        if (r.x !== undefined) {
          el("line", { x1: X(r.x), x2: X(r.x), y1: m.t, y2: H - m.b, "class": "ref" }, svg);
          var right = X(r.x) > m.l + 0.65 * (W - m.l - m.r);
          el("text", { x: X(r.x) + (right ? -5 : 5), y: H - m.b - 10, "text-anchor": right ? "end" : "start", "class": "reflab" }, svg).textContent = r.texte;
        }
      });
      cfg.series.forEach(function (s, i) {
        if (hidden[s.nom]) return;
        var c = s.couleur || COL[i % COL.length];
        if (s.bande && s.bande.length) {
          var up = s.bande.map(function (p) { return X(p[0]) + "," + Y(p[2]); });
          var dn = s.bande.slice().reverse().map(function (p) { return X(p[0]) + "," + Y(p[1]); });
          el("polygon", { points: up.concat(dn).join(" "), fill: c, "fill-opacity": 0.16, stroke: "none" }, svg);
        }
        if (s.points && s.points.length) {
          if (s.marqueurs) {
            s.points.forEach(function (p) { el("circle", { cx: X(p[0]), cy: Y(p[1]), r: 4.5, fill: c }, svg); });
          } else {
            el("polyline", {
              points: s.points.map(function (p) { return X(p[0]) + "," + Y(p[1]); }).join(" "),
              fill: "none", stroke: c, "stroke-width": s.epaisseur || 2.4, "stroke-dasharray": s.tirets || "none", "stroke-linejoin": "round"
            }, svg);
          }
        }
      });
      var cursor = el("line", { y1: m.t, y2: H - m.b, "class": "cursor", visibility: "hidden" }, svg);
      var hit = el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" }, svg);
      function move(ev) {
        var r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * W;
        var xv = d.x0 + (px - m.l) / (W - m.l - m.r) * (d.x1 - d.x0);
        if (xv < d.x0 || xv > d.x1) return;
        cursor.setAttribute("x1", px); cursor.setAttribute("x2", px); cursor.setAttribute("visibility", "visible");
        var lines = ["<b>" + cfg.xcourt + " = " + fmt(xv, 1) + "</b>"];
        cfg.series.forEach(function (s, i) {
          if (hidden[s.nom] || !s.points || s.points.length < 2 || s.marqueurs) return;
          var p = s.points, y = null;
          for (var k = 1; k < p.length; k++) {
            if ((p[k - 1][0] - xv) * (p[k][0] - xv) <= 0 && p[k][0] !== p[k - 1][0]) {
              y = p[k - 1][1] + (p[k][1] - p[k - 1][1]) * (xv - p[k - 1][0]) / (p[k][0] - p[k - 1][0]); break;
            }
          }
          if (y !== null) lines.push('<span style="color:' + (s.couleur || COL[i % COL.length]) + '">■</span> ' + s.nom + " : " + fmt(y, 1) + " " + cfg.yunite);
        });
        tip.innerHTML = lines.join("<br>");
        tip.style.left = Math.min(r.width - 230, ev.clientX - r.left + 14) + "px";
        tip.style.top = (ev.clientY - r.top + 10) + "px";
        tip.style.display = "block";
      }
      hit.addEventListener("pointermove", move);
      hit.addEventListener("pointerleave", function () { tip.style.display = "none"; cursor.setAttribute("visibility", "hidden"); });
    }
    cfg.series.forEach(function (s, i) {
      var b = document.createElement("button"); b.type = "button";
      var c = s.couleur || COL[i % COL.length];
      b.innerHTML = '<i style="background:' + c + (s.tirets ? ';background:repeating-linear-gradient(90deg,' + c + ' 0 5px,transparent 5px 8px)' : "") + '"></i>' + s.nom;
      b.setAttribute("aria-pressed", hidden[s.nom] ? "false" : "true");
      b.addEventListener("click", function () {
        hidden[s.nom] = !hidden[s.nom]; b.setAttribute("aria-pressed", hidden[s.nom] ? "false" : "true"); draw();
      });
      legend.appendChild(b);
    });
    draw();
  }

  /* Diagramme tornade : barres {nom, bas, haut, libBas, libHaut} autour d'une valeur de référence */
  function tornade(box, cfg) {
    var rows = cfg.barres.slice().sort(function (a, b) { return Math.abs(b.haut - b.bas) - Math.abs(a.haut - a.bas); });
    var W = 760, rh = 40, m = { l: 250, r: 40, t: 30, b: 40 }, H = m.t + m.b + rows.length * rh;
    var vals = [cfg.ref]; rows.forEach(function (r) { vals.push(r.bas, r.haut); });
    var x0 = Math.min.apply(null, vals), x1 = Math.max.apply(null, vals), pad = (x1 - x0) * 0.12 || 1;
    x0 -= pad; x1 += pad;
    var X = function (v) { return m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r); };
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": cfg.titre });
    var wrap = document.createElement("div"); wrap.className = "chart"; wrap.appendChild(svg); box.appendChild(wrap);
    niceTicks(x0, x1, 7).forEach(function (t) {
      el("line", { x1: X(t), x2: X(t), y1: m.t - 6, y2: H - m.b, "class": "grid" }, svg);
      el("text", { x: X(t), y: H - m.b + 18, "text-anchor": "middle", "class": "axt" }, svg).textContent = fmt(t, 1);
    });
    el("text", { x: (m.l + W - m.r) / 2, y: H - 6, "text-anchor": "middle", "class": "lab" }, svg).textContent = cfg.xlabel;
    rows.forEach(function (r, i) {
      var y = m.t + i * rh + 6;
      el("text", { x: m.l - 12, y: y + 18, "text-anchor": "end", "class": "rowlab" }, svg).textContent = r.nom;
      var a = Math.min(r.bas, cfg.ref), b = Math.max(r.bas, cfg.ref);
      el("rect", { x: X(a), y: y, width: Math.max(1, X(b) - X(a)), height: rh - 14, fill: "#80276c", "fill-opacity": .85, rx: 3 }, svg);
      a = Math.min(r.haut, cfg.ref); b = Math.max(r.haut, cfg.ref);
      el("rect", { x: X(a), y: y, width: Math.max(1, X(b) - X(a)), height: rh - 14, fill: "#ffa300", rx: 3 }, svg);
      el("text", { x: X(Math.min(r.bas, r.haut)) - 6, y: y + 18, "text-anchor": "end", "class": "axt" }, svg).textContent = r.libBas || "";
      el("text", { x: X(Math.max(r.bas, r.haut)) + 6, y: y + 18, "class": "axt" }, svg).textContent = r.libHaut || "";
    });
    el("line", { x1: X(cfg.ref), x2: X(cfg.ref), y1: m.t - 10, y2: H - m.b, "class": "axis" }, svg);
    el("text", { x: X(cfg.ref), y: m.t - 14, "text-anchor": "middle", "class": "reflab" }, svg).textContent = cfg.refTexte;
  }

  /* Planning (Gantt) : taches {nom, debut, fin, ue, jalon} */
  function planning(box, cfg) {
    var d0 = new Date(cfg.debut), d1 = new Date(cfg.fin), day = 864e5;
    var W = 900, rh = 26, m = { l: 300, r: 20, t: 34, b: 10 }, H = m.t + m.b + cfg.taches.length * rh;
    var X = function (s) { return m.l + (new Date(s) - d0) / (d1 - d0) * (W - m.l - m.r); };
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Planning du semestre" });
    var wrap = document.createElement("div"); wrap.className = "chart gantt"; wrap.appendChild(svg); box.appendChild(wrap);
    var mois = ["sept.", "oct.", "nov.", "déc."];
    for (var k = 0; k < 4; k++) {
      var md = new Date(2026, 8 + k, 1);
      if (md < d0) md = d0;
      el("line", { x1: X(md), x2: X(md), y1: m.t - 20, y2: H - m.b, "class": "grid" }, svg);
      el("text", { x: X(md) + 6, y: m.t - 8, "class": "axt" }, svg).textContent = mois[k];
    }
    var ueCol = { COPI: "#80276c", MATI: "#00806f", REPI: "#4b7bd1", MDSI: "#ffa300", Projet: "#6a6370" };
    cfg.taches.forEach(function (t, i) {
      var y = m.t + i * rh;
      if (i % 2 === 0) el("rect", { x: 0, y: y, width: W, height: rh, fill: "#f8f5f9" }, svg);
      el("text", { x: m.l - 10, y: y + 17, "text-anchor": "end", "class": "rowlab" }, svg).textContent = t.nom;
      var c = ueCol[t.ue] || "#6a6370";
      if (t.jalon) {
        var x = X(t.debut);
        el("path", { d: "M" + x + "," + (y + 5) + " l8,8 l-8,8 l-8,-8z", fill: c }, svg);
      } else {
        var w = Math.max(6, X(t.fin) - X(t.debut) + (W - m.l - m.r) / ((d1 - d0) / day));
        el("rect", { x: X(t.debut), y: y + 6, width: w, height: rh - 12, rx: 4, fill: c, "fill-opacity": t.prevu ? .35 : .9 }, svg);
      }
    });
    var today = cfg.aujourdhui ? X(cfg.aujourdhui) : null;
    if (today) {
      el("line", { x1: today, x2: today, y1: m.t - 20, y2: H - m.b, stroke: "#d62d2d", "stroke-width": 1.5, "stroke-dasharray": "4 3" }, svg);
      el("text", { x: today + 4, y: m.t - 22, "class": "reflab", fill: "#d62d2d" }, svg).textContent = "5 déc.";
    }
  }

  /* Comparateur avant / après (deux images superposées, curseur) */
  function comparateur(node) {
    var r = node.querySelector("input[type=range]"), top = node.querySelector(".cmp-top");
    function upd() { top.style.clipPath = "inset(0 " + (100 - r.value) + "% 0 0)"; node.style.setProperty("--pos", r.value + "%"); }
    r.addEventListener("input", upd); upd();
    var bar = node.previousElementSibling;
    if (bar && bar.classList.contains("cmp-choix")) {
      var base = node.querySelector(":scope > img"), topImg = top.querySelector("img"), tags = node.querySelectorAll(".tag");
      [].forEach.call(bar.querySelectorAll("button"), function (b) {
        b.addEventListener("click", function () {
          topImg.src = b.getAttribute("data-gauche"); topImg.alt = "Profil " + b.getAttribute("data-lg");
          base.src = b.getAttribute("data-droite"); base.alt = "Profil " + b.getAttribute("data-ld");
          tags[0].textContent = b.getAttribute("data-lg"); tags[1].textContent = b.getAttribute("data-ld");
          [].forEach.call(bar.querySelectorAll("button"), function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
          r.value = 50; upd();
        });
      });
    }
  }

  /* Sommaire : section active */
  function sommaire() {
    var links = [].slice.call(document.querySelectorAll(".toc a"));
    var map = {}; links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { links.forEach(function (a) { a.classList.remove("on"); }); var a = map[e.target.id]; if (a) a.classList.add("on"); }
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) obs.observe(s); });
    var bar = document.getElementById("progress");
    window.addEventListener("scroll", function () {
      var h = document.documentElement; bar.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight) * 100) + "%";
    }, { passive: true });
  }

  function demarrer(data) {
    document.querySelectorAll("[data-courbe]").forEach(function (n) { var c = data.courbes[n.dataset.courbe]; if (c) courbes(n, c); });
    document.querySelectorAll("[data-tornade]").forEach(function (n) { var c = data.tornades[n.dataset.tornade]; if (c) tornade(n, c); });
    document.querySelectorAll("[data-planning]").forEach(function (n) { planning(n, data.planning); });
  }
  /* Calculateur : lame d'épaisseur constante (poutre encastrée, charge en pointe) */
  function calcPoutre(box) {
    box.innerHTML = '<label style="display:block;font-weight:600;margin-bottom:6px">Épaisseur de lame h : <output>12,0</output> mm</label>' +
      '<input type="range" min="8" max="20" step="0.1" value="12" style="width:100%;accent-color:#80276c">' +
      '<div class="cards" style="margin:12px 0 4px"><div class="card"><b data-f></b><span>flèche à 270 N (cible 23,2 mm)</span></div>' +
      '<div class="card"><b data-a></b><span>angle équivalent (cible 8°)</span></div>' +
      '<div class="card"><b data-s></b><span>σ max à 1 100 N (Re 94 MPa en YZ)</span></div></div>' +
      '<p class="small" style="margin:6px 0 0;font-size:14px;color:#6a6370">E = 2 894 MPa, b = 45 mm, l = 165 mm, F<sub>y</sub> = 253,7 N. Modèle poutre seul, sans la colonne.</p>';
    var r = box.querySelector("input"), o = box.querySelector("output");
    function upd() {
      var h = +r.value, E = 2894, b = 45, l = 165, Fy = 253.7, I = b * h * h * h / 12;
      var f = Fy * l * l * l / (3 * E * I), a = Math.atan(f / l) * 180 / Math.PI, s = 6 * (Fy * 1100 / 270) * l / (b * h * h);
      o.textContent = fmt(h, 1);
      var bf = box.querySelector("[data-f]"), ba = box.querySelector("[data-a]"), bs = box.querySelector("[data-s]");
      bf.textContent = fmt(f, 1) + " mm"; ba.textContent = fmt(a, 1) + "°"; bs.textContent = fmt(s, 0) + " MPa";
      bf.style.color = ba.style.color = f >= 23.2 ? "#00806f" : "#c62828";
      bs.style.color = s <= 94 ? "#00806f" : "#c62828";
    }
    r.addEventListener("input", upd); upd();
  }
  document.querySelectorAll("[data-calc-poutre]").forEach(calcPoutre);
  document.querySelectorAll(".cmp").forEach(comparateur);
  sommaire();
  fetch("data/rapport-donnees.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(demarrer)
    .catch(function () { document.querySelectorAll("[data-courbe],[data-tornade],[data-planning]").forEach(function (n) { n.textContent = "Graphique indisponible hors connexion."; }); });

  if (document.querySelector("model-viewer")) {
    var sc = document.createElement("script"); sc.type = "module";
    sc.src = "https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer.min.js";
    document.head.appendChild(sc);
  }
})();
