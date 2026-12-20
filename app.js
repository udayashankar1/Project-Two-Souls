(() => {
  "use strict";

  const data = window.PROJECT_DATA;
  if (!data) {
    document.getElementById("mainContent").innerHTML = `
      <div class="empty-state">
        <h3>Missing Asset Manifest</h3>
        <p>Run <code>Update-Gallery.bat</code> to generate <code>assets-data.js</code>.</p>
      </div>`;
    return;
  }

  // Safely URL-encode every path segment (handles spaces, '&', etc. on both file:// and GitHub Pages)
  function encodeAssetPath(rawPath) {
    return rawPath
      .split("/")
      .map((seg) => (seg === ".." || seg === "." ? seg : encodeURIComponent(seg)))
      .join("/");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function findPoster(nameKey) {
    const posters = data.posters || [];
    const target = String(nameKey).toLowerCase();
    return (
      posters.find((p) => p.name.toLowerCase() === target) ||
      posters.find((p) => p.fileName.toLowerCase().startsWith(target + ".")) ||
      null
    );
  }

  // Set header logo image from Poster/logo.png
  const logoAsset = findPoster("logo");
  const brandLogoImg = document.getElementById("brandLogoImg");
  if (logoAsset && brandLogoImg) {
    brandLogoImg.src = encodeAssetPath(logoAsset.path);
  }

  // =========================================================================
  // Tab Registry (Exact requested order:
  // Gameplay & Concept -> Story -> Characters -> Maps -> Vehicles -> Asset List [disabled])
  // =========================================================================
  const TABS = [
    {
      id: "gameplay-concept",
      label: "Gameplay & Concept",
      count: null,
      showSearch: false,
      disabled: false,
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
        <rect x="3" y="3" width="18" height="18" rx="2.5"/>
        <path d="M7 8h10M7 12h10M7 16h6" stroke-linecap="round"/>
      </svg>`
    },
    {
      id: "story",
      label: "Story",
      count: `${data.chapters.length} Ch`,
      showSearch: true,
      disabled: false,
      searchPlaceholder: "Filter chapters or page #...",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
      </svg>`
    },
    {
      id: "characters",
      label: "Characters",
      count: data.characters.length,
      showSearch: true,
      disabled: false,
      searchPlaceholder: "Search characters...",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
        <circle cx="9" cy="7" r="4"/>
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
      </svg>`
    },
    {
      id: "maps",
      label: "Maps",
      count: data.maps.length,
      showSearch: true,
      disabled: false,
      searchPlaceholder: "Filter maps...",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
        <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/>
        <line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>
      </svg>`
    },
    {
      id: "vehicles",
      label: "Vehicles",
      count: data.vehicles.length,
      showSearch: true,
      disabled: false,
      searchPlaceholder: "Filter vehicles...",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
        <path d="M5 17H3a1 1 0 0 1-1-1v-4l2.4-5.2A2 2 0 0 1 6.2 5.5h11.6a2 2 0 0 1 1.8 1.3L22 12v4a1 1 0 0 1-1 1h-2"/>
        <circle cx="7" cy="17" r="2.2"/><circle cx="17" cy="17" r="2.2"/>
        <line x1="9.2" y1="17" x2="14.8" y2="17"/>
      </svg>`
    },
    {
      id: "asset-list",
      label: "Asset List",
      count: null,
      showSearch: false,
      disabled: true,
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
        <polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
      </svg>`
    }
  ];

  // Application State
  const state = {
    activeTab: "gameplay-concept",
    selectedChapterId: null,
    storyViewMode: "strip",
    singlePageIndex: 0,
    charGridLarge: false,
    searchQuery: ""
  };

  // DOM References
  const tabNav = document.getElementById("tabNav");
  const mainContent = document.getElementById("mainContent");
  const headerActions = document.getElementById("headerActions");
  const searchInput = document.getElementById("searchInput");
  const searchClear = document.getElementById("searchClear");
  const footerMeta = document.getElementById("footerMeta");
  const backToTop = document.getElementById("backToTop");

  // Branding & Footer Info (Santa Monica Studio Bold + Light wordmark)
  document.getElementById("projectTitle").innerHTML = `<strong>Project 2</strong> <span>Souls</span>`;
  document.getElementById("projectSubtitle").textContent = data.projectSubtitle || "Echo of Two Worlds";
  const totalStoryPages = data.chapters.reduce((sum, ch) => sum + ch.pageCount, 0);
  footerMeta.textContent = `${data.characters.length} Characters • ${data.maps.length} Maps • ${data.chapters.length} Story Chapter (${totalStoryPages} Pages) • ${data.vehicles.length} Vehicle • Updated ${data.updatedAt}`;

  // =========================================================================
  // Hash Routing
  // =========================================================================
  function parseHash() {
    const raw = window.location.hash.replace(/^#/, "").trim();
    if (!raw) {
      state.activeTab = "gameplay-concept";
      state.selectedChapterId = null;
      return;
    }
    const [tabId, subId] = raw.split("/");
    const validTab = TABS.find((t) => t.id === tabId && !t.disabled);
    state.activeTab = validTab ? validTab.id : "gameplay-concept";
    if (state.activeTab === "story" && subId) {
      const ch = data.chapters.find((c) => c.id === subId);
      state.selectedChapterId = ch ? ch.id : null;
      state.singlePageIndex = 0;
    } else {
      state.selectedChapterId = null;
    }
  }

  function navigateTo(tabId, chapterId = null) {
    const targetTab = TABS.find((t) => t.id === tabId);
    if (!targetTab || targetTab.disabled) return;
    const targetHash = chapterId ? `#${tabId}/${chapterId}` : `#${tabId}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      state.activeTab = tabId;
      state.selectedChapterId = chapterId;
      renderAll();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  window.addEventListener("hashchange", () => {
    state.searchQuery = "";
    searchInput.value = "";
    searchClear.hidden = true;
    parseHash();
    renderAll();
    window.scrollTo({ top: 0 });
  });

  // =========================================================================
  // Render Navigation Bar
  // =========================================================================
  function renderTabs() {
    tabNav.innerHTML = TABS.map((tab) => {
      const isActive = state.activeTab === tab.id;
      const countHtml = tab.count !== null ? `<span class="tab-count">${escapeHtml(tab.count)}</span>` : "";
      const soonHtml = tab.disabled ? `<span class="tab-soon">Soon</span>` : "";
      return `
        <button type="button"
          class="tab-btn ${isActive ? "active" : ""} ${tab.disabled ? "is-disabled" : ""}"
          role="tab"
          aria-selected="${isActive}"
          ${tab.disabled ? 'disabled aria-disabled="true" tabindex="-1"' : ""}
          data-tab="${tab.id}">
          ${tab.icon}
          <span>${escapeHtml(tab.label)}</span>
          ${countHtml}${soonHtml}
        </button>`;
    }).join("");

    tabNav.querySelectorAll(".tab-btn:not(:disabled)").forEach((btn) => {
      btn.addEventListener("click", () => {
        navigateTo(btn.dataset.tab);
      });
    });

    const activeTabObj = TABS.find((t) => t.id === state.activeTab);
    const showSearch = activeTabObj ? activeTabObj.showSearch : false;
    headerActions.classList.toggle("hidden-search", !showSearch);
    if (showSearch) {
      searchInput.placeholder = activeTabObj.searchPlaceholder || "Search...";
    }
  }

  // =========================================================================
  // Tab 1: Gameplay & Concept (Default Main Page)
  // =========================================================================
  let sectionObserver = null;

  function renderGameplayConcept() {
    const lbItems = [];
    function registerArt(key, title, badge) {
      const asset = findPoster(key);
      if (!asset) return null;
      const idx = lbItems.length;
      lbItems.push({
        title,
        badge,
        fileName: asset.fileName,
        src: encodeAssetPath(asset.path)
      });
      return { asset, idx };
    }

    function artHtml(entry, ratioClass, label = "Inspect") {
      if (!entry) return "";
      return `
        <div class="art-frame ${ratioClass}" data-lb-idx="${entry.idx}" tabindex="0" role="button" aria-label="Inspect ${escapeHtml(entry.asset.name)}">
          <img src="${encodeAssetPath(entry.asset.path)}" alt="${escapeHtml(entry.asset.name)}" loading="${entry.idx === 0 ? "eager" : "lazy"}" decoding="async" />
          <span class="poster-zoom-hint">${escapeHtml(label)} ↗</span>
        </div>`;
    }

    const poster = registerArt("poster", "Echo of Two Worlds — Key Art Poster", "Key Art");
    const emblem = registerArt("logo",   "Project 2 Souls — Official Emblem Artwork", "Logo");
    const img2   = registerArt("2",  "The Core Idea — Living & Dead Worlds", "Core Idea");
    const img3   = registerArt("3",  "The Goa-Inspired Region — Landmarks", "World");
    const img4   = registerArt("4",  "The Goa-Inspired Region — Interiors & Coast", "World");
    const img1   = registerArt("1",  "Exploration & Travel — Inside the Police Vehicle", "Exploration");
    const img5   = registerArt("5",  "Exploration & Travel — Ishita on the Roof", "Exploration");
    const img6   = registerArt("6",  "No-UI Navigation — Manual Map", "Navigation");
    const img7   = registerArt("7",  "No-UI Navigation — Ishita Guiding at Intersections", "Navigation");
    const img8   = registerArt("8",  "Crime & Law — Investigations & Checkpoints", "Crime & Law");
    const img9   = registerArt("9",  "Crime & Law — Moral Choices & Consequences", "Crime & Law");
    const img10  = registerArt("10", "The Dead & Paranormal — Restless Spirits", "Paranormal");
    const img11  = registerArt("11", "The Dead & Paranormal — Corrupted Ghosts", "Paranormal");
    const img12  = registerArt("12", "Stealth or Direct Action — Combat & Ishita", "Action");
    const img13  = registerArt("13", "Stealth or Direct Action — Tactical Infiltration", "Stealth");
    const img14  = registerArt("14", "Stealth or Direct Action — Spectral Distractions", "Stealth");
    const img15  = registerArt("15", "Secrets & Side Activities", "Side Activities");
    const img16  = registerArt("16", "Echo of Two Worlds — Coastal Highway at Night", "Finale");

    const jumpSections = [
      { id: "sec-overview", label: "Overview" },
      { id: "sec-core-idea", label: "Core Idea" },
      { id: "sec-world", label: "The World" },
      { id: "sec-exploration", label: "Exploration" },
      { id: "sec-navigation", label: "Navigation" },
      { id: "sec-crime", label: "Crime & Law" },
      { id: "sec-paranormal", label: "Paranormal" },
      { id: "sec-stealth", label: "Stealth & Action" },
      { id: "sec-secrets", label: "Secrets" }
    ];

    const dividerHtml = `<hr class="section-divider" />`;

    mainContent.innerHTML = `
      <div class="concept-page">
        <!-- Interactive Section Jump Strip -->
        <nav class="section-jump-bar" aria-label="Concept Sections">
          <span class="jump-label">Sections</span>
          ${jumpSections
            .map(
              (s, i) =>
                `<button type="button" class="jump-pill ${i === 0 ? "active" : ""}" data-jump="${s.id}">${escapeHtml(s.label)}</button>`
            )
            .join("")}
        </nav>

        <!-- 01 / Studio Hero & Overview -->
        <section class="studio-hero concept-section" id="sec-overview">
          <div class="studio-hero-top">
            <div class="hero-brand-lockup">
              <span class="hero-kicker">Project 2 Souls — Gameplay &amp; Concept</span>
              <h1 class="hero-display-title"><strong>Echo of Two</strong> <span>Worlds</span></h1>
            </div>
            <div class="hero-tags">
              <span class="studio-chip highlight">Crime &amp; Paranormal</span>
              <span class="studio-chip">Open-World Goa</span>
              <span class="studio-chip">Narrative Single-Player</span>
            </div>
          </div>

          ${artHtml(poster, "ratio-16x9", "Inspect Poster")}

          <div class="concept-overview-grid">
            <div class="overview-panel">
              <div class="studio-heading" style="margin-bottom: 20px;">
                <div class="concept-block-kicker">01 — Overview</div>
                <h2 class="editorial-title">Premise &amp; <span>Vision</span></h2>
              </div>
              <p class="concept-lead">Echo of Two Worlds is a narrative-driven, open-world crime and paranormal adventure set in a Goa-inspired region of India. You play Vikrant, an IPS inspector with a corrupt past, who is transferred from Delhi to a coastal district ruled by gangs. When a prison break turns into a manhunt and an explosion takes his wife Ishita, she returns as a ghost that only he can see. Vikrant works the law and the criminals around it, and he and Ishita also step into the world of the dead whenever the haunting of this place reveals itself. Together they uncover what is wrong with this place.</p>
            </div>

            <aside class="emblem-dossier" aria-label="Project Emblem and Summary">
              ${
                emblem
                  ? `<div class="emblem-showcase" data-lb-idx="${emblem.idx}" tabindex="0" role="button" aria-label="Inspect Project 2 Souls Logo">
                      <img src="${encodeAssetPath(emblem.asset.path)}" alt="Project 2 Souls Official Emblem" decoding="async" />
                      <div class="emblem-caption">
                        <span><strong>Project 2</strong> Souls Logo</span>
                        <span>Inspect ↗</span>
                      </div>
                    </div>`
                  : ""
              }
              <div class="spec-body">
                <h2 class="spec-card-title">At a Glance</h2>
                <ul class="spec-list">
                  <li class="spec-row">
                    <span class="spec-label">Project</span>
                    <span class="spec-value">Project 2 Souls — Echo of Two Worlds</span>
                  </li>
                  <li class="spec-row">
                    <span class="spec-label">Genre</span>
                    <span class="spec-value">Narrative Open-World Crime &amp; Paranormal</span>
                  </li>
                  <li class="spec-row">
                    <span class="spec-label">Setting</span>
                    <span class="spec-value">Goa-Inspired Coastal Region, India</span>
                  </li>
                  <li class="spec-row">
                    <span class="spec-label">Protagonist &amp; Companion</span>
                    <span class="spec-value">Inspector Vikrant &amp; Ishita</span>
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </section>

        ${dividerHtml}

        <!-- 02 / The Core Idea (Image 2) -->
        <section class="editorial-split concept-section" id="sec-core-idea">
          <div class="editorial-copy">
            <div class="studio-heading">
              <div class="concept-block-kicker">02 — Concept Pillar</div>
              <h2 class="editorial-title">The Core <span>Idea</span></h2>
            </div>
            <ul class="editorial-bullets">
              <li><strong>The living world:</strong> gangs, drug cartels, checkpoints, crime scenes, and the moral grey of a cop who can be paid to look away.</li>
              <li><strong>The dead world:</strong> wandering spirits with unfinished wishes, haunted places, and corrupted ghosts.</li>
            </ul>
          </div>
          ${artHtml(img2, "ratio-4x3", "Inspect")}
        </section>

        ${dividerHtml}

        <!-- 03 / The World (Images 3 & 4) -->
        <section class="editorial-stack concept-section" id="sec-world">
          <div class="editorial-copy wide">
            <div class="studio-heading">
              <div class="concept-block-kicker">03 — Setting &amp; Environments</div>
              <h2 class="editorial-title">Goa-Inspired <span>Open World</span></h2>
            </div>
            <p class="editorial-text">The game takes place across a large, Goa-inspired region that you explore on foot and by police vehicle, with Ishita as your companion. The environments include:</p>
          </div>

          <ul class="editorial-bullets two-col">
            <li>Golden coastlines and beach roads with palm trees and fishing villages.</li>
            <li>Dense, rainy monsoon forests, including the feared Pernem Forest.</li>
            <li>Red laterite plateaus, mining roads, paddy fields and quiet villages.</li>
            <li>Whitewashed churches, old roadside cafes, a crumbling sea fort and the walled Aguada Prison.</li>
            <li>An abandoned town that the locals warn you to stay away from.</li>
          </ul>

          <p class="editorial-text" style="max-width: 900px;">The world is one continuous open map with a time-and-day cycle, so crime and the paranormal exist side by side wherever you go.</p>

          <div class="art-grid-2">
            ${artHtml(img3, "ratio-3x2", "Inspect")}
            ${artHtml(img4, "ratio-3x2", "Inspect")}
          </div>
        </section>

        <!-- Gameplay Section Banner -->
        <div class="chapter-banner">
          <div class="chapter-banner-left">
            <span class="hero-kicker">Core Systems</span>
            <h2 class="chapter-banner-title">Gameplay <span>Systems</span></h2>
          </div>
          <span class="chapter-banner-note">6 Core Pillars • Exploration, Crime &amp; Paranormal</span>
        </div>

        <!-- 04 / Exploration and Travel (Images 1 & 5) -->
        <section class="editorial-stack concept-section" id="sec-exploration">
          <div class="editorial-copy wide">
            <div class="studio-heading">
              <div class="concept-block-kicker">04 — Mobility</div>
              <h2 class="editorial-title">Exploration <span>and Travel</span></h2>
            </div>
            <p class="editorial-text">You explore the region on foot and by police vehicle. Ishita travels with you, sitting beside you, in the back seat, or on top of the car.</p>
          </div>
          <div class="art-grid-2">
            ${artHtml(img1, "ratio-16x10", "Inspect")}
            ${artHtml(img5, "ratio-16x10", "Inspect")}
          </div>
        </section>

        ${dividerHtml}

        <!-- 05 / Manual Map & Spectral Guidance (Images 6 & 7) -->
        <section class="editorial-stack concept-section" id="sec-navigation">
          <div class="editorial-copy wide">
            <div class="studio-heading">
              <div class="concept-block-kicker">05 — Diegetic Navigation</div>
              <h2 class="editorial-title">Guided <span>by Ishita</span></h2>
            </div>
            <p class="editorial-text">The game has no navigation UI. Vikrant must open the map manually each time to identify points of interest. Ishita then guides him by appearing at road intersections and standing in the direction the player needs to take, pointing toward the correct path.</p>
          </div>
          <div class="art-grid-2">
            ${artHtml(img6, "ratio-4x3", "Inspect")}
            ${artHtml(img7, "ratio-4x3", "Inspect")}
          </div>
        </section>

        ${dividerHtml}

        <!-- 06 / Crime and Law (Images 8 & 9) -->
        <section class="editorial-stack concept-section" id="sec-crime">
          <div class="editorial-copy wide">
            <div class="studio-heading">
              <div class="concept-block-kicker">06 — The Living World</div>
              <h2 class="editorial-title">Crime <span>and Law</span></h2>
            </div>
            <p class="editorial-text">Players deal with drug cartels and other criminal enemies. Activities include investigating crime scenes, following missing person cases, and stopping passing vehicles for inspections while driving.</p>
            <p class="editorial-text">In certain situations, the player can choose to let criminals go in exchange for money, or arrest them and send them to jail to earn reputation stars. Vikrant’s corrupt past gives these choices weight, and they shape how the locals, the gangs and the story respond to him.</p>
          </div>
          <div class="art-grid-2">
            ${artHtml(img8, "ratio-16x9", "Inspect")}
            ${artHtml(img9, "ratio-16x9", "Inspect")}
          </div>
        </section>

        ${dividerHtml}

        <!-- 07 / The Dead and the Paranormal (Images 10 & 11) -->
        <section class="editorial-stack concept-section" id="sec-paranormal">
          <div class="editorial-copy wide">
            <div class="studio-heading">
              <div class="concept-block-kicker">07 — The Dead World</div>
              <h2 class="editorial-title">The Dead <span>and the Paranormal</span></h2>
            </div>
            <p class="editorial-text">Players encounter the dead and help fulfil their final wishes so they can find peace. Haunted houses, lonely roads and abandoned places hold restless spirits waiting for help, and they are part of the open world at all times. Players may also meet unexpected, dangerous confrontations with corrupted ghosts.</p>
          </div>
          <div class="art-grid-2">
            ${artHtml(img10, "ratio-16x9", "Inspect")}
            ${artHtml(img11, "ratio-16x9", "Inspect")}
          </div>
        </section>

        ${dividerHtml}

        <!-- 08 / Stealth or Direct Action (Images 12, 13 & 14) -->
        <section class="editorial-stack concept-section" id="sec-stealth">
          <div class="editorial-copy wide">
            <div class="studio-heading">
              <div class="concept-block-kicker">08 — Encounters</div>
              <h2 class="editorial-title">Stealth <span>or Direct Action</span></h2>
            </div>
            <p class="editorial-text">When entering enemy territory, Vikrant can approach situations through stealth or direct action, though at certain moments the choice may be restricted by the story.</p>
            <p class="editorial-text">Ishita plays a pivotal role in these encounters. At the player’s command, she can distract guards from behind, letting the player sneak up for takedowns, or create environmental distractions such as slamming doors and flickering lights. Every action Ishita performs is initially non-lethal, but as the chapters progress, things begin to change.</p>
          </div>
          <div class="art-mosaic-3">
            ${artHtml(img12, "ratio-16x9", "Inspect")}
            <div class="art-grid-2">
              ${artHtml(img13, "ratio-16x9", "Inspect")}
              ${artHtml(img14, "ratio-16x9", "Inspect")}
            </div>
          </div>
        </section>

        ${dividerHtml}

        <!-- 09 / Secrets and Side Activities (Image 15) -->
        <section class="editorial-split concept-section" id="sec-secrets">
          <div class="editorial-copy">
            <div class="studio-heading">
              <div class="concept-block-kicker">09 — Discovery</div>
              <h2 class="editorial-title">Secrets <span>and Side Activities</span></h2>
            </div>
            <p class="editorial-text">The main story is deep and narrative-driven, and it is surrounded by additional activities and secrets that unfold as players explore the region: missing person cases, haunted places, spirit wishes, gang territories and hidden clues about the place itself.</p>
          </div>
          ${artHtml(img15, "ratio-16x9", "Inspect")}
        </section>

        ${dividerHtml}

        <!-- Closing Cinematic Image 16 -->
        <section class="finale-wrap" aria-label="Closing Concept Artwork">
          ${artHtml(img16, "ratio-16x9", "Inspect Artwork")}
          <div class="finale-caption">
            <span><strong>Echo of Two</strong> Worlds</span>
            <span><strong>Project 2</strong> Souls — Concept &amp; Gameplay</span>
          </div>
        </section>

        ${dividerHtml}

        <!-- Quick Archive Directory -->
        <section class="archive-strip" aria-label="Production Archive Sections">
          <h2 class="archive-strip-title">Continue <span>Exploring</span></h2>
          <div class="archive-cards">
            <button type="button" class="archive-card" data-nav="story">
              <div class="archive-card-top">
                ${TABS[1].icon}
                <span class="archive-card-count">${data.chapters.length} Chapter • ${totalStoryPages} Pages</span>
              </div>
              <div>
                <h3 class="archive-card-name">Story</h3>
                <p class="archive-card-sub">Read Chapter 1 visual storyboards</p>
              </div>
            </button>

            <button type="button" class="archive-card" data-nav="characters">
              <div class="archive-card-top">
                ${TABS[2].icon}
                <span class="archive-card-count">${data.characters.length} Sheets</span>
              </div>
              <div>
                <h3 class="archive-card-name">Characters</h3>
                <p class="archive-card-sub">Vikrant, Ishita &amp; full cast turnarounds</p>
              </div>
            </button>

            <button type="button" class="archive-card" data-nav="maps">
              <div class="archive-card-top">
                ${TABS[3].icon}
                <span class="archive-card-count">${data.maps.length} Regions</span>
              </div>
              <div>
                <h3 class="archive-card-name">Maps</h3>
                <p class="archive-card-sub">Goa coastal landmarks &amp; wilderness</p>
              </div>
            </button>

            <button type="button" class="archive-card" data-nav="vehicles">
              <div class="archive-card-top">
                ${TABS[4].icon}
                <span class="archive-card-count">${data.vehicles.length} Concept</span>
              </div>
              <div>
                <h3 class="archive-card-name">Vehicles</h3>
                <p class="archive-card-sub">Goa Police Bolero concept blueprint</p>
              </div>
            </button>
          </div>
        </section>
      </div>
    `;

    // Bind lightbox on all concept art frames
    mainContent.querySelectorAll("[data-lb-idx]").forEach((el) => {
      const idx = Number(el.dataset.lbIdx);
      const open = () => openLightbox(lbItems, idx);
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });

    // Quick archive navigation
    mainContent.querySelectorAll(".archive-card[data-nav]").forEach((card) => {
      card.addEventListener("click", () => navigateTo(card.dataset.nav));
    });

    // Jump bar click + active scroll sync
    const jumpPills = mainContent.querySelectorAll(".jump-pill[data-jump]");
    jumpPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        const target = document.getElementById(pill.dataset.jump);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    const sectionEls = mainContent.querySelectorAll(".concept-section[id]");
    if ("IntersectionObserver" in window && sectionEls.length > 0) {
      sectionObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          if (visible.length > 0) {
            const activeId = visible[0].target.id;
            jumpPills.forEach((p) => p.classList.toggle("active", p.dataset.jump === activeId));
          }
        },
        { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.25, 0.5] }
      );
      sectionEls.forEach((sec) => sectionObserver.observe(sec));
    }
  }

  // =========================================================================
  // Tab 2: Story
  // =========================================================================
  function renderStory() {
    if (!state.selectedChapterId) {
      renderChapterSelection();
    } else {
      const chapter = data.chapters.find((c) => c.id === state.selectedChapterId);
      if (!chapter) {
        state.selectedChapterId = null;
        renderChapterSelection();
        return;
      }
      renderChapterReader(chapter);
    }
  }

  function renderChapterSelection() {
    const q = state.searchQuery.trim().toLowerCase();
    const list = q
      ? data.chapters.filter((ch) => ch.title.toLowerCase().includes(q))
      : data.chapters;

    mainContent.innerHTML = `
      <div class="section-header">
        <div>
          <div class="section-kicker">Visual Storyboard &amp; Narrative</div>
          <h1 class="section-title">Story <span>Chapters</span></h1>
          <p class="section-desc">Choose a chapter below to view every storyboard panel in sequence.</p>
        </div>
      </div>

      <div class="chapter-grid">
        ${list
          .map(
            (ch, idx) => `
          <button type="button" class="chapter-card" data-chapter="${escapeHtml(ch.id)}">
            <div class="chapter-cover">
              <img src="${encodeAssetPath(ch.cover)}" alt="${escapeHtml(ch.title)} Cover" loading="lazy" />
              <span class="chapter-cover-badge">${ch.pageCount} Pages</span>
            </div>
            <div class="chapter-body">
              <span class="chapter-kicker">Arc ${String(idx + 1).padStart(2, "0")} • Echo of Two Worlds</span>
              <h2 class="chapter-title">${escapeHtml(ch.title)}</h2>
              <p class="chapter-meta">Pages 00 – ${String(ch.pageCount - 1).padStart(2, "0")} • Scroll Strip, Page Flip, or Grid view.</p>
              <span class="chapter-cta">
                Open ${escapeHtml(ch.title)}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M5 12h14M13 5l7 7-7 7" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </span>
            </div>
          </button>`
          )
          .join("")}

        <div class="chapter-placeholder" aria-label="Future Chapters">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <rect x="3" y="3" width="18" height="18" rx="3"/>
            <path d="M12 8v8M8 12h8" stroke-linecap="round"/>
          </svg>
          <h3>More Chapters Ready</h3>
          <p>Add a new folder like <code>Story/Chapter 2</code> and run <code>Update-Gallery.bat</code> to include it here.</p>
        </div>
      </div>
    `;

    mainContent.querySelectorAll(".chapter-card").forEach((card) => {
      card.addEventListener("click", () => {
        state.singlePageIndex = 0;
        navigateTo("story", card.dataset.chapter);
      });
    });
  }

  function renderChapterReader(chapter) {
    const q = state.searchQuery.trim().toLowerCase();
    const pages = q
      ? chapter.pages.filter(
          (p, i) =>
            p.name.toLowerCase().includes(q) ||
            String(i).includes(q) ||
            `page ${p.name}`.includes(q)
        )
      : chapter.pages;

    const lightboxItems = chapter.pages.map((p, idx) => ({
      title: `${chapter.title} — Page ${p.name}`,
      badge: chapter.title,
      fileName: p.fileName,
      src: encodeAssetPath(p.path),
      originalIndex: idx
    }));

    const toolbarHtml = `
      <div class="reader-toolbar">
        <div class="reader-left">
          <button type="button" class="btn" id="backToChaptersBtn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M19 12H5M12 19l-7-7 7-7" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            All Chapters
          </button>
          <h1 class="reader-chapter-title">${escapeHtml(chapter.title)}</h1>
          <span class="reader-page-count">${chapter.pageCount} Pages</span>
        </div>

        <div class="reader-right">
          <select class="page-jump-select" id="pageJumpSelect" aria-label="Jump to page">
            ${chapter.pages
              .map(
                (p, i) =>
                  `<option value="${i}" ${state.storyViewMode === "single" && i === state.singlePageIndex ? "selected" : ""}>Page ${escapeHtml(p.name)}</option>`
              )
              .join("")}
          </select>

          <div class="segmented-control" role="group" aria-label="Reading mode">
            <button type="button" class="seg-btn ${state.storyViewMode === "strip" ? "active" : ""}" data-mode="strip">Scroll Strip</button>
            <button type="button" class="seg-btn ${state.storyViewMode === "single" ? "active" : ""}" data-mode="single">Page Flip</button>
            <button type="button" class="seg-btn ${state.storyViewMode === "grid" ? "active" : ""}" data-mode="grid">All Grid</button>
          </div>
        </div>
      </div>
    `;

    let bodyHtml = "";

    if (pages.length === 0) {
      bodyHtml = `<div class="empty-state"><h3>No matching pages</h3><p>Try searching a page number between 0 and ${chapter.pageCount - 1}.</p></div>`;
    } else if (state.storyViewMode === "strip") {
      bodyHtml = `
        <div class="story-strip">
          ${pages
            .map((p) => {
              const realIdx = chapter.pages.indexOf(p);
              return `
                <article class="story-page-card" id="story-page-${realIdx}">
                  <div class="story-page-header">
                    <span class="story-page-num">Page ${escapeHtml(String(p.name).padStart(2, "0"))} / ${String(chapter.pageCount - 1).padStart(2, "0")}</span>
                    <button type="button" class="story-page-expand" data-idx="${realIdx}">Fullscreen ↗</button>
                  </div>
                  <div class="story-page-img-wrap" data-idx="${realIdx}">
                    <img src="${encodeAssetPath(p.path)}" alt="${escapeHtml(chapter.title)} Page ${escapeHtml(p.name)}" loading="${realIdx < 3 ? "eager" : "lazy"}" decoding="async" />
                  </div>
                </article>`;
            })
            .join("")}
        </div>
      `;
    } else if (state.storyViewMode === "single") {
      const idx = Math.max(0, Math.min(state.singlePageIndex, chapter.pages.length - 1));
      state.singlePageIndex = idx;
      const current = chapter.pages[idx];
      bodyHtml = `
        <div class="single-reader">
          <div class="single-stage">
            <img id="singlePageImg" src="${encodeAssetPath(current.path)}" alt="${escapeHtml(chapter.title)} Page ${escapeHtml(current.name)}" data-idx="${idx}" />
          </div>

          <div class="single-controls">
            <button type="button" class="btn" id="singlePrevBtn" ${idx === 0 ? "disabled" : ""}>← Previous</button>
            <div class="single-progress">
              <span class="story-page-num">Page ${escapeHtml(String(current.name).padStart(2, "0"))}</span>
              <input type="range" class="single-slider" id="singleSlider" min="0" max="${chapter.pages.length - 1}" value="${idx}" aria-label="Page slider" />
              <span class="reader-page-count">${idx + 1} / ${chapter.pages.length}</span>
            </div>
            <button type="button" class="btn btn-primary" id="singleNextBtn" ${idx === chapter.pages.length - 1 ? "disabled" : ""}>Next →</button>
          </div>

          <div class="filmstrip" id="filmstrip">
            ${chapter.pages
              .map(
                (p, i) => `
              <button type="button" class="filmstrip-thumb ${i === idx ? "active" : ""}" data-idx="${i}" aria-label="Go to Page ${escapeHtml(p.name)}">
                <img src="${encodeAssetPath(p.path)}" alt="Page ${escapeHtml(p.name)}" loading="lazy" />
                <span class="filmstrip-num">${escapeHtml(p.name)}</span>
              </button>`
              )
              .join("")}
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="story-grid">
          ${pages
            .map((p) => {
              const realIdx = chapter.pages.indexOf(p);
              return `
                <article class="story-grid-item" data-idx="${realIdx}" tabindex="0" role="button" aria-label="Open Page ${escapeHtml(p.name)}">
                  <div class="story-grid-thumb">
                    <img src="${encodeAssetPath(p.path)}" alt="Page ${escapeHtml(p.name)}" loading="lazy" decoding="async" />
                  </div>
                  <div class="story-grid-caption">
                    <strong>Page ${escapeHtml(String(p.name).padStart(2, "0"))}</strong>
                    <span>${escapeHtml(p.fileName)}</span>
                  </div>
                </article>`;
            })
            .join("")}
        </div>
      `;
    }

    mainContent.innerHTML = toolbarHtml + bodyHtml;

    document.getElementById("backToChaptersBtn").addEventListener("click", () => {
      navigateTo("story");
    });

    mainContent.querySelectorAll(".seg-btn[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.storyViewMode = btn.dataset.mode;
        renderChapterReader(chapter);
      });
    });

    document.getElementById("pageJumpSelect").addEventListener("change", (e) => {
      const targetIdx = Number(e.target.value);
      if (state.storyViewMode === "single") {
        state.singlePageIndex = targetIdx;
        renderChapterReader(chapter);
      } else if (state.storyViewMode === "strip") {
        const el = document.getElementById(`story-page-${targetIdx}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        openLightbox(lightboxItems, targetIdx);
      }
    });

    if (storyScrollObserver) {
      storyScrollObserver.disconnect();
      storyScrollObserver = null;
    }

    if (state.storyViewMode === "strip") {
      mainContent.querySelectorAll(".story-page-img-wrap, .story-page-expand").forEach((el) => {
        el.addEventListener("click", () => openLightbox(lightboxItems, Number(el.dataset.idx)));
      });

      const pageJumpSelect = document.getElementById("pageJumpSelect");
      const pageCards = mainContent.querySelectorAll(".story-page-card");
      if (pageJumpSelect && pageCards.length > 0 && "IntersectionObserver" in window) {
        storyScrollObserver = new IntersectionObserver(
          (entries) => {
            const visible = entries
              .filter((entry) => entry.isIntersecting)
              .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
            if (visible.length > 0) {
              const idNum = visible[0].target.id.replace("story-page-", "");
              if (pageJumpSelect.value !== idNum) {
                pageJumpSelect.value = idNum;
              }
            }
          },
          { rootMargin: "-25% 0px -55% 0px", threshold: [0, 0.25, 0.5] }
        );
        pageCards.forEach((card) => storyScrollObserver.observe(card));
      }
    } else if (state.storyViewMode === "single") {
      document.getElementById("singlePageImg")?.addEventListener("click", (e) => {
        openLightbox(lightboxItems, Number(e.currentTarget.dataset.idx));
      });
      document.getElementById("singlePrevBtn")?.addEventListener("click", () => {
        if (state.singlePageIndex > 0) {
          state.singlePageIndex--;
          renderChapterReader(chapter);
        }
      });
      document.getElementById("singleNextBtn")?.addEventListener("click", () => {
        if (state.singlePageIndex < chapter.pages.length - 1) {
          state.singlePageIndex++;
          renderChapterReader(chapter);
        }
      });
      document.getElementById("singleSlider")?.addEventListener("input", (e) => {
        state.singlePageIndex = Number(e.target.value);
        renderChapterReader(chapter);
      });
      mainContent.querySelectorAll(".filmstrip-thumb").forEach((thumb) => {
        thumb.addEventListener("click", () => {
          state.singlePageIndex = Number(thumb.dataset.idx);
          renderChapterReader(chapter);
        });
      });
      const activeThumb = mainContent.querySelector(".filmstrip-thumb.active");
      activeThumb?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    } else {
      mainContent.querySelectorAll(".story-grid-item").forEach((item) => {
        const open = () => openLightbox(lightboxItems, Number(item.dataset.idx));
        item.addEventListener("click", open);
        item.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        });
      });
    }
  }

  // =========================================================================
  // Tab 3: Characters (Vikrant first, Ishita second, no fancy clothes, then all others)
  // =========================================================================
  function renderCharacters() {
    const q = state.searchQuery.trim().toLowerCase();
    const list = q
      ? data.characters.filter((c) => c.name.toLowerCase().includes(q))
      : data.characters;

    mainContent.innerHTML = `
      <div class="section-header">
        <div>
          <div class="section-kicker">Cast &amp; Turnaround Sheets</div>
          <h1 class="section-title">Cast &amp; <span>Characters</span></h1>
          <p class="section-desc">Lead characters Vikrant and Ishita followed by the full cast. Click any sheet to inspect full resolution with zoom &amp; pan.</p>
        </div>
        <div class="section-toolbar">
          <div class="segmented-control" role="group" aria-label="Grid size">
            <button type="button" class="seg-btn ${!state.charGridLarge ? "active" : ""}" id="charGridNormal">Standard Grid</button>
            <button type="button" class="seg-btn ${state.charGridLarge ? "active" : ""}" id="charGridLarge">Large View</button>
          </div>
        </div>
      </div>

      ${
        list.length === 0
          ? `<div class="empty-state"><h3>No matching characters</h3><p>No character name matches "${escapeHtml(state.searchQuery)}".</p></div>`
          : `<div class="character-grid ${state.charGridLarge ? "large-view" : ""}" id="characterGrid">
              ${list
                .map((char, idx) => {
                  const num = String(idx + 1).padStart(2, "0");
                  return `
                    <article class="character-card" data-idx="${idx}" tabindex="0" role="button" aria-label="View ${escapeHtml(char.name)}">
                      <div class="character-media">
                        <img src="${encodeAssetPath(char.path)}" alt="${escapeHtml(char.name)}" loading="lazy" decoding="async" />
                        <span class="card-hover-pill">Inspect</span>
                      </div>
                      <div class="character-info">
                        <h2 class="character-name">${escapeHtml(char.name)}</h2>
                        <span class="character-index">#${num}</span>
                      </div>
                    </article>`;
                })
                .join("")}
            </div>`
      }
    `;

    document.getElementById("charGridNormal")?.addEventListener("click", () => {
      state.charGridLarge = false;
      renderCharacters();
    });
    document.getElementById("charGridLarge")?.addEventListener("click", () => {
      state.charGridLarge = true;
      renderCharacters();
    });

    const lightboxItems = list.map((c) => ({
      title: c.name,
      badge: "Character",
      fileName: c.fileName,
      src: encodeAssetPath(c.path)
    }));

    mainContent.querySelectorAll(".character-card").forEach((card) => {
      const open = () => openLightbox(lightboxItems, Number(card.dataset.idx));
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  }

  // =========================================================================
  // Tab 4: Maps
  // =========================================================================
  function renderMaps() {
    const q = state.searchQuery.trim().toLowerCase();
    const list = q
      ? data.maps.filter((m) => m.name.toLowerCase().includes(q))
      : data.maps;

    mainContent.innerHTML = `
      <div class="section-header">
        <div>
          <div class="section-kicker">World Geography • Goa</div>
          <h1 class="section-title">Game <span>Maps</span></h1>
          <p class="section-desc">Explore both regions of the Goa-inspired world. Click any map to open the interactive zoom &amp; pan inspector.</p>
        </div>
      </div>

      ${
        list.length === 0
          ? `<div class="empty-state"><h3>No matching maps</h3><p>No map matches "${escapeHtml(state.searchQuery)}".</p></div>`
          : `<div class="maps-grid">
              ${list
                .map(
                  (m, idx) => `
                  <article class="map-card">
                    <div class="map-media" data-idx="${idx}" tabindex="0" role="button" aria-label="Explore ${escapeHtml(m.name)}">
                      <img src="${encodeAssetPath(m.path)}" alt="${escapeHtml(m.name)}" loading="lazy" decoding="async" />
                    </div>
                    <div class="map-footer">
                      <div>
                        <span class="map-badge">Map ${String(idx + 1).padStart(2, "0")}</span>
                        <h2 class="map-title">${escapeHtml(m.name)}</h2>
                        <p class="map-sub">${escapeHtml(m.fileName)}</p>
                      </div>
                      <button type="button" class="btn btn-primary map-explore-btn" data-idx="${idx}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5M11 8v6M8 11h6" stroke-linecap="round"/>
                        </svg>
                        Zoom &amp; Explore
                      </button>
                    </div>
                  </article>`
                )
                .join("")}
            </div>`
      }
    `;

    const lightboxItems = list.map((m, idx) => ({
      title: m.name,
      badge: `Map ${idx + 1}`,
      fileName: m.fileName,
      src: encodeAssetPath(m.path)
    }));

    mainContent.querySelectorAll(".map-media, .map-explore-btn").forEach((el) => {
      el.addEventListener("click", () => openLightbox(lightboxItems, Number(el.dataset.idx)));
    });
  }

  // =========================================================================
  // Tab 5: Vehicles
  // =========================================================================
  function renderVehicles() {
    const q = state.searchQuery.trim().toLowerCase();
    const list = q
      ? data.vehicles.filter((v) => v.name.toLowerCase().includes(q))
      : data.vehicles;

    mainContent.innerHTML = `
      <div class="section-header">
        <div>
          <div class="section-kicker">Vehicle Concepts • Arts/Vehicle</div>
          <h1 class="section-title">Patrol <span>Vehicles</span></h1>
          <p class="section-desc">Vehicle concepts and turnaround sheets for the Goa district. Click to inspect details at full scale.</p>
        </div>
      </div>

      ${
        list.length === 0
          ? `<div class="empty-state"><h3>No vehicles found</h3><p>Add images to <code>Arts/Vehicle</code> and run <code>Update-Gallery.bat</code>.</p></div>`
          : `<div class="maps-grid">
              ${list
                .map(
                  (v, idx) => `
                  <article class="map-card">
                    <div class="map-media" data-idx="${idx}" tabindex="0" role="button" aria-label="Inspect ${escapeHtml(v.name)}">
                      <img src="${encodeAssetPath(v.path)}" alt="${escapeHtml(v.name)}" loading="lazy" decoding="async" />
                    </div>
                    <div class="map-footer">
                      <div>
                        <span class="map-badge">Vehicle ${String(idx + 1).padStart(2, "0")}</span>
                        <h2 class="map-title">${escapeHtml(v.name)}</h2>
                        <p class="map-sub">${escapeHtml(v.fileName)}</p>
                      </div>
                      <button type="button" class="btn btn-primary map-explore-btn" data-idx="${idx}">
                        Inspect Blueprint
                      </button>
                    </div>
                  </article>`
                )
                .join("")}
            </div>`
      }
    `;

    const lightboxItems = list.map((v) => ({
      title: v.name,
      badge: "Vehicle",
      fileName: v.fileName,
      src: encodeAssetPath(v.path)
    }));

    mainContent.querySelectorAll(".map-media, .map-explore-btn").forEach((el) => {
      el.addEventListener("click", () => openLightbox(lightboxItems, Number(el.dataset.idx)));
    });
  }

  let storyScrollObserver = null;

  // =========================================================================
  // Render Dispatcher
  // =========================================================================
  function renderAll() {
    if (storyScrollObserver) {
      storyScrollObserver.disconnect();
      storyScrollObserver = null;
    }
    if (sectionObserver) {
      sectionObserver.disconnect();
      sectionObserver = null;
    }
    renderTabs();
    switch (state.activeTab) {
      case "gameplay-concept":
        renderGameplayConcept();
        break;
      case "story":
        renderStory();
        break;
      case "characters":
        renderCharacters();
        break;
      case "maps":
        renderMaps();
        break;
      case "vehicles":
        renderVehicles();
        break;
      default:
        renderGameplayConcept();
    }
  }

  // Search handling
  searchInput.addEventListener("input", () => {
    state.searchQuery = searchInput.value;
    searchClear.hidden = !state.searchQuery;
    renderAll();
  });

  searchClear.addEventListener("click", () => {
    state.searchQuery = "";
    searchInput.value = "";
    searchClear.hidden = true;
    renderAll();
    searchInput.focus();
  });

  // Back-to-top visibility
  window.addEventListener("scroll", () => {
    backToTop.hidden = window.scrollY < 420;
  });
  backToTop.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // =========================================================================
  // Universal Full-Screen Lightbox with Zoom & Pan
  // =========================================================================
  const lightbox = document.getElementById("lightbox");
  const lightboxBackdrop = document.getElementById("lightboxBackdrop");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxTitle = document.getElementById("lightboxTitle");
  const lightboxBadge = document.getElementById("lightboxBadge");
  const lightboxCounter = document.getElementById("lightboxCounter");
  const lightboxFilename = document.getElementById("lightboxFilename");
  const lightboxCanvas = document.getElementById("lightboxCanvas");
  const lightboxPrev = document.getElementById("lightboxPrev");
  const lightboxNext = document.getElementById("lightboxNext");
  const zoomLevelEl = document.getElementById("zoomLevel");

  const lb = {
    open: false,
    items: [],
    index: 0,
    scale: 1,
    panX: 0,
    panY: 0,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0
  };

  function applyTransform() {
    lightboxImg.style.transform = `translate3d(${lb.panX}px, ${lb.panY}px, 0) scale(${lb.scale})`;
    zoomLevelEl.textContent = `${Math.round(lb.scale * 100)}%`;
    lightboxCanvas.classList.toggle("zoomed", lb.scale > 1.01);
  }

  function resetZoom() {
    lb.scale = 1;
    lb.panX = 0;
    lb.panY = 0;
    applyTransform();
  }

  function setZoom(nextScale) {
    lb.scale = Math.max(1, Math.min(4.5, nextScale));
    if (lb.scale === 1) {
      lb.panX = 0;
      lb.panY = 0;
    }
    applyTransform();
  }

  function renderLightboxItem() {
    const item = lb.items[lb.index];
    if (!item) return;
    resetZoom();
    lightboxImg.src = item.src;
    lightboxImg.alt = item.title;
    lightboxTitle.textContent = item.title;
    lightboxBadge.textContent = item.badge || "Asset";
    lightboxCounter.textContent = `${lb.index + 1} / ${lb.items.length}`;
    lightboxFilename.textContent = item.fileName || "";
    const multi = lb.items.length > 1;
    lightboxPrev.hidden = !multi;
    lightboxNext.hidden = !multi;
  }

  function openLightbox(items, index = 0) {
    lb.items = items;
    lb.index = index;
    lb.open = true;
    renderLightboxItem();
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lb.open = false;
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    resetZoom();
  }

  function stepLightbox(delta) {
    if (lb.items.length <= 1) return;
    lb.index = (lb.index + delta + lb.items.length) % lb.items.length;
    renderLightboxItem();
  }

  document.getElementById("lightboxClose").addEventListener("click", closeLightbox);
  lightboxBackdrop.addEventListener("click", closeLightbox);
  lightboxPrev.addEventListener("click", () => stepLightbox(-1));
  lightboxNext.addEventListener("click", () => stepLightbox(1));
  document.getElementById("zoomInBtn").addEventListener("click", () => setZoom(lb.scale + 0.4));
  document.getElementById("zoomOutBtn").addEventListener("click", () => setZoom(lb.scale - 0.4));
  document.getElementById("zoomResetBtn").addEventListener("click", resetZoom);

  lightboxCanvas.addEventListener(
    "wheel",
    (e) => {
      if (!lb.open) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      setZoom(lb.scale + delta);
    },
    { passive: false }
  );

  lightboxCanvas.addEventListener("dblclick", () => {
    if (lb.scale > 1.05) resetZoom();
    else setZoom(2.2);
  });

  lightboxCanvas.addEventListener("pointerdown", (e) => {
    if (lb.scale <= 1.01) return;
    lb.dragging = true;
    lb.dragStartX = e.clientX - lb.panX;
    lb.dragStartY = e.clientY - lb.panY;
    lightboxCanvas.classList.add("dragging");
    lightboxCanvas.setPointerCapture(e.pointerId);
  });

  lightboxCanvas.addEventListener("pointermove", (e) => {
    if (!lb.dragging) return;
    lb.panX = e.clientX - lb.dragStartX;
    lb.panY = e.clientY - lb.dragStartY;
    applyTransform();
  });

  const endDrag = () => {
    lb.dragging = false;
    lightboxCanvas.classList.remove("dragging");
  };
  lightboxCanvas.addEventListener("pointerup", endDrag);
  lightboxCanvas.addEventListener("pointercancel", endDrag);

  document.addEventListener("keydown", (e) => {
    if (document.activeElement === searchInput) return;

    if (lb.open) {
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") stepLightbox(-1);
      else if (e.key === "ArrowRight") stepLightbox(1);
      else if (e.key === "+" || e.key === "=") setZoom(lb.scale + 0.35);
      else if (e.key === "-") setZoom(lb.scale - 0.35);
      else if (e.key === "0") resetZoom();
      return;
    }

    if (state.activeTab === "story" && state.selectedChapterId && state.storyViewMode === "single") {
      const ch = data.chapters.find((c) => c.id === state.selectedChapterId);
      if (!ch) return;
      if (e.key === "ArrowLeft" && state.singlePageIndex > 0) {
        state.singlePageIndex--;
        renderChapterReader(ch);
      } else if (e.key === "ArrowRight" && state.singlePageIndex < ch.pages.length - 1) {
        state.singlePageIndex++;
        renderChapterReader(ch);
      }
    }
  });

  // Boot
  parseHash();
  renderAll();
})();
