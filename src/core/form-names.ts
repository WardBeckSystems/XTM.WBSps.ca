/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Every form field gets a name (user, 2026-12-07, Chrome's Issues panel: "A form field element has neither an id nor a
 * name attribute"). The views draw their controls as HTML strings (a receiver's <select>, a knob's range <input>, the
 * dot-matrix lists' hidden <select>) without one; here each is named as it appears, from what it already says it is:
 * its first data-* attribute and value (data-ir-rx="M462.3" → ir-rx-M462.3), else its aria-label, else its class,
 * with a number to keep each name unique. Nothing else about the field changes.
 */

const FIELDS = 'input:not([name]):not([id]), select:not([name]):not([id]), textarea:not([name]):not([id])';
const used = new Map<string, number>();

const slug = (s: string) => s.trim().replace(/[^A-Za-z0-9.]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

function nameFor(el: Element): string {
  const d = Array.from(el.attributes).find((a) => a.name.startsWith('data-') && !a.name.startsWith('data-dm'));
  const base = slug(d ? `${d.name.slice(5)}${d.value ? `-${d.value}` : ''}` : el.getAttribute('aria-label') || el.className.toString().split(/\s+/)[0] || el.tagName.toLowerCase()) || el.tagName.toLowerCase();
  const n = (used.get(base) ?? 0) + 1;
  used.set(base, n);
  return n === 1 ? base : `${base}-${n}`;
}

function nameAll(root: ParentNode): void {
  if (root instanceof Element && root.matches(FIELDS)) root.setAttribute('name', nameFor(root));
  root.querySelectorAll(FIELDS).forEach((el) => el.setAttribute('name', nameFor(el)));
}

/** Name the fields there now and every one added later. */
export function installFormNames(): void {
  const start = () => {
    nameAll(document);
    new MutationObserver((recs) => {
      for (const r of recs) r.addedNodes.forEach((n) => { if (n.nodeType === 1) nameAll(n as Element); });
    }).observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
