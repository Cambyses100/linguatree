/* ============================================================================
   View 4: Offline Interactive Vector Map (Britain & London / World & Migration)
   Zero network tiles required — works 100% offline via file://
   ============================================================================ */
(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Simplified, clean recognizable geographic polygons in [lon, lat]
  const GEO_UK = [
    // Great Britain outline
    [[-5.7,50.0],[-5.0,50.1],[-4.2,50.3],[-3.5,50.4],[-2.6,50.6],[-1.9,50.7],[-1.2,50.8],[-0.1,50.8],[1.4,51.1],[1.45,51.4],[0.9,51.45],[0.4,51.5],[1.1,51.85],[1.75,52.45],[1.7,52.9],[0.5,52.9],[0.1,52.8],[0.1,53.2],[-0.1,53.6],[-0.5,54.2],[-1.1,54.6],[-1.4,55.0],[-1.8,55.7],[-2.5,56.0],[-2.1,56.7],[-1.8,57.5],[-3.0,57.7],[-3.1,58.6],[-4.2,58.6],[-5.2,58.3],[-5.7,57.5],[-5.5,56.7],[-5.7,55.4],[-4.9,54.9],[-3.8,54.8],[-3.3,54.1],[-3.1,53.4],[-4.6,53.3],[-4.8,52.8],[-4.1,52.2],[-5.2,51.8],[-4.2,51.6],[-3.2,51.4],[-4.1,51.1],[-5.1,50.6],[-5.7,50.0]],
  ];
  const GEO_IRELAND = [
    [[-10.1,51.8],[-9.5,51.5],[-7.5,52.1],[-6.1,52.3],[-6.0,53.3],[-5.5,54.5],[-6.2,55.2],[-7.6,55.3],[-8.8,54.9],[-9.9,53.9],[-9.9,52.8],[-10.1,51.8]],
  ];
  const GEO_CONTINENT = [
    [[-4.7,48.3],[-1.5,48.6],[-1.2,49.7],[1.6,50.9],[2.5,51.1],[3.4,51.5],[4.5,52.5],[6.0,53.4],[7.6,53.5],[8.5,54.2],[8.0,52.0],[7.0,49.5],[6.5,48.0],[4.0,48.0],[0.0,48.0],[-4.7,48.3]],
  ];

  // Simplified world polygons for Atlantic/Migration view
  const GEO_WORLD = [
    // North America (simplified east & central)
    [[-125,49],[-110,49],[-95,49],[-83,46],[-75,45],[-65,45],[-70,41],[-76,35],[-81,25],[-85,29],[-97,26],[-96,19],[-88,21],[-84,10],[-79,9],[-85,12],[-95,16],[-105,20],[-115,31],[-123,38],[-125,49]],
    // South America (Brazil clear!)
    [[-79,9],[-72,11],[-62,10],[-50,0],[-35,-6],[-38,-13],[-41,-22],[-48,-26],[-53,-34],[-65,-42],[-68,-54],[-73,-50],[-71,-30],[-72,-18],[-81,-5],[-79,9]],
    // UK & Europe
    [[-10,36],[-9,43],[-2,44],[2,51],[10,55],[15,59],[28,60],[30,46],[24,38],[16,38],[10,44],[4,43],[0,39],[-5,36],[-10,36]],
    [[-6,50],[2,51],[2,53],[-2,58],[-6,57],[-6,50]],
    // Africa
    [[-17,15],[-12,28],[-6,36],[11,37],[32,31],[43,12],[51,12],[41,-5],[35,-24],[20,-35],[12,-17],[9,4],[0,5],[-10,6],[-17,15]],
  ];

  function el(tag, attrs, parent) {
    const n = document.createElementNS(SVG_NS, tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  }

  function polyToPath(ring, proj) {
    return ring.map((pt, i) => {
      const [x, y] = proj(pt[0], pt[1]);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(" ") + " Z";
  }

  function buildPlaceIndex(data) {
    const counts = {};
    const ensure = (pid) => { if (!counts[pid]) counts[pid] = { people: new Set(), events: [] }; };
    Object.values(data.individuals).forEach((p) => {
      if (p.birthPlaceId) { ensure(p.birthPlaceId); counts[p.birthPlaceId].people.add(p.id); counts[p.birthPlaceId].events.push({ kind: "Birth", year: p.birthYear, label: p.birthDate, personId: p.id }); }
      if (p.deathPlaceId) { ensure(p.deathPlaceId); counts[p.deathPlaceId].people.add(p.id); counts[p.deathPlaceId].events.push({ kind: "Death", year: p.deathYear, label: p.deathDate, personId: p.id }); }
      (p.residencePlaceIds || []).forEach((pid) => { ensure(pid); counts[pid].people.add(p.id); });
    });
    Object.values(data.families).forEach((f) => {
      if (f.placeId) {
        ensure(f.placeId);
        f.parents.forEach((pid) => {
          counts[f.placeId].people.add(pid);
          counts[f.placeId].events.push({ kind: "Marriage", year: f.year, label: f.date, personId: pid });
        });
      }
    });
    Object.values(data.places).forEach((pl) => {
      if (pl.isStoryPin) {
        ensure(pl.id);
        (pl.storyPersonIds || []).forEach((pid) => { if (data.individuals[pid]) counts[pl.id].people.add(pid); });
      }
    });
    data.documents.forEach((d) => {
      if (d.placeId) { ensure(d.placeId); d.personIds.forEach((pid) => counts[d.placeId].people.add(pid)); }
    });
    return counts;
  }

  function clusterPoints(items, threshPx) {
    const used = new Set();
    const clusters = [];
    for (let i = 0; i < items.length; i++) {
      if (used.has(i)) continue;
      used.add(i);
      const group = [items[i]];
      for (let j = i + 1; j < items.length; j++) {
        if (used.has(j)) continue;
        if (Math.hypot(items[i].sx - items[j].sx, items[i].sy - items[j].sy) < threshPx) {
          used.add(j);
          group.push(items[j]);
        }
      }
      const cx = group.reduce((s, g) => s + g.sx, 0) / group.length;
      const cy = group.reduce((s, g) => s + g.sy, 0) / group.length;
      const totalPeople = new Set();
      group.forEach((g) => g.peopleIds.forEach((pid) => totalPeople.add(pid)));
      clusters.push({ sx: cx, sy: cy, items: group, count: group.length, peopleCount: totalPeople.size });
    }
    return clusters;
  }

  window.PlacesView = {
    render(container, ctx) {
      const { data, state, app } = ctx;
      const mode = state.mapMode || "uk";
      const placeIndex = buildPlaceIndex(data);

      ctx.topCenter.innerHTML = `
        <div class="segmented" role="tablist">
          <button class="seg-btn${mode === "uk" ? " active" : ""}" data-m="uk" type="button">Britain &amp; London</button>
          <button class="seg-btn${mode === "world" ? " active" : ""}" data-m="world" type="button">World &amp; Migration</button>
        </div>
      `;
      ctx.topCenter.querySelectorAll(".seg-btn").forEach((b) => {
        b.addEventListener("click", () => {
          state.mapMode = b.dataset.m;
          state.mapZoom = 1; state.mapTx = 0; state.mapTy = 0;
          app.render();
        });
      });

      container.innerHTML = "";
      const vp = document.createElement("div");
      vp.className = "map-viewport";
      const svg = el("svg", { class: "map-svg", viewBox: "0 0 1200 760", preserveAspectRatio: "xMidYMid meet" }, vp);
      const world = el("g", { id: "map-world" }, svg);
      const markerLayer = el("g", { id: "map-markers" }, svg);
      container.appendChild(vp);

      // Projection functions
      const proj = mode === "uk"
        ? (lon, lat) => [((lon + 6.4) / 9.2) * 760 + 220, ((56.4 - lat) / 6.9) * 650 + 50]
        : (lon, lat) => [((lon + 100) / 155) * 1060 + 70, ((64 - lat) / 104) * 650 + 55];

      // Draw coastlines
      if (mode === "uk") {
        GEO_CONTINENT.forEach((r) => el("path", { class: "map-land-accent", d: polyToPath(r, proj) }, world));
        GEO_IRELAND.forEach((r) => el("path", { class: "map-land-accent", d: polyToPath(r, proj) }, world));
        GEO_UK.forEach((r) => el("path", { class: "map-land", d: polyToPath(r, proj) }, world));

        // River Thames hint
        const thames = [[-1.3,51.6],[-0.8,51.55],[-0.35,51.45],[-0.12,51.50],[0.15,51.50],[0.6,51.48],[0.9,51.47]];
        el("path", {
          d: thames.map((pt, i) => { const [x, y] = proj(pt[0], pt[1]); return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`; }).join(" "),
          fill: "none", stroke: "#B5CDD4", "stroke-width": "2.2", "stroke-linecap": "round",
        }, world);

        // Migration arcs (Suffolk→London, Exmoor/Somerset→London, Kent→London)
        const arcs = [
          [[0.9225,52.2735],[-0.0956,51.5036]],
          [[-3.6214,51.2244],[-0.1743,51.4382]],
          [[1.1277,51.3728],[-0.1180,51.4989]],
        ];
        arcs.forEach(([[x0,y0],[x1,y1]]) => {
          const [px0, py0] = proj(x0, y0);
          const [px1, py1] = proj(x1, y1);
          const cx = (px0 + px1) / 2;
          const cy = (py0 + py1) / 2 - 22;
          el("path", { class: "map-route-arc", d: `M ${px0} ${py0} Q ${cx} ${cy} ${px1} ${py1}` }, world);
        });

        // Subtle labels
        [
          ["North Sea", 1.8, 53.7, "map-water-label"],
          ["English Channel", -0.8, 50.15, "map-water-label"],
          ["Suffolk", 0.95, 52.38, "map-region-label"],
          ["Somerset", -3.2, 51.08, "map-region-label"],
          ["Kent", 0.9, 51.18, "map-region-label"],
          ["London", -0.15, 51.63, "map-region-label"],
          ["Scotland", -3.8, 56.05, "map-region-label"],
          ["Wales", -3.7, 52.35, "map-region-label"],
        ].forEach(([txt, lon, lat, cls]) => {
          const [x, y] = proj(lon, lat);
          el("text", { class: cls, x, y, "text-anchor": "middle" }, world).textContent = txt;
        });
      } else {
        GEO_WORLD.forEach((r) => el("path", { class: "map-land", d: polyToPath(r, proj) }, world));
        // Atlantic migration arc: London -> Belo Horizonte / Rio
        [
          [[-0.12, 51.5], [-43.93, -19.91]],
          [[-0.12, 51.5], [-0.18, 5.60]],
          [[-0.12, 51.5], [-83.04, 42.33]],
          [[-0.12, 51.5], [4.35, 50.85]],
        ].forEach(([[x0,y0],[x1,y1]]) => {
          const [px0, py0] = proj(x0, y0);
          const [px1, py1] = proj(x1, y1);
          const mx = (px0 + px1) / 2 - 20;
          const my = (py0 + py1) / 2 - 35;
          el("path", { class: "map-route-arc", d: `M ${px0} ${py0} Q ${mx} ${my} ${px1} ${py1}` }, world);
        });
        [
          ["Atlantic Ocean", -35, 22, "map-water-label"],
          ["Brazil", -48, -14, "map-region-label"],
          ["Britain", -2, 55, "map-region-label"],
          ["Europe", 14, 49, "map-region-label"],
          ["West Africa", -2, 11, "map-region-label"],
          ["North America", -86, 40, "map-region-label"],
        ].forEach(([txt, lon, lat, cls]) => {
          const [x, y] = proj(lon, lat);
          el("text", { class: cls, x, y, "text-anchor": "middle" }, world).textContent = txt;
        });
      }

      // Eligible places for this map
      const activePlaces = Object.values(data.places).filter((pl) => {
        if (mode === "uk") return pl.lon >= -6.5 && pl.lon <= 2.6 && pl.lat >= 49.5 && pl.lat <= 56.5;
        return pl.lon >= -100 && pl.lon <= 55 && pl.lat >= -40 && pl.lat <= 65;
      });

      let zoom = state.mapZoom || 1;
      let tx = state.mapTx || 0;
      let ty = state.mapTy || 0;

      function renderMarkers() {
        markerLayer.innerHTML = "";
        const screenPts = activePlaces.map((pl) => {
          const [bx, by] = proj(pl.lon, pl.lat);
          const meta = placeIndex[pl.id] || { people: new Set(), events: [] };
          return {
            pl,
            sx: bx * zoom + tx,
            sy: by * zoom + ty,
            peopleIds: Array.from(meta.people),
            isStory: pl.isStoryPin,
          };
        });

        const thresh = zoom > 8 ? 14 : zoom > 3.5 ? 24 : 38;
        const clusters = clusterPoints(screenPts, thresh);

        clusters.forEach((cl) => {
          if (cl.count > 1) {
            const g = el("g", { class: "map-cluster" }, markerLayer);
            const r = Math.min(24, 13 + Math.sqrt(cl.count) * 2.5);
            el("circle", {
              class: "cluster-bg",
              cx: cl.sx.toFixed(1), cy: cl.sy.toFixed(1), r: r.toFixed(1),
              fill: "#1C1917", stroke: "#FAF8F4", "stroke-width": "2",
            }, g);
            const t = el("text", {
              x: cl.sx.toFixed(1), y: cl.sy.toFixed(1),
              fill: "#FAF8F4", "font-size": "11.5", "font-weight": "600",
              "text-anchor": "middle", "dominant-baseline": "central",
            }, g);
            t.textContent = String(cl.count);

            g.addEventListener("mouseenter", (e) => {
              const sample = cl.items.slice(0, 3).map((x) => x.pl.name).join(", ");
              app.showTooltip(e, `${cl.count} locations · ${cl.peopleCount} people`, `${sample}${cl.count > 3 ? "…" : ""}\nClick to zoom in`);
            });
            g.addEventListener("mousemove", (e) => app.moveTooltip(e));
            g.addEventListener("mouseleave", () => app.hideTooltip());
            g.addEventListener("click", (e) => {
              e.stopPropagation();
              if (pz.wasDragged()) return;
              const nextZ = Math.min(28, zoom * 2.6);
              tx = cl.sx - ((cl.sx - tx) * nextZ) / zoom;
              ty = cl.sy - ((cl.sy - ty) * nextZ) / zoom;
              zoom = nextZ;
              apply();
            });
          } else {
            const it = cl.items[0];
            const g = el("g", { class: "map-pin" }, markerLayer);
            el("circle", {
              class: "pin-dot",
              cx: cl.sx.toFixed(1), cy: cl.sy.toFixed(1),
              r: it.isStory ? "6.2" : "5.5",
              fill: it.isStory ? "#B8862D" : "#456888",
              stroke: "#FAF8F4", "stroke-width": "1.8",
            }, g);
            if (zoom >= 2.2 || mode === "world" || it.pl.id === "place00111" || it.pl.id === "place00116" || it.pl.id === "place00089") {
              const short = it.pl.name.split(",")[0].slice(0, 22);
              const lb = el("text", {
                x: (cl.sx + 9).toFixed(1), y: (cl.sy + 3.5).toFixed(1),
                fill: "#1C1917", "font-size": "10.5", "font-weight": "600",
                "paint-order": "stroke", stroke: "#FAF8F4", "stroke-width": "3",
              }, g);
              lb.textContent = short;
            }
            g.addEventListener("mouseenter", (e) => {
              app.showTooltip(e, it.pl.name, `${it.peopleIds.length} linked person(s)${it.pl.note ? "\n" + it.pl.note : ""}`);
            });
            g.addEventListener("mousemove", (e) => app.moveTooltip(e));
            g.addEventListener("mouseleave", () => app.hideTooltip());
            g.addEventListener("click", (e) => {
              e.stopPropagation();
              if (!pz.wasDragged()) app.openPlace(it.pl.id, placeIndex[it.pl.id]);
            });
          }
        });
      }

      function apply() {
        world.setAttribute("transform", `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${zoom.toFixed(3)})`);
        state.mapZoom = zoom; state.mapTx = tx; state.mapTy = ty;
        const lbl = document.getElementById("map-zoom-val");
        if (lbl) lbl.textContent = `${Math.round(zoom * 100)}%`;
        renderMarkers();
      }
      apply();

      function focusLonLat(lon, lat, targetZoom) {
        const [bx, by] = proj(lon, lat);
        zoom = targetZoom;
        tx = 600 - bx * zoom;
        ty = 380 - by * zoom;
        apply();
      }

      const pz = app.attachPanZoom(vp, {
        minZoom: 0.75,
        maxZoom: 28,
        getTransform: () => ({ zoom, tx, ty }),
        setTransform: (z, x, y) => { zoom = z; tx = x; ty = y; apply(); },
        screenScale: () => {
          const rect = svg.getBoundingClientRect();
          return 1200 / Math.max(1, rect.width);
        },
        toWorldPoint: (cx, cy) => {
          const pt = svg.createSVGPoint();
          pt.x = cx; pt.y = cy;
          const ctm = svg.getScreenCTM();
          if (!ctm) return { x: 600, y: 380 };
          const sp = pt.matrixTransform(ctm.inverse());
          return { x: sp.x, y: sp.y };
        },
      });
      vp.addEventListener("wheel", (e) => {
        e.preventDefault();
        const rect = svg.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 1200;
        const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 760;
        const factor = e.deltaY < 0 ? 1.25 : 0.8;
        const next = Math.max(0.75, Math.min(28, zoom * factor));
        tx = mx - ((mx - tx) * next) / zoom;
        ty = my - ((my - ty) * next) / zoom;
        zoom = next;
        apply();
      }, { passive: false });

      // Quick-jump pills for favourite regions
      const qj = document.createElement("div");
      qj.className = "map-quick-jump";
      const jumps = mode === "uk"
        ? [
            ["All UK", null, null, 1],
            ["South London", -0.105, 51.475, 16],
            ["Suffolk Villages", 0.88, 52.24, 6.5],
            ["Exmoor & Somerset", -3.28, 51.12, 4.5],
            ["Herne Bay & Kent", 1.12, 51.28, 5.5],
          ]
        : [
            ["All World", null, null, 1],
            ["Britain", -0.5, 52.0, 2.8],
            ["Brazil", -42.5, -18.5, 2.6],
          ];
      jumps.forEach(([lab, lon, lat, z]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "collateral-chip";
        b.textContent = lab;
        b.addEventListener("click", () => {
          if (lon === null) { zoom = 1; tx = 0; ty = 0; apply(); }
          else focusLonLat(lon, lat, z);
        });
        qj.appendChild(b);
      });
      container.appendChild(qj);

      const br = ctx.bottomRight;
      br.innerHTML = "";
      const zPill = document.createElement("div");
      zPill.className = "zoom-pill";
      zPill.innerHTML = `<button type="button" id="mz-out">−</button><span class="zoom-val" id="map-zoom-val">${Math.round(zoom * 100)}%</span><button type="button" id="mz-in">+</button>`;
      br.appendChild(zPill);
      zPill.querySelector("#mz-out").addEventListener("click", () => { zoom = Math.max(0.75, zoom * 0.72); apply(); });
      zPill.querySelector("#mz-in").addEventListener("click", () => { zoom = Math.min(28, zoom * 1.4); apply(); });
      zPill.querySelector("#map-zoom-val").addEventListener("click", () => { zoom = 1; tx = 0; ty = 0; apply(); });
    },
    getPlaceIndex: buildPlaceIndex,
  };
})();
