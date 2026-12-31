    (function () {
      var diskStore, sessionStore, prototype = Storage.prototype, session = false;
      try { diskStore = window.localStorage; sessionStore = window.sessionStorage; } catch (problem) { return; }
      var CONSENT = 'wbs_storage_consent', LIST = 'wbs_guard_keys';
      var keep = function (key) { key = String(key); return key === CONSENT || key === 'xtm.audio.notice' || key.indexOf('xtm.logic.') === 0; };
      var raw = { get: prototype.getItem, set: prototype.setItem, remove: prototype.removeItem, key: prototype.key, clear: prototype.clear };
      var lengthGetter = Object.getOwnPropertyDescriptor(prototype, 'length').get;
      var moved = {};
      try { (JSON.parse(raw.get.call(sessionStore, LIST) || '[]') || []).forEach(function (key) { moved[key] = 1; }); } catch (problem) {}
      var note = function (key) {
        key = String(key); if (moved[key]) return; moved[key] = 1;
        try { raw.set.call(sessionStore, LIST, JSON.stringify(Object.keys(moved))); } catch (problem) {}
      };
      var away = function (store, key) { return session && store === diskStore && (key === undefined || !keep(key)); };
      prototype.getItem = function (key) { return raw.get.call(away(this, key) ? sessionStore : this, key); };
      prototype.setItem = function (key, value) { if (away(this, key)) { note(key); raw.set.call(sessionStore, key, value); } else raw.set.call(this, key, value); };
      prototype.removeItem = function (key) { if (away(this, key)) { note(key); raw.remove.call(sessionStore, key); } else raw.remove.call(this, key); };
      prototype.key = function (position) { return raw.key.call(away(this) ? sessionStore : this, position); };
      prototype.clear = function () { raw.clear.call(away(this) ? sessionStore : this); };
      Object.defineProperty(prototype, 'length', { configurable: true, enumerable: true, get: function () { return lengthGetter.call(away(this) ? sessionStore : this); } });
      var keys = function (store) { var out = [], count = lengthGetter.call(store); for (var position = 0; position < count; position++) out.push(raw.key.call(store, position)); return out; };
      window.wbsSessionOnly = function (on, keepDisk) {
        try {
          if (on) keys(diskStore).forEach(function (key) {
            if (keep(key)) return;
            if (!moved[key]) { note(key); if (raw.get.call(sessionStore, key) === null) raw.set.call(sessionStore, key, raw.get.call(diskStore, key)); }
            if (!keepDisk) raw.remove.call(diskStore, key);
          });
          else if (session) Object.keys(moved).forEach(function (key) {
            var value = raw.get.call(sessionStore, key);
            if (keepDisk && raw.get.call(diskStore, key) !== null) return; // another window allowed it and has written: its value stays
            if (value === null) { if (!keepDisk) raw.remove.call(diskStore, key); } else raw.set.call(diskStore, key, value);
          });
          if (!on) { moved = {}; raw.remove.call(sessionStore, LIST); }
        } catch (problem) {}
        session = !!on;
      };
      // A list that the user clears goes from the session and from the disk, so that an older visit does not bring it back.
      window.wbsForget = function (key) {
        [sessionStore, diskStore].forEach(function (store) { try { raw.remove.call(store, key); } catch (problem) {} });
      };
      var follow = function () {
        try {
          var consent = raw.get.call(diskStore, CONSENT);
          if (consent !== 'allowed') window.wbsSessionOnly(true, consent !== 'session_only');
          else if (session) window.wbsSessionOnly(false, true);
        } catch (problem) {}
      };
      follow();
      // The answer is for the whole browser: a press in another window counts here at once, before the page's own listeners.
      window.addEventListener('storage', function (event) { if (event.key === CONSENT || event.key === null) follow(); });
    })();
