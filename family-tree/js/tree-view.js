/* ============================================================================
   View 1: Interactive Semicircular Radial Fan Chart + Family Directory
   ============================================================================ */
(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  const PALETTES = {
    shafe:    ["#E8DAC3", "#DFCEB4", "#D6C1A0", "#CCB48E"],
    hayter:   ["#D6E4D5", "#C7D9C6", "#B6CCB5", "#A6C0A5"],
    philpott: ["#D6E2EC", "#C7D6E4", "#B6C9DA", "#A4BCD1"],
    weeden:   ["#EAD6D9", "#E2C8CC", "#D8B9BE", "#CEAAAF"],
    brazil:   ["#E3DCEB", "#D9D0E3", "#CDC1DA", "#C1B2D1"],
    neutral:  ["#EFEBE3", "#E7E1D7", "#DDD6CA", "#D2C9BA"],
  };

  function el(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v !== null && v !== undefined) node.setAttribute(k, v);
      }
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function polar(cx, cy, r, angleDeg) {
    // 0 deg = straight UP (12 o'clock), negative = left, positive = right
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  }

  function arcPath(cx, cy, rIn, rOut, a0, a1) {
    const [x0, y0] = polar(cx, cy, rOut, a0);
    const [x1, y1] = polar(cx, cy, rOut, a1);
    const [x2, y2] = polar(cx, cy, rIn, a1);
    const [x3, y3] = polar(cx, cy, rIn, a0);
    const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
    return [
      `M ${x0.toFixed(2)} ${y0.toFixed(2)}`,
      `A ${rOut.toFixed(2)} ${rOut.toFixed(2)} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`,
      `L ${x2.toFixed(2)} ${y2.toFixed(2)}`,
      `A ${rIn.toFixed(2)} ${rIn.toFixed(2)} 0 ${large} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}`,
      "Z",
    ].join(" ");
  }

  function ringGeom(gen) {
    // Gen 1..12 expanding smoothly outward
    const baseR = 88;
    let rIn = baseR;
    for (let g = 1; g < gen; g++) {
      rIn += g <= 3 ? 62 : g <= 5 ? 56 : g <= 7 ? 48 : 42;
    }
    const thick = gen <= 3 ? 60 : gen <= 5 ? 54 : gen <= 7 ? 46 : 40;
    return { rIn, rOut: rIn + thick, rMid: rIn + thick / 2, thick };
  }

  function shortLabel(person, maxChars) {
    if (!person) return "";
    let raw = person.name || "";
    raw = raw.replace(/[“”"]/g, "'").replace(/\s*\(.*?\)\s*/g, " ").trim();
    if (raw.length <= maxChars) return raw;
    const parts = raw.split(/\s+/);
    if (parts.length >= 2) {
      const surname = parts[parts.length - 1];
      const firstInit = parts[0][0] + ".";
      const compact = `${parts[0]} ${surname}`;
      if (compact.length <= maxChars) return compact;
      const veryCompact = `${firstInit} ${surname}`;
      if (veryCompact.length <= maxChars) return veryCompact;
      if (surname.length <= maxChars) return surname;
    }
    return raw.slice(0, Math.max(2, maxChars - 1)) + "…";
  }

  function lifespan(p) {
    if (!p) return "";
    const b = p.birthYear ? String(p.birthYear) : "";
    const d = p.deathYear ? String(p.deathYear) : (p.isDead ? "?" : "");
    if (!b && !d) return "";
    if (b && d) return `${b}–${d}`;
    return b ? `b. ${b}` : `d. ${d}`;
  }

  function orderParents(parentIds, individuals) {
    const valid = (parentIds || []).filter((id) => individuals[id]);
    if (valid.length <= 1) return [valid[0] || null, null];
    const males = valid.filter((id) => individuals[id].gender === "M");
    const females = valid.filter((id) => individuals[id].gender === "F");
    if (males.length && females.length) return [males[0], females[0]];
    return [valid[0], valid[1]];
  }

  function buildSlots(focalId, maxGen, individuals) {
    const nodes = [];
    // Determine 4 quadrant palette keys from focal person's grandparents
    const [p0, p1] = orderParents(individuals[focalId]?.parentIds, individuals);
    const quadPalette = {};
    if (focalId === "ind00004") {
      quadPalette[0] = "shafe";
      quadPalette[1] = "hayter";
      quadPalette[2] = "philpott";
      quadPalette[3] = "weeden";
    } else if (focalId === "ind00530") {
      quadPalette[0] = "shafe";
      quadPalette[1] = "philpott";
      quadPalette[2] = "brazil";
      quadPalette[3] = "brazil";
    } else {
      quadPalette[0] = "shafe";
      quadPalette[1] = "hayter";
      quadPalette[2] = "philpott";
      quadPalette[3] = "weeden";
    }

    const totalSpan = 216; // -108 deg to +108 deg (museum fan chart arc)
    const startAngle = -totalSpan / 2;

    function visit(personId, gen, slotIdx, a0, a1, quadIdx) {
      if (!personId || !individuals[personId] || gen > maxGen) return;
      const p = individuals[personId];
      let palKey = "neutral";
      if (gen === 1) {
        palKey = slotIdx === 0 ? quadPalette[0] : quadPalette[2];
      } else {
        palKey = quadPalette[quadIdx] || "neutral";
      }
      nodes.push({ id: personId, person: p, gen, slotIdx, a0, a1, quadKey: palKey });
      if (gen >= maxGen) return;
      const [father, mother] = orderParents(p.parentIds, individuals);
      const mid = (a0 + a1) / 2;
      if (father) {
        const q = gen === 1 ? slotIdx * 2 : quadIdx;
        visit(father, gen + 1, slotIdx * 2, a0, mid, q);
      }
      if (mother) {
        const q = gen === 1 ? slotIdx * 2 + 1 : quadIdx;
        visit(mother, gen + 1, slotIdx * 2 + 1, mid, a1, q);
      }
    }

    const mid0 = startAngle + totalSpan / 2;
    if (p0) visit(p0, 1, 0, startAngle, mid0, 0);
    if (p1) visit(p1, 1, 1, mid0, startAngle + totalSpan, 2);

    return { nodes, quadPalette };
  }

  function renderFanView(container, ctx) {
    const { data, state, app } = ctx;
    const individuals = data.individuals;
    const focalId = state.focalId || "ind00004";
    const focalPreset = data.focalPresets.find((f) => f.id === focalId);
    const focalPerson = individuals[focalId];
    const maxGen = state.treeMaxGen === "all" ? 12 : Number(state.treeMaxGen);

    const { nodes } = buildSlots(focalId, maxGen, individuals);
    const maxActualGen = nodes.reduce((m, n) => Math.max(m, n.gen), 1);

    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "tree-canvas-wrap";

    // Editorial Hero Header
    const header = document.createElement("div");
    header.className = "tree-hero-header";
    const titleText = focalPreset ? focalPreset.label : (focalPerson?.name || "Family Tree");
    const subText = focalPreset
      ? `${focalPreset.subtitle} · ${nodes.length} direct ancestors across ${maxActualGen + 1} generations`
      : `${nodes.length} direct ancestors across ${maxActualGen + 1} generations · ${data.meta.stats.individuals} people in archive`;
    header.innerHTML = `<h1>${app.esc(titleText)}</h1><p>${app.esc(subText)}</p>`;
    wrap.appendChild(header);

    // SVG Stage (portrait phone gets taller framing so fan chart fills screen handsomely)
    const isPortraitMobile = window.innerHeight > window.innerWidth && window.innerWidth <= 700;
    const vbAttr = isPortraitMobile ? "-680 -760 1360 1020" : "-760 -680 1520 820";
    const vbW = isPortraitMobile ? 1360 : 1520;
    const svg = el("svg", {
      class: "fan-svg",
      viewBox: vbAttr,
      preserveAspectRatio: isPortraitMobile ? "xMidYMid meet" : "xMidYMax meet",
    }, wrap);
    const defs = el("defs", {}, svg);
    const world = el("g", { id: "fan-world" }, svg);

    // Faint concentric background guides (subtle radial museum feel)
    const guides = el("g", { opacity: "0.28" }, world);
    for (let g = 1; g <= Math.min(maxActualGen + 1, 11); g++) {
      const { rOut } = ringGeom(g);
      const [sx, sy] = polar(0, 0, rOut, -108);
      const [ex, ey] = polar(0, 0, rOut, 108);
      el("path", {
        d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${rOut} ${rOut} 0 1 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`,
        fill: "none",
        stroke: "#C7BFB2",
        "stroke-width": g % 3 === 0 ? "0.9" : "0.5",
        "stroke-dasharray": g % 3 === 0 ? "3 5" : "none",
      }, guides);
    }

    // Draw ancestor petals
    const wedgesLayer = el("g", {}, world);
    let pathSeq = 0;

    nodes.forEach((n) => {
      const { rIn, rOut, rMid } = ringGeom(n.gen);
      const span = n.a1 - n.a0;
      const palette = PALETTES[n.quadKey] || PALETTES.neutral;
      const fill = palette[(n.gen + n.slotIdx) % palette.length];
      const isHyp = n.person.evidence === "hypothesis";
      const hasStory = (n.person.storyIds?.length > 0) || (n.person.docIds?.length > 0);
      const isDimmed = state.treeKeyOnly && !hasStory && n.gen > 1;
      const isHighlighted = state.treeKeyOnly && hasStory;

      const g = el("g", {
        class: `fan-wedge${isDimmed ? " dimmed" : ""}${isHighlighted ? " highlighted" : ""}`,
        "data-id": n.id,
      }, wedgesLayer);

      el("path", {
        class: "wedge-arc",
        d: arcPath(0, 0, rIn, rOut, n.a0, n.a1),
        fill: isHyp ? "#F5E9EA" : fill,
        stroke: isHyp ? "#9B4E5A" : "#FAF8F4",
        "stroke-width": isHyp ? "1.1" : (n.gen <= 4 ? "1.4" : "0.9"),
        "stroke-dasharray": isHyp ? "3 2.5" : "none",
      }, g);

      // Smart label placement
      const midA = (n.a0 + n.a1) / 2;
      const arcLen = ((rMid * span) * Math.PI) / 180;

      if (n.gen <= 4 && arcLen >= 34) {
        // Curved tangential text along the arc
        const pid = `tp_${++pathSeq}`;
        const flipped = midA > 98 || midA < -98;
        const rText = n.gen <= 2 ? rMid - 5 : rMid - 4;
        const [tx0, ty0] = polar(0, 0, rText, flipped ? n.a1 : n.a0);
        const [tx1, ty1] = polar(0, 0, rText, flipped ? n.a0 : n.a1);
        el("path", {
          id: pid,
          d: `M ${tx0.toFixed(2)} ${ty0.toFixed(2)} A ${rText} ${rText} 0 0 ${flipped ? 0 : 1} ${tx1.toFixed(2)} ${ty1.toFixed(2)}`,
        }, defs);

        const maxChars = Math.max(6, Math.floor(arcLen / (n.gen === 1 ? 8.2 : 6.7)));
        const t = el("text", {
          fill: "#1C1917",
          "font-family": "var(--serif)",
          "font-size": n.gen === 1 ? "14" : n.gen === 2 ? "12" : "10.5",
          "font-weight": n.gen <= 2 ? "600" : "500",
          "text-anchor": "middle",
        }, g);
        const tp = el("textPath", { href: `#${pid}`, startOffset: "50%" }, t);
        tp.textContent = shortLabel(n.person, maxChars);

        // Date sub-line on gens 1-3 if space allows
        if (n.gen <= 3 && arcLen >= 48) {
          const lf = lifespan(n.person);
          if (lf) {
            const pid2 = `tp_${++pathSeq}`;
            const rDate = rMid + 11;
            const [dx0, dy0] = polar(0, 0, rDate, flipped ? n.a1 : n.a0);
            const [dx1, dy1] = polar(0, 0, rDate, flipped ? n.a0 : n.a1);
            el("path", {
              id: pid2,
              d: `M ${dx0.toFixed(2)} ${dy0.toFixed(2)} A ${rDate} ${rDate} 0 0 ${flipped ? 0 : 1} ${dx1.toFixed(2)} ${dy1.toFixed(2)}`,
            }, defs);
            const td = el("text", {
              fill: "#57534E",
              "font-size": n.gen === 1 ? "10.5" : "9.2",
              "text-anchor": "middle",
            }, g);
            const tpd = el("textPath", { href: `#${pid2}`, startOffset: "50%" }, td);
            tpd.textContent = lf;
          }
        }
      } else if (arcLen >= 10) {
        // Radial spoke label so outer rings stay crisp and readable!
        const [rx, ry] = polar(0, 0, rMid, midA);
        const rot = midA < 0 ? midA + 90 : midA - 90;
        const maxChars = n.gen <= 5 ? 11 : n.gen <= 7 ? 10 : 9;
        const fs = n.gen <= 5 ? 9 : n.gen <= 7 ? 7.8 : 6.9;
        const txt = el("text", {
          x: rx.toFixed(2),
          y: ry.toFixed(2),
          fill: "#1C1917",
          "font-size": fs,
          "font-family": "var(--sans)",
          "font-weight": "500",
          "text-anchor": "middle",
          "dominant-baseline": "central",
          transform: `rotate(${rot.toFixed(1)} ${rx.toFixed(2)} ${ry.toFixed(2)})`,
        }, g);
        txt.textContent = shortLabel(n.person, maxChars);
      }

      // Gold indicator dot for story/document-rich people
      if (hasStory && span >= 3.2) {
        const [dx, dy] = polar(0, 0, rOut - 7, midA);
        el("circle", {
          cx: dx.toFixed(2),
          cy: dy.toFixed(2),
          r: n.gen <= 4 ? "3.2" : "2.1",
          fill: "#B8862D",
          stroke: "#FAF8F4",
          "stroke-width": "0.8",
        }, g);
      }

      g.addEventListener("mouseenter", (e) => {
        const place = n.person.birthPlaceId ? data.places[n.person.birthPlaceId]?.name : "";
        const evLabel = app.evidenceLabel(n.person.evidence);
        app.showTooltip(
          e,
          n.person.name,
          `${lifespan(n.person) || "Dates unrecorded"}${place ? " · " + place : ""}\n${evLabel}${n.person.docIds.length ? ` · ${n.person.docIds.length} doc(s)` : ""}`
        );
      });
      g.addEventListener("mousemove", (e) => app.moveTooltip(e));
      g.addEventListener("mouseleave", () => app.hideTooltip());
      g.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!didDragFn()) app.openPerson(n.id);
      });
    });

    // Center focal medallion
    const center = el("g", { class: "fan-wedge", style: "cursor:pointer" }, world);
    el("circle", { cx: "0", cy: "0", r: "84", fill: "#FAF8F4", stroke: "#C7BFB2", "stroke-width": "1.2" }, center);
    el("circle", { cx: "0", cy: "0", r: "76", fill: "#FFFFFF", stroke: "#DFCEB4", "stroke-width": "1.6" }, center);

    const initials = focalPreset
      ? (focalId === "ind00004" ? "O & A" : focalId === "ind00530" ? "M & Y" : (focalPerson?.first?.[0] || "F") + (focalPerson?.last?.[0] || ""))
      : ((focalPerson?.first?.[0] || "") + (focalPerson?.last?.[0] || "") || "★");

    el("text", {
      x: "0", y: "-14",
      fill: "#B8862D",
      "font-family": "var(--serif)",
      "font-size": "24",
      "font-weight": "600",
      "text-anchor": "middle",
    }, center).textContent = initials;

    const cLabel = focalPreset ? focalPreset.shortLabel : shortLabel(focalPerson, 16);
    el("text", {
      x: "0", y: "10",
      fill: "#1C1917",
      "font-family": "var(--serif)",
      "font-size": "13.5",
      "font-weight": "600",
      "text-anchor": "middle",
    }, center).textContent = cLabel;

    el("text", {
      x: "0", y: "28",
      fill: "#78716C",
      "font-size": "10",
      "text-anchor": "middle",
    }, center).textContent = focalPreset?.siblingId ? "Focal siblings · click" : (lifespan(focalPerson) || "Click for profile");

    center.addEventListener("click", () => {
      if (!didDragFn()) app.openPerson(focalId);
    });

    container.appendChild(wrap);

    // Floating Featured Collateral Relatives ribbon
    const colStrip = document.createElement("div");
    colStrip.className = "collateral-strip";
    colStrip.innerHTML = `<span style="font-size:10.5px;text-transform:uppercase;letter-spacing:0.08em;color:var(--ink-muted);align-self:center;margin-right:2px;">Key relatives:</span>`;
    data.featuredCollaterals.forEach((fc) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "collateral-chip";
      btn.innerHTML = `<span class="tag">${app.esc(fc.tag)}</span><span>${app.esc(fc.label)}</span>`;
      btn.addEventListener("click", () => app.openPerson(fc.id));
      colStrip.appendChild(btn);
    });
    container.appendChild(colStrip);

    // Subtle quadrant legend bar
    const legendBar = document.createElement("div");
    legendBar.className = "branch-legend-bar";
    if (focalId === "ind00530") {
      legendBar.innerHTML = `
        <span class="legend-dot"><i style="background:#DFCEB4"></i>Shafe</span>
        <span class="legend-dot"><i style="background:#C7D6E4"></i>Philpott</span>
        <span class="legend-dot"><i style="background:#D9D0E3"></i>Brazil</span>
        <span class="legend-dot"><i style="background:#B8862D"></i>Story / Scan</span>
      `;
    } else {
      legendBar.innerHTML = `
        <span class="legend-dot"><i style="background:#DFCEB4"></i>Shafe</span>
        <span class="legend-dot"><i style="background:#C7D9C6"></i>Hayter</span>
        <span class="legend-dot"><i style="background:#C7D6E4"></i>Philpott</span>
        <span class="legend-dot"><i style="background:#E2C8CC"></i>Weeden</span>
        <span class="legend-dot"><i style="background:#B8862D"></i>Story / Scan</span>
      `;
    }
    container.appendChild(legendBar);

    // Pan & Pinch-Zoom state
    const defaultZoom = isPortraitMobile ? 1.18 : 1;
    let zoom = state.treeZoom || defaultZoom;
    let tx = state.treeTx || 0;
    let ty = state.treeTy || 0;

    function applyTransform() {
      world.setAttribute("transform", `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${zoom.toFixed(3)})`);
      state.treeZoom = zoom;
      state.treeTx = tx;
      state.treeTy = ty;
      const lbl = document.getElementById("tree-zoom-val");
      if (lbl) lbl.textContent = `${Math.round(zoom * 100)}%`;
    }
    applyTransform();

    const pz = app.attachPanZoom(wrap, {
      minZoom: 0.55,
      maxZoom: 3.8,
      getTransform: () => ({ zoom, tx, ty }),
      setTransform: (z, x, y) => { zoom = z; tx = x; ty = y; applyTransform(); },
      screenScale: () => {
        const rect = svg.getBoundingClientRect();
        return vbW / Math.max(1, rect.width);
      },
      toWorldPoint: (cx, cy) => {
        const pt = svg.createSVGPoint();
        pt.x = cx; pt.y = cy;
        const ctm = svg.getScreenCTM();
        if (!ctm) return { x: 0, y: 0 };
        const sp = pt.matrixTransform(ctm.inverse());
        return { x: sp.x, y: sp.y };
      },
    });
    const didDragFn = () => pz.wasDragged();

    wrap.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      zoom = Math.max(0.55, Math.min(3.8, zoom * factor));
      applyTransform();
    }, { passive: false });

    // Mount bottom-right contextual controls
    const br = ctx.bottomRight;
    br.innerHTML = "";

    const genSel = document.createElement("select");
    genSel.className = "select-pill";
    genSel.setAttribute("aria-label", "Generations shown");
    [
      ["all", "All generations"],
      ["4", "4 generations"],
      ["6", "6 generations"],
      ["8", "8 generations"],
    ].forEach(([val, lab]) => {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = lab;
      if (String(state.treeMaxGen) === val) opt.selected = true;
      genSel.appendChild(opt);
    });
    genSel.addEventListener("change", () => {
      state.treeMaxGen = genSel.value;
      app.render();
    });
    br.appendChild(genSel);

    const keyBtn = document.createElement("button");
    keyBtn.type = "button";
    keyBtn.className = `pill toggle-pill${state.treeKeyOnly ? " active" : ""}`;
    keyBtn.innerHTML = `<span class="dot-gold"></span><span>Key stories</span>`;
    keyBtn.addEventListener("click", () => {
      state.treeKeyOnly = !state.treeKeyOnly;
      app.render();
    });
    br.appendChild(keyBtn);

    const zPill = document.createElement("div");
    zPill.className = "zoom-pill";
    zPill.innerHTML = `<button type="button" id="tz-out" title="Zoom out">−</button><span class="zoom-val" id="tree-zoom-val" title="Reset zoom">${Math.round(zoom * 100)}%</span><button type="button" id="tz-in" title="Zoom in">+</button>`;
    br.appendChild(zPill);
    zPill.querySelector("#tz-out").addEventListener("click", () => { zoom = Math.max(0.55, zoom * 0.85); applyTransform(); });
    zPill.querySelector("#tz-in").addEventListener("click", () => { zoom = Math.min(3.6, zoom * 1.18); applyTransform(); });
    zPill.querySelector("#tree-zoom-val").addEventListener("click", () => { zoom = defaultZoom; tx = 0; ty = 0; applyTransform(); });
  }

  function renderDirectoryView(container, ctx) {
    const { data, state, app } = ctx;
    const all = Object.values(data.individuals).filter((p) => !p.isLegend);
    const filterBranch = state.dirBranch || "all";
    const filterEv = state.dirEv || "all";
    const q = (state.dirQuery || "").trim().toLowerCase();

    container.innerHTML = "";
    const scroller = document.createElement("div");
    scroller.className = "scroll-view";
    const inner = document.createElement("div");
    inner.className = "directory-inner";

    const filtered = all.filter((p) => {
      if (filterBranch !== "all" && p.branch !== filterBranch) return false;
      if (filterEv === "noted" && !p.comment && !p.docIds.length && !p.storyIds.length) return false;
      if (filterEv !== "all" && filterEv !== "noted" && p.evidence !== filterEv) return false;
      if (q) {
        const hay = `${p.name} ${p.last} ${p.birthDate} ${p.deathDate} ${p.comment}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => (a.last || a.name).localeCompare(b.last || b.name) || a.name.localeCompare(b.name));

    inner.innerHTML = `
      <div class="dir-header">
        <div>
          <h2>Family Directory</h2>
          <p>Showing ${filtered.length} of ${all.length} people in Famtree7.gno</p>
        </div>
        <div class="dir-controls">
          <input class="dir-search" id="dir-q" type="search" placeholder="Filter by name, year or note…" value="${app.esc(state.dirQuery || "")}" />
          <select class="select-pill" id="dir-branch">
            <option value="all">All branches</option>
            <option value="shafe" ${filterBranch === "shafe" ? "selected" : ""}>Shafe</option>
            <option value="hayter" ${filterBranch === "hayter" ? "selected" : ""}>Hayter &amp; Kingdon</option>
            <option value="philpott" ${filterBranch === "philpott" ? "selected" : ""}>Philpott &amp; Archer</option>
            <option value="weeden" ${filterBranch === "weeden" ? "selected" : ""}>Weeden &amp; Barclay</option>
            <option value="brazil" ${filterBranch === "brazil" ? "selected" : ""}>Brazil</option>
            <option value="extended" ${filterBranch === "extended" ? "selected" : ""}>Extended</option>
          </select>
          <select class="select-pill" id="dir-ev">
            <option value="all" ${filterEv === "all" ? "selected" : ""}>All records</option>
            <option value="noted" ${filterEv === "noted" ? "selected" : ""}>Has notes / scans</option>
            <option value="documented" ${filterEv === "documented" ? "selected" : ""}>Documented</option>
            <option value="reasoned" ${filterEv === "reasoned" ? "selected" : ""}>Reasoned conclusion</option>
            <option value="recollection" ${filterEv === "recollection" ? "selected" : ""}>Family recollection</option>
            <option value="hypothesis" ${filterEv === "hypothesis" ? "selected" : ""}>Hypothesis</option>
          </select>
        </div>
      </div>
      <div class="dir-grid" id="dir-grid"></div>
    `;
    scroller.appendChild(inner);
    container.appendChild(scroller);

    const grid = inner.querySelector("#dir-grid");
    filtered.slice(0, 240).forEach((p) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "person-card";
      const bp = p.birthPlaceId ? data.places[p.birthPlaceId]?.name : "";
      card.innerHTML = `
        <div class="pc-top">
          <strong>${app.esc(p.name)}</strong>
          ${p.docIds.length ? `<span title="${p.docIds.length} linked scan(s)" style="font-size:11px;color:var(--gold);font-weight:600;">${p.docIds.length} scan${p.docIds.length > 1 ? "s" : ""}</span>` : ""}
        </div>
        <div class="pc-dates">${app.esc(lifespan(p) || "Dates unrecorded")}${bp ? " · " + app.esc(bp) : ""}</div>
        <div class="pc-meta">
          <span class="ev-badge ev-${p.evidence}">${app.esc(app.evidenceLabel(p.evidence))}</span>
          <span class="branch-chip b-${p.branch}" style="font-size:10.5px;padding:2px 8px;">${app.esc(app.branchLabel(p.branch))}</span>
        </div>
      `;
      card.addEventListener("click", () => app.openPerson(p.id));
      grid.appendChild(card);
    });
    if (filtered.length > 240) {
      const more = document.createElement("p");
      more.style.cssText = "color:var(--ink-muted);text-align:center;margin-top:20px;";
      more.textContent = `Showing first 240 matches — narrow your search to view the remaining ${filtered.length - 240} people.`;
      inner.appendChild(more);
    }

    const qInput = inner.querySelector("#dir-q");
    qInput.addEventListener("input", () => { state.dirQuery = qInput.value; renderDirectoryView(container, ctx); inner.querySelector("#dir-q")?.focus(); });
    inner.querySelector("#dir-branch").addEventListener("change", (e) => { state.dirBranch = e.target.value; renderDirectoryView(container, ctx); });
    inner.querySelector("#dir-ev").addEventListener("change", (e) => { state.dirEv = e.target.value; renderDirectoryView(container, ctx); });
    ctx.bottomRight.innerHTML = "";
  }

  window.TreeView = {
    render(container, ctx) {
      const { state, app } = ctx;
      const mode = state.treeSubView || "fan";
      const realCount = ctx.data.meta.stats.individuals;
      ctx.topCenter.innerHTML = `
        <div class="segmented" role="tablist">
          <button class="seg-btn${mode === "fan" ? " active" : ""}" data-m="fan" type="button">Fan Chart</button>
          <button class="seg-btn${mode === "full" ? " active" : ""}" data-m="full" type="button">Full Tree</button>
          <button class="seg-btn${mode === "directory" ? " active" : ""}" data-m="directory" type="button">Directory (${realCount})</button>
        </div>
      `;
      ctx.topCenter.querySelectorAll(".seg-btn").forEach((b) => {
        b.addEventListener("click", () => {
          state.treeSubView = b.dataset.m;
          app.render();
        });
      });
      if (mode === "full" && window.FullTreeView) window.FullTreeView.render(container, ctx);
      else if (mode === "directory") renderDirectoryView(container, ctx);
      else renderFanView(container, ctx);
    },
  };
})();
