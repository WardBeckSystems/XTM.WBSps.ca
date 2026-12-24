// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
// Runs inside the XTM (Ward-Beck XTM console) page (tools/build-reference.mjs): opens each view and each of its pages and gives back, as JSON
// (JavaScript Object Notation) text, the groups, the views, and every control and list found on them.
(async () => {
  const wait = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
  const tidy = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
  await wait(2000);
  const menu = document.getElementById('footerViewMenu');
  const groups = [...menu.querySelectorAll('.fv-group[data-group]')].map((group) => ({
    name: group.dataset.group,
    views: [...group.querySelectorAll('[data-view]:not([data-page])')].map((key) => key.dataset.view),
  }));
  const viewKeys = new Map();
  for (const key of menu.querySelectorAll('[data-view]:not([data-page])')) {
    if (!viewKeys.has(key.dataset.view)) viewKeys.set(key.dataset.view, { view: key.dataset.view, name: tidy(key.querySelector('.footer-view-name')?.textContent) || key.dataset.view, about: tidy(key.title) });
  }
  const shownUnits = () => [...document.querySelectorAll('.meter-unit')].filter((unit) => getComputedStyle(unit).display !== 'none' && unit.getBoundingClientRect().width > 0);

  /** Gives what kind of control `element` is, in a reader's words. */
  const kindOf = (element) => {
    if (element.matches('select, .dm-select')) return 'list';
    if (element.matches('input[type="range"]')) return element.closest('.pgf') ? 'fader' : 'knob';
    if (element.matches('input, textarea')) return 'text box';
    if (element.matches('[role="slider"], .ir-knob')) return 'knob';
    return 'button';
  };
  const CONTROLS = 'button, select, input, textarea, [role="button"], [role="slider"], [role="radio"], [role="tab"], [data-btn]';
  /** Gives the controls below `root`, those that differ only by a number folded into one with its count. */
  const controlsOf = (root) => {
    const found = new Map();
    for (const element of root.querySelectorAll(CONTROLS)) {
      if (element.matches('input[type="hidden"]')) continue;
      const module = element.closest('.wbs-mod');
      const model = tidy(module?.querySelector('.wbs-mod-top > span:last-child, .dv-m498-top > span:last-child')?.textContent);
      const moduleName = tidy(module?.querySelector('.wbs-mod-does')?.textContent) || tidy(module?.getAttribute('aria-label'));
      const group = tidy(element.closest('[data-title]')?.dataset.title);
      const about = tidy(element.getAttribute('title') || element.querySelector(':scope > title')?.textContent || element.closest('[title]:not(.wbs-mod)')?.getAttribute('title'));
      const data = [...element.attributes].filter((attribute) => attribute.name.startsWith('data-') && !['data-dm-up', 'data-opts', 'data-opts-not'].includes(attribute.name)).map((attribute) => attribute.name)[0] ?? '';
      const name = tidy(element.getAttribute('aria-label') || element.textContent).slice(0, 60) || tidy(about.split(/[:(]/)[0]).slice(0, 60) || data || element.id;
      const kind = kindOf(element);
      const choices = element.matches('select') ? [...element.options].map((option) => tidy(option.textContent)).filter(Boolean) : [];
      const signature = [model, moduleName, group, kind, name.replace(/\d+/g, '#'), about.replace(/\d+/g, '#')].join('|');
      const entry = found.get(signature);
      if (entry) entry.count++;
      else found.set(signature, { model, module: moduleName, group, kind, name, about: about.slice(0, 260), count: 1, choices: choices.slice(0, 24) });
    }
    return [...found.values()];
  };

  // the stages of the meter and of anything else that shows whatever view is picked: those shown under two views alike
  const under = async (view) => { location.hash = `#${view}`; await wait(900); return shownUnits(); };
  const first = await under('p160'), second = await under('clocks');
  const always = new Set(first.filter((unit) => second.includes(unit)));
  const views = [];
  for (const entry of viewKeys.values()) {
    location.hash = `#${entry.view}`;
    await wait(900);
    let units = shownUnits().filter((unit) => !always.has(unit));
    if (!units.length) {
      const own = document.getElementById(`${entry.view}Stage`);
      units = own ? [own] : shownUnits();
    }
    const pages = [...menu.querySelectorAll(`[data-view="${entry.view}"][data-page]`)].map((key) => tidy(key.textContent) || `page ${Number(key.dataset.page) + 1}`);
    const controls = units.flatMap(controlsOf);
    views.push({ ...entry, pages: [...new Set(pages)], stages: units.map((unit) => unit.id).filter(Boolean), controls });
  }
  // what is not on a view: the meter's own keys, the footer and the side panels
  const chrome = [
    { view: 'the meter and its console keys', controls: controlsOf(document.getElementById('xtm_center_console')?.parentElement ?? document.body.firstElementChild) },
    { view: 'the footer', controls: controlsOf(document.querySelector('footer') ?? menu) },
  ];
  return JSON.stringify({ groups, views, chrome });
})()
