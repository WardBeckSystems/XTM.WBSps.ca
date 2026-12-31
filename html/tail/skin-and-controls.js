  // Acronyms: XTM (Ward-Beck XTM console), MXL (Media eXchange Layer), APK (APK.audio, the two-rack layout and site), LEITCH (Leitch Technology), PTZ (Pan-Tilt-Zoom), CCU (Camera Control Unit)
  // Modes: 'mccurdy-light' (ATS-100 cream faceplate) | 'mccurdy-dark' (Dark navy #0d172a) | 'wbs-dark' (Ward-Beck.com) | 'wbs-ca' (Vintage Ward-Beck.ca)
  function applyMode(mode) {
    if (typeof mode === "boolean") {
      mode = mode ? "mccurdy-light" : "wbs-dark";
    }
    var isMcLight = mode === "mccurdy-light";
    var isMcDark = mode === "mccurdy-dark";
    var isWbsCa = mode === "wbs-ca" || mode === "wireframe";
    var isMxl = mode === "mxl"; // the future: the Ward-Beck.com console in MXL colours
    var isApk = mode === "apk"; // APK.audio: orange, two racks, no meters
    var isWbsUk = mode === "wbs-uk"; // British Ward Beck: blue-grey desk, fluted Neve/Marconi knobs (css/themes/wbs-uk.css)
    var isLeitch = mode === "leitch"; // LEITCHclocks.com: the studio clock, charcoal panels and red LEDs (css/themes/leitch.css)
    // the OVERLAY looks wear a base look and draw over it (user, 2026-12-22): WIREFRAME is Ward-Beck.ca as lines; CAD
    // sits on Ward-Beck.com. Each has its own class and file (css/themes/<look>.css); xtmThemeCss loads the base file beside it.
    var isWireframe = mode === "wireframe", isAutocad = mode === "autocad";
    // each theme wears only its own class (user, 2026-12-03: themes separate, not interleaved)
    var isWbsDark = !isMxl && !isApk && !isWbsUk && !isLeitch && (mode === "wbs-dark" || (!isMcLight && !isMcDark && !isWbsCa));
    // the look on screen, for the pages that open beside the console (the automation editor: AudioAutomation web/look.ts)
    try { localStorage.setItem("xtm.look.worn", mode); } catch (problem) {}

    document.body.classList.toggle("theme-mccurdy", isMcLight);
    document.body.classList.toggle("theme-mccurdy-dark", isMcDark);
    document.body.classList.toggle("theme-wbs-ca", isWbsCa);
    document.body.classList.toggle("theme-wbs-dark", isWbsDark);
    document.body.classList.toggle("theme-mxl", isMxl);
    document.body.classList.toggle("theme-apk", isApk);
    document.body.classList.toggle("theme-wbs-uk", isWbsUk);
    document.body.classList.toggle("theme-leitch", isLeitch);
    document.body.classList.toggle("theme-wireframe", isWireframe);
    document.body.classList.toggle("theme-autocad", isAutocad);
    // its stylesheet with it (#45: only the theme shown is on; <head> xtmThemeCss)
    if (typeof window.xtmThemeCss === "function") window.xtmThemeCss(isMcLight ? "mccurdy-light" : isMcDark ? "mccurdy-dark" : isWireframe ? "wireframe" : isWbsCa ? "wbs-ca" : isMxl ? "mxl" : isApk ? "apk" : isWbsUk ? "wbs-uk" : isLeitch ? "leitch" : isAutocad ? "autocad" : "wbs-dark");

    // the title names the domain the page is on, whatever the look (user, 2026-12-19: "the title is not reflecting the
    // domain it's on"); the look picks only the favicon
    document.title = window.xtmSiteTitle();
    // on a Ward-Beck or McCurdy domain the LEITCH look keeps that domain's icon (user, 2026-12-25: "the fave icon for tward
    // beck and mccurdy should not be the leitch logo")
    var houseIcons = [[/(^|\.)(mccurdyradio|mccurdy)\.com$/i, "favicon-mccurdy-light.svg"], [/(^|\.)(mccurdyradio|mccurdy)\.ca$/i, "favicon-mccurdy-dark.svg"],
      [/(^|\.)(ward-beck|wardbeck)\.ca$/i, "favicon-wbs-ca.svg"], [/(^|\.)((ward-beck|wardbeck)\.com|wbsps\.ca)$/i, "favicon-wbs-dark.svg"]];
    var houseIcon = (houseIcons.filter(function (house) { return house[0].test(location.hostname); })[0] || [])[1];
    var faviconAddress = isLeitch ? houseIcon || "favicon-leitch.svg" : isMcLight ? "favicon-mccurdy-light.svg" : isMcDark ? "favicon-mccurdy-dark.svg" : isWbsCa ? "favicon-wbs-ca.svg" : "favicon-wbs-dark.svg";
    var appIcon = document.getElementById("appFavicon") || document.querySelector('link[type="image/svg+xml"]');
    if (appIcon) appIcon.href = faviconAddress;

    var buttonWardBeckCa = document.getElementById("btnWardBeckCa");
    var buttonWardBeckCom = document.getElementById("btnWardBeckCom");
    var buttonMcCurdyCa = document.getElementById("btnMcCurdyCa");
    var buttonMcCurdyCom = document.getElementById("btnMcCurdyCom");

    if (buttonWardBeckCa) buttonWardBeckCa.setAttribute("aria-pressed", isWbsCa ? "true" : "false");
    if (buttonWardBeckCom) buttonWardBeckCom.setAttribute("aria-pressed", isWbsDark ? "true" : "false");
    if (buttonMcCurdyCa) buttonMcCurdyCa.setAttribute("aria-pressed", isMcDark ? "true" : "false");
    if (buttonMcCurdyCom) buttonMcCurdyCom.setAttribute("aria-pressed", isMcLight ? "true" : "false");
    if (buttonWardBeckCom) buttonWardBeckCom.setAttribute("aria-pressed", isWbsDark && !isMxl ? "true" : "false");
    document.querySelectorAll(".mxl-btn").forEach(function (button) { button.setAttribute("aria-pressed", isMxl ? "true" : "false"); });
    var buttonLeitch = document.getElementById("btnLeitch");
    if (buttonLeitch) buttonLeitch.setAttribute("aria-pressed", isLeitch ? "true" : "false");
    var buttonLeitchTech = document.getElementById("btnLeitchTech");
    if (buttonLeitchTech) buttonLeitchTech.setAttribute("aria-pressed", isLeitch ? "true" : "false");
    var buttonLeitchTechCa = document.getElementById("btnLeitchTechCa");
    if (buttonLeitchTechCa) buttonLeitchTechCa.setAttribute("aria-pressed", isLeitch ? "true" : "false");
    var apkOn = document.documentElement.classList.contains("xtm-apk-layout") ? "true" : "false";
    // (APK.audio lit in its own racks, Like.audio in its: html.xtm-apk-pod)
    var likeOn = apkOn === "true" && document.documentElement.classList.contains("xtm-apk-pod");
    document.querySelectorAll(".apk-btn").forEach(function (button) { button.setAttribute("aria-pressed", String(button.classList.contains("like-btn") ? likeOn : apkOn === "true" && !likeOn)); });

    paintLikeInk();

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var themeColor = isMcLight ? "#dedad0" : (isMcDark ? "#111316" : (isWbsCa ? "#c6c3b3" : (isMxl ? "#040a1c" : (isApk ? "#1e1e1e" : (isLeitch ? "#229ed9" : "#07080a")))));
      meta.setAttribute("content", themeColor);
    }

    if (typeof window.applyModeMeter === "function") {
      window.applyModeMeter();
    }
    // the layout follows (APK: two racks, no meters)
    window.dispatchEvent(new Event("resize"));
  }

  function setMode(mode) {
    applyMode(mode);
    try {
      localStorage.setItem("xtm.mode", mode);
      localStorage.setItem("xtm.mccurdy", mode === "mccurdy-light" ? "1" : "0");
    } catch (problem) {}
    // The address carries the skin as well as the view: #routing/wbs-ca
    var view = location.hash.slice(1).split("/")[0] || "loudness";
    history.replaceState(null, "", location.pathname + location.search + "#" + view + "/" + mode);
    if (typeof window.applyModeMeter === "function") {
      window.applyModeMeter();
    }
    resumeAudio();
  }

  // Ctrl-click (⌘ on macOS) on a footer logo: only the background changes, stepping
  // Ward-Beck.ca → Ward-Beck.com → McCurdyRadio.ca → McCurdyRadio.com; the meters and the
  // layout stay as they are. Kept per browser (xtm.backdrop). See docs/CTRL-CLICK.md.
  var BACKDROPS = ["wbs-ca", "wbs-dark", "mccurdy-dark", "mccurdy-light"];
  function applyBackdrop(backdrop) {
    if (backdrop) document.body.setAttribute("data-backdrop", backdrop);
    else document.body.removeAttribute("data-backdrop");
  }
  function cycleBackdrop() {
    var current = document.body.getAttribute("data-backdrop");
    var next = BACKDROPS[(BACKDROPS.indexOf(current) + 1) % BACKDROPS.length];
    applyBackdrop(next);
    try { localStorage.setItem("xtm.backdrop", next); } catch (problem) {}
  }
  try { applyBackdrop(localStorage.getItem("xtm.backdrop")); } catch (problem) {}

  // APK.audio's layout (css/components/apk-layout.css): two racks, no meters, kept per browser; its logo rotates
  // the racks through these themes
  var APK_RACKS = ["apk", "wbs-ca", "wbs-dark", "mxl", "mccurdy-dark", "mccurdy-light", "wbs-uk", "leitch", "wireframe", "autocad"];
  function isApkLayout() { return document.documentElement.classList.contains("xtm-apk-layout"); }
  function setApkLayout(on) {
    document.documentElement.classList.toggle("xtm-apk-layout", on);
    try { localStorage.setItem("xtm.apk", on ? "1" : "0"); } catch (problem) {}
    var pod = document.documentElement.classList.contains("xtm-apk-pod");
    document.querySelectorAll(".apk-btn").forEach(function (button) { button.setAttribute("aria-pressed", String(on && (button.classList.contains("like-btn") ? pod : !pod))); });
    paintLikeInk();
    // the switcher lays the racks out again (src/app/switcher/: leaving APK.audio gives the meters + LOUDNESS)
    window.dispatchEvent(new Event("xtm-apk-layout"));
  }
  // APK.audio's racks in the same space (user, 2026-12-14: "pushing the apk audio button turns it into a double rack,
  // control clicking it should make it a quad rack"; then: "control clicking should cycle: first 3 racks; then three racks
  // with the XTM meter and the POD-22 shown; then quad"): 2 · 3 · 3 + meters · 4, round; kept per browser
  var APK_RACK_SETS = ["2", "3", "3m", "4"];
  // Like.audio's set (its own logo, not in the CONTROL round): "2p", the two racks with the POD-22 over them
  function apkRacks() {
    var classes = document.documentElement.classList;
    return classes.contains("xtm-apk-quad") ? "4" : classes.contains("xtm-apk-meters") ? "3m" : classes.contains("xtm-apk-three") ? "3" : classes.contains("xtm-apk-pod") ? "2p" : "2";
  }
  function setApkRacks(racks) {
    var classes = document.documentElement.classList;
    classes.toggle("xtm-apk-pod", racks === "2p");
    classes.toggle("xtm-apk-quad", racks === "4");
    classes.toggle("xtm-apk-three", racks === "3" || racks === "3m");
    classes.toggle("xtm-apk-meters", racks === "3m");
    try { localStorage.setItem("xtm.apk.racks", racks); localStorage.removeItem("xtm.apk.quad"); } catch (problem) {}
  }
  try {
    var apkSet = localStorage.getItem("xtm.apk.racks") || (localStorage.getItem("xtm.apk.quad") === "1" ? "4" : "2");
    if (APK_RACK_SETS.indexOf(apkSet) > 0 || apkSet === "2p") setApkRacks(apkSet);
  } catch (problem) {}

  // Like.audio's ink (user, 2026-12-29: the white of the bars and the text "gets shuffled from white to orange green blue
  // violet grey and cream"): each push of its logo in Like.audio takes the next one; kept per browser. The wireframe
  // theme reads --like-ink, the POD-22 and the loudness chart read data-like-ink. Red and yellow overload stay.
  var LIKE_INKS = ["#ffffff", "#ff9a30", "#4ade80", "#60a5fa", "#c084fc", "#a8adb5", "#f5e9c8"]; // white, orange, green, blue, violet, grey, cream
  function likeInkPlace() {
    var place = 0;
    try { place = Number(localStorage.getItem("xtm.like.ink")) || 0; } catch (problem) {}
    return place % LIKE_INKS.length;
  }
  function paintLikeInk() {
    var page = document.documentElement;
    if (isApkLayout() && page.classList.contains("xtm-apk-pod")) {
      var ink = LIKE_INKS[likeInkPlace()];
      page.setAttribute("data-like-ink", ink);
      page.style.setProperty("--like-ink", ink);
    } else {
      page.removeAttribute("data-like-ink");
      page.style.removeProperty("--like-ink");
    }
  }

  // Like.audio's video pairs, top rack over bottom (video-buckets.ts modes: vb + the bucket's id)
  var LIKE_VIDEO_PAIRS = [["vbptz", "vbccu"], ["vbvmix", "vbtally"], ["vbreplay", "vbvrouter"]];
  function switchOrCycleTab(targetMode, event) {
    // Like.audio: the wireframe look, APK.audio's two racks, the POD-22 over them, and the MXL VIDEO buckets in them (XTM #186:
    // "the Like.audio key opens the MXL VIDEO buckets, PTZ first"); pushed again, the next pair (the APK footer-pair
    // rule): PTZ over CCU → VISION MIXER over TALLY → REPLAY over VIDEO ROUTER → round
    if (targetMode === "like") {
      var wasLike = isApkLayout() && apkRacks() === "2p";
      var topNow = location.hash.slice(1).split("/")[0].split("+")[0].split("-")[0];
      var at = -1;
      if (wasLike) for (var position = 0; position < LIKE_VIDEO_PAIRS.length; position++) if (LIKE_VIDEO_PAIRS[position][0] === topNow) at = position;
      var pair = LIKE_VIDEO_PAIRS[(at + 1) % LIKE_VIDEO_PAIRS.length];
      if (wasLike) { try { localStorage.setItem("xtm.like.ink", String((likeInkPlace() + 1) % LIKE_INKS.length)); } catch (problem) {} }
      setApkRacks("2p");
      setApkLayout(true);
      // (user, 2026-12-29: Like.audio is the wireframe look; its address name stays "wireframe")
      setMode("wireframe");
      // the address names both racks (src/app/switcher/ follows it: #vbptz+b=vbccu/apk)
      var address = "#" + pair[0] + "+b=" + pair[1] + "/wireframe";
      if (location.hash === address) window.dispatchEvent(new HashChangeEvent("hashchange"));
      else location.hash = address;
      return;
    }
    if (targetMode === "apk" && event && (event.ctrlKey || event.metaKey)) {
      // CONTROL + APK.audio: the next set of racks (from outside APK.audio: three)
      setApkRacks(isApkLayout() ? APK_RACK_SETS[(APK_RACK_SETS.indexOf(apkRacks()) + 1) % APK_RACK_SETS.length] : "3");
      if (!isApkLayout()) setMode("apk");
      setApkLayout(true);
      return;
    }
    if (event && (event.ctrlKey || event.metaKey)) { cycleBackdrop(); return; }
    // A plain click is the whole house look again: the background follows the skin
    applyBackdrop(null);
    try { localStorage.removeItem("xtm.backdrop"); } catch (problem) {}
    // APK.audio: its first push is the two-rack layout in orange; each push after rotates the racks' theme, orange
    // among them (user, 2026-12-06: "pressing the APK audio should rotate the rack themes and add another orange one")
    if (targetMode === "apk") {
      var current = "apk";
      try { current = localStorage.getItem("xtm.mode") || "apk"; } catch (problem) {}
      var next = isApkLayout() ? APK_RACKS[(APK_RACKS.indexOf(current) + 1) % APK_RACKS.length] : "apk";
      // a plain push is the two racks (CONTROL + push: four); from Like.audio, APK.audio's own two racks again
      if (!isApkLayout() || apkRacks() === "2p") { next = "apk"; setApkRacks("2"); }
      setApkLayout(true);
      setMode(next);
      return;
    }
    // A logo changes the look only: no push changes the meter scale or the language that the operator chose in
    // Settings (XTM#334). Why: a click on a badge changed what the operator reads on air. Until the operator chooses a
    // meter, each theme shows its own (docs/DESIGN.md §4, rules 3 and 5).
    var isCurrent = !isApkLayout() && (
      (targetMode === 'wbs-ca' && document.body.classList.contains('theme-wbs-ca')) ||
      (targetMode === 'wbs-dark' && document.body.classList.contains('theme-wbs-dark')) ||
      (targetMode === 'mxl' && document.body.classList.contains('theme-mxl')) ||
      (targetMode === 'wbs-uk' && document.body.classList.contains('theme-wbs-uk')) ||
      (targetMode === 'leitch' && document.body.classList.contains('theme-leitch')) ||
      (targetMode === 'mccurdy-dark' && document.body.classList.contains('theme-mccurdy-dark')) ||
      (targetMode === 'mccurdy-light' && document.body.classList.contains('theme-mccurdy')));
    // LEITCH's logo pushed again: the plates' next colour (grey, cerulean, baby blue, cream: css/themes/leitch.css).
    // (Not from the Theme row of Settings, which names its plate: no event.)
    if (isCurrent && targetMode === 'leitch' && event) { cycleLeitchPlate(); return; }
    if (isCurrent) return;
    setApkLayout(false);
    setMode(targetMode);
  }

  // the LEITCH plates, round; the cerulean (LEITCHclocks.com) is the plain one; kept per browser
  var LEITCH_PLATES = ["blue", "baby", "cream", "grey"];
  function setLeitchPlate(plate) {
    if (plate && plate !== "blue") document.documentElement.setAttribute("data-leitch-plate", plate);
    else document.documentElement.removeAttribute("data-leitch-plate");
  }
  try { setLeitchPlate(localStorage.getItem("xtm.leitch.plate")); } catch (problem) {}
  // a placement view's own window (?popout&place-window, its POP OUT): its theme and LEITCH
  // plate change with the console's
  if (new URLSearchParams(location.search).has("place-window")) {
    window.addEventListener("storage", function (storageEvent) {
      if (storageEvent.key === "xtm.mode" && storageEvent.newValue) applyMode(storageEvent.newValue);
      if (storageEvent.key === "xtm.leitch.plate") setLeitchPlate(storageEvent.newValue);
    });
  }
  function cycleLeitchPlate() {
    var now = document.documentElement.getAttribute("data-leitch-plate") || "blue";
    var next = LEITCH_PLATES[(LEITCH_PLATES.indexOf(now) + 1) % LEITCH_PLATES.length];
    setLeitchPlate(next);
    try { localStorage.setItem("xtm.leitch.plate", next); } catch (problem) {}
  }

  function toggleMode() {
    if (document.body.classList.contains("theme-mccurdy")) {
      setMode("mccurdy-dark");
    } else if (document.body.classList.contains("theme-mccurdy-dark")) {
      setMode("wbs-dark");
    } else if (document.body.classList.contains("theme-wbs-ca")) {
      setMode("mccurdy-light");
    } else {
      setMode("wbs-ca");
    }
  }

  function resumeAudio() {
    if (window.audioContext && window.audioContext.state === "suspended") {
      window.audioContext.resume();
    }
  }

  // The DR knob and the McCurdy attenuator are turned by src/views/xtm/runtime/pointer.ts (the one drag law).

  // McCurdy Toggle Switch Click Handler (METER Outer / CAL / MON Inner)
  document.addEventListener("click", function(event) {
    var toggle = event.target.closest("#mc-toggle-assembly") || event.target.closest(".mc-toggle-pos");
    if (toggle && window.xtmModel) {
      var outerButton = event.target.closest("[data-btn='MC_RANGE_OUTER']");
      var innerButton = event.target.closest("[data-btn='MC_RANGE_INNER']");
      var calButton = event.target.closest("[data-btn='MC_RANGE_CAL']");
      if (outerButton) {
        window.xtmModel.setMccurdyRange('outer');
      } else if (innerButton) {
        window.xtmModel.setMccurdyRange('inner');
      } else if (calButton) {
        window.xtmModel.setMccurdyRange('cal');
      } else {
        window.xtmModel.toggleMccurdyRange();
      }
      resumeAudio();
    }
  });
