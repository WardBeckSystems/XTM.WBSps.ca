    (function() {
      var port = +location.port;
      if ((port > 7880 && port < 7889) || (port > 7890 && port < 7899) || /\/(M494|M7880|M7886)\.[1-8]\/?$/i.test(location.pathname) || /[?&]panel=/.test(location.search)) {
        var root = document.documentElement;
        root.classList.add('xtm-panel-boot');
        setTimeout(function() { root.classList.remove('xtm-panel-boot'); }, 3000); // never hidden for good
      }
    })();
