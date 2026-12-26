    // Acronyms: MXL (Media eXchange Layer), LEITCH (Leitch Technology)
    // a link to another view (#coms-ANNOUNCER2) never shows the loudness meter first (user, 2026-12-12: "i see the
    // loudness meter first"): the default stage stays hidden until the switcher shows the view asked for
    (function() {
      var head = location.hash.slice(1).split('/')[0], view = head.split('+')[0].split('-')[0];
      // (a look alone, #wbs-dark, is the loudness view in that look; #mxl is the transmitters view)
      if (view && view !== 'loudness' && (head === 'mxl' || !xtmLookOf(head))) {
        document.documentElement.classList.add('xtm-boot-view');
        var style = document.createElement('style');
        style.textContent = 'html.xtm-boot-view #dbfsStage{display:none!important}';
        document.head.appendChild(style);
        setTimeout(function() { document.documentElement.classList.remove('xtm-boot-view'); }, 8000);
      }
    })();
    // the title of the domain the page is on (user, 2026-12-19: "going to mccurdyradio.com and .ca should make the title
    // of the page mccurdy radio related, ditto the MXL and Leitch")
    window.xtmSiteTitle = function() {
      var hostName = location.hostname;
      if (/(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(hostName)) return "LEITCHclocks.com";
      if (/(^|\.)(mccurdyradio|mccurdy)\.(com|ca)$/i.test(hostName)) return "McCurdy Radio - XTM studio console, VU and PPM meters";
      if (/(^|\.)mediaexchangelayer\.com$/i.test(hostName)) return "MediaExchangeLayer.com - MXL audio, meters and timing";
      return "Ward-Beck Systems - McCurdy Radio - XTM ATS MXL VU and PPM meter";
    };
    (function() {
      var host = location.hostname;
      var skin = xtmLinkSkin();
      var isMcLight = skin === 'mccurdy-light' || /(^|\.)(mccurdyradio|mccurdy)\.com$/i.test(host);
      var isMcDark = skin === 'mccurdy-dark' || /(^|\.)(mccurdyradio|mccurdy)\.ca$/i.test(host);
      var isWbsCa = skin === 'wbs-ca' || /(^|\.)(ward-beck|wardbeck)\.ca$/i.test(host);
      var isWbsPs = skin === 'wbs-dark' || /(^|\.)((ward-beck|wardbeck)\.com|wbsps\.ca)$/i.test(host);
      // leitchclocks.com is its own app: LEITCHclocks.com (user, 2026-12-17: "the new app should be called LEITCH CLOCKS.COM")
      var isLeitchHost = /(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(host);

      var title = "Ward-Beck Systems - McCurdy Radio - XTM ATS MXL VU and PPM meter";
      var icon = "favicon-wbs-dark.svg";

      if (isLeitchHost) {
        title = "LEITCHclocks.com";
        icon = "favicon-leitch.svg";
      } else if (isMcLight) {
        title = "Ward-Beck Systems - McCurdy Radio - XTM ATS MXL VU and PPM meter";
        icon = "favicon-mccurdy-light.svg";
      } else if (isMcDark) {
        title = "Ward-Beck Systems - McCurdy Radio - XTM ATS MXL VU and PPM meter";
        icon = "favicon-mccurdy-dark.svg";
      } else if (isWbsCa) {
        title = "Ward-Beck Systems - McCurdy Radio - XTM ATS MXL VU and PPM meter";
        icon = "favicon-wbs-ca.svg";
      } else if (isWbsPs) {
        title = "Ward-Beck Systems - McCurdy Radio - XTM ATS MXL VU and PPM meter";
        icon = "favicon-wbs-dark.svg";
      } else {
        try {
          var saved = localStorage.getItem("xtm.mode");
          if (saved === 'mccurdy-light') {
            title = "Ward-Beck Systems - McCurdy Radio - XTM ATS MXL VU and PPM meter";
            icon = "favicon-mccurdy-light.svg";
          } else if (saved === 'mccurdy-dark') {
            title = "Ward-Beck Systems - McCurdy Radio - XTM ATS MXL VU and PPM meter";
            icon = "favicon-mccurdy-dark.svg";
          } else if (saved === 'wbs-ca') {
            title = "Ward-Beck Systems - McCurdy Radio - XTM ATS MXL VU and PPM meter";
            icon = "favicon-wbs-ca.svg";
          }
        } catch (problem) {}
      }
      document.title = window.xtmSiteTitle();
      var favicon = document.getElementById("appFavicon");
      if (favicon) favicon.href = icon;
    })();
