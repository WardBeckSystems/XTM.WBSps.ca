    // Acronyms: MXL (Media eXchange Layer), CSS (Cascading Style Sheets)
    /** The skin the page opens in. Domain self-awareness:
          a link's skin wins; a language path (/fr-CA) is MXL (user, 2026-12-06; the language itself shows in every theme);
          wbsps.ca opens in the viewer's last skin; mediaexchangelayer.com is MXL (user, 2026-12-05);
          ward-beck.ca / wardbeck.ca the vintage M600 aluminium; ward-beck.com / wardbeck.com / wbsps.ca the modern dark;
          mccurdyradio.com / mccurdy.com the ATS-100 cream; mccurdyradio.ca / mccurdy.ca the McCurdy dark;
          anywhere else (localhost) the viewer's remembered skin, else Ward-Beck.ca.
        Why: the head must know it before the first paint (its stylesheet), and the boot code at the end of <body>
        applies the same one (applyMode(xtmBootSkin())). */
    window.xtmBootSkin = function () {
      var host = location.hostname;
      var linkSkin = xtmLinkSkin();
      var saved = null;
      try {
        saved = localStorage.getItem("xtm.mode");
        // a kept look that was taken away is forgotten: the default look opens, and no address carries the old name
        if (saved && !xtmLookOf(saved)) { localStorage.removeItem("xtm.mode"); saved = null; }
      } catch (problem) {}
      if (linkSkin) return linkSkin;
      if (/\/[a-z]{2,3}-[a-z]{2}\/?$/i.test(location.pathname)) return 'mxl';
      if (/(^|\.)wbsps\.ca$/i.test(host) && xtmLookOf(saved)) return xtmLookOf(saved);
      if (/(^|\.)mediaexchangelayer\.com$/i.test(host)) return 'mxl';
      if (/(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(host)) return 'leitch';
      if (/(^|\.)(ward-beck|wardbeck)\.ca$/i.test(host)) return 'wbs-ca';
      if (/(^|\.)(ward-beck\.[a-z]+|wardbeck\.[a-z]+|wbsps\.ca)$/i.test(host)) return 'wbs-dark';
      if (/(^|\.)(mccurdyradio|mccurdy)\.com$/i.test(host)) return 'mccurdy-light';
      if (/(^|\.)(mccurdyradio|mccurdy)\.ca$/i.test(host)) return 'mccurdy-dark';
      try {
        return saved || (localStorage.getItem("xtm.mccurdy") === "1" ? "mccurdy-light" : "wbs-ca");
      } catch (problem) {
        return "wbs-ca";
      }
    };
    /** Turns on the stylesheet of the theme of mode and turns the others off (media "not all": kept, not applied).
        At boot it writes the <link> into <head> while the page parses, so the first paint waits for it, as it waited
        for the themes when they were in css/xtm.css. Later a new <link> goes at the end of <head>, after the main
        stylesheet (the themes stay last in the cascade). After load, the other five load in the background, off.
        Why: one theme is on at a time, so the other five cost nothing on the critical path (#45), and a theme switch
        later finds its stylesheet loaded: no frame shows the page without its theme. */
    /** Puts each stylesheet that Vite adds later (a view's CSS, with its code: tools/view-css-plugin.mjs) before
        css/xtm-tail.css, not at the end of <head>. Only a stylesheet <link> with no id (the build) and a
        <style data-vite-dev-id> (the development server) move; the theme's <link>s (id xtmTheme-…) and any other element
        are added as before.
        Why: Vite adds a chunk's CSS with document.head.appendChild, so it would come after the tail and the theme.
        In css/xtm.css these parts were before them, and a theme or tail rule of the same weight must still win (#45). */
    window.xtmCssBeforeTail = function () {
      var head = document.head;
      if (head.xtmBeforeTail) return;
      head.xtmBeforeTail = true;
      var append = head.appendChild;
      head.appendChild = function (node) {
        var tail = document.getElementById('xtmCssTail');
        var view = node && ((node.tagName === 'LINK' && node.rel === 'stylesheet' && !node.id) ||
          (node.tagName === 'STYLE' && node.hasAttribute('data-vite-dev-id')));
        if (view && tail && tail.parentNode === head) return head.insertBefore(node, tail);
        return append.call(head, node);
      };
    };
    /** Boot of the build (#45): writes the critical sheet (the meter bridge, the footer, the drawer: render-blocking),
        then the main sheet and the tail, loading but off (media "not all": they do not block the first paint).
        When both are in, one task turns them on and the critical sheet off (the main sheet holds all its rules, so
        nothing changes on screen), removes html.xtm-css-wait (the stages show) and resolves window.xtmCssReady
        (src/app/lazy-mount.ts builds a view only then: its fits measure the styled rack). A sheet that fails also
        ends the wait: the page shows what it has rather than nothing.
        Why: the main sheet was 278 kilobytes of render-blocking CSS, most of it for views not on screen (#45). The order
        stays that of css/xtm.css: main, the views' CSS (xtmCssBeforeTail), tail, theme. */
    window.xtmCssSplit = function () {
      var html = document.documentElement;
      html.classList.add('xtm-css-wait');
      window.xtmCssIn = false;
      var done;
      window.xtmCssReady = new Promise(function (resolve) { done = resolve; });
      document.write('<link rel="stylesheet" id="xtmCssCritical" href="' + window.XTM_CRITICAL_CSS + '">');
      var left = 2;
      var links = [['xtmCssMain', window.XTM_MAIN_CSS], ['xtmCssTail', window.XTM_TAIL_CSS]].map(function (pair) {
        // a preload at high priority: a stylesheet whose media does not match is fetched last otherwise
        var preload = document.createElement('link');
        preload.rel = 'preload';
        preload.as = 'style';
        preload.href = pair[1];
        preload.setAttribute('fetchpriority', 'high');
        document.head.appendChild(preload);
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.id = pair[0];
        link.media = 'not all';
        link.href = pair[1];
        link.onload = link.onerror = function () { link.onload = link.onerror = null; if (--left === 0) on(); };
        document.head.appendChild(link);
        return link;
      });
      function on() {
        links.forEach(function (link) { link.media = 'all'; });
        var critical = document.getElementById('xtmCssCritical');
        if (critical) critical.media = 'not all';
        html.classList.remove('xtm-css-wait');
        window.xtmCssIn = true;
        done();
      }
      window.xtmCssBeforeTail();
    };
    window.xtmThemeCss = function (mode, boot) {
      var map = window.XTM_THEME_CSS;
      if (!map) return;
      // the build's critical sheet (#45): the first paint waits only for it and the theme; the main sheet and the tail
      // load beside it, off, and come on together when both are in (xtmCssSplit)
      if (boot && window.XTM_CRITICAL_CSS && window.XTM_MAIN_CSS && window.XTM_TAIL_CSS && !document.getElementById('xtmCssTail') && document.readyState === 'loading') {
        window.xtmCssSplit();
      }
      // the tail of the app's CSS, before the theme, while the page parses (the first paint waits for it) (#45)
      if (boot && window.XTM_TAIL_CSS && !document.getElementById('xtmCssTail') && document.readyState === 'loading') {
        document.write('<link rel="stylesheet" id="xtmCssTail" href="' + window.XTM_TAIL_CSS + '">');
        window.xtmCssBeforeTail();
      }
      // applyMode's rule: a mode it does not know is Ward-Beck.com
      var want = map[mode] ? mode : 'wbs-dark';
      // an overlay look (wireframe, autocad) draws over its base look's file
      var BASE = { wireframe: 'wbs-ca', autocad: 'wbs-dark' };
      var wanted = [want]; if (BASE[want]) wanted.unshift(BASE[want]);
      Object.keys(map).forEach(function (theme) {
        var link = document.getElementById('xtmTheme-' + theme);
        if (wanted.indexOf(theme) < 0) { if (link && link.media !== 'not all') link.media = 'not all'; return; }
        if (!link && boot && document.readyState === 'loading') {
          document.write('<link rel="stylesheet" id="xtmTheme-' + theme + '" href="' + map[theme] + '">');
          return;
        }
        if (!link) {
          link = document.createElement('link');
          link.rel = 'stylesheet';
          link.id = 'xtmTheme-' + theme;
          link.href = map[theme];
          document.head.appendChild(link);
        }
        if (link.media !== 'all') link.media = 'all';
      });
      if (!boot) return;
      window.addEventListener('load', function () {
        setTimeout(function () {
          Object.keys(map).forEach(function (theme) {
            if (document.getElementById('xtmTheme-' + theme)) return;
            var link = document.createElement('link');
            link.rel = 'stylesheet';
            link.id = 'xtmTheme-' + theme;
            link.media = 'not all';
            link.setAttribute('fetchpriority', 'low');
            link.href = map[theme];
            document.head.appendChild(link);
          });
        }, 4000);
      });
    };
