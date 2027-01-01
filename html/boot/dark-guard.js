    // DARK (XTM (Ward-Beck XTM console) issue 448): the first touch of a dark screen only lights it. These listeners are on the window before
    // all others (capture), so a touch, a click or a key of the waking gesture reaches nothing of the page. The state
    // and the cover are in src/core/screen-dark.ts, which loads after the first paint; this part works without it.
    (function () {
      var STORE = 'xtm.dark', SETTLE_MILLISECONDS = 400;
      var root = document.documentElement, held = {}, timer = 0;
      var guard = window.xtmDarkGuard = { dark: false, guarding: false, onLit: null, onSettled: null, onIdle: null };
      try { guard.dark = !!window.sessionStorage.getItem(STORE); } catch (problem) {}
      if (guard.dark) root.classList.add('xtm-dark');
      var holderOf = function (event) {
        if (event.type.indexOf('key') === 0) return 'key ' + (event.code || event.key);
        if (event.type.indexOf('pointer') === 0) return 'pointer ' + event.pointerId;
        return event.type.indexOf('mouse') === 0 ? 'mouse' : '';
      };
      var DOWN = { pointerdown: 1, mousedown: 1, keydown: 1 }, UP = { pointerup: 1, pointercancel: 1, mouseup: 1, keyup: 1 };
      // What lights a dark screen: something that goes down, the wheel, and a click that no pointer made (a screen
      // reader). The end of the press that made the screen dark (its release, its click) is swallowed and lights nothing.
      var WAKES = { pointerdown: 1, mousedown: 1, touchstart: 1, keydown: 1, wheel: 1 };
      var anyHeld = function () { for (var holder in held) return true; return false; };
      // after the last finger and key are up, and 400 milliseconds more, the guard opens: the next touch works
      var settleSoon = function () {
        window.clearTimeout(timer);
        if (anyHeld()) return;
        timer = window.setTimeout(function () { guard.guarding = false; if (guard.onSettled) guard.onSettled(); }, SETTLE_MILLISECONDS);
      };
      // Lights the screen at once, and guards the rest of the gesture.
      guard.light = function () {
        if (!guard.dark) return;
        guard.dark = false; guard.guarding = true;
        root.classList.remove('xtm-dark');
        try { window.sessionStorage.removeItem(STORE); } catch (problem) {}
        if (guard.onLit) guard.onLit();
        settleSoon();
      };
      // True while a pointer or a key is down. DARK waits for the release, so a held TALK key or fader gets its end.
      guard.held = anyHeld;
      var hear = function (event) {
        var holder = holderOf(event);
        if (holder && DOWN[event.type]) held[holder] = 1;
        if (holder && UP[event.type]) delete held[holder];
        if (!guard.dark && !guard.guarding) {
          if (guard.onIdle && !anyHeld()) { var idle = guard.onIdle; guard.onIdle = null; idle(); }
          return;
        }
        event.stopImmediatePropagation();
        if (event.cancelable && event.type.indexOf('touch') !== 0 && event.type !== 'wheel') event.preventDefault();
        if (!guard.dark) settleSoon();
        else if (WAKES[event.type] || (event.type === 'click' && event.detail === 0)) guard.light();
      };
      ['pointerdown', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'keydown', 'keyup', 'keypress']
        .forEach(function (type) { window.addEventListener(type, hear, true); });
      ['touchstart', 'touchend', 'touchcancel', 'wheel']
        .forEach(function (type) { window.addEventListener(type, hear, { capture: true, passive: true }); });
      // a window that loses the focus gets no release: nothing counts as held then
      window.addEventListener('blur', function () { held = {}; if (guard.guarding) settleSoon(); if (guard.onIdle && !guard.dark) { var idle = guard.onIdle; guard.onIdle = null; idle(); } });
    })();
