/* ============================================================================
   View 1B: Full Family Tree Diagram — Curated 2D Family Chart
   Renders all real family members using Oliver's GenoPro layout, softly
   de-overlapped and styled in the museum-archive aesthetic.
   ============================================================================ */
(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const CARD_W = 88;
  const CARD_H = 50;
  const HALF_W = CARD_W / 2;
  const HALF_H = CARD_H / 2;

  const BRANCH_ACCENT = {
    shafe: "#B9925A",
    hayter: "#638E69",
    philpott: "#5A7F9E",
    weeden: "#AD6F7A",
    brazil: "#7F679B",
    extended: "#A09A91",
  };
  const BRANCH_TINT = {
    shafe: "#F6EFE4",
    hayter: "#EDF4EC",
    philpott: "#ECF2F7",
    weeden: "#F6ECEE",
    brazil: "#F2EDF7",
    extended: "#F4F2EE",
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

  function lifespan(p) {
    if (!p) return "";
    if (p.birthYear && p.deathYear) return `${p.birthYear}–${p.deathYear}`;
    if (p.birthDate && !p.deathYear) return p.birthYear ? (p.birthDate.length <= 10 ? p.birthDate : `b. ${p.birthYear}`) : p.birthDate;
    if (p.deathYear) return `d. ${p.deathYear}`;
    return p.isDead ? "Deceased" : "";
  }

  function splitNameLines(rawName) {
    const clean = (rawName || "Unknown")
      .replace(/[“”"]/g, "’")
      .replace(/\s*\(.*?\)\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (clean.length <= 13) return [clean, ""];
    const parts = clean.split(" ");
    if (parts.length === 2) {
      return [parts[0].slice(0, 14), parts[1].slice(0, 14)];
    }
    // Keep first + surname balanced across two compact lines
    const first = parts[0];
    const last = parts[parts.length - 1];
    let l1 = first;
    let i = 1;
    while (i < parts.length - 1 && (l1 + " " + parts[i]).length <= 13) {
      l1 += " " + parts[i];
      i++;
    }
    let l2 = parts.slice(i).join(" ");
    if (l2.length > 14) {
      l2 = last.length <= 14 ? last : last.slice(0, 13) + "…";
    }
    if (l1.length > 14) l1 = l1.slice(0, 13) + "…";
    return [l1, l2];
  }

  function isDashedRelation(rel) {
    if (!rel) return false;
    return /divorce|separat|nullity|casual|affair|temporary/i.test(rel);
  }

  function computeBounds(people) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    people.forEach((p) => {
      const [x, y] = p.pos;
      if (x - HALF_W < minX) minX = x - HALF_W;
      if (x + HALF_W > maxX) maxX = x + HALF_W;
      if (y - HALF_H < minY) minY = y - HALF_H;
      if (y + HALF_H > maxY) maxY = y + HALF_H;
    });
    const padX = 240, padTop = 220, padBot = 160;
    return {
      x: minX - padX,
      y: minY - padTop,
      w: (maxX - minX) + padX * 2,
      h: (maxY - minY) + padTop + padBot,
    };
  }

  function renderFullTree(container, ctx) {
    const { data, state, app } = ctx;
    const individuals = data.individuals;
    const families = data.families;

    const realPeople = Object.values(individuals).filter((p) => !p.isLegend && Array.isArray(p.pos));
    const realFams = Object.values(families).filter((f) => !f.isLegend);
    const bounds = computeBounds(realPeople);

    container.innerHTML = "";
    const vp = document.createElement("div");
    vp.className = "ft-viewport";
    const svg = el("svg", { class: "ft-svg", width: "100%", height: "100%" }, vp);
    const defs = el("defs", {}, svg);

    // Subtle card shadow filter (lightweight)
    const filt = el("filter", { id: "ft-card-shadow", x: "-10%", y: "-10%", width: "120%", height: "130%" }, defs);
    el("feDropShadow", { dx: "0", dy: "1.5", stdDeviation: "2", "flood-color": "#1C1917", "flood-opacity": "0.08" }, filt);

    const world = el("g", { id: "ft-world" }, svg);
    const eraLayer = el("g", { id: "ft-eras" }, world);
    const linkLayer = el("g", { id: "ft-links" }, world);
    const badgeLayer = el("g", { id: "ft-union-badges" }, world);
    const cardLayer = el("g", { id: "ft-cards" }, world);

    // Horizontal era backdrop bands anchored to real generation Y levels
    const eraRefs = [
      { id: "ind00630", label: "1700s · Earliest Generations", fill: "rgba(223, 206, 180, 0.11)" },
      { id: "ind00445", label: "1800s · Suffolk, Exmoor & Victorian London", fill: "rgba(199, 217, 198, 0.09)" },
      { id: "ind00246", label: "Early 1900s · Great War Generation", fill: "rgba(199, 214, 228, 0.10)" },
      { id: "ind00001", label: "Post-War & Modern Generations", fill: "rgba(226, 200, 204, 0.08)" },
    ];
    const eraYs = eraRefs.map((e) => ({ ...e, y: individuals[e.id]?.pos?.[1] })).filter((e) => typeof e.y === "number").sort((a, b) => a.y - b.y);
    for (let i = 0; i < eraYs.length; i++) {
      const yTop = i === 0 ? bounds.y : (eraYs[i - 1].y + eraYs[i].y) / 2;
      const yBot = i === eraYs.length - 1 ? bounds.y + bounds.h : (eraYs[i].y + eraYs[i + 1].y) / 2;
      el("rect", {
        x: bounds.x, y: yTop, width: bounds.w, height: Math.max(40, yBot - yTop),
        fill: eraYs[i].fill,
      }, eraLayer);
      el("line", {
        x1: bounds.x, y1: yTop, x2: bounds.x + bounds.w, y2: yTop,
        stroke: "rgba(28, 25, 23, 0.07)", "stroke-width": "1", "stroke-dasharray": "6 8",
      }, eraLayer);
      // Repeat subtle era markers across the wide chart so one is always visible while panning
      for (let lx = bounds.x + 220; lx < bounds.x + bounds.w - 300; lx += 4200) {
        el("text", {
          x: lx, y: yTop + 34,
          class: "ft-era-label",
        }, eraLayer).textContent = eraYs[i].label;
      }
    }

    // Floating Branch Section Banners anchored to real landmarks
    const banners = [
      { id: "ind00246", dy: -165, title: "Shafe · Suffolk & Southwark", color: BRANCH_ACCENT.shafe },
      { id: "ind00223", dy: -155, title: "Hayter & Kingdon · Exmoor & London", color: BRANCH_ACCENT.hayter },
      { id: "ind00544", dy: -155, title: "Philpott & Archer · Kent & Wiltshire", color: BRANCH_ACCENT.philpott },
      { id: "ind00548", dy: -155, title: "Weeden & Barclay · South London", color: BRANCH_ACCENT.weeden },
      { id: "ind00016", dy: -180, title: "Brazilian Lines · Belo Horizonte, Rio & Salvador", color: BRANCH_ACCENT.brazil },
    ];
    banners.forEach((b) => {
      const p = individuals[b.id];
      if (!p || p.isLegend) return;
      el("text", {
        x: p.pos[0],
        y: p.pos[1] + b.dy,
        "text-anchor": "middle",
        class: "ft-branch-banner",
        fill: b.color,
      }, eraLayer).textContent = b.title.toUpperCase();
    });

    // Draw orthogonal family connectors (parents -> union bar -> children)
    realFams.forEach((fam) => {
      const ps = fam.parents.map((id) => individuals[id]).filter((p) => p && !p.isLegend);
      const cs = fam.children.map((id) => individuals[id]).filter((p) => p && !p.isLegend);
      if (!ps.length && !cs.length) return;

      const dashedRel = isDashedRelation(fam.relation);
      const anyHypParent = ps.some((p) => p.evidence === "hypothesis");
      const linkColor = anyHypParent ? "#9E5C67" : (dashedRel ? "#9B8D81" : "#9E968B");
      const dashAttr = anyHypParent ? "4 4" : (dashedRel ? "5 3" : null);

      let joinX = 0;
      let joinY = 0;

      if (ps.length >= 2) {
        const sortedP = [...ps].sort((a, b) => a.pos[0] - b.pos[0]);
        const leftP = sortedP[0];
        const rightP = sortedP[sortedP.length - 1];
        const minParentBot = Math.max(...sortedP.map((p) => p.pos[1] + HALF_H));
        // Union bar runs cleanly underneath parents (or GenoPro's topY if clear)
        let uY = fam.layout?.topY;
        if (typeof uY !== "number" || uY < minParentBot + 10 || uY > minParentBot + 95) {
          uY = minParentBot + 24;
        }
        // Check if parents are on the same horizontal band
        const sameRow = Math.abs(leftP.pos[1] - rightP.pos[1]) < 40;
        if (sameRow && cs.length === 0 && Math.abs(rightP.pos[0] - leftP.pos[0]) < 210) {
          // Compact direct side-by-side bridge for childless couples
          const yMid = (leftP.pos[1] + rightP.pos[1]) / 2;
          el("line", {
            x1: leftP.pos[0] + HALF_W, y1: yMid,
            x2: rightP.pos[0] - HALF_W, y2: yMid,
            stroke: linkColor, "stroke-width": "1.6",
            "stroke-dasharray": dashAttr,
          }, linkLayer);
          joinX = (leftP.pos[0] + rightP.pos[0]) / 2;
          joinY = yMid;
        } else {
          // Clean orthogonal drop under each parent joined by horizontal union bar
          sortedP.forEach((p) => {
            el("line", {
              x1: p.pos[0], y1: p.pos[1] + HALF_H,
              x2: p.pos[0], y2: uY,
              stroke: linkColor, "stroke-width": "1.5",
              "stroke-dasharray": dashAttr,
            }, linkLayer);
          });
          el("line", {
            x1: leftP.pos[0], y1: uY,
            x2: rightP.pos[0], y2: uY,
            stroke: linkColor, "stroke-width": "1.7",
            "stroke-dasharray": dashAttr,
          }, linkLayer);
          joinX = (leftP.pos[0] + rightP.pos[0]) / 2;
          joinY = uY;
        }
        // Marriage year pill on union bar
        if (fam.year) {
          const lbl = `${dashedRel ? "÷" : "m."} ${fam.year}`;
          const bg = el("g", { transform: `translate(${joinX.toFixed(1)}, ${joinY.toFixed(1)})` }, badgeLayer);
          el("rect", {
            x: "-22", y: "-8.5", width: "44", height: "17", rx: "8.5",
            fill: "#FAF8F4", stroke: linkColor, "stroke-width": "1",
          }, bg);
          el("text", {
            x: "0", y: "0.5",
            "text-anchor": "middle", "dominant-baseline": "central",
            "font-size": "8.5", "font-weight": "600",
            fill: "#57534E",
          }, bg).textContent = lbl;
        }
      } else if (ps.length === 1) {
        joinX = ps[0].pos[0];
        joinY = ps[0].pos[1] + HALF_H;
      }

      if (cs.length > 0 && ps.length > 0) {
        const minChildTop = Math.min(...cs.map((c) => c.pos[1] - HALF_H));
        let sibY = fam.layout?.botY;
        if (typeof sibY !== "number" || sibY <= joinY + 12 || sibY >= minChildTop - 10) {
          sibY = (joinY + minChildTop) / 2;
        }
        // If joinY is close to or below minChildTop (rare inverted edge), use clean midpoint
        if (minChildTop <= joinY + 14) {
          sibY = joinY + 18;
        }
        // Vertical stem from union midpoint to sibling bar
        el("line", {
          x1: joinX, y1: joinY,
          x2: joinX, y2: sibY,
          stroke: linkColor, "stroke-width": "1.5",
          "stroke-dasharray": anyHypParent ? "4 4" : null,
        }, linkLayer);

        // Horizontal sibling bar spanning all children and union drop point
        const cXs = cs.map((c) => c.pos[0]);
        const minX = Math.min(joinX, ...cXs);
        const maxX = Math.max(joinX, ...cXs);
        if (maxX - minX > 1) {
          el("line", {
            x1: minX, y1: sibY,
            x2: maxX, y2: sibY,
            stroke: linkColor, "stroke-width": "1.5",
            "stroke-dasharray": anyHypParent ? "4 4" : null,
          }, linkLayer);
        }

        // Individual drops into top edge of each child card
        cs.forEach((c) => {
          const lt = fam.childLinkTypes?.[c.id] || "Biological";
          const isSpecial = lt === "Adopted" || lt === "Foster" || anyHypParent;
          el("line", {
            x1: c.pos[0], y1: sibY,
            x2: c.pos[0], y2: c.pos[1] - HALF_H,
            stroke: linkColor, "stroke-width": "1.45",
            "stroke-dasharray": isSpecial ? "3 3" : null,
          }, linkLayer);
        });
      }
    });

    // Draw Person Cards
    const focusId = state.fullTreeFocusId || state.selectedPersonId || null;
    realPeople.forEach((p) => {
      const [cx, cy] = p.pos;
      const isHyp = p.evidence === "hypothesis";
      const hasStory = (p.storyIds?.length > 0) || (p.docIds?.length > 0);
      const isDimmed = state.treeKeyOnly && !hasStory;
      const isFocused = focusId === p.id;
      const accent = BRANCH_ACCENT[p.branch] || BRANCH_ACCENT.extended;
      const tint = isHyp ? "#F8ECEE" : (isFocused ? "#FFFBF2" : "#FFFFFF");

      const g = el("g", {
        class: `ft-card${isDimmed ? " dimmed" : ""}${isFocused ? " selected" : ""}`,
        transform: `translate(${(cx - HALF_W).toFixed(1)}, ${(cy - HALF_H).toFixed(1)})`,
        "data-id": p.id,
      }, cardLayer);

      // Gold outer focus ring when located / selected
      if (isFocused) {
        el("rect", {
          x: "-4", y: "-4", width: CARD_W + 8, height: CARD_H + 8, rx: "12",
          fill: "none", stroke: "#B8862D", "stroke-width": "2.6", opacity: "0.95",
        }, g);
      }

      // Card base
      el("rect", {
        class: "ft-card-bg",
        x: "0", y: "0", width: CARD_W, height: CARD_H, rx: "9",
        fill: tint,
        stroke: isHyp ? "#9E5C67" : (state.treeKeyOnly && hasStory ? "#B8862D" : "rgba(28, 25, 23, 0.16)"),
        "stroke-width": isHyp ? "1.3" : (state.treeKeyOnly && hasStory ? "1.8" : "1"),
        "stroke-dasharray": isHyp ? "4 2.5" : null,
        filter: "url(#ft-card-shadow)",
      }, g);

      // Crisp branch color strip at top of card
      el("rect", {
        x: "1", y: "1", width: CARD_W - 2, height: "5", rx: "2.5",
        fill: isHyp ? "#C98D96" : accent,
      }, g);

      // Gold indicator dot for story/scan-rich individuals
      if (hasStory) {
        el("circle", {
          cx: CARD_W - 8, cy: 11, r: "3.2",
          fill: "#B8862D", stroke: "#FFFFFF", "stroke-width": "1",
        }, g);
      }

      // Two-line editorial serif name
      const [line1, line2] = splitNameLines(p.name);
      const t1 = el("text", {
        x: HALF_W, y: line2 ? 19.5 : 23,
        "text-anchor": "middle", "dominant-baseline": "central",
        "font-family": "var(--serif)", "font-size": "9.6", "font-weight": "600",
        fill: "#1C1917",
      }, g);
      t1.textContent = line1;

      if (line2) {
        const t2 = el("text", {
          x: HALF_W, y: 29.5,
          "text-anchor": "middle", "dominant-baseline": "central",
          "font-family": "var(--serif)", "font-size": "9.2", "font-weight": "600",
          fill: "#1C1917",
        }, g);
        t2.textContent = line2;
      }

      // Lifespan / dates line
      const lf = lifespan(p);
      if (lf) {
        const td = el("text", {
          x: HALF_W, y: 41.5,
          "text-anchor": "middle", "dominant-baseline": "central",
          "font-size": "7.8", "font-weight": "500",
          fill: "#6F6860",
        }, g);
        td.textContent = lf;
      }

      g.addEventListener("mouseenter", (e) => {
        const bp = p.birthPlaceId ? data.places[p.birthPlaceId]?.name : "";
        const ev = app.evidenceLabel(p.evidence);
        app.showTooltip(
          e,
          p.name,
          `${lf || "Dates unrecorded"}${bp ? " · " + bp : ""}\n${ev}${p.docIds.length ? ` · ${p.docIds.length} scan(s)` : ""}`
        );
      });
      g.addEventListener("mousemove", (e) => app.moveTooltip(e));
      g.addEventListener("mouseleave", () => app.hideTooltip());
      g.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!pz.wasDragged()) {
          state.fullTreeFocusId = p.id;
          app.openPerson(p.id);
          // Refresh highlight ring cleanly without losing pan/zoom
          cardLayer.querySelectorAll(".ft-card.selected").forEach((n) => n.classList.remove("selected"));
          g.classList.add("selected");
        }
      });
    });

    container.appendChild(vp);

    // Minimap (desktop/tablet > 900px)
    const mmWrap = document.createElement("div");
    mmWrap.className = "ft-minimap";
    mmWrap.title = "Click or drag to jump anywhere on the family tree";
    const mmW = 200, mmH = 74;
    const mmSvg = el("svg", { width: mmW, height: mmH, viewBox: `${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`, preserveAspectRatio: "xMidYMid meet" }, mmWrap);
    el("rect", { x: bounds.x, y: bounds.y, width: bounds.w, height: bounds.h, fill: "#F5F2EB" }, mmSvg);
    realPeople.forEach((p) => {
      el("circle", {
        cx: p.pos[0], cy: p.pos[1], r: p.id === focusId ? "160" : "95",
        fill: p.id === focusId ? "#B8862D" : (BRANCH_ACCENT[p.branch] || "#A09A91"),
        opacity: p.id === focusId ? "1" : "0.78",
      }, mmSvg);
    });
    const mmViewRect = el("rect", {
      fill: "rgba(184, 134, 45, 0.14)",
      stroke: "#B8862D",
      "stroke-width": Math.max(28, bounds.w * 0.0045),
      rx: "40",
    }, mmSvg);
    container.appendChild(mmWrap);

    // Pan & Zoom state
    let zoom = state.ftZoom || 0.9;
    let tx = state.ftTx || 0;
    let ty = state.ftTy || 0;

    function viewSize() {
      const r = svg.getBoundingClientRect();
      return { w: Math.max(1, r.width || window.innerWidth), h: Math.max(1, r.height || window.innerHeight) };
    }

    function updateMinimapRect() {
      const { w, h } = viewSize();
      const vx = -tx / zoom;
      const vy = -ty / zoom;
      const vw = w / zoom;
      const vh = h / zoom;
      mmViewRect.setAttribute("x", vx.toFixed(1));
      mmViewRect.setAttribute("y", vy.toFixed(1));
      mmViewRect.setAttribute("width", Math.max(60, vw).toFixed(1));
      mmViewRect.setAttribute("height", Math.max(40, vh).toFixed(1));
    }

    function apply() {
      world.setAttribute("transform", `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${zoom.toFixed(4)})`);
      state.ftZoom = zoom;
      state.ftTx = tx;
      state.ftTy = ty;
      const lbl = document.getElementById("ft-zoom-val");
      if (lbl) lbl.textContent = `${Math.round(zoom * 100)}%`;
      updateMinimapRect();
    }

    function centerOn(wx, wy, targetZoom) {
      const { w, h } = viewSize();
      zoom = targetZoom;
      tx = w / 2 - wx * zoom;
      ty = h / 2 - wy * zoom;
      apply();
    }

    function fitAll() {
      const { w, h } = viewSize();
      const pad = 36;
      const z = Math.min((w - pad * 2) / bounds.w, (h - pad * 2) / bounds.h);
      zoom = Math.max(0.03, Math.min(1.5, z));
      tx = w / 2 - (bounds.x + bounds.w / 2) * zoom;
      ty = h / 2 - (bounds.y + bounds.h / 2) * zoom;
      apply();
    }

    // Initial framing: either located person OR Oliver & Renata centered at crisp readable zoom
    requestAnimationFrame(() => {
      if (state.fullTreePendingFocus && individuals[state.fullTreePendingFocus] && !individuals[state.fullTreePendingFocus].isLegend) {
        const target = individuals[state.fullTreePendingFocus];
        state.fullTreeFocusId = target.id;
        state.fullTreePendingFocus = null;
        centerOn(target.pos[0], target.pos[1], window.innerWidth < 700 ? 0.95 : 1.15);
      } else if (typeof state.ftZoom === "number" && state.ftInitialized) {
        apply();
      } else {
        state.ftInitialized = true;
        const anchor = individuals["ind00004"] || realPeople[0];
        centerOn(anchor.pos[0] + 180, anchor.pos[1] - 40, window.innerWidth < 700 ? 0.72 : 0.92);
      }
    });

    // Shared multi-touch pan & pinch-to-zoom
    const pz = app.attachPanZoom(vp, {
      minZoom: 0.035,
      maxZoom: 2.3,
      getTransform: () => ({ zoom, tx, ty }),
      setTransform: (z, x, y) => { zoom = z; tx = x; ty = y; apply(); },
      toWorldPoint: (cx, cy) => {
        const rect = vp.getBoundingClientRect();
        return { x: cx - rect.left, y: cy - rect.top };
      },
    });

    vp.addEventListener("wheel", (e) => {
      e.preventDefault();
      const rect = vp.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.16 : 0.86;
      const next = Math.max(0.035, Math.min(2.3, zoom * factor));
      tx = mx - ((mx - tx) * next) / zoom;
      ty = my - ((my - ty) * next) / zoom;
      zoom = next;
      apply();
    }, { passive: false });

    // Minimap click/drag navigation
    let mmDrag = false;
    function jumpFromMinimap(e) {
      const pt = mmSvg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const ctm = mmSvg.getScreenCTM();
      if (!ctm) return;
      const sp = pt.matrixTransform(ctm.inverse());
      centerOn(sp.x, sp.y, Math.max(zoom, 0.25));
    }
    mmSvg.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      mmDrag = true;
      mmSvg.setPointerCapture?.(e.pointerId);
      jumpFromMinimap(e);
    });
    mmSvg.addEventListener("pointermove", (e) => { if (mmDrag) jumpFromMinimap(e); });
    mmSvg.addEventListener("pointerup", () => { mmDrag = false; });
    mmSvg.addEventListener("pointercancel", () => { mmDrag = false; });

    // Branch Quick-Jump Strip
    const qj = document.createElement("div");
    qj.className = "ft-quick-jump";
    const jumps = [
      ["Oliver & Renata", "ind00004", 0.92, 180, -40],
      ["Shafe & Suffolk", "ind00445", 0.72, 0, 20],
      ["Hetty & Harry", "ind00251", 0.85, -180, 0],
      ["Hayter & Kingdon", "I7", 0.72, 320, 120],
      ["Philpott & Archer", "ind00512", 0.85, 0, -40],
      ["Weeden & Barclay", "ind00548", 0.85, 0, -40],
      ["Brazil", "ind00016", 0.42, 0, 40],
      ["Fit All", null, null, 0, 0],
    ];
    jumps.forEach(([label, pid, tz, dx, dy]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "collateral-chip";
      b.textContent = label;
      b.addEventListener("click", () => {
        if (!pid) fitAll();
        else if (individuals[pid]) {
          const z = window.innerWidth < 700 ? Math.max(0.28, tz * 0.82) : tz;
          centerOn(individuals[pid].pos[0] + dx, individuals[pid].pos[1] + dy, z);
        }
      });
      qj.appendChild(b);
    });
    container.appendChild(qj);

    // Bottom-right controls (Key stories toggle + zoom pill)
    const br = ctx.bottomRight;
    br.innerHTML = "";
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
    zPill.innerHTML = `<button type="button" id="ftz-out" title="Zoom out">−</button><span class="zoom-val" id="ft-zoom-val" title="Fit entire tree">${Math.round(zoom * 100)}%</span><button type="button" id="ftz-in" title="Zoom in">+</button>`;
    br.appendChild(zPill);
    zPill.querySelector("#ftz-out").addEventListener("click", () => {
      const { w, h } = viewSize();
      const next = Math.max(0.035, zoom * 0.72);
      tx = w / 2 - ((w / 2 - tx) * next) / zoom;
      ty = h / 2 - ((h / 2 - ty) * next) / zoom;
      zoom = next;
      apply();
    });
    zPill.querySelector("#ftz-in").addEventListener("click", () => {
      const { w, h } = viewSize();
      const next = Math.min(2.3, zoom * 1.38);
      tx = w / 2 - ((w / 2 - tx) * next) / zoom;
      ty = h / 2 - ((h / 2 - ty) * next) / zoom;
      zoom = next;
      apply();
    });
    zPill.querySelector("#ft-zoom-val").addEventListener("click", fitAll);
  }

  window.FullTreeView = { render: renderFullTree };
})();
