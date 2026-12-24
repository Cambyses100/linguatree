/* ============================================================================
   View 2: Archive — 2D Pannable Light Table + Filterable Index
   ============================================================================ */
(function () {
  const GROUPS = [
    { key: "WWI Service Packets", title: "WWI Service Packets & Military Records", sub: "George Philpott 33-page WO 363 · Henry Shafe discharge · Hayter 1918 RFC marriage", cols: 7, cellW: 118, cellH: 138, gap: 14, x: 60, y: 120 },
    { key: "Victorian Censuses & Civil Records", title: "Victorian Censuses & Parish Records", sub: "Shafe, Webster, Tizzard, Archer & Philpott (1841–1920)", cols: 6, cellW: 138, cellH: 112, gap: 14, x: 1050, y: 120 },
    { key: "Suffolk Parish Registers", title: "Suffolk Parish Registers (1769–1825)", sub: "Depden 1803 · Badwell Ash 1770/1775 · Norton · Thurston · Stowmarket", cols: 4, cellW: 150, cellH: 116, gap: 16, x: 1050, y: 760 },
    { key: "Family Homes", title: "South London & Carshalton Family Homes", sub: "Modern exteriors matched to electoral registers (1939–1958)", cols: 5, cellW: 162, cellH: 118, gap: 16, x: 60, y: 920 },
    { key: "Research Candidates", title: "Research Candidates & Excluded Records", sub: "Transparent audit of rival candidates examined and set aside", cols: 5, cellW: 134, cellH: 108, gap: 14, x: 1050, y: 1080 },
  ];

  function renderLightTable(container, ctx) {
    const { data, state, app } = ctx;
    container.innerHTML = "";

    const vp = document.createElement("div");
    vp.className = "lighttable-viewport";
    const board = document.createElement("div");
    board.className = "lighttable-board";
    board.style.width = "2100px";
    board.style.height = "1340px";
    vp.appendChild(board);

    GROUPS.forEach((g) => {
      const items = data.documents.filter((d) => d.collection === g.key);
      if (!items.length) return;

      const t = document.createElement("div");
      t.className = "lt-group-title";
      t.style.left = `${g.x}px`;
      t.style.top = `${g.y - 54}px`;
      t.textContent = g.title;
      board.appendChild(t);

      const s = document.createElement("div");
      s.className = "lt-group-sub";
      s.style.left = `${g.x}px`;
      s.style.top = `${g.y - 22}px`;
      s.textContent = `${g.sub} · ${items.length} item${items.length > 1 ? "s" : ""}`;
      board.appendChild(s);

      items.forEach((doc, idx) => {
        const col = idx % g.cols;
        const row = Math.floor(idx / g.cols);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `lt-item${doc.highlight ? " is-highlight" : ""}`;
        btn.style.left = `${g.x + col * (g.cellW + g.gap)}px`;
        btn.style.top = `${g.y + row * (g.cellH + g.gap)}px`;
        btn.style.width = `${g.cellW}px`;
        btn.style.height = `${g.cellH}px`;
        const rot = (((idx * 37) % 5) - 2) * 0.45;
        btn.style.transform = `rotate(${rot.toFixed(2)}deg)`;

        const badgeText = doc.packetId === "gp-wo363" ? `p.${doc.pageNum}` : (doc.year || "Scan");
        btn.innerHTML = `<img src="${doc.thumb}" alt="${app.esc(doc.title)}" loading="lazy" /><span class="lt-badge">${app.esc(badgeText)}</span>`;
        btn.addEventListener("mouseenter", (e) => {
          app.showTooltip(e, doc.title, `${doc.collection}${doc.year ? " · " + doc.year : ""}\nClick to inspect & read transcription`);
        });
        btn.addEventListener("mousemove", (e) => app.moveTooltip(e));
        btn.addEventListener("mouseleave", () => app.hideTooltip());
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!pz.wasDragged()) app.openLightbox(doc.id);
        });
        board.appendChild(btn);
      });
    });

    container.appendChild(vp);

    // Fit nicely to initial viewport
    const fitZoom = Math.min(window.innerWidth / 2120, (window.innerHeight - 80) / 1380) * 0.96;
    let zoom = state.ltZoom ?? Math.max(0.45, Math.min(1.0, fitZoom));
    let tx = state.ltTx ?? Math.max(12, (window.innerWidth - 2060 * zoom) / 2);
    let ty = state.ltTy ?? 56;

    function apply() {
      board.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${zoom.toFixed(3)})`;
      state.ltZoom = zoom; state.ltTx = tx; state.ltTy = ty;
      const lbl = document.getElementById("lt-zoom-val");
      if (lbl) lbl.textContent = `${Math.round(zoom * 100)}%`;
    }
    apply();

    const pz = app.attachPanZoom(vp, {
      minZoom: 0.25,
      maxZoom: 2.6,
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
      const factor = e.deltaY < 0 ? 1.13 : 0.88;
      const next = Math.max(0.25, Math.min(2.6, zoom * factor));
      tx = mx - ((mx - tx) * next) / zoom;
      ty = my - ((my - ty) * next) / zoom;
      zoom = next;
      apply();
    }, { passive: false });

    const br = ctx.bottomRight;
    br.innerHTML = "";
    const zPill = document.createElement("div");
    zPill.className = "zoom-pill";
    zPill.innerHTML = `<button type="button" id="ltz-out">−</button><span class="zoom-val" id="lt-zoom-val" title="Fit table">${Math.round(zoom * 100)}%</span><button type="button" id="ltz-in">+</button>`;
    br.appendChild(zPill);
    zPill.querySelector("#ltz-out").addEventListener("click", () => { zoom = Math.max(0.32, zoom * 0.82); apply(); });
    zPill.querySelector("#ltz-in").addEventListener("click", () => { zoom = Math.min(2.4, zoom * 1.22); apply(); });
    zPill.querySelector("#lt-zoom-val").addEventListener("click", () => {
      zoom = Math.max(0.42, Math.min(1.0, fitZoom));
      tx = Math.max(12, (window.innerWidth - 2060 * zoom) / 2);
      ty = 56;
      apply();
    });
  }

  function renderIndex(container, ctx) {
    const { data, state, app } = ctx;
    const activeCol = state.archiveCol || "All";
    const q = (state.archiveQuery || "").trim().toLowerCase();
    const cols = ["All", "Highlights", ...GROUPS.map((g) => g.key)];

    const list = data.documents.filter((d) => {
      if (activeCol === "Highlights" && !d.highlight) return false;
      if (activeCol !== "All" && activeCol !== "Highlights" && d.collection !== activeCol) return false;
      if (q) {
        const hay = `${d.title} ${d.summary} ${d.transcription} ${d.collection} ${d.year || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    container.innerHTML = "";
    const scroller = document.createElement("div");
    scroller.className = "scroll-view";
    const inner = document.createElement("div");
    inner.className = "archive-index-inner";
    inner.innerHTML = `
      <div class="dir-header">
        <div>
          <h2>Document Archive</h2>
          <p>${list.length} of ${data.documents.length} locally bundled scans &amp; photographs</p>
        </div>
        <input class="dir-search" id="arch-q" type="search" placeholder="Search scans, names or years…" value="${app.esc(state.archiveQuery || "")}" />
      </div>
      <div class="filter-chips" id="arch-chips"></div>
      <div class="doc-grid" id="arch-grid"></div>
    `;
    scroller.appendChild(inner);
    container.appendChild(scroller);

    const chips = inner.querySelector("#arch-chips");
    cols.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `chip-btn${activeCol === c ? " active" : ""}`;
      btn.textContent = c;
      btn.addEventListener("click", () => { state.archiveCol = c; renderIndex(container, ctx); });
      chips.appendChild(btn);
    });

    const grid = inner.querySelector("#arch-grid");
    list.forEach((doc) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "doc-card";
      card.innerHTML = `
        <div class="dc-thumb">
          <img src="${doc.thumb}" alt="${app.esc(doc.title)}" loading="lazy" />
          ${doc.year ? `<span class="dc-year">${doc.year}</span>` : ""}
        </div>
        <div class="dc-body">
          <div class="dc-title">${app.esc(doc.title)}</div>
          <div class="dc-col">${app.esc(doc.collection)}</div>
          <div><span class="ev-badge ev-${doc.evidence}">${app.esc(app.evidenceLabel(doc.evidence))}</span></div>
        </div>
      `;
      card.addEventListener("click", () => app.openLightbox(doc.id));
      grid.appendChild(card);
    });

    const qIn = inner.querySelector("#arch-q");
    qIn.addEventListener("input", () => { state.archiveQuery = qIn.value; renderIndex(container, ctx); inner.querySelector("#arch-q")?.focus(); });
    ctx.bottomRight.innerHTML = "";
  }

  window.ArchiveView = {
    render(container, ctx) {
      const { state, app } = ctx;
      const mode = state.archiveSubView || "table";
      ctx.topCenter.innerHTML = `
        <div class="segmented" role="tablist">
          <button class="seg-btn${mode === "table" ? " active" : ""}" data-m="table" type="button">Light Table</button>
          <button class="seg-btn${mode === "index" ? " active" : ""}" data-m="index" type="button">Index (${ctx.data.documents.length})</button>
        </div>
      `;
      ctx.topCenter.querySelectorAll(".seg-btn").forEach((b) => {
        b.addEventListener("click", () => { state.archiveSubView = b.dataset.m; app.render(); });
      });
      if (mode === "index") renderIndex(container, ctx);
      else renderLightTable(container, ctx);
    },
  };
})();
