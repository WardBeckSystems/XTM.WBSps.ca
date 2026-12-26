    (function () {
      try {
        var parameters = new URLSearchParams(location.search), gone = false;
        Array.from(parameters.keys()).forEach(function (key) {
          if (/^(utm_\w+|fbclid|gclid|gclsrc|gbraid|wbraid|dclid|msclkid|twclid|ttclid|li_fat_id|igshid|mc_cid|mc_eid|_hsenc|_hsmi|hsCtaTracking|mkt_tok|yclid|_ga|_gl|ref_src|s_cid|oly_anon_id|oly_enc_id|vero_id|wickedid|rb_clickid|srsltid|epik|sc_cid|ScCid|irclickid)$/i.test(key)) { parameters.delete(key); gone = true; }
        });
        if (gone) { var query = parameters.toString(); history.replaceState(history.state, '', location.pathname + (query ? '?' + query : '') + location.hash); }
      } catch (problem) { /* file: or an old browser: leave the address */ }
    })();
    if (location.protocol === 'http:' &&!/^(localhost|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.local$/i.test(location.hostname)) location.replace('https://' + location.host + location.pathname + location.search + location.hash);
