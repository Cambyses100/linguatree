/* ============================================================================
   Main Application Controller — State, Routing, Drawers, Search & Lightbox
   ============================================================================ */
(function () {
  const data = window.FAMILY_DATA;
  if (!data) {
    document.getElementById("stage").innerHTML = "<p style='padding:40px;'>Missing data/family-data.js — run scripts/build_christmas_presentation.py.</p>";
    return;
  }

  const state = {
    activeTab: "tree",
    focalId: "ind00004",
    treeSubView: "fan",
    treeMaxGen: "all",
    treeKeyOnly: false,
    treeZoom: 1,
    treeTx: 0,
    treeTy: 0,
    archiveSubView: "table",
    archiveCol: "All",
    archiveQuery: "",
    tlSubView: "stories",
    tlBranch: "all",
    mapMode: "uk",
    mapZoom: 1,
    mapTx: 0,
    mapTy: 0,
    selectedPersonId: null,
    personDrawerTab: "bio",
    selectedDocId: null,
    lbTab: "details",
    lbZoom: 1,
    lbTx: 0,
    lbTy: 0,
  };

  const EVIDENCE_LABELS = {
    documented: "Documented fact",
    reasoned: "Reasoned conclusion",
    recollection: "Family recollection",
    hypothesis: "Research hypothesis",
    chart: "Master chart entry",
  };
  const BRANCH_LABELS = {
    shafe: "Shafe",
    hayter: "Hayter & Kingdon",
    philpott: "Philpott & Archer",
    weeden: "Weeden & Barclay",
    brazil: "Brazil",
    extended: "Extended",
  };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function lifespan(p) {
    if (!p) return "";
    const b = p.birthDate || (p.birthYear ? String(p.birthYear) : "");
    const d = p.deathDate || (p.deathYear ? String(p.deathYear) : (p.isDead ? "deceased" : ""));
    if (!b && !d) return "Dates unrecorded";
    if (b && d) return `${b} – ${d}`;
    return b ? `b. ${b}` : `d. ${d}`;
  }

  const stage = document.getElementById("stage");
  const topCenter = document.getElementById("hud-top-center");
  const bottomRight = document.getElementById("hud-bottom-right");
  const tooltip = document.getElementById("tooltip");
  const personDrawer = document.getElementById("person-drawer");
  const personDrawerContent = document.getElementById("person-drawer-content");
  const placeDrawer = document.getElementById("place-drawer");
  const placeDrawerContent = document.getElementById("place-drawer-content");
  const searchModal = document.getElementById("search-modal");
  const helpModal = document.getElementById("help-modal");
  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const lbCanvas = document.getElementById("lb-canvas");
  const lbPanelBody = document.getElementById("lb-panel-body");
  const lbTogglePanel = document.getElementById("lb-toggle-panel");

  // Shared multi-touch pan & pinch-to-zoom controller
  function attachPanZoom(el, opts) {
    const {
      minZoom = 0.5,
      maxZoom = 4,
      getTransform,
      setTransform,
      toWorldPoint,
      screenScale = () => 1,
      zoomAroundOrigin = false,
    } = opts;
    const pointers = new Map();
    let didMove = false;
    let panBase = null;
    let pinchBase = null;

    function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
    function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

    function beginGesture() {
      const t = getTransform();
      if (pointers.size === 1) {
        const pt = Array.from(pointers.values())[0];
        panBase = { x: pt.x, y: pt.y, tx: t.tx, ty: t.ty };
        pinchBase = null;
      } else if (pointers.size >= 2) {
        const [p1, p2] = Array.from(pointers.values());
        const m = mid(p1, p2);
        const d = Math.max(12, dist(p1, p2));
        pinchBase = { d, zoom: t.zoom, tx: t.tx, ty: t.ty, mx: m.x, my: m.y };
        panBase = null;
      }
    }

    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (pointers.size === 0) didMove = false;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.classList.add("dragging");
      try { el.setPointerCapture(e.pointerId); } catch {}
      beginGesture();
    });

    el.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1 && panBase) {
        const pt = Array.from(pointers.values())[0];
        const dx = pt.x - panBase.x;
        const dy = pt.y - panBase.y;
        if (Math.hypot(dx, dy) > 4) didMove = true;
        const sc = screenScale();
        const t = getTransform();
        setTransform(t.zoom, panBase.tx + dx * sc, panBase.ty + dy * sc);
      } else if (pointers.size >= 2 && pinchBase) {
        const [p1, p2] = Array.from(pointers.values());
        const d = Math.max(12, dist(p1, p2));
        const m = mid(p1, p2);
        didMove = true;
        const nextZoom = Math.max(minZoom, Math.min(maxZoom, pinchBase.zoom * (d / pinchBase.d)));
        if (zoomAroundOrigin) {
          const rect = el.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const ox0 = pinchBase.mx - cx;
          const oy0 = pinchBase.my - cy;
          const ox1 = m.x - cx;
          const oy1 = m.y - cy;
          const ratio = nextZoom / pinchBase.zoom;
          const nextTx = ox1 - (ox0 - pinchBase.tx) * ratio;
          const nextTy = oy1 - (oy0 - pinchBase.ty) * ratio;
          setTransform(nextZoom, nextTx, nextTy);
        } else {
          const p0 = toWorldPoint(pinchBase.mx, pinchBase.my);
          const p1w = toWorldPoint(m.x, m.y);
          const ratio = nextZoom / pinchBase.zoom;
          const nextTx = p1w.x - (p0.x - pinchBase.tx) * ratio;
          const nextTy = p1w.y - (p0.y - pinchBase.ty) * ratio;
          setTransform(nextZoom, nextTx, nextTy);
        }
      }
    });

    const endPtr = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        panBase = null;
        pinchBase = null;
        el.classList.remove("dragging");
        setTimeout(() => { didMove = false; }, 35);
      } else {
        beginGesture();
      }
    };
    el.addEventListener("pointerup", endPtr);
    el.addEventListener("pointercancel", endPtr);

    return { wasDragged: () => didMove };
  }

  const docMap = Object.fromEntries(data.documents.map((d) => [d.id, d]));
  const storyMap = Object.fromEntries(data.stories.map((s) => [s.id, s]));

  // Tooltip helpers
  function showTooltip(e, title, sub) {
    tooltip.innerHTML = `<strong>${esc(title)}</strong>${sub ? `<div class="tt-sub" style="white-space:pre-line;">${esc(sub)}</div>` : ""}`;
    tooltip.classList.remove("hidden");
    moveTooltip(e);
  }
  function moveTooltip(e) {
    const pad = 14;
    let x = e.clientX + pad;
    let y = e.clientY + pad;
    const r = tooltip.getBoundingClientRect();
    if (x + r.width > window.innerWidth - 10) x = e.clientX - r.width - pad;
    if (y + r.height > window.innerHeight - 10) y = e.clientY - r.height - pad;
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  }
  function hideTooltip() {
    tooltip.classList.add("hidden");
  }

  // Focal person switcher
  const focalBtn = document.getElementById("focal-btn");
  const focalMenu = document.getElementById("focal-menu");
  const focalLabel = document.getElementById("focal-label");

  function updateFocalLabel() {
    const preset = data.focalPresets.find((f) => f.id === state.focalId);
    const p = data.individuals[state.focalId];
    focalLabel.textContent = preset ? preset.shortLabel : (p ? p.name : "Family Tree");
  }

  function buildFocalMenu() {
    focalMenu.innerHTML = "";
    data.focalPresets.forEach((f) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `menu-item${state.focalId === f.id ? " active" : ""}`;
      btn.innerHTML = `<strong>${esc(f.label)}</strong><span>${esc(f.subtitle)}</span>`;
      btn.addEventListener("click", () => {
        state.focalId = f.id;
        state.treeZoom = 1; state.treeTx = 0; state.treeTy = 0;
        focalMenu.classList.add("hidden");
        focalBtn.setAttribute("aria-expanded", "false");
        updateFocalLabel();
        if (state.activeTab !== "tree") switchTab("tree");
        else render();
      });
      focalMenu.appendChild(btn);
    });
  }

  focalBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isHidden = focalMenu.classList.contains("hidden");
    if (isHidden) {
      buildFocalMenu();
      focalMenu.classList.remove("hidden");
      focalBtn.setAttribute("aria-expanded", "true");
    } else {
      focalMenu.classList.add("hidden");
      focalBtn.setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("click", () => {
    focalMenu.classList.add("hidden");
    focalBtn.setAttribute("aria-expanded", "false");
  });

  // Person Slide-Over Drawer
  function openPerson(personId, tab) {
    const p = data.individuals[personId];
    if (!p) return;
    placeDrawer.classList.add("hidden");
    state.selectedPersonId = personId;
    if (tab) state.personDrawerTab = tab;
    else state.personDrawerTab = "bio";
    renderPersonDrawer();
    personDrawer.classList.remove("hidden");
  }

  function closePersonDrawer() {
    personDrawer.classList.add("hidden");
    state.selectedPersonId = null;
  }

  function renderPersonDrawer() {
    const p = data.individuals[state.selectedPersonId];
    if (!p) return;
    const bp = p.birthPlaceId ? data.places[p.birthPlaceId]?.name : "";
    const dp = p.deathPlaceId ? data.places[p.deathPlaceId]?.name : "";
    const tab = state.personDrawerTab;

    const parents = p.parentIds.map((id) => data.individuals[id]).filter(Boolean);
    const spouses = [];
    const siblings = new Set();
    p.spouseFamIds.forEach((fid) => {
      const fam = data.families[fid];
      if (!fam) return;
      fam.parents.forEach((sid) => {
        if (sid !== p.id && data.individuals[sid]) spouses.push({ person: data.individuals[sid], fam });
      });
    });
    p.parentFamIds.forEach((fid) => {
      const fam = data.families[fid];
      if (!fam) return;
      fam.children.forEach((cid) => { if (cid !== p.id && data.individuals[cid]) siblings.add(data.individuals[cid]); });
    });
    const children = p.childIds.map((id) => data.individuals[id]).filter(Boolean);
    const docs = p.docIds.map((id) => docMap[id]).filter(Boolean);
    const stories = p.storyIds.map((id) => storyMap[id]).filter(Boolean);

    let bodyHtml = "";
    if (tab === "bio") {
      bodyHtml = `
        <div class="drawer-callout"><strong>${esc(EVIDENCE_LABELS[p.evidence])}:</strong> ${esc(p.evidenceNote)}</div>
        ${bp || dp ? `<p style="font-size:13px;color:var(--ink-soft);">
          ${bp ? `<strong>Born:</strong> ${esc(p.birthDate || "date unknown")} · ${esc(bp)}<br>` : ""}
          ${dp ? `<strong>Died:</strong> ${esc(p.deathDate || "date unknown")} · ${esc(dp)}` : ""}
        </p>` : ""}
        ${p.occupations.length ? `<div class="drawer-section-title">Occupations</div><p>${p.occupations.map(esc).join("\n")}</p>` : ""}
        ${p.comment ? `<div class="drawer-section-title">Research Notes</div><p>${esc(p.comment)}</p>` : `<p style="color:var(--ink-muted);font-style:italic;">No extended biography comment recorded yet in Famtree7.gno.</p>`}
        ${stories.length ? `<div class="drawer-section-title">Featured Stories</div>` + stories.map((st) => `
          <button type="button" class="rel-row" data-story="${st.id}">
            <div><strong>${esc(st.title)}</strong><span>${esc(st.yearLabel)} · ${esc(EVIDENCE_LABELS[st.evidence])}</span></div>
            <span>→</span>
          </button>`).join("") : ""}
      `;
    } else if (tab === "family") {
      const rowBtn = (rel, note) => `<button type="button" class="rel-row" data-p="${rel.id}"><div><strong>${esc(rel.name)}</strong><span>${esc(note || lifespan(rel))}</span></div><span>→</span></button>`;
      bodyHtml = `
        <div class="drawer-section-title">Parents (${parents.length})</div>
        ${parents.length ? parents.map((x) => rowBtn(x)).join("") : `<p style="color:var(--ink-muted);font-size:13px;">None linked yet.</p>`}
        <div class="drawer-section-title">Spouses / Partners (${spouses.length})</div>
        ${spouses.length ? spouses.map((x) => rowBtn(x.person, `${x.fam.date ? "m. " + x.fam.date + " · " : ""}${lifespan(x.person)}`)).join("") : `<p style="color:var(--ink-muted);font-size:13px;">None recorded.</p>`}
        <div class="drawer-section-title">Children (${children.length})</div>
        ${children.length ? children.map((x) => rowBtn(x)).join("") : `<p style="color:var(--ink-muted);font-size:13px;">None recorded.</p>`}
        <div class="drawer-section-title">Siblings (${siblings.size})</div>
        ${siblings.size ? Array.from(siblings).map((x) => rowBtn(x)).join("") : `<p style="color:var(--ink-muted);font-size:13px;">None recorded.</p>`}
      `;
    } else if (tab === "sources") {
      bodyHtml = `
        <div class="drawer-section-title">Linked Local Scans &amp; Photos (${docs.length})</div>
        ${docs.length ? docs.map((d) => `
          <button type="button" class="drawer-doc-row" data-doc="${d.id}">
            <img src="${d.thumb}" alt="${esc(d.title)}" />
            <div><strong>${esc(d.title)}</strong><span>${esc(d.collection)}${d.year ? " · " + d.year : ""}</span></div>
          </button>`).join("") : `<p style="color:var(--ink-muted);font-size:13px;">No local image scans attached to this person yet.</p>`}
        <div class="drawer-section-title">GenoPro Chart Source Labels (${p.sources.length})</div>
        ${p.sources.length ? `<ul style="padding-left:18px;margin:0;font-size:13px;color:var(--ink-soft);">${p.sources.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : `<p style="color:var(--ink-muted);font-size:13px;">See inline citations in Research Notes.</p>`}
        <div class="drawer-section-title">Record ID</div>
        <p style="font-size:12px;color:var(--ink-muted);">Famtree7.gno ID: <code>${esc(p.id)}</code></p>
      `;
    } else if (tab === "timeline") {
      const evs = [];
      if (p.birthDate || p.birthYear) evs.push({ y: p.birthYear || 0, label: p.birthDate || p.birthYear, kind: "Birth", desc: bp });
      p.spouseFamIds.forEach((fid) => {
        const fam = data.families[fid];
        if (!fam) return;
        const sp = fam.parents.find((id) => id !== p.id);
        const spName = sp && data.individuals[sp] ? data.individuals[sp].name : "partner";
        const pl = fam.placeId ? data.places[fam.placeId]?.name : fam.comment;
        if (fam.date || fam.year) evs.push({ y: fam.year || 0, label: fam.date || fam.year, kind: "Marriage", desc: `to ${spName}${pl ? " · " + pl : ""}` });
      });
      children.forEach((ch) => {
        if (ch.birthYear) evs.push({ y: ch.birthYear, label: ch.birthDate || ch.birthYear, kind: "Child born", desc: ch.name });
      });
      docs.forEach((d) => {
        if (d.year) evs.push({ y: d.year, label: d.year, kind: "Record", desc: d.title, docId: d.id });
      });
      if (p.deathDate || p.deathYear) evs.push({ y: p.deathYear || 9999, label: p.deathDate || p.deathYear, kind: "Death", desc: dp });
      evs.sort((a, b) => a.y - b.y);
      bodyHtml = evs.length
        ? evs.map((ev) => `<div style="padding:9px 0;border-bottom:1px solid var(--border);font-size:13px;">
            <strong style="font-variant-numeric:tabular-nums;">${esc(ev.label)}</strong> ·
            <span style="text-transform:uppercase;font-size:10.5px;letter-spacing:0.06em;color:var(--gold);font-weight:600;">${esc(ev.kind)}</span>
            <div style="margin-top:2px;color:var(--ink-soft);">${ev.docId ? `<button class="btn-small" style="margin-top:3px;" data-doc="${ev.docId}">${esc(ev.desc)}</button>` : esc(ev.desc)}</div>
          </div>`).join("")
        : `<p style="color:var(--ink-muted);font-size:13px;">No dated life events recorded yet.</p>`;
    }

    personDrawerContent.innerHTML = `
      <div class="drawer-header">
        <button type="button" class="drawer-close" id="pd-close" aria-label="Close">×</button>
        <div style="display:flex;gap:6px;flex-wrap:wrap;padding-right:34px;">
          <span class="ev-badge ev-${p.evidence}">${esc(EVIDENCE_LABELS[p.evidence])}</span>
          <span class="branch-chip b-${p.branch}" style="font-size:11px;padding:3px 9px;">${esc(BRANCH_LABELS[p.branch])}</span>
        </div>
        <h2>${esc(p.name)}</h2>
        <div class="drawer-lifespan">${esc(lifespan(p))}</div>
        <div class="drawer-actions">
          <button type="button" class="btn-small" id="pd-center">Centre fan chart</button>
          ${!p.isLegend && p.pos ? `<button type="button" class="btn-small" id="pd-locate">Locate on Full Tree</button>` : ""}
          ${docs.length ? `<button type="button" class="btn-small" id="pd-first-doc">Open first scan (${docs.length})</button>` : ""}
        </div>
      </div>
      <div class="drawer-tabs">
        ${[["bio", "Bio"], ["family", "Family"], ["sources", `Sources (${docs.length})`], ["timeline", "Timeline"]].map(([k, l]) =>
          `<button type="button" class="d-tab${tab === k ? " active" : ""}" data-tab="${k}">${l}</button>`
        ).join("")}
      </div>
      <div class="drawer-body">${bodyHtml}</div>
    `;

    personDrawerContent.querySelector("#pd-close").addEventListener("click", closePersonDrawer);
    personDrawerContent.querySelector("#pd-center").addEventListener("click", () => {
      state.focalId = p.id;
      state.treeSubView = "fan";
      state.treeZoom = 1; state.treeTx = 0; state.treeTy = 0;
      updateFocalLabel();
      closePersonDrawer();
      switchTab("tree");
    });
    personDrawerContent.querySelector("#pd-locate")?.addEventListener("click", () => {
      state.fullTreeFocusId = p.id;
      state.fullTreePendingFocus = p.id;
      state.treeSubView = "full";
      if (window.innerWidth <= 900) closePersonDrawer();
      switchTab("tree");
    });
    personDrawerContent.querySelector("#pd-first-doc")?.addEventListener("click", () => openLightbox(docs[0].id));
    personDrawerContent.querySelectorAll(".d-tab").forEach((b) => b.addEventListener("click", () => { state.personDrawerTab = b.dataset.tab; renderPersonDrawer(); }));
    personDrawerContent.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => openPerson(b.dataset.p, "bio")));
    personDrawerContent.querySelectorAll("[data-doc]").forEach((b) => b.addEventListener("click", () => openLightbox(b.dataset.doc)));
    personDrawerContent.querySelectorAll("[data-story]").forEach((b) => b.addEventListener("click", () => {
      closePersonDrawer();
      state.tlSubView = "stories";
      state.tlBranch = "all";
      switchTab("timeline");
    }));
  }

  // Place Slide-Over Drawer
  function openPlace(placeId, meta) {
    const pl = data.places[placeId];
    if (!pl) return;
    closePersonDrawer();
    const pids = meta ? Array.from(meta.people) : (pl.storyPersonIds || []);
    const people = pids.map((id) => data.individuals[id]).filter(Boolean);
    const docs = data.documents.filter((d) => d.placeId === placeId);

    placeDrawerContent.innerHTML = `
      <div class="drawer-header">
        <button type="button" class="drawer-close" id="pld-close" aria-label="Close">×</button>
        <span class="ev-badge ${pl.isStoryPin ? "ev-recollection" : "ev-documented"}">${pl.isStoryPin ? "Research story pin" : "Chart location"}</span>
        <h2>${esc(pl.name)}</h2>
        <div class="drawer-lifespan">${pl.rawName && pl.rawName !== pl.name ? `Raw chart label: ${esc(pl.rawName)} · ` : ""}${pl.lat.toFixed(3)}, ${pl.lon.toFixed(3)}</div>
      </div>
      <div class="drawer-body">
        ${pl.note ? `<div class="drawer-callout">${esc(pl.note)}</div>` : ""}
        ${docs.length ? `<div class="drawer-section-title">Photos &amp; Scans Here (${docs.length})</div>` + docs.map((d) => `
          <button type="button" class="drawer-doc-row" data-doc="${d.id}">
            <img src="${d.thumb}" alt="${esc(d.title)}" />
            <div><strong>${esc(d.title)}</strong><span>${esc(d.collection)}${d.year ? " · " + d.year : ""}</span></div>
          </button>`).join("") : ""}
        <div class="drawer-section-title">Linked People (${people.length})</div>
        ${people.length ? people.map((p) => `
          <button type="button" class="rel-row" data-p="${p.id}">
            <div><strong>${esc(p.name)}</strong><span>${esc(lifespan(p))}</span></div>
            <span>→</span>
          </button>`).join("") : `<p style="color:var(--ink-muted);font-size:13px;">No linked people found.</p>`}
      </div>
    `;
    placeDrawerContent.querySelector("#pld-close").addEventListener("click", () => placeDrawer.classList.add("hidden"));
    placeDrawerContent.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => openPerson(b.dataset.p)));
    placeDrawerContent.querySelectorAll("[data-doc]").forEach((b) => b.addEventListener("click", () => openLightbox(b.dataset.doc)));
    placeDrawer.classList.remove("hidden");
  }

  // Dark-Mode Document Lightbox
  function applyLbTransform() {
    lbImg.style.transform = `translate(${state.lbTx.toFixed(1)}px, ${state.lbTy.toFixed(1)}px) scale(${state.lbZoom.toFixed(3)})`;
    document.getElementById("lb-zoom-label").textContent = `${Math.round(state.lbZoom * 100)}%`;
  }

  function openLightbox(docId) {
    const doc = docMap[docId];
    if (!doc) return;
    state.selectedDocId = docId;
    state.lbZoom = 1; state.lbTx = 0; state.lbTy = 0;
    document.getElementById("lb-collection").textContent = `${doc.collection}${doc.year ? " · " + doc.year : ""}`;
    document.getElementById("lb-title").textContent = doc.title;
    lbImg.src = doc.img;
    lbImg.alt = doc.title;
    applyLbTransform();

    // Packet paging
    const pager = document.getElementById("lb-pager");
    if (doc.packetId && doc.pageNum) {
      const siblings = data.documents.filter((d) => d.packetId === doc.packetId).sort((a, b) => (a.pageNum || 0) - (b.pageNum || 0));
      const idx = siblings.findIndex((d) => d.id === doc.id);
      pager.classList.remove("hidden");
      document.getElementById("lb-page-label").textContent = `Page ${doc.pageNum} of ${siblings.length}`;
      const prevBtn = document.getElementById("lb-prev");
      const nextBtn = document.getElementById("lb-next");
      prevBtn.disabled = idx <= 0;
      nextBtn.disabled = idx >= siblings.length - 1;
      prevBtn.onclick = () => { if (idx > 0) openLightbox(siblings[idx - 1].id); };
      nextBtn.onclick = () => { if (idx < siblings.length - 1) openLightbox(siblings[idx + 1].id); };
    } else {
      pager.classList.add("hidden");
    }

    renderLightboxPanel();
    lightbox.classList.remove("panel-collapsed");
    if (lbTogglePanel) lbTogglePanel.textContent = "Hide notes";
    lightbox.classList.remove("hidden");
  }

  function renderLightboxPanel() {
    const doc = docMap[state.selectedDocId];
    if (!doc) return;
    lightbox.querySelectorAll(".lb-tab").forEach((t) => t.classList.toggle("active", t.dataset.lbtab === state.lbTab));

    if (state.lbTab === "transcription") {
      lbPanelBody.innerHTML = `
        <h4>Transcribed Extracts &amp; Reading Notes</h4>
        <div class="lb-transcription">${esc(doc.transcription || "Image preserved locally. Full diplomatic transcription not yet entered.")}</div>
        <h4>Evidential Standing</h4>
        <div><span class="ev-badge ev-${doc.evidence}">${esc(EVIDENCE_LABELS[doc.evidence])}</span></div>
      `;
    } else {
      const people = doc.personIds.map((id) => data.individuals[id]).filter(Boolean);
      const pl = doc.placeId ? data.places[doc.placeId] : null;
      lbPanelBody.innerHTML = `
        <div><span class="ev-badge ev-${doc.evidence}">${esc(EVIDENCE_LABELS[doc.evidence])}</span></div>
        <h4>Summary</h4>
        <p>${esc(doc.summary || "Primary-source scan from the private family archive.")}</p>
        ${people.length ? `<h4>Linked People</h4><div>${people.map((p) => `<button type="button" class="lb-link-chip" data-p="${p.id}">${esc(p.name)}</button>`).join("")}</div>` : ""}
        ${pl ? `<h4>Place</h4><div><button type="button" class="lb-link-chip" data-pl="${pl.id}">${esc(pl.name)}</button></div>` : ""}
        <h4>Source Reference</h4>
        <p class="lb-source-ref">${esc(doc.sourceRef || "Private local archive")}</p>
      `;
      lbPanelBody.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { lightbox.classList.add("hidden"); openPerson(b.dataset.p); }));
      lbPanelBody.querySelectorAll("[data-pl]").forEach((b) => b.addEventListener("click", () => {
        lightbox.classList.add("hidden");
        switchTab("places");
        const idx = window.PlacesView.getPlaceIndex(data);
        openPlace(b.dataset.pl, idx[b.dataset.pl]);
      }));
    }
  }

  lightbox.querySelectorAll(".lb-tab").forEach((t) => t.addEventListener("click", () => { state.lbTab = t.dataset.lbtab; renderLightboxPanel(); }));
  lbTogglePanel?.addEventListener("click", () => {
    const collapsed = lightbox.classList.toggle("panel-collapsed");
    lbTogglePanel.textContent = collapsed ? "Notes" : "Hide notes";
  });
  document.getElementById("lb-close").addEventListener("click", () => lightbox.classList.add("hidden"));
  document.getElementById("lb-zoom-in").addEventListener("click", () => { state.lbZoom = Math.min(5, state.lbZoom * 1.3); applyLbTransform(); });
  document.getElementById("lb-zoom-out").addEventListener("click", () => { state.lbZoom = Math.max(0.6, state.lbZoom * 0.77); applyLbTransform(); });
  document.getElementById("lb-zoom-fit").addEventListener("click", () => { state.lbZoom = 1; state.lbTx = 0; state.lbTy = 0; applyLbTransform(); });

  attachPanZoom(lbCanvas, {
    minZoom: 0.6,
    maxZoom: 5,
    zoomAroundOrigin: true,
    getTransform: () => ({ zoom: state.lbZoom, tx: state.lbTx, ty: state.lbTy }),
    setTransform: (z, tx, ty) => { state.lbZoom = z; state.lbTx = tx; state.lbTy = ty; applyLbTransform(); },
  });
  lbCanvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    state.lbZoom = Math.max(0.6, Math.min(5, state.lbZoom * (e.deltaY < 0 ? 1.15 : 0.87)));
    applyLbTransform();
  }, { passive: false });

  // Global Search Modal
  const searchInput = document.getElementById("global-search-input");
  const searchResults = document.getElementById("global-search-results");

  function openSearch() {
    searchModal.classList.remove("hidden");
    searchInput.focus();
    searchInput.select();
    renderSearchResults(searchInput.value);
  }
  function renderSearchResults(raw) {
    const q = (raw || "").trim().toLowerCase();
    if (!q) {
      searchResults.innerHTML = `
        <div class="sr-group-title">Quick Picks</div>
        ${data.featuredCollaterals.map((f) => `<button type="button" class="sr-row" data-p="${f.id}"><strong>${esc(f.label)}</strong><span>${esc(f.tag)}</span></button>`).join("")}
        <div class="sr-group-title">Highlight Scans</div>
        ${data.documents.filter((d) => d.highlight).slice(0, 6).map((d) => `<button type="button" class="sr-row" data-doc="${d.id}"><strong>${esc(d.title)}</strong><span>${d.year || "Scan"}</span></button>`).join("")}
      `;
    } else {
      const people = Object.values(data.individuals).filter((p) => !p.isLegend && `${p.name} ${p.last} ${p.birthDate} ${p.comment}`.toLowerCase().includes(q)).slice(0, 10);
      const places = Object.values(data.places).filter((pl) => `${pl.name} ${pl.rawName} ${pl.note}`.toLowerCase().includes(q)).slice(0, 6);
      const docs = data.documents.filter((d) => `${d.title} ${d.summary} ${d.transcription}`.toLowerCase().includes(q)).slice(0, 6);
      const stories = data.stories.filter((s) => `${s.title} ${s.subtitle} ${s.body}`.toLowerCase().includes(q)).slice(0, 5);
      let html = "";
      if (people.length) html += `<div class="sr-group-title">People</div>` + people.map((p) => `<button type="button" class="sr-row" data-p="${p.id}"><strong>${esc(p.name)}</strong><span>${esc(lifespan(p))}</span></button>`).join("");
      if (stories.length) html += `<div class="sr-group-title">Stories</div>` + stories.map((s) => `<button type="button" class="sr-row" data-st="${s.id}"><strong>${esc(s.title)}</strong><span>${esc(s.yearLabel)}</span></button>`).join("");
      if (docs.length) html += `<div class="sr-group-title">Archive Scans</div>` + docs.map((d) => `<button type="button" class="sr-row" data-doc="${d.id}"><strong>${esc(d.title)}</strong><span>${d.year || ""}</span></button>`).join("");
      if (places.length) html += `<div class="sr-group-title">Places</div>` + places.map((pl) => `<button type="button" class="sr-row" data-pl="${pl.id}"><strong>${esc(pl.name)}</strong><span>${esc(pl.region)}</span></button>`).join("");
      searchResults.innerHTML = html || `<p style="padding:18px;text-align:center;color:var(--ink-muted);">No matches for “${esc(raw)}”.</p>`;
    }
    searchResults.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { searchModal.classList.add("hidden"); openPerson(b.dataset.p); }));
    searchResults.querySelectorAll("[data-doc]").forEach((b) => b.addEventListener("click", () => { searchModal.classList.add("hidden"); openLightbox(b.dataset.doc); }));
    searchResults.querySelectorAll("[data-st]").forEach((b) => b.addEventListener("click", () => { searchModal.classList.add("hidden"); state.tlSubView = "stories"; state.tlBranch = "all"; switchTab("timeline"); }));
    searchResults.querySelectorAll("[data-pl]").forEach((b) => b.addEventListener("click", () => {
      searchModal.classList.add("hidden");
      switchTab("places");
      const idx = window.PlacesView.getPlaceIndex(data);
      openPlace(b.dataset.pl, idx[b.dataset.pl]);
    }));
  }

  document.getElementById("search-btn").addEventListener("click", openSearch);
  document.getElementById("search-close").addEventListener("click", () => searchModal.classList.add("hidden"));
  searchInput.addEventListener("input", () => renderSearchResults(searchInput.value));
  searchModal.addEventListener("click", (e) => { if (e.target === searchModal) searchModal.classList.add("hidden"); });

  // Help Modal
  document.getElementById("help-btn").addEventListener("click", () => helpModal.classList.remove("hidden"));
  document.getElementById("help-close").addEventListener("click", () => helpModal.classList.add("hidden"));
  helpModal.addEventListener("click", (e) => { if (e.target === helpModal) helpModal.classList.add("hidden"); });

  // Keyboard Shortcuts
  document.addEventListener("keydown", (e) => {
    const tag = (e.target?.tagName || "").toLowerCase();
    const typing = tag === "input" || tag === "textarea" || tag === "select";
    if (e.key === "Escape") {
      if (!lightbox.classList.contains("hidden")) lightbox.classList.add("hidden");
      else if (!searchModal.classList.contains("hidden")) searchModal.classList.add("hidden");
      else if (!helpModal.classList.contains("hidden")) helpModal.classList.add("hidden");
      else if (!personDrawer.classList.contains("hidden")) closePersonDrawer();
      else if (!placeDrawer.classList.contains("hidden")) placeDrawer.classList.add("hidden");
      return;
    }
    if (!typing && (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k"))) {
      e.preventDefault();
      openSearch();
    } else if (!typing && e.key === "?") {
      helpModal.classList.toggle("hidden");
    } else if (!lightbox.classList.contains("hidden")) {
      if (e.key === "ArrowLeft") document.getElementById("lb-prev")?.click();
      if (e.key === "ArrowRight") document.getElementById("lb-next")?.click();
    }
  });

  // Tab Navigation
  function switchTab(tab) {
    state.activeTab = tab;
    if (location.hash !== `#${tab}`) {
      try { history.replaceState(null, "", `#${tab}`); } catch {}
    }
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    render();
  }

  document.querySelectorAll(".nav-tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

  const appApi = {
    esc,
    evidenceLabel: (k) => EVIDENCE_LABELS[k] || "Master chart entry",
    branchLabel: (k) => BRANCH_LABELS[k] || "Extended",
    showTooltip, moveTooltip, hideTooltip,
    openPerson, openPlace, openLightbox,
    attachPanZoom,
    switchTab, render,
  };

  function render() {
    hideTooltip();
    const ctx = { data, state, topCenter, bottomRight, app: appApi };
    if (state.activeTab === "tree") window.TreeView.render(stage, ctx);
    else if (state.activeTab === "archive") window.ArchiveView.render(stage, ctx);
    else if (state.activeTab === "timeline") window.TimelineView.render(stage, ctx);
    else if (state.activeTab === "places") window.PlacesView.render(stage, ctx);
    else if (state.activeTab === "summary") window.SummaryView.render(stage, ctx);
  }

  // Boot
  const initHash = (location.hash || "").replace("#", "");
  if (initHash === "fulltree") {
    state.activeTab = "tree";
    state.treeSubView = "full";
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === "tree"));
  } else if (["tree", "archive", "timeline", "places", "summary"].includes(initHash)) {
    state.activeTab = initHash;
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === initHash));
  }
  updateFocalLabel();
  render();
})();
