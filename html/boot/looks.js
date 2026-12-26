    // Acronyms: MXL (Media eXchange Layer)
    (function () {
      var LOOKS = ['wbs-ca', 'wbs-dark', 'mxl', 'apk', 'mccurdy-dark', 'mccurdy-light', 'wbs-uk', 'leitch', 'wireframe', 'autocad'];
      var LOOK_ALIASES = { 'wbs-com': 'wbs-dark', 'mccurdy-ca': 'mccurdy-dark', 'mccurdy-com': 'mccurdy-light' };
      var PARAMETERS = ['mode', 'console', 'theme'];
      /** The address name of a look, from that name or its file's name; null when it names no look. */
      /** A site's own name in the address is its look (user, 2026-12-17: "#clocks/leitchclocks-com should be the clocks
          page with the leitch theme"); the dot may be a dash. Same list in src/core/looks.ts SITE_LOOKS. */
      var SITE_LOOKS = { 'leitchclocks-com': 'leitch', 'leitchclocks': 'leitch', 'mediaexchangelayer-com': 'mxl', 'ward-beck-ca': 'wbs-ca', 'ward-beck-com': 'wbs-dark', 'mccurdyradio-ca': 'mccurdy-dark', 'mccurdyradio-com': 'mccurdy-light' };
      window.xtmLookOf = function (name) {
        name = String(name || '').toLowerCase().replace(/\./g, '-');
        if (Object.prototype.hasOwnProperty.call(SITE_LOOKS, name)) return SITE_LOOKS[name];
        if (Object.prototype.hasOwnProperty.call(LOOK_ALIASES, name)) return LOOK_ALIASES[name];
        return LOOKS.indexOf(name) >= 0 ? name : null;
      };
      /** The look a link asks for: ?mode=, ?console=, ?theme=, #look or #view/look, else null. #mxl alone is the
          transmitters view, not the MXL look. Why: xtmBootSkin and the boot code at the end of <body> (it keeps a
          link's look for the next visit) read the same answer. */
      window.xtmLinkSkin = function () {
        var parameters = new URLSearchParams(location.search), parts = location.hash.slice(1).split('/');
        var asked = parameters.get('mode') || parameters.get('console') || parameters.get('theme') || (parts[0] === 'mxl' ? '' : parts[0]);
        var look = window.xtmLookOf(asked);
        // the address the views write (#data/mxl) carries the look after the view (user, 2026-12-06: "mxl theme not applying")
        for (var position = 1; !look && position < parts.length; position++) look = window.xtmLookOf(parts[position].split(/[^\w.-]/)[0]);
        return look;
      };
      /** Writes the one address name in place of a file's name, in the # and in ?mode= ?console= ?theme=. */
      function oneName() {
        try {
          var hash = '#' + location.hash.slice(1).split('/').map(function (part) { return window.xtmLookOf(part) || part; }).join('/');
          var parameters = new URLSearchParams(location.search), search = location.search;
          PARAMETERS.forEach(function (parameter) {
            var look = window.xtmLookOf(parameters.get(parameter));
            if (look && look !== parameters.get(parameter)) { parameters.set(parameter, look); search = '?' + parameters.toString(); }
          });
          if (search !== location.search || (location.hash && hash !== location.hash)) history.replaceState(history.state, '', location.pathname + search + (location.hash ? hash : ''));
        } catch (problem) { /* file: or an old browser: xtmLinkSkin still knows the name */ }
      }
      oneName();
      window.addEventListener('hashchange', oneName); // the first listener: the views' own come after it
    })();
