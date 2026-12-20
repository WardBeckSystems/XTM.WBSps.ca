/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The window of the studio clock in the page: open and close, the loop of 60 FPS (frames per second), the theme, sweep or tick, and the
 * separate browser window.
 *
 * Why: the user opens the clock from the footer time and the dBFS scope. A separate file, because it holds the
 * window's life and events. The drawing is in clock-renderer.ts.
 *
 * Used by: time-module.ts.
 */

import { CLOCK_LIST, type ClockEntry } from '../../Studio-Clock.WBSps.ca/web/clock-list';
import type { ClockOptions, ClockTheme, SweepMode } from './types';
import { renderCompleteClockSvg, computeClockTime, updateClockHandsDom } from './clock-renderer';
import { renderClockWindowHtml } from './clock-window-template';

/** The clock window in the page. Why: one object keeps the window, its options and its animation frame. */
export class ClockModalController {
  private overlayElement: HTMLElement | null = null;
  private clockStageElement: HTMLElement | null = null;
  private digitalReadoutElement: HTMLElement | null = null;
  private animationFrameId: number | null = null;
  private isOpen: boolean = false;
  /** The overlay that has this controller's listeners. Why: initialise() runs at start and at each open; bind once (#94). */
  private boundOverlayElement: HTMLElement | null = null;
  /**
   * The Leitch clock the window shows in place of the dial, or null: the dial (user, 2026-12-18: "all the leitch clocks
   * on the clocks page with the other clocks like the WBS (Ward-Beck Systems) clock and the MXL (Media eXchange Layer) clock"). Its face is the LEITCH (Leitch Technology) CLOCKS
   * bucket's own (Studio-Clock.WBSps.ca ClocksView, one clock), loaded on the first pick.
   */
  private leitch: ClockEntry | null = null;
  /** The view that draws the Leitch clock, once loaded. */
  private leitchView: { show(clock: ClockEntry): void } | null = null;
  /** Sizes the Leitch clock to the stage. */
  private leitchFit: ResizeObserver | null = null;

  private options: ClockOptions = {
    theme: 'wbs-dark',
    mode: 'smooth',
    showCueSectors: true,
    showVfdDigital: true,
    use24Hour: true
  };

  /** Takes the theme from the page. Why: the clock opens in the theme of the XTM (Ward-Beck XTM console). */
  constructor() {
    this.detectAppTheme();
  }

  /** Gives the clock theme that matches the page's body classes, and keeps it. Why: the clock follows the XTM theme. */
  public detectAppTheme(): ClockTheme {
    const body = document.body;
    let theme: ClockTheme = 'wbs-dark';
    if (body.classList.contains('theme-mccurdy-dark') || body.classList.contains('theme-mccurdy-ca')) {
      theme = 'mccurdy-dark';
    } else if (body.classList.contains('theme-mccurdy') || body.classList.contains('theme-mccurdy-light')) {
      theme = 'mccurdy-light';
    } else if (body.classList.contains('theme-wbs-ca')) {
      theme = 'wbs-ca';
    }
    else if (body.classList.contains('theme-mxl')) theme = 'mxl';
    this.options.theme = theme;
    return theme;
  }

  /**
   * Makes the window's HTML (HyperText Markup Language) once (#clockModalOverlay), and connects its keys once for each overlay.
   *
   * Why: open() and initTimeModule() call it. A second set of listeners made SWEEP toggle twice (no change, #94).
   */
  public initialise(): void {
    let overlay = document.getElementById('clockModalOverlay') as HTMLElement | null;
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'clockModalOverlay';
      overlay.className = `clock-modal-overlay theme-${this.options.theme}`;
      overlay.style.display = 'none';
      overlay.innerHTML = `
        <div class="clock-modal-card" id="clockModalCard" role="dialog" aria-modal="true" aria-label="Master Studio Clock">
          <div class="clock-modal-header">
            <div class="clock-modal-title">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <span>TIME / MASTER VU STUDIO CLOCK</span>
              <a href="https://nrc.canada.ca/en/web-clock/" target="_blank" rel="noopener noreferrer" class="clock-nrc-badge" title="Official NRC-CNRC Web Clock & Canadian Broadcast Time Servers">
                🍁 time.nrc.ca · time.chu.nrc.ca
              </a>
            </div>
            <div class="clock-modal-controls">
              <button type="button" class="clock-ctrl-btn" id="btnClockFullscreen" title="Toggle Fullscreen Mode (F)">⛶ FULLSCREEN</button>
              <button type="button" class="clock-ctrl-btn" id="btnClockMode" title="Toggle Smooth Sweep / Quartz Step">SWEEP</button>
              <button type="button" class="clock-ctrl-btn" id="btnClockWindow" title="Open in Dedicated Standalone Window">WINDOW ↗</button>
              <button type="button" class="clock-ctrl-btn clock-btn-close" id="btnCloseClockModal" aria-label="Close Clock">✕</button>
            </div>
          </div>

          <div class="clock-stage-container" id="clockModalStage"></div>

          <div class="clock-modal-footer">
            <div class="clock-footer-readouts">
              <div class="clock-badge clock-badge-time" id="clockModalLocalTime">--:--:--</div>
              <div class="clock-badge clock-badge-utc" id="clockModalUtcTime">--:--:-- UTC</div>
              <div class="clock-badge clock-badge-date" id="clockModalDate">---</div>
              <div class="clock-badge clock-badge-nrc">
                <a href="https://nrc.canada.ca/en/web-clock/" target="_blank" rel="noopener noreferrer" class="clock-nrc-anchor" title="Official NRC-CNRC Time Servers">
                  🍁 time.nrc.ca · time.chu.nrc.ca
                </a>
              </div>
            </div>
            <div class="clock-theme-pills">
              <button type="button" class="clock-pill-btn" data-theme="wbs-ca">WBS Vintage</button>
              <button type="button" class="clock-pill-btn" data-theme="wbs-dark">WBS Modern</button>
              <button type="button" class="clock-pill-btn" data-theme="mxl">MXL</button>
              <button type="button" class="clock-pill-btn" data-theme="mccurdy-dark">McCurdy Dark</button>
              <button type="button" class="clock-pill-btn" data-theme="mccurdy-light">McCurdy ATS</button>
            </div>
            <div class="clock-leitch-pills" role="group" aria-label="Leitch clocks">
              <span class="clock-leitch-label">LEITCH CLOCKS AND TECHNOLOGIES</span>
              ${CLOCK_LIST.map((clock) => `<button type="button" class="clock-pill-btn clock-leitch-pill" data-leitch="${clock.key}" title="${clock.homage} (${clock.model}): ${clock.what}">${clock.name}</button>`).join('')}
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    this.overlayElement = overlay;
    this.clockStageElement = overlay.querySelector('#clockModalStage');
    this.digitalReadoutElement = overlay.querySelector('#clockModalLocalTime');

    this.bindEvents();
  }

  /** Connects the backdrop, close, full-screen, mode, window and theme keys of the window. Why: the window's controls. */
  private bindEvents(): void {
    if (!this.overlayElement) return;
    // The keys of this overlay have their listeners already: do not add a second set (#94).
    if (this.boundOverlayElement === this.overlayElement) return;
    this.boundOverlayElement = this.overlayElement;

    // A click on the backdrop closes the window.
    this.overlayElement.addEventListener('click', (clickEvent) => {
      if (clickEvent.target === this.overlayElement) {
        this.close();
      }
    });

    const closeButton = this.overlayElement.querySelector('#btnCloseClockModal');
    if (closeButton) {
      closeButton.addEventListener('click', (clickEvent) => {
        clickEvent.stopPropagation();
        this.close();
      });
    }

    // The full-screen key.
    const fullscreenButton = this.overlayElement.querySelector('#btnClockFullscreen');
    if (fullscreenButton) {
      fullscreenButton.addEventListener('click', (clickEvent) => {
        clickEvent.stopPropagation();
        this.toggleFullscreen();
      });
    }

    // The SWEEP / QUARTZ key (smooth sweep or one tick each second).
    const modeButton = this.overlayElement.querySelector('#btnClockMode');
    if (modeButton) {
      modeButton.addEventListener('click', (clickEvent) => {
        clickEvent.stopPropagation();
        this.options.mode = this.options.mode === 'smooth' ? 'tick' : 'smooth';
        modeButton.textContent = this.options.mode === 'smooth' ? 'SWEEP' : 'QUARTZ';
      });
    }

    // The key that opens the clock in its own browser window.
    const windowButton = this.overlayElement.querySelector('#btnClockWindow');
    if (windowButton) {
      windowButton.addEventListener('click', (clickEvent) => {
        clickEvent.stopPropagation();
        this.openDedicatedWindow();
      });
    }

    // The theme keys.
    const pillButtons = this.overlayElement.querySelectorAll('.clock-pill-btn[data-theme]');
    pillButtons.forEach(button => {
      button.addEventListener('click', (clickEvent) => {
        clickEvent.stopPropagation();
        clickEvent.preventDefault();
        const th = (button as HTMLElement).getAttribute('data-theme') as ClockTheme;
        if (th) {
          this.leitch = null;
          this.setTheme(th);
        }
      });
    });

    // The Leitch keys: that clock in place of the dial, the page in the LEITCH theme (its homage numbers).
    this.overlayElement.querySelectorAll<HTMLElement>('.clock-leitch-pill').forEach((button) => {
      button.addEventListener('click', (clickEvent) => {
        clickEvent.stopPropagation();
        clickEvent.preventDefault();
        const clock = CLOCK_LIST.find((entry) => entry.key === button.dataset.leitch);
        if (clock) this.showLeitch(clock);
      });
    });
  }

  /** Shows the Leitch clock `c` in place of the dial, and puts the page in the LEITCH theme. */
  public showLeitch(clock: ClockEntry): void {
    this.leitch = clock;
    if (!document.body.classList.contains('theme-leitch') && typeof (window as any).setMode === 'function') {
      try { (window as any).setMode('leitch'); } catch (modeError) { console.warn('setMode failed:', modeError); }
    }
    this.rebuildClockView();
    this.updateThemePillActive();
  }

  /**
   * Draws the Leitch clock in the stage: a bay as in the rack, zoomed so the module fills the stage's height (or its
   * width, for a wide one). Why: the same face as in the LEITCH CLOCKS bucket, at the size of the window.
   */
  private drawLeitch(clock: ClockEntry): void {
    const stage = this.clockStageElement!;
    let host = stage.querySelector<HTMLElement>('.clock-leitch-host');
    if (!host) {
      // rack-fitted: the rack's own fit (rack-ratio.ts) does not run here; this window sizes it (fit below)
      stage.innerHTML = '<div class="routing-unit rack-fitted clock-leitch-host"></div>';
      host = stage.querySelector<HTMLElement>('.clock-leitch-host')!;
      this.leitchView = null;
    }
    const fit = () => {
      const mods = host!.querySelectorAll<HTMLElement>('.wbs-mod');
      const units = [...mods].reduce((total, moduleElement) => total + (+(moduleElement.dataset.rackUnits ?? 1) || 1), 0) || 1;
      const stageBox = stage.getBoundingClientRect();
      const zoom = Math.max(0.2, Math.min((stageBox.height - 24) / 574.2, (stageBox.width - 24) / (175 * units)));
      host!.style.setProperty('--rack-z', zoom.toFixed(4));
    };
    this.leitchFit?.disconnect();
    this.leitchFit = new ResizeObserver(fit);
    this.leitchFit.observe(stage);
    if (this.leitchView) { this.leitchView.show(clock); requestAnimationFrame(fit); return; }
    const want = clock;
    void import('../../Studio-Clock.WBSps.ca/web').then((moduleElement) => {
      if (this.leitch !== want || !host!.isConnected) return;
      this.leitchView = new moduleElement.ClocksView(host!, want).build();
      requestAnimationFrame(fit);
    });
  }

  /** Shows the window in the page's theme and starts the loop. Why: the clicks and the key T open the clock. */
  public open(): void {
    if (this.isOpen) return;
    this.detectAppTheme();
    this.initialise();

    if (this.overlayElement) {
      this.overlayElement.className = `clock-modal-overlay theme-${this.options.theme}`;
      this.overlayElement.style.display = 'flex';
      this.rebuildClockView();
      this.updateThemePillActive();
      this.isOpen = true;
      this.startLoop();
    }
  }

  /** Hides the window and stops the loop. Why: a hidden clock must not use the CPU (Central Processing Unit). */
  public close(): void {
    if (!this.isOpen) return;
    this.stopLoop();
    if (this.overlayElement) {
      this.overlayElement.style.display = 'none';
    }
    this.isOpen = false;
  }

  /** Opens or closes the window. Why: the key T. */
  public toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  /** Sets the clock theme and the page's theme (through window.setMode, else the body classes). Why: the theme keys of the clock change the whole XTM. */
  public setTheme(theme: ClockTheme): void {
    this.options.theme = theme;

    // Set the page's theme with window.setMode, when the page has it.
    if (typeof (window as any).setMode === 'function') {
      try {
        (window as any).setMode(theme);
      } catch (modeError) {
        console.warn('setMode failed:', modeError);
      }
    } else {
      // Else, set the theme classes on document.body.
      const isMcLight = theme === 'mccurdy-light';
      const isMcDark = theme === 'mccurdy-dark';
      const isWbsCa = theme === 'wbs-ca';
      const isMxl = theme === 'mxl';
      const isWbsDark = !isMxl && (theme === 'wbs-dark' || (!isMcLight && !isMcDark && !isWbsCa));

      document.body.classList.toggle('theme-mccurdy', isMcLight);
      document.body.classList.toggle('theme-mccurdy-light', isMcLight);
      document.body.classList.toggle('theme-mccurdy-dark', isMcDark);
      document.body.classList.toggle('theme-wbs-ca', isWbsCa);
      document.body.classList.toggle('theme-wbs-dark', isWbsDark);
      document.body.classList.toggle('theme-mxl', isMxl);
      // and its stylesheet (#45: index.html xtmThemeCss; absent on a page without it)
      (window as any).xtmThemeCss?.(isMcLight ? 'mccurdy-light' : isMcDark ? 'mccurdy-dark' : isWbsCa ? 'wbs-ca' : isMxl ? 'mxl' : 'wbs-dark');
    }

    // Set the theme class of the window.
    if (this.overlayElement) {
      this.overlayElement.className = `clock-modal-overlay theme-${theme}`;
    }

    this.rebuildClockView();
    this.updateThemePillActive();
  }

  /** Sets the next theme. Why: a click on the brand badge on the dial steps the theme, as the meter's logo does. */
  public cycleTheme(): void {
    const themes: ClockTheme[] = ['wbs-ca', 'wbs-dark', 'mxl', 'mccurdy-dark', 'mccurdy-light'];
    const currentIndex = themes.indexOf(this.options.theme);
    const nextIndex = (currentIndex + 1) % themes.length;
    this.setTheme(themes[nextIndex]);
  }

  /** Marks the theme key of the theme now. Why: the user sees the active theme. */
  private updateThemePillActive(): void {
    if (!this.overlayElement) return;
    const pillButtons = this.overlayElement.querySelectorAll('.clock-pill-btn');
    pillButtons.forEach(button => {
      const buttonElement = button as HTMLElement;
      const isMatch = buttonElement.dataset.leitch ? buttonElement.dataset.leitch === this.leitch?.key : !this.leitch && buttonElement.getAttribute('data-theme') === this.options.theme;
      button.classList.toggle('active', isMatch);
    });
  }

  /** Draws the clock SVG (Scalable Vector Graphics) again and connects the brand badges. Why: a theme change draws a new dial. */
  private rebuildClockView(): void {
    if (!this.clockStageElement) return;
    if (this.leitch) { this.drawLeitch(this.leitch); return; }
    this.leitchFit?.disconnect();
    this.leitchView = null;
    this.clockStageElement.innerHTML = renderCompleteClockSvg(this.options);

    // A click on a brand badge on the dial steps the theme, as the meter face's logo does.
    const badges = this.clockStageElement.querySelectorAll('.clock-brand');
    badges.forEach(badge => {
      badge.addEventListener('click', (clickEvent) => {
        clickEvent.stopPropagation();
        this.cycleTheme();
      });
    });
  }

  /** Starts the loop that turns the hands and writes the local time, UTC (Coordinated Universal Time) and date in each frame. Why: the clock runs while it shows. */
  private startLoop(): void {
    const tick = () => {
      if (!this.isOpen) return;
      const time = computeClockTime(new Date(), this.options.mode === 'smooth');
      if (this.clockStageElement) {
        updateClockHandsDom(this.clockStageElement, time);
      }

      if (this.overlayElement) {
        const localElement = this.overlayElement.querySelector('#clockModalLocalTime');
        const utcElement = this.overlayElement.querySelector('#clockModalUtcTime');
        const dateElement = this.overlayElement.querySelector('#clockModalDate');
        if (localElement) localElement.textContent = `${time.timeString24} · ${time.timeZoneString}`;
        if (utcElement) utcElement.textContent = time.utcTimeString;
        if (dateElement) dateElement.textContent = time.dateString;
      }

      this.animationFrameId = requestAnimationFrame(tick);
    };

    this.stopLoop();
    this.animationFrameId = requestAnimationFrame(tick);
  }

  /** Stops the loop. Why: close() and a new start stop the old frame. */
  private stopLoop(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /** Puts the window in full screen, or leaves full screen. Why: a studio clock on its own screen. */
  public toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      if (this.overlayElement?.requestFullscreen) {
        this.overlayElement.requestFullscreen().catch(() => {});
      } else {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  /**
   * Opens the clock in its own browser window (at most 1920 × 1080, centred). It does nothing when a pop-up blocker stops it.
   *
   * Why: the user can put the clock on a second monitor.
   */
  public openDedicatedWindow(): void {
    const title = 'Master Studio Clock - Ward-Beck Systems';
    const windowWidth = Math.min(1920, window.screen.availWidth || 1400);
    const windowHeight = Math.min(1080, window.screen.availHeight || 900);
    const left = Math.max(0, (window.screen.width - windowWidth) / 2);
    const top = Math.max(0, (window.screen.height - windowHeight) / 2);
    const clockWindow = window.open('', 'XtmMasterStudioClock', `width=${windowWidth},height=${windowHeight},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no`);

    if (!clockWindow) return;

    const clockSvg = renderCompleteClockSvg(this.options);
    clockWindow.document.write(renderClockWindowHtml(title, clockSvg, this.options.mode === 'smooth', this.options.theme));
    clockWindow.document.close();
  }
}

/** The one clock window of the page. Why: time-module.ts and window.xtmClock use it. */
export const clockModalController = new ClockModalController();
