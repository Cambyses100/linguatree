/* ============================================================================
   View 3: Editorial Timeline — Key Stories & All Dated Events
   ============================================================================ */
(function () {
  function renderStories(container, ctx) {
    const { data, state, app } = ctx;
    const branch = state.tlBranch || "all";
    const docMap = Object.fromEntries(data.documents.map((d) => [d.id, d]));

    const filtered = data.stories.filter((s) => branch === "all" || s.branch === branch);

    container.innerHTML = "";
    const scroller = document.createElement("div");
    scroller.className = "scroll-view";
    const inner = document.createElement("div");
    inner.className = "timeline-inner";
    inner.innerHTML = `
      <div class="timeline-intro">
        <h1>Three Centuries of Discovery</h1>
        <p>From 1708 Suffolk marriage bonds and tiny Exmoor parishes to surviving Great War service packets, Brixton Hill homes, and Brazil.</p>
      </div>
      <div class="filter-chips" style="justify-content:center;margin-bottom:10px;" id="tl-chips"></div>
      <div id="tl-list"></div>
    `;
    scroller.appendChild(inner);
    container.appendChild(scroller);

    const chips = inner.querySelector("#tl-chips");
    [
      ["all", "All stories"],
      ["shafe", "Shafe"],
      ["hayter", "Hayter & Kingdon"],
      ["philpott", "Philpott & Archer"],
      ["weeden", "Weeden & Barclay"],
      ["brazil", "Brazil"],
    ].forEach(([val, label]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `chip-btn${branch === val ? " active" : ""}`;
      b.textContent = label;
      b.addEventListener("click", () => { state.tlBranch = val; renderStories(container, ctx); });
      chips.appendChild(b);
    });

    const list = inner.querySelector("#tl-list");
    filtered.forEach((st) => {
      const row = document.createElement("article");
      row.className = "story-row";

      const thumbsHtml = (st.docIds || [])
        .map((id) => docMap[id])
        .filter(Boolean)
        .map((d) => `<button type="button" class="story-thumb-btn" data-doc="${d.id}" title="${app.esc(d.title)}"><img src="${d.thumb}" alt="${app.esc(d.title)}" loading="lazy" /></button>`)
        .join("");

      const pChipsHtml = (st.personIds || [])
        .map((pid) => data.individuals[pid])
        .filter(Boolean)
        .map((p) => `<button type="button" class="p-chip" data-person="${p.id}">${app.esc(p.name)}</button>`)
        .join("");

      row.innerHTML = `
        <div class="story-year">
          ${app.esc(st.yearLabel)}
          <span class="sy-branch">${app.esc(app.branchLabel(st.branch))}</span>
        </div>
        <div class="story-card-body">
          <span class="ev-badge ev-${st.evidence}">${app.esc(app.evidenceLabel(st.evidence))}</span>
          <h3>${app.esc(st.title)}</h3>
          <div class="sc-sub">${app.esc(st.subtitle)}</div>
          <p>${app.esc(st.body)}</p>
          ${thumbsHtml ? `<div class="story-thumbs">${thumbsHtml}</div>` : ""}
          ${st.openQuestion ? `<div class="story-open-q"><strong>Open question:</strong> ${app.esc(st.openQuestion)}</div>` : ""}
          ${pChipsHtml ? `<div class="person-chips-row">${pChipsHtml}</div>` : ""}
        </div>
      `;

      row.querySelectorAll("[data-doc]").forEach((btn) => btn.addEventListener("click", () => app.openLightbox(btn.dataset.doc)));
      row.querySelectorAll("[data-person]").forEach((btn) => btn.addEventListener("click", () => app.openPerson(btn.dataset.person)));
      list.appendChild(row);
    });

    ctx.bottomRight.innerHTML = "";
  }

  function renderAllEvents(container, ctx) {
    const { data, state, app } = ctx;
    const branch = state.tlBranch || "all";
    const events = [];

    Object.values(data.individuals).forEach((p) => {
      if (p.isLegend) return;
      if (branch !== "all" && p.branch !== branch) return;
      if (p.birthYear) {
        events.push({
          year: p.birthYear, kind: "Birth", personId: p.id, name: p.name,
          date: p.birthDate, place: p.birthPlaceId ? data.places[p.birthPlaceId]?.name : "",
        });
      }
      if (p.deathYear) {
        events.push({
          year: p.deathYear, kind: "Death", personId: p.id, name: p.name,
          date: p.deathDate, place: p.deathPlaceId ? data.places[p.deathPlaceId]?.name : "",
        });
      }
    });

    Object.values(data.families).forEach((f) => {
      if (!f.year) return;
      const pNames = f.parents.map((id) => data.individuals[id]?.name).filter(Boolean);
      if (!pNames.length) return;
      const firstBranch = data.individuals[f.parents[0]]?.branch || "extended";
      if (branch !== "all" && firstBranch !== branch) return;
      events.push({
        year: f.year, kind: "Marriage", personId: f.parents[0],
        name: pNames.join(" & "), date: f.date,
        place: f.placeId ? data.places[f.placeId]?.name : f.comment,
      });
    });

    events.sort((a, b) => a.year - b.year || a.kind.localeCompare(b.kind));

    const byDecade = new Map();
    events.forEach((ev) => {
      const dec = Math.floor(ev.year / 10) * 10;
      if (!byDecade.has(dec)) byDecade.set(dec, []);
      byDecade.get(dec).push(ev);
    });

    container.innerHTML = "";
    const scroller = document.createElement("div");
    scroller.className = "scroll-view";
    const inner = document.createElement("div");
    inner.className = "timeline-inner";
    inner.innerHTML = `
      <div class="timeline-intro">
        <h1>All Recorded Events</h1>
        <p>${events.length} dated births, marriages and deaths from Famtree7.gno</p>
      </div>
      <div class="filter-chips" style="justify-content:center;" id="tl-ev-chips"></div>
      <div id="tl-ev-list"></div>
    `;
    scroller.appendChild(inner);
    container.appendChild(scroller);

    const chips = inner.querySelector("#tl-ev-chips");
    [["all", "All"], ["shafe", "Shafe"], ["hayter", "Hayter"], ["philpott", "Philpott"], ["weeden", "Weeden"], ["brazil", "Brazil"]].forEach(([val, lab]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `chip-btn${branch === val ? " active" : ""}`;
      b.textContent = lab;
      b.addEventListener("click", () => { state.tlBranch = val; renderAllEvents(container, ctx); });
      chips.appendChild(b);
    });

    const list = inner.querySelector("#tl-ev-list");
    for (const [dec, items] of byDecade.entries()) {
      const sec = document.createElement("section");
      sec.className = "event-decade";
      sec.innerHTML = `<h3>${dec}s <span style="font-size:13px;color:var(--ink-muted);font-family:var(--sans);">(${items.length})</span></h3>`;
      items.forEach((ev) => {
        const row = document.createElement("div");
        row.className = "event-row";
        row.innerHTML = `
          <span class="ev-yr">${app.esc(ev.date || ev.year)}</span>
          <span class="ev-kind">${app.esc(ev.kind)}</span>
          <span class="ev-desc"><strong>${app.esc(ev.name)}</strong>${ev.place ? `<span class="ev-place">· ${app.esc(ev.place)}</span>` : ""}</span>
        `;
        row.addEventListener("click", () => app.openPerson(ev.personId));
        sec.appendChild(row);
      });
      list.appendChild(sec);
    }

    ctx.bottomRight.innerHTML = "";
  }

  window.TimelineView = {
    render(container, ctx) {
      const { state, app } = ctx;
      const mode = state.tlSubView || "stories";
      ctx.topCenter.innerHTML = `
        <div class="segmented" role="tablist">
          <button class="seg-btn${mode === "stories" ? " active" : ""}" data-m="stories" type="button">Key Stories (${ctx.data.stories.length})</button>
          <button class="seg-btn${mode === "all" ? " active" : ""}" data-m="all" type="button">All Events</button>
        </div>
      `;
      ctx.topCenter.querySelectorAll(".seg-btn").forEach((b) => {
        b.addEventListener("click", () => { state.tlSubView = b.dataset.m; app.render(); });
      });
      if (mode === "all") renderAllEvents(container, ctx);
      else renderStories(container, ctx);
    },
  };
})();
