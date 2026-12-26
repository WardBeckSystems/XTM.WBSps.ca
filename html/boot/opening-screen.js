    // Acronyms: LEITCH (Leitch Technology), WBS (Ward-Beck Systems)
    (function () {
      var splash = document.getElementById('xtmSplash');
      if (!splash) return;
      var testBrowser = /HeadlessChrome/.test(navigator.userAgent) && !window.__wantAudioNotice;
      var wardBeck = document.getElementById('xtmBadgeWardBeck');
      var mcCurdy = document.getElementById('xtmBadgeMcCurdy');
      // a pop-out follows the window that opened it, but a member's monitor (?popout&screen=, members-view.ts SHOW) opens
      // with the splash too (user, 2026-12-20: "all with the splash screens and load and member")
      var popOut = /[?&]popout/.test(location.search) && !/[?&]screen=/.test(location.search);
      if (testBrowser || popOut || !wardBeck || !mcCurdy) { splash.remove(); return; }
      // all four logos, never one alone: the two cast badges, LEITCH and APK.audio (their markup is above)
      splash.querySelector('.xtm-splash-wbs').appendChild(wardBeck.content.cloneNode(true));
      // the WBS badge's enamel is green here, not the orange of Ward-Beck.ca (user, 2026-12-22: "in the splash screen the WBS logo should be green"); the footer's key keeps its own
      ['#6fe08a', '#23a645', '#146b2a', '#0a3d17'].forEach(function (green, at) {
        var stops = splash.querySelectorAll('#wardBeckBadge-enamel stop');
        if (stops[at]) stops[at].setAttribute('stop-color', green);
      });
      splash.querySelector('.xtm-splash-mccurdy').appendChild(mcCurdy.content.cloneNode(true));
      splash.hidden = false;
      // never left over the page: if the app does not take it (src/app/audio-notice.ts), it goes
      setTimeout(function () { if (!splash.classList.contains('xtm-splash-asking')) splash.remove(); }, 15000);
    })();
