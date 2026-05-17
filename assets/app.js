/* =========================================================
   How Prompts Work — App logic
   ========================================================= */

(function () {
  "use strict";

  // -------------------------------------------------------
  // 1. Scroll progress + active chapter in sidebar
  // -------------------------------------------------------
  const progressFill = document.getElementById("progressFill");
  const progressPercent = document.getElementById("progressPercent");
  const navLinks = document.querySelectorAll(".sidebar-nav a");
  const chapters = document.querySelectorAll(".chapter");

  function updateProgress() {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
    progressFill.style.width = pct + "%";
    progressPercent.textContent = Math.round(pct);
  }

  function updateActiveChapter() {
    const triggerY = window.scrollY + window.innerHeight * 0.35;
    let activeId = null;
    chapters.forEach((ch) => {
      if (ch.offsetTop <= triggerY) activeId = ch.id;
    });
    navLinks.forEach((link) => {
      link.classList.toggle("is-active", link.getAttribute("href") === "#" + activeId);
    });
  }

  function onScroll() {
    updateProgress();
    updateActiveChapter();
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  // -------------------------------------------------------
  // 2. Chapter 01 — Next-token predictor
  // -------------------------------------------------------

  // Token tree: each path defines a sequence and the next-token distribution.
  // Keys are the current sentence joined by " " (lowercased). Values are arrays of
  // { token, prob } sorted descending by prob.
  const tokenTree = {
    "the future of language is": [
      { token: "uncertain", prob: 0.31 },
      { token: "bright", prob: 0.24 },
      { token: "here", prob: 0.18 },
      { token: "complex", prob: 0.15 },
      { token: "everywhere", prob: 0.12 },
    ],
    "the future of language is uncertain": [
      { token: ",", prob: 0.42 },
      { token: "but", prob: 0.28 },
      { token: "and", prob: 0.15 },
      { token: "—", prob: 0.09 },
      { token: ".", prob: 0.06 },
    ],
    "the future of language is bright": [
      { token: ",", prob: 0.38 },
      { token: "and", prob: 0.27 },
      { token: ".", prob: 0.18 },
      { token: "for", prob: 0.10 },
      { token: "—", prob: 0.07 },
    ],
    "the future of language is here": [
      { token: ".", prob: 0.45 },
      { token: ",", prob: 0.22 },
      { token: "—", prob: 0.14 },
      { token: "and", prob: 0.12 },
      { token: "already", prob: 0.07 },
    ],
    "the future of language is complex": [
      { token: ",", prob: 0.40 },
      { token: "and", prob: 0.26 },
      { token: "but", prob: 0.18 },
      { token: ".", prob: 0.10 },
      { token: "—", prob: 0.06 },
    ],
    "the future of language is everywhere": [
      { token: ".", prob: 0.41 },
      { token: ",", prob: 0.24 },
      { token: "—", prob: 0.16 },
      { token: "and", prob: 0.12 },
      { token: "now", prob: 0.07 },
    ],

    // Second-level branches (generic punctuation continuations)
    "the future of language is uncertain ,": [
      { token: "but", prob: 0.38 },
      { token: "and", prob: 0.26 },
      { token: "open", prob: 0.16 },
      { token: "shaped", prob: 0.12 },
      { token: "messy", prob: 0.08 },
    ],
    "the future of language is bright ,": [
      { token: "and", prob: 0.36 },
      { token: "but", prob: 0.22 },
      { token: "open", prob: 0.18 },
      { token: "fast", prob: 0.14 },
      { token: "wide", prob: 0.10 },
    ],
    "the future of language is complex ,": [
      { token: "but", prob: 0.34 },
      { token: "and", prob: 0.28 },
      { token: "layered", prob: 0.18 },
      { token: "strange", prob: 0.12 },
      { token: "promising", prob: 0.08 },
    ],
  };

  // Fallback continuations when we run out of mapped tokens.
  const fallback = [
    { token: "—", prob: 0.34 },
    { token: "and", prob: 0.28 },
    { token: "yet", prob: 0.18 },
    { token: "still", prob: 0.12 },
    { token: "?", prob: 0.08 },
  ];

  const initialTokens = ["The", "future", "of", "language", "is"];

  const streamEl = document.getElementById("predictorStream");
  const optionsEl = document.getElementById("predictorOptions");
  const resetBtn = document.getElementById("predictorReset");

  let currentTokens = [...initialTokens];

  function getOptions() {
    const key = currentTokens.join(" ").toLowerCase();
    return tokenTree[key] || fallback;
  }

  function renderStream(newToken) {
    // Rebuild the stream visually
    streamEl.innerHTML = "";
    currentTokens.forEach((t, i) => {
      const span = document.createElement("span");
      span.className = "token-built";
      if (newToken !== null && i === currentTokens.length - 1) {
        span.classList.add("is-new");
      }
      span.textContent = t;
      streamEl.appendChild(span);
    });
    const cursor = document.createElement("span");
    cursor.className = "token-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.textContent = "▍";
    streamEl.appendChild(cursor);
  }

  function renderOptions() {
    const opts = getOptions();
    optionsEl.innerHTML = "";

    opts.forEach((opt, i) => {
      const row = document.createElement("button");
      row.className = "option-row" + (i === 0 ? " is-top" : "");
      row.setAttribute("type", "button");

      const token = document.createElement("span");
      token.className = "option-token";
      token.textContent = opt.token;

      const barWrap = document.createElement("span");
      barWrap.className = "option-bar";
      const barFill = document.createElement("span");
      barFill.className = "option-bar-fill";
      barFill.style.width = (opt.prob * 100).toFixed(1) + "%";
      barWrap.appendChild(barFill);

      const prob = document.createElement("span");
      prob.className = "option-prob";
      prob.textContent = (opt.prob * 100).toFixed(0) + "%";

      row.appendChild(token);
      row.appendChild(barWrap);
      row.appendChild(prob);

      row.addEventListener("click", () => {
        currentTokens.push(opt.token);
        renderStream(opt.token);
        // Stop expanding after sentence reaches a natural end
        if (/[.?!]/.test(opt.token) && currentTokens.length > 7) {
          optionsEl.innerHTML = "";
          const done = document.createElement("div");
          done.className = "predictor-hint";
          done.style.padding = "12px 0";
          done.textContent = "Sentence complete. Reset to start over.";
          optionsEl.appendChild(done);
        } else {
          renderOptions();
        }
      });

      optionsEl.appendChild(row);
    });
  }

  function reset() {
    currentTokens = [...initialTokens];
    renderStream(null);
    renderOptions();
  }

  if (streamEl && optionsEl && resetBtn) {
    resetBtn.addEventListener("click", reset);
    reset();
  }

  // -------------------------------------------------------
  // 3. Chapter 02 — Temperature playground
  // -------------------------------------------------------
  const tempSlider = document.getElementById("tempSlider");
  const tempValue = document.getElementById("tempValue");
  const tempMode = document.getElementById("tempMode");
  const tempOutputs = document.getElementById("tempOutputs");

  // Pre-baked outputs keyed by temperature step (0.0, 0.1, ... 2.0)
  // For each temperature, three sample runs.
  const tempBuckets = {
    cold: {
      mode: "Conservative",
      outputs: [
        "Ember — warmth in every cup.",
        "Ember — warmth in every cup.",
        "Ember — warmth in every cup.",
      ],
      chaos: false,
    },
    cool: {
      mode: "Focused",
      outputs: [
        "Ember — small fire, strong coffee.",
        "Ember — your morning, kindled.",
        "Ember — slow brew, steady spark.",
      ],
      chaos: false,
    },
    warm: {
      mode: "Balanced",
      outputs: [
        "Ember — where mornings catch fire.",
        "Ember. Stay a while. Burn slow.",
        "Quiet rooms. Loud espresso. Ember.",
      ],
      chaos: false,
    },
    hot: {
      mode: "Creative",
      outputs: [
        "Ember: bottled lightning, served black.",
        "Drink the dawn at Ember.",
        "Tiny embers, enormous mornings.",
      ],
      chaos: false,
    },
    chaos: {
      mode: "Unstable",
      outputs: [
        "Ember!! coffee dreams violet hour, drum",
        "EMBER ember Ember ::: nine clouds // bean",
        "the cup is — ember — but Tuesday, perhaps",
      ],
      chaos: true,
    },
  };

  function bucketFor(stepValue) {
    // stepValue: 0..20, mapped to 0.0..2.0
    const t = stepValue / 10;
    if (t <= 0.2) return "cold";
    if (t <= 0.6) return "cool";
    if (t <= 1.0) return "warm";
    if (t <= 1.5) return "hot";
    return "chaos";
  }

  function renderTemp() {
    const step = parseInt(tempSlider.value, 10);
    const t = step / 10;
    tempValue.textContent = t.toFixed(1);

    const bucket = tempBuckets[bucketFor(step)];
    tempMode.textContent = bucket.mode;

    tempOutputs.innerHTML = "";
    bucket.outputs.forEach((line, i) => {
      const div = document.createElement("div");
      div.className = "temp-output" + (bucket.chaos ? " is-chaos" : "");
      div.style.animationDelay = (i * 0.04) + "s";
      div.textContent = line;
      tempOutputs.appendChild(div);
    });
  }

  if (tempSlider) {
    tempSlider.addEventListener("input", renderTemp);
    renderTemp();
  }

  // -------------------------------------------------------
  // 4. Chapter 03 — Context window simulation
  // -------------------------------------------------------
  const contextFill = document.getElementById("contextFill");
  const contextUsed = document.getElementById("contextUsed");
  const contextStream = document.getElementById("contextStream");
  const contextAdd = document.getElementById("contextAdd");
  const contextReset = document.getElementById("contextReset");

  const CONTEXT_LIMIT = 800;
  const SYSTEM_TOKENS = 32;

  const sampleMessages = [
    { role: "user", body: "Help me write a unit test for a date parser.", tokens: 56 },
    { role: "assistant", body: "Sure — what framework are you using and what edge cases matter most?", tokens: 88 },
    { role: "user", body: "Jest. Edge cases: invalid input, timezones, leap years.", tokens: 72 },
    { role: "assistant", body: "Here's a starter. We'll cover invalid input, timezone offsets, and Feb 29.", tokens: 110 },
    { role: "user", body: "Add a case for ISO 8601 strings missing the timezone suffix.", tokens: 70 },
    { role: "assistant", body: "Updated. The parser now defaults to UTC when the suffix is absent.", tokens: 95 },
    { role: "user", body: "Now refactor into a parameterized test using describe.each.", tokens: 78 },
    { role: "assistant", body: "Refactored. Each case is now a row in a single parameterized block.", tokens: 102 },
    { role: "user", body: "What if the input is a Date object instead of a string?", tokens: 68 },
    { role: "assistant", body: "Good catch. I'll add a type guard and a passthrough case.", tokens: 90 },
  ];

  let contextMessages = [];
  let contextIndex = 0;

  function contextTotalTokens() {
    return SYSTEM_TOKENS + contextMessages
      .filter(m => !m.evicted)
      .reduce((sum, m) => sum + m.tokens, 0);
  }

  function renderContext() {
    // Render messages (system stays pinned at top)
    contextStream.innerHTML = "";

    const sys = document.createElement("div");
    sys.className = "context-msg context-system";
    sys.innerHTML = '<span class="msg-tag">system</span><span class="msg-body">You are a helpful assistant. Always be concise.</span>';
    contextStream.appendChild(sys);

    contextMessages.forEach((m) => {
      const div = document.createElement("div");
      div.className = "context-msg" + (m.evicted ? " is-evicted" : "");
      div.innerHTML =
        '<span class="msg-tag">' + m.role + '</span>' +
        '<span class="msg-body">' + m.body + '</span>';
      contextStream.appendChild(div);
    });

    // Auto-scroll to bottom
    contextStream.scrollTop = contextStream.scrollHeight;

    // Update meter
    const used = contextTotalTokens();
    const pct = Math.min(100, (used / CONTEXT_LIMIT) * 100);
    contextFill.style.width = pct + "%";
    contextUsed.textContent = used;

    contextFill.classList.toggle("is-warning", pct >= 70 && pct < 95);
    contextFill.classList.toggle("is-full", pct >= 95);
  }

  function addContextMessage() {
    if (contextIndex >= sampleMessages.length) {
      // Loop the sample set
      contextIndex = 0;
    }
    const msg = { ...sampleMessages[contextIndex], evicted: false };
    contextMessages.push(msg);
    contextIndex++;

    // Evict oldest non-evicted (and non-system) messages until under limit
    while (contextTotalTokens() > CONTEXT_LIMIT) {
      const next = contextMessages.find(m => !m.evicted);
      if (!next) break;
      next.evicted = true;
    }

    renderContext();
  }

  function resetContext() {
    contextMessages = [];
    contextIndex = 0;
    renderContext();
  }

  if (contextFill && contextAdd && contextReset) {
    contextAdd.addEventListener("click", addContextMessage);
    contextReset.addEventListener("click", resetContext);
    renderContext();
  }

  // -------------------------------------------------------
  // 5. Chapter 04 — Zero / One / Few shot tabs
  // -------------------------------------------------------
  const shotTabs = document.querySelectorAll(".shot-tab");
  const shotContent = document.getElementById("shotContent");

  const shotData = {
    zero: {
      prompt: 'Classify the sentiment of this review as positive, neutral, or negative.\n\nReview: "The plot was confusing but the cinematography saved it."',
      output: "positive",
      note: "Direct ask, no examples. The model commits to one label but ignores nuance — the review is mixed.",
    },
    one: {
      prompt: 'Classify the sentiment of the review.\n\nExample\nReview: "Brilliant performances, weak script."\nLabel: mixed\n\nReview: "The plot was confusing but the cinematography saved it."',
      output: "mixed",
      note: "One example introduces a 'mixed' category. The model picks it up and applies the same pattern.",
    },
    few: {
      prompt: 'Classify the sentiment of the review.\n\nReview: "Brilliant performances, weak script."\nLabel: mixed\n\nReview: "A near-perfect film. Easily my favorite this year."\nLabel: positive\n\nReview: "Wasted my entire evening. Avoid."\nLabel: negative\n\nReview: "Fine, I guess. Not memorable."\nLabel: neutral\n\nReview: "The plot was confusing but the cinematography saved it."',
      output: "mixed",
      note: "Diverse examples teach the full label space. The model now handles edge cases reliably across runs.",
    },
  };

  function renderShot(key) {
    const data = shotData[key];
    shotContent.innerHTML = `
      <div class="shot-block">
        <div class="shot-block-label">Prompt</div>
        <div class="shot-block-content">${data.prompt.replace(/\n/g, "<br/>")}</div>
      </div>
      <div class="shot-block">
        <div class="shot-block-label">Model output</div>
        <div class="shot-block-content is-output">${data.output}</div>
      </div>
      <div class="shot-block">
        <div class="shot-block-label">What's happening</div>
        <div class="shot-block-content" style="font-family: var(--font-sans); font-size: 0.88rem; color: var(--text-2);">${data.note}</div>
      </div>
    `;
  }

  shotTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      shotTabs.forEach(t => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      renderShot(tab.dataset.shot);
    });
  });

  if (shotContent) renderShot("zero");

  // -------------------------------------------------------
  // 6. Chapter 06 — Lost in the Middle heatmap
  // -------------------------------------------------------
  const litmHeatmap = document.getElementById("litmHeatmap");
  const litmSlider = document.getElementById("litmSlider");
  const litmPos = document.getElementById("litmPos");
  const litmAccuracy = document.getElementById("litmAccuracy");

  const HEATMAP_CELLS = 20;

  // Accuracy curve mimicking "Lost in the Middle" U-shape.
  // Index from 0 to 19. High at edges, low in the middle.
  function accuracyAt(i) {
    const norm = i / (HEATMAP_CELLS - 1);          // 0..1
    const dist = Math.abs(norm - 0.5) * 2;         // 0 at middle, 1 at edges
    // U-shape: edges high, middle low. Edges peak ~80%, middle ~38%.
    return Math.round(38 + Math.pow(dist, 1.4) * 42);
  }

  function colorForAcc(acc) {
    // Map 38..80 to a gradient from cool gray to warm accent.
    const t = (acc - 38) / (80 - 38);     // 0..1
    const clamped = Math.max(0, Math.min(1, t));
    // Cold base: #1c1e26, warm peak: accent lavender
    const r = Math.round(28 + clamped * (138 - 28));
    const g = Math.round(30 + clamped * (127 - 30));
    const b = Math.round(38 + clamped * (255 - 38));
    const alpha = 0.45 + clamped * 0.45;
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
  }

  function renderHeatmap() {
    litmHeatmap.innerHTML = "";
    const markerIndex = parseInt(litmSlider.value, 10);
    for (let i = 0; i < HEATMAP_CELLS; i++) {
      const cell = document.createElement("div");
      cell.className = "litm-cell" + (i === markerIndex ? " is-marker" : "");
      const acc = accuracyAt(i);
      cell.style.background = colorForAcc(acc);
      litmHeatmap.appendChild(cell);
    }

    const acc = accuracyAt(markerIndex);
    litmPos.textContent = (markerIndex + 1) + " / " + HEATMAP_CELLS;
    litmAccuracy.textContent = acc + "%";
    litmAccuracy.classList.toggle("is-poor", acc < 55);
  }

  if (litmHeatmap && litmSlider) {
    litmSlider.addEventListener("input", renderHeatmap);
    renderHeatmap();
  }

  // -------------------------------------------------------
  // 7. Chapter 07 — Personas
  // -------------------------------------------------------
  const personaTabs = document.querySelectorAll(".persona-tab");
  const personaOutput = document.getElementById("personaOutput");

  const personaData = {
    security: {
      role: "Security engineer",
      items: [
        "Critical: SQL injection vulnerability via f-string interpolation. Use parameterized queries.",
        "Passwords compared as plaintext. Should be hashed (bcrypt, argon2) and compared with constant-time function.",
        "No rate limiting or brute-force protection on login attempts.",
        "Error response leaks no info, but should also log failed attempts for monitoring.",
      ],
    },
    ux: {
      role: "UX designer",
      items: [
        "Generic 'fail' status gives the user no actionable feedback — was the username wrong? The password?",
        "Response strings are not localizable. Move them to a translation layer.",
        "No indication of password requirements, caps lock, or accessibility hints.",
        "Consider returning a code the frontend can map to a friendly, accessible error message.",
      ],
    },
    backend: {
      role: "Senior backend engineer",
      items: [
        "No exception handling around db.execute. A connection error will bubble up uncaught.",
        "Return type is loose — prefer a typed response object or enum over string statuses.",
        "Function does two things (auth check + response shape). Split for testability.",
        "Missing input validation: empty strings, length limits, allowed characters.",
      ],
    },
  };

  function renderPersona(key) {
    const data = personaData[key];
    personaOutput.innerHTML =
      '<div class="persona-output-role">' + data.role + "</div>" +
      '<ul class="persona-output-list">' +
      data.items.map(t => "<li>" + t + "</li>").join("") +
      "</ul>";
  }

  personaTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      personaTabs.forEach(t => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      renderPersona(tab.dataset.persona);
    });
  });

  if (personaOutput) renderPersona("security");

  // -------------------------------------------------------
  // 8. Chapter 08 — Emotional prompts attention map
  // -------------------------------------------------------
  const emotionTabs = document.querySelectorAll(".emotion-tab");
  const emotionPrompt = document.getElementById("emotionPrompt");
  const emotionReadout = document.getElementById("emotionReadout");

  // Word, attention without stimulus, attention with stimulus (0..1)
  const promptWithout = [
    { w: "Determine", a: 0.22 },
    { w: "whether", a: 0.12 },
    { w: "this", a: 0.10 },
    { w: "movie", a: 0.42 },
    { w: "review", a: 0.55 },
    { w: "is", a: 0.10 },
    { w: "positive", a: 0.58 },
    { w: "or", a: 0.12 },
    { w: "negative", a: 0.60 },
    { w: ".", a: 0.05 },
  ];

  const promptWith = [
    { w: "Determine", a: 0.34 },
    { w: "whether", a: 0.14 },
    { w: "this", a: 0.12 },
    { w: "movie", a: 0.62 },
    { w: "review", a: 0.82 },
    { w: "is", a: 0.10 },
    { w: "positive", a: 0.88 },
    { w: "or", a: 0.14 },
    { w: "negative", a: 0.92 },
    { w: ".", a: 0.05 },
    { w: "This", a: 0.10, stim: true },
    { w: "is", a: 0.08, stim: true },
    { w: "important", a: 0.16, stim: true },
    { w: "to", a: 0.07, stim: true },
    { w: "my", a: 0.07, stim: true },
    { w: "career", a: 0.18, stim: true },
    { w: ".", a: 0.05, stim: true },
  ];

  function colorForAttention(a) {
    // map 0..1 to lavender alpha
    const alpha = 0.05 + a * 0.65;
    return `rgba(138, 127, 255, ${alpha.toFixed(2)})`;
  }

  function colorForText(a) {
    if (a > 0.55) return "var(--text-1)";
    if (a > 0.25) return "var(--text-2)";
    return "var(--text-3)";
  }

  function renderEmotion(mode) {
    const tokens = mode === "with" ? promptWith : promptWithout;
    emotionPrompt.innerHTML = "";
    tokens.forEach((t, i) => {
      const span = document.createElement("span");
      span.className = "emo-word";
      span.textContent = t.w;
      span.style.background = colorForAttention(t.a);
      span.style.color = colorForText(t.a);
      if (t.a > 0.55) {
        span.style.boxShadow = "0 0 12px rgba(138,127,255," + (t.a * 0.4).toFixed(2) + ")";
      }
      if (t.stim) {
        span.style.fontStyle = "italic";
        span.style.opacity = "0.85";
      }
      // Stagger animation
      span.style.transitionDelay = (i * 0.015) + "s";
      emotionPrompt.appendChild(span);
      emotionPrompt.appendChild(document.createTextNode(" "));
    });

    emotionReadout.textContent = mode === "with"
      ? "Adding the emotional phrase doesn't pull attention to itself — it concentrates attention on 'review', 'positive', and 'negative' even more."
      : "Attention is already on the meaningful tokens — but at moderate intensity.";
  }

  emotionTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      emotionTabs.forEach(t => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      renderEmotion(tab.dataset.mode);
    });
  });

  if (emotionPrompt) renderEmotion("without");

  // -------------------------------------------------------
  // 11. Chapter 11 — Cost calculator
  // -------------------------------------------------------
  const costRequests = document.getElementById("costRequests");
  const costTokens = document.getElementById("costTokens");
  const costRequestsVal = document.getElementById("costRequestsVal");
  const costTokensVal = document.getElementById("costTokensVal");
  const costResults = document.getElementById("costResults");

  // Illustrative pricing per million tokens (blended input+output average).
  const models = [
    { name: "Small tier", tier: "fast · cheap",       pricePerM: 0.50,  accuracy: 96, key: "small" },
    { name: "Mid tier",   tier: "balanced",           pricePerM: 4.00,  accuracy: 98, key: "mid" },
    { name: "Large tier", tier: "most capable",       pricePerM: 18.00, accuracy: 99, key: "large" },
  ];

  function fmtMoney(n) {
    if (n >= 10000) return "$" + Math.round(n).toLocaleString();
    if (n >= 1000) return "$" + n.toLocaleString(undefined, { maximumFractionDigits: 0 });
    return "$" + n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }

  function fmtNum(n) {
    return n.toLocaleString();
  }

  function renderCost() {
    const reqs = parseInt(costRequests.value, 10);
    const tokens = parseInt(costTokens.value, 10);
    costRequestsVal.textContent = fmtNum(reqs);
    costTokensVal.textContent = fmtNum(tokens);

    // Monthly tokens = reqs/day * tokens/req * 30
    const monthlyTokens = reqs * tokens * 30;
    const monthlyMillions = monthlyTokens / 1_000_000;

    // Find the cheapest model that meets a "good enough" bar (>= 96%).
    // For this demo: recommend Small if all meet acceptable accuracy,
    // otherwise the smallest that meets it. Here all >= 96 so Small wins.
    // Recommend the model with best cost-per-accuracy ratio.
    const enriched = models.map(m => ({ ...m, cost: m.pricePerM * monthlyMillions }));
    const recommended = enriched.reduce((best, m) =>
      (m.cost < best.cost && m.accuracy >= 96) ? m : best, enriched[0]);

    costResults.innerHTML = "";
    enriched.forEach((m) => {
      const row = document.createElement("div");
      row.className = "cost-row" + (m.key === recommended.key ? " is-recommended" : "");
      row.innerHTML = `
        <div>
          <div class="cost-row-name">${m.name}</div>
          <div class="cost-row-tier">${m.tier}${m.key === recommended.key ? " · recommended" : ""}</div>
        </div>
        <div class="cost-row-acc">
          <small>Accuracy</small>
          ${m.accuracy}%
        </div>
        <div class="cost-row-price">
          ${fmtMoney(m.cost)}
          <small>per month</small>
        </div>
      `;
      costResults.appendChild(row);
    });
  }

  if (costRequests && costTokens) {
    costRequests.addEventListener("input", renderCost);
    costTokens.addEventListener("input", renderCost);
    renderCost();
  }

  // -------------------------------------------------------
  // 12. Quiz + certificate generator
  // -------------------------------------------------------

  // Update this when the site goes live
  const SITE_URL = (window.location.host && !window.location.host.startsWith("localhost") && !window.location.protocol.startsWith("file"))
    ? window.location.origin + window.location.pathname.replace(/index\.html?$/, "")
    : "howpromptswork.com";

  const quizQuestions = [
    {
      q: "How do LLMs generate their outputs?",
      options: [
        "They retrieve answers from a stored knowledge base.",
        "They predict one token at a time based on probability.",
        "They plan the full response, then write it all at once.",
      ],
      correct: 1,
      explain:
        "LLMs are sequential token predictors — they only \"think\" while generating. There's no planning step before the first token appears.",
    },
    {
      q: "What does setting temperature to 0 do?",
      options: [
        "It makes the model pick random tokens for variety.",
        "It makes the model always pick the most probable token.",
        "It prevents the model from generating any output.",
      ],
      correct: 1,
      explain:
        "Temperature 0 means the model deterministically picks the top token every time — useful for code, classification, and anything that needs consistency.",
    },
    {
      q: "What happens when an LLM hits its context window limit?",
      options: [
        "It throws an error and stops the conversation.",
        "The oldest tokens are silently dropped with no warning.",
        "It automatically summarizes the conversation.",
      ],
      correct: 1,
      explain:
        "Context eviction happens silently. Earlier instructions can disappear without notice — which is why long conversations slowly degrade.",
    },
    {
      q: "When using few-shot prompting, what matters most?",
      options: [
        "Quantity — the more examples you give, the better.",
        "Diversity and quality of examples over quantity.",
        "Using only edge cases so the model knows the hardest inputs.",
      ],
      correct: 1,
      explain:
        "Four varied, high-quality examples typically outperform ten similar ones. Edge cases mislead the model into treating exceptions as the standard pattern.",
    },
    {
      q: "Why does adding \"let's think step by step\" improve accuracy on reasoning tasks?",
      options: [
        "It unlocks a special reasoning mode hidden in the model.",
        "It forces the model to generate intermediate reasoning as context.",
        "It increases the model's effective temperature.",
      ],
      correct: 1,
      explain:
        "The intermediate reasoning becomes part of the context the model uses to predict its final answer. On the MultiArith benchmark, this took accuracy from 17.7% to 78.7%.",
    },
    {
      q: "Where should you place critical information in a long prompt?",
      options: [
        "In the middle, where it gets balanced attention.",
        "At the beginning, and reinforced again at the end.",
        "Anywhere — modern LLMs handle long contexts evenly.",
      ],
      correct: 1,
      explain:
        "The \"Lost in the Middle\" paper showed models perform worse with critical info in the middle than with no context at all. Primacy and recency biases are real.",
    },
    {
      q: "What do personas actually do in a prompt?",
      options: [
        "They increase the model's underlying intelligence.",
        "They direct attention to relevant areas of training data.",
        "They unlock content the model would otherwise refuse to produce.",
      ],
      correct: 1,
      explain:
        "Personas activate vocabulary, patterns, and reasoning associated with a role. They focus the model — they don't upgrade it.",
    },
  ];

  function tierFor(score) {
    if (score === 7) return {
      title: "Prompt Architect",
      desc: "You don't just understand the techniques — you understand why they work.",
    };
    if (score >= 5) return {
      title: "Prompt Engineer",
      desc: "Solid grasp of the fundamentals. You're ready to build with these ideas.",
    };
    if (score >= 3) return {
      title: "Prompt Apprentice",
      desc: "The shape is clear. A second read of the harder chapters will tighten it.",
    };
    return {
      title: "Prompt Curious",
      desc: "A good start. The ideas here compound quickly the more you use them.",
    };
  }

  const quizStage = document.getElementById("quizStage");
  let quizState = { current: 0, answers: [], answered: false, name: "" };

  function renderQuizIntro() {
    quizStage.innerHTML = `
      <div class="quiz-intro">
        <div class="quiz-intro-meta">
          <span>7 questions</span>
          <span class="dot">·</span>
          <span>~2 minutes</span>
          <span class="dot">·</span>
          <span>Shareable certificate</span>
        </div>
        <p class="quiz-intro-text">
          One question per major idea in this guide. Instant feedback after each.
        </p>
        <button class="btn-primary" id="quizStartBtn">
          <span>Start the quiz</span>
          <span class="arrow">→</span>
        </button>
      </div>
    `;
    document.getElementById("quizStartBtn").addEventListener("click", startQuiz);
  }

  // Fisher-Yates shuffle that also tracks where the correct answer ended up
  function shuffleQuestion(q) {
    const idx = q.options.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return {
      q: q.q,
      options: idx.map(i => q.options[i]),
      correct: idx.indexOf(q.correct),
      explain: q.explain,
    };
  }

  function startQuiz() {
    quizState = {
      current: 0,
      answers: [],
      answered: false,
      name: "",
      questions: quizQuestions.map(shuffleQuestion),
    };
    renderQuestion();
  }

  function renderQuestion() {
    const q = quizState.questions[quizState.current];
    const total = quizState.questions.length;
    const progress = ((quizState.current) / total) * 100;
    const letters = ["A", "B", "C", "D"];

    quizStage.innerHTML = `
      <div class="quiz-question">
        <div class="quiz-progress">
          <span class="quiz-progress-label">Question ${quizState.current + 1} / ${total}</span>
          <div class="quiz-progress-bar">
            <div class="quiz-progress-fill" style="width: ${progress}%"></div>
          </div>
        </div>
        <h3 class="quiz-q-text">${q.q}</h3>
        <div class="quiz-options" id="quizOptions">
          ${q.options.map((opt, i) => `
            <button class="quiz-option" data-index="${i}">
              <span class="quiz-option-letter">${letters[i]}</span>
              <span class="quiz-option-text">${opt}</span>
            </button>
          `).join("")}
        </div>
        <div id="quizExplainSlot"></div>
        <div class="quiz-next-row" id="quizNextSlot"></div>
      </div>
    `;

    quizState.answered = false;
    document.querySelectorAll("#quizOptions .quiz-option").forEach(btn => {
      btn.addEventListener("click", () => answerQuestion(parseInt(btn.dataset.index, 10)));
    });
  }

  function answerQuestion(idx) {
    if (quizState.answered) return;
    quizState.answered = true;
    const q = quizState.questions[quizState.current];
    const correct = idx === q.correct;
    quizState.answers.push(correct);

    document.querySelectorAll("#quizOptions .quiz-option").forEach((btn, i) => {
      btn.disabled = true;
      if (i === q.correct) {
        btn.classList.add("is-correct");
        btn.querySelector(".quiz-option-text").insertAdjacentHTML(
          "beforeend", '<span class="quiz-option-mark">✓</span>'
        );
      } else if (i === idx && !correct) {
        btn.classList.add("is-wrong");
        btn.querySelector(".quiz-option-text").insertAdjacentHTML(
          "beforeend", '<span class="quiz-option-mark">✕</span>'
        );
      }
    });

    document.getElementById("quizExplainSlot").innerHTML = `
      <div class="quiz-explain">
        <span class="quiz-explain-label">Why</span>
        ${q.explain}
      </div>
    `;

    const isLast = quizState.current === quizState.questions.length - 1;
    document.getElementById("quizNextSlot").innerHTML = `
      <button class="btn-primary" id="quizNextBtn">
        <span>${isLast ? "See my result" : "Next question"}</span>
        <span class="arrow">→</span>
      </button>
    `;
    document.getElementById("quizNextBtn").addEventListener("click", () => {
      if (isLast) renderResult();
      else { quizState.current++; renderQuestion(); }
    });
  }

  function renderResult() {
    const score = quizState.answers.filter(Boolean).length;
    const tier = tierFor(score);

    quizStage.innerHTML = `
      <div class="quiz-result">
        <div class="quiz-result-label">Your score</div>
        <div class="quiz-score">${score}<span class="of"> / 7</span></div>
        <h3 class="quiz-tier">${tier.title}</h3>
        <p class="quiz-tier-desc">${tier.desc}</p>

        <div class="quiz-name-block">
          <div class="quiz-name-label">Your name (for the certificate)</div>
          <input type="text" class="quiz-name-input" id="quizNameInput" placeholder="e.g. Jane Doe" maxlength="40" autocomplete="off" />
          <div style="display: flex; justify-content: center;">
            <button class="btn-primary" id="quizCertBtn" disabled style="opacity: 0.4;">
              <span>Generate certificate</span>
              <span class="arrow">→</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const input = document.getElementById("quizNameInput");
    const btn = document.getElementById("quizCertBtn");
    input.focus();
    input.addEventListener("input", () => {
      const v = input.value.trim();
      btn.disabled = v.length < 2;
      btn.style.opacity = btn.disabled ? "0.4" : "1";
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !btn.disabled) btn.click();
    });
    btn.addEventListener("click", () => {
      quizState.name = input.value.trim();
      renderCertificate(quizState.name, tier.title, score);
    });
  }

  async function renderCertificate(name, title, score) {
    quizStage.innerHTML = `
      <div class="quiz-cert">
        <div class="cert-preview-wrap">
          <canvas id="certCanvas" width="1200" height="675"></canvas>
        </div>
        <div class="cert-actions">
          <button class="btn-primary" id="certDownload">
            <span>Download certificate</span>
            <span class="arrow">↓</span>
          </button>
          <button class="btn-primary" id="certCopy" style="background: rgba(255,255,255,0.04); border-color: var(--glass-border-strong); color: var(--text-1);">
            <span>Copy share text</span>
          </button>
        </div>
        <div class="cert-copied-row">
          <span class="cert-copied" id="certCopied">Copied to clipboard</span>
        </div>

        <div class="cert-invite">
          <div class="cert-invite-label">A small ask</div>
          <p class="cert-invite-text">
            If you share this on LinkedIn, tag me — <a href="https://www.linkedin.com/in/vitorbaradelli/" target="_blank" rel="noopener noreferrer">Vitor Baradelli</a>. I'd genuinely love to hear what landed for you, what didn't, and what you're building. Connecting with people learning this stuff is the best part of putting it out there.
          </p>
        </div>

        <div class="cert-foot">
          <button class="cert-restart" id="certRestart">↺ Take the quiz again</button>
        </div>
      </div>
    `;

    const canvas = document.getElementById("certCanvas");
    await drawCertificate(canvas, name, title, score);

    document.getElementById("certDownload").addEventListener("click", () => {
      const link = document.createElement("a");
      link.download = `how-prompts-work-${name.replace(/\s+/g, "-").toLowerCase()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    });

    const copyBtn = document.getElementById("certCopy");
    const copiedMsg = document.getElementById("certCopied");
    copyBtn.addEventListener("click", async () => {
      const text =
        `I just took a 7-question quiz on prompt engineering and earned the title of ${title} (${score}/7).\n\n` +
        `It's part of "How Prompts Work" — a visual, interactive guide by Vitor Baradelli that explains the techniques behind effective prompting.\n\n` +
        `Try it: ${SITE_URL.startsWith("http") ? SITE_URL : "https://" + SITE_URL}\n\n` +
        `cc Vitor Baradelli`;
      try {
        await navigator.clipboard.writeText(text);
        copiedMsg.classList.add("is-visible");
        setTimeout(() => copiedMsg.classList.remove("is-visible"), 2200);
      } catch (e) {
        alert("Share text:\n\n" + text);
      }
    });

    document.getElementById("certRestart").addEventListener("click", renderQuizIntro);
  }

  // ----- Certificate drawing (Canvas) -----
  async function drawCertificate(canvas, name, title, score) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;

    // Ensure fonts loaded before drawing
    try {
      await document.fonts.load('300 80px "Fraunces"');
      await document.fonts.load('300 italic 48px "Fraunces"');
      await document.fonts.load('14px "JetBrains Mono"');
      await document.fonts.load('14px "Inter"');
    } catch (e) {/* ignore */}

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0B0C0F");
    bg.addColorStop(1, "#15171C");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Soft radial accent (top-center)
    const radial = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, 700);
    radial.addColorStop(0, "rgba(138, 127, 255, 0.18)");
    radial.addColorStop(1, "rgba(138, 127, 255, 0)");
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, W, H);

    // Faint grain (very light dots)
    ctx.fillStyle = "rgba(255,255,255,0.012)";
    for (let i = 0; i < 600; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      ctx.fillRect(x, y, 1, 1);
    }

    // Outer frame
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    ctx.strokeRect(40, 40, W - 80, H - 80);

    // Accent corner brackets
    const cornerLen = 28;
    ctx.strokeStyle = "rgba(138, 127, 255, 0.55)";
    ctx.lineWidth = 1.5;
    // TL
    ctx.beginPath();
    ctx.moveTo(40, 40 + cornerLen); ctx.lineTo(40, 40); ctx.lineTo(40 + cornerLen, 40);
    ctx.stroke();
    // TR
    ctx.beginPath();
    ctx.moveTo(W - 40 - cornerLen, 40); ctx.lineTo(W - 40, 40); ctx.lineTo(W - 40, 40 + cornerLen);
    ctx.stroke();
    // BL
    ctx.beginPath();
    ctx.moveTo(40, H - 40 - cornerLen); ctx.lineTo(40, H - 40); ctx.lineTo(40 + cornerLen, H - 40);
    ctx.stroke();
    // BR
    ctx.beginPath();
    ctx.moveTo(W - 40 - cornerLen, H - 40); ctx.lineTo(W - 40, H - 40); ctx.lineTo(W - 40, H - 40 - cornerLen);
    ctx.stroke();

    // Decorative circle (top-right)
    ctx.strokeStyle = "rgba(138, 127, 255, 0.15)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(W - 130, 130, 60, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(138, 127, 255, 0.10)";
    ctx.beginPath();
    ctx.setLineDash([2, 6]);
    ctx.arc(W - 130, 130, 90, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Center dot
    ctx.fillStyle = "rgba(138, 127, 255, 0.65)";
    ctx.beginPath();
    ctx.arc(W - 130, 130, 4, 0, Math.PI * 2);
    ctx.fill();

    // Branding (top-left)
    ctx.fillStyle = "#8A7FFF";
    ctx.font = '14px "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("◆  HOW PROMPTS WORK", 90, 100);

    // Date (top-left, second line)
    ctx.fillStyle = "#5A5D66";
    ctx.font = '11px "JetBrains Mono", monospace';
    const dateStr = new Date().toLocaleDateString("en-US", {
      year: "numeric", month: "long", day: "numeric",
    });
    ctx.fillText(dateStr.toUpperCase(), 90, 124);

    // Eyebrow
    ctx.textAlign = "center";
    ctx.fillStyle = "#8A8D95";
    ctx.font = '13px "JetBrains Mono", monospace';
    ctx.fillText("CERTIFICATE OF COMPLETION", W / 2, 240);

    // Tier title (big serif)
    ctx.fillStyle = "#F2EFE9";
    ctx.font = '300 78px "Fraunces", Georgia, serif';
    // Shadow / glow effect
    ctx.shadowColor = "rgba(138,127,255,0.4)";
    ctx.shadowBlur = 24;
    ctx.fillText(title, W / 2, 320);
    ctx.shadowBlur = 0;

    // Thin divider under title
    ctx.strokeStyle = "rgba(138,127,255,0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 40, 365);
    ctx.lineTo(W / 2 + 40, 365);
    ctx.stroke();

    // "Awarded to"
    ctx.fillStyle = "#8A8D95";
    ctx.font = '13px "JetBrains Mono", monospace';
    ctx.fillText("AWARDED TO", W / 2, 410);

    // Name
    ctx.fillStyle = "#F2EFE9";
    ctx.font = 'italic 300 48px "Fraunces", Georgia, serif';
    ctx.fillText(name, W / 2, 470);

    // Score
    ctx.fillStyle = "#8A7FFF";
    ctx.font = '15px "JetBrains Mono", monospace';
    ctx.fillText(`SCORE   ·   ${score} / 7`, W / 2, 525);

    // Bottom row
    ctx.fillStyle = "#5A5D66";
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.fillText("A VISUAL GUIDE TO PROMPT ENGINEERING", 90, H - 90);

    ctx.textAlign = "right";
    const urlText = (SITE_URL || "howpromptswork.com").replace(/^https?:\/\//, "");
    ctx.fillText(urlText.toUpperCase(), W - 90, H - 90);
  }

  if (quizStage) renderQuizIntro();

})();
