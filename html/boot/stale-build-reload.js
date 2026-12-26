    // A page left open across a deploy asks for a code file the deploy replaced (user, 2026-12-13: FADER ROUTE did not
    // open, "web-….js" failed to fetch): load the new build once instead of a view that never opens. Once a minute at
    // most, so a file really missing cannot loop.
    window.addEventListener('vite:preloadError', function (event) {
      try {
        var last = +(sessionStorage.getItem('xtm.reloadedForBuild') || 0);
        if (Date.now() - last < 60000) return;
        sessionStorage.setItem('xtm.reloadedForBuild', String(Date.now()));
      } catch (problem) {}
      event.preventDefault();
      location.reload();
    });
    // The same for a plain import() whose file the deploy replaced (user, 2026-12-22: a pop-out left open across a deploy showed dark
    // empty modules; the page said NEW VERSION but the faces never drew): reload once instead of leaving blank modules.
    window.xtmReloadForStaleImport = function (reason) {
      var text = String((reason && (reason.message || reason)) || '');
      if (!/dynamically imported module|Importing a module script failed|error loading dynamically imported/i.test(text)) return false;
      try {
        var last = +(sessionStorage.getItem('xtm.reloadedForBuild') || 0);
        if (Date.now() - last < 60000) return false;
        sessionStorage.setItem('xtm.reloadedForBuild', String(Date.now()));
      } catch (problem) {}
      location.reload();
      return true;
    };
    window.addEventListener('unhandledrejection', function (event) { window.xtmReloadForStaleImport(event.reason); });
