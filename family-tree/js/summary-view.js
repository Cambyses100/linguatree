/* ============================================================================
   View 5: Summary Chronicle — Illustrated Book Essay + Christmas Table Quiz
   ============================================================================ */
(function () {
  function suffolkVignetteSvg() {
    return `
      <figure class="vignette-card">
        <svg viewBox="0 0 640 165" width="100%" aria-label="Suffolk to Southwark route diagram">
          <defs>
            <marker id="arr-sfk" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 Z" fill="#B8862D" />
            </marker>
          </defs>
          <path d="M 56 68 C 120 40, 170 40, 214 68 S 310 104, 378 82 S 478 46, 566 86"
                fill="none" stroke="#B8862D" stroke-width="2" stroke-dasharray="5 5" marker-end="url(#arr-sfk)" />
          <!-- House glyph -->
          <g transform="translate(534, 48)">
            <path d="M 0 18 L 16 4 L 32 18 L 28 18 L 28 32 L 4 32 L 4 18 Z" fill="#DFCEB4" stroke="#78716C" stroke-width="1.2"/>
            <rect x="13" y="21" width="6" height="11" fill="#78716C"/>
          </g>
          ${[
            [58, 68, "Hunston / Ashfield", "1738–1748 (hyp.)", -26],
            [188, 52, "Badwell Ash", "1770 · 1775", -22],
            [302, 86, "Bury St Edmunds", "1738/9 bond", 26],
            [408, 72, "Depden", "1796 · 1803", -22],
            [566, 86, "Southwark", "1841–1890", 26],
          ].map(([x, y, t, sub, dy]) => `
            <circle cx="${x}" cy="${y}" r="5.5" fill="#1C1917" stroke="#FAF8F4" stroke-width="1.8"/>
            <text x="${x}" y="${y + dy}" text-anchor="middle" font-family="var(--serif)" font-size="13" font-weight="600" fill="#1C1917">${t}</text>
            <text x="${x}" y="${y + dy + (dy < 0 ? 13 : 13)}" text-anchor="middle" font-size="10" fill="#78716C">${sub}</text>
          `).join("")}
        </svg>
        <figcaption>The Suffolk–London Shave/Shafe route, from the 1738/9 Ashfield bond hypothesis to John Shafe's life in Southwark (1841–1890).</figcaption>
      </figure>
    `;
  }

  function somersetVignetteSvg() {
    return `
      <figure class="vignette-card">
        <svg viewBox="0 0 640 165" width="100%" aria-label="Exmoor and Somerset to London route diagram">
          <defs>
            <marker id="arr-som" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 Z" fill="#4C7551" />
            </marker>
          </defs>
          <path d="M 62 90 Q 145 50 220 76 T 396 86 Q 485 92 560 72"
                fill="none" stroke="#4C7551" stroke-width="2" stroke-dasharray="5 5" marker-end="url(#arr-som)" />
          <!-- Coastal hill hint -->
          <path d="M 28 110 Q 62 82 96 110 Z" fill="#C7D9C6" opacity="0.6"/>
          ${[
            [62, 90, "Culbone, Exmoor", "1746–1788", 28],
            [208, 74, "West Monkton", "1825–1861", -24],
            [330, 84, "Creech St Michael", "1871 · 1883", 28],
            [452, 82, "Wandsworth Asylum", "1881 attendant", -24],
            [564, 72, "Battersea & Hatcham", "1886–1891", 28],
          ].map(([x, y, t, sub, dy]) => `
            <circle cx="${x}" cy="${y}" r="5.5" fill="#4C7551" stroke="#FAF8F4" stroke-width="1.8"/>
            <text x="${x}" y="${y + dy}" text-anchor="middle" font-family="var(--serif)" font-size="12.5" font-weight="600" fill="#1C1917">${t}</text>
            <text x="${x}" y="${y + dy + 13}" text-anchor="middle" font-size="10" fill="#78716C">${sub}</text>
          `).join("")}
        </svg>
        <figcaption>The Kindon–Kingdon migration from coastal Exmoor to South London, uncovered by reading “Cubrnet” as Culbone on the 1851 census.</figcaption>
      </figure>
    `;
  }

  function loadChecked() {
    try { return JSON.parse(localStorage.getItem("shafe_xmas_2026_q") || "{}"); } catch { return {}; }
  }
  function saveChecked(obj) {
    try { localStorage.setItem("shafe_xmas_2026_q", JSON.stringify(obj)); } catch {}
  }

  window.SummaryView = {
    render(container, ctx) {
      const { data, app } = ctx;
      const docMap = Object.fromEntries(data.documents.map((d) => [d.id, d]));
      const stats = data.meta.stats;
      const checked = loadChecked();

      ctx.topCenter.innerHTML = "";
      ctx.bottomRight.innerHTML = "";

      container.innerHTML = "";
      const scroller = document.createElement("div");
      scroller.className = "scroll-view";
      const wrap = document.createElement("article");
      wrap.className = "chronicle-wrap";

      wrap.innerHTML = `
        <header class="chronicle-hero">
          <div class="chronicle-kicker">Christmas 2026 · Private Family Edition</div>
          <h1>The Shafe, Hayter, Philpott &amp; Weeden Chronicle</h1>
          <p class="hero-sub">Three centuries of parish registers, wartime letters, migration stories, and open questions — gathered from Famtree7.gno</p>
          <div class="stat-strip">
            <div class="stat-cell"><strong>${stats.individuals}</strong><span>People</span></div>
            <div class="stat-cell"><strong>${stats.maxGenerations}</strong><span>Generations</span></div>
            <div class="stat-cell"><strong>${stats.documents}</strong><span>Local Scans</span></div>
            <div class="stat-cell"><strong>${stats.earliestYear}–2020</strong><span>Time Span</span></div>
          </div>
        </header>

        <nav class="chapter-nav" aria-label="Chapters">
          ${data.chapters.map((c) => `<button type="button" class="chip-btn" data-jump="${c.id}">${app.esc(c.label.split("·")[0].trim())}</button>`).join("")}
          <button type="button" class="chip-btn" data-jump="xmas-questions">Christmas Questions</button>
        </nav>

        <div id="chapters-mount"></div>

        <section class="questions-box" id="xmas-questions">
          <h2>Questions for the Christmas Table</h2>
          <p>Some of our best leads now live in family memory rather than archives. Tick them off as clues turn up (saved locally in this browser).</p>
          <div id="q-list"></div>
        </section>
      `;

      const chMount = wrap.querySelector("#chapters-mount");
      data.chapters.forEach((ch) => {
        const sec = document.createElement("section");
        sec.className = "chapter-block";
        sec.id = ch.id;

        const docsHtml = (ch.docIds || [])
          .map((id) => docMap[id])
          .filter(Boolean)
          .map((d) => `<button type="button" class="inline-doc-fig" data-doc="${d.id}"><img src="${d.thumb}" alt="${app.esc(d.title)}" loading="lazy"/><span>${app.esc(d.title)}</span></button>`)
          .join("");

        const vignette = ch.vignette === "suffolk" ? suffolkVignetteSvg() : ch.vignette === "somerset" ? somersetVignetteSvg() : "";

        sec.innerHTML = `
          <div class="chapter-label">${app.esc(ch.label)}</div>
          <h2>${app.esc(ch.title)}</h2>
          ${ch.paragraphs.map((p) => `<p>${app.esc(p)}</p>`).join("")}
          ${vignette}
          ${docsHtml ? `<div class="inline-doc-strip">${docsHtml}</div>` : ""}
        `;
        sec.querySelectorAll("[data-doc]").forEach((b) => b.addEventListener("click", () => app.openLightbox(b.dataset.doc)));
        chMount.appendChild(sec);
      });

      const qList = wrap.querySelector("#q-list");
      data.christmasQuestions.forEach((q) => {
        const lbl = document.createElement("label");
        lbl.className = `q-item${checked[q.id] ? " checked" : ""}`;
        lbl.innerHTML = `
          <input type="checkbox" ${checked[q.id] ? "checked" : ""} />
          <div>
            <span class="q-cat">${app.esc(q.category)}</span>
            <span class="q-text">${app.esc(q.text)}</span>
          </div>
        `;
        lbl.querySelector("input").addEventListener("change", (e) => {
          checked[q.id] = e.target.checked;
          lbl.classList.toggle("checked", e.target.checked);
          saveChecked(checked);
        });
        qList.appendChild(lbl);
      });

      wrap.querySelectorAll("[data-jump]").forEach((b) => {
        b.addEventListener("click", () => {
          const target = wrap.querySelector(`#${b.dataset.jump}`);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });

      scroller.appendChild(wrap);
      container.appendChild(scroller);
    },
  };
})();
