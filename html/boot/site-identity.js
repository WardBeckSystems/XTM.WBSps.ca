    // Acronyms: LEITCH (Leitch Technology)
    // leitchclocks.com installs as its own app, LEITCHclocks.com, with its own icon (manifest-leitch.json)
    if (/(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(location.hostname)) {
      var manifestLink = document.querySelector('link[rel="manifest"]'); if (manifestLink) manifestLink.href = "manifest-leitch.json";
      var iconLinks = document.querySelectorAll('link[rel="icon"][type="image/png"], link[rel="apple-touch-icon"]'); for (var position = 0; position < iconLinks.length; position++) iconLinks[position].href = "icon-leitch-192.png";
    }
    // A pop-out is an app of its own (user, 2026-12-19: "each module COULD be an application", "POP OUT AS APP ON
    // PHONE"): its own manifest, named by the module or bucket, starting at this very address (the module or bucket
    // alone), with the site's icon. Installed, it opens on that module; on a phone it lands on the home screen.
    (function () {
      var parameters = new URLSearchParams(location.search);
      if (!parameters.has('popout')) return;
      var leitch = /(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(location.hostname);
      var name = (parameters.get('name') || 'XTM').toUpperCase();
      parameters.delete('app');
      var start = location.origin + location.pathname + '?' + parameters.toString() + location.hash;
      var icon = function (size) { return new URL((leitch ? 'icon-leitch-' : 'icon-') + size + '.png', location.href).href; };
      var manifest = { name: name, short_name: name.slice(0, 12), start_url: start, id: start, scope: location.origin + location.pathname,
        display: 'standalone', background_color: '#050506', theme_color: leitch ? '#229ed9' : '#07080a',
        icons: [{ src: icon(192), sizes: '192x192', type: 'image/png' }, { src: icon(512), sizes: '512x512', type: 'image/png' }] };
      var manifestLink = document.querySelector('link[rel="manifest"]');
      if (manifestLink) manifestLink.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(manifest));
      addEventListener('DOMContentLoaded', function () { var titleTag = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (titleTag) titleTag.content = name; });
    })();
    // the LEITCH sites are the LEITCH app on an iPhone's home screen too
    if (/(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(location.hostname) && !/[?&]popout/.test(location.search)) {
      addEventListener('DOMContentLoaded', function () { var titleTag = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (titleTag) titleTag.content = 'LEITCHclocks.com'; });
    }
