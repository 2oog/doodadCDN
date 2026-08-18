/**
 * Universal Floating Window (UFW) Library
 * A lightweight, draggable, resizable, and chainable floating window overlay for userscripts and web apps.
 *
 * @version 1.4.1
 * @license MIT
 *
 * Usage in Tampermonkey:
 *   // @require https://cdn.jsdelivr.net/gh/yourname/repo@v1.3.0/universalFloatingWindow.js
 *   or
 *   // @require file:///path/to/universalFloatingWindow.js
 *
 * Example:
 *   const w = floatingWindow({
 *     title: "My Tool",
 *     content: "<p>Loading...</p>",
 *     statusColor: "#10b981", // glowing dot color (default: #6366f1)
 *     opacity: 0.85,          // 0.25 to 1.0 (or transparency: 0.15)
 *     width: "400px",
 *     top: "100px",
 *     left: "100px"
 *   });
 *
 *   w.title("Updated Title");
 *   w.content("<b>New Content</b>");
 *   w.statusColor = "#800000"; // or w.statusColor("#800000")
 *   w.show(); / w.hide(); / w.toggle();
 */

(function (global) {
  'use strict';

  // Inject singleton CSS styles
  function injectStyles() {
    if (document.getElementById('ufw-global-styles')) return;

    const style = document.createElement('style');
    style.id = 'ufw-global-styles';
    style.innerHTML = `
      .ufw-container {
        position: fixed;
        z-index: 999999;
        width: 380px;
        min-width: 240px;
        min-height: 120px;
        max-width: 95vw;
        max-height: 95vh;
        background: rgb(18, 20, 29);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 12px;
        box-shadow: 0 16px 32px rgba(0, 0, 0, 0.45);
        color: #f3f4f6;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 13px;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        resize: both;
        transition: opacity 0.15s ease, transform 0.2s ease;
        box-sizing: border-box;
      }

      .ufw-container.ufw-hidden {
        display: none !important;
      }

      .ufw-container.ufw-minimized {
        height: auto !important;
        min-height: 0 !important;
        resize: none !important;
      }

      .ufw-container.ufw-minimized .ufw-body {
        display: none !important;
      }

      /* Header */
      .ufw-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        background: rgba(30, 34, 48, 0.95);
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        cursor: move;
        user-select: none;
      }

      .ufw-title {
        font-weight: 600;
        font-size: 13px;
        letter-spacing: 0.3px;
        display: flex;
        align-items: center;
        gap: 8px;
        color: #f3f4f6;
      }

      .ufw-title::before {
        content: '';
        display: inline-block;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--ufw-status-color, #6366f1);
        box-shadow: 0 0 8px var(--ufw-status-color, #6366f1);
        transition: background-color 0.2s ease, box-shadow 0.2s ease;
      }

      .ufw-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      /* Transparency Range Slider */
      .ufw-opacity-slider {
        width: 55px;
        height: 4px;
        -webkit-appearance: none;
        appearance: none;
        background: rgba(255, 255, 255, 0.2);
        border-radius: 2px;
        outline: none;
        cursor: pointer;
        transition: background 0.15s ease;
      }

      .ufw-opacity-slider:hover {
        background: rgba(255, 255, 255, 0.35);
      }

      .ufw-opacity-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #6366f1;
        cursor: pointer;
        transition: transform 0.15s ease;
      }

      .ufw-opacity-slider::-webkit-slider-thumb:hover {
        transform: scale(1.3);
      }

      .ufw-icon-btn {
        background: transparent;
        border: none;
        color: #9ca3af;
        width: 22px;
        height: 22px;
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: 13px;
        line-height: 1;
        transition: all 0.15s ease;
      }

      .ufw-icon-btn:hover {
        background: rgba(255, 255, 255, 0.12);
        color: #ffffff;
      }

      .ufw-icon-btn.ufw-close-btn:hover {
        background: #ef4444;
        color: #ffffff;
      }

      /* Body */
      .ufw-body {
        padding: 14px;
        flex: 1;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
        word-break: break-word;
      }

      .ufw-body p { margin: 0 0 8px 0; line-height: 1.5; }
      .ufw-body h1, .ufw-body h2, .ufw-body h3 { margin: 10px 0 6px 0; color: #fff; }
      .ufw-body code { background: rgba(0,0,0,0.4); padding: 2px 6px; border-radius: 4px; font-family: monospace; color: #87c7ff; }
      .ufw-body pre { background: rgba(0,0,0,0.5); padding: 8px 10px; border-radius: 6px; overflow-x: auto; margin: 4px 0; }
      .ufw-body ul, .ufw-body ol { padding-left: 18px; margin: 0 0 8px 0; }
    `;
    document.head.appendChild(style);
  }

  class FloatingWindow {
    constructor(options = {}) {
      injectStyles();

      const opts = typeof options === 'string' ? { content: options } : options;

      this.id = opts.id || 'ufw-win-' + Math.random().toString(36).substr(2, 9);
      this._titleText = opts.title !== undefined ? opts.title : 'Floating Window';
      this._contentText = opts.content !== undefined ? opts.content : '';
      this._statusColor = opts.statusColor || opts.dotColor || '#6366f1';

      // Compute initial opacity (accepts opacity or transparency/transparancy)
      if (opts.opacity !== undefined) {
        this._opacity = opts.opacity;
      } else if (opts.transparency !== undefined) {
        this._opacity = 1 - opts.transparency;
      } else if (opts.transparancy !== undefined) {
        this._opacity = 1 - opts.transparancy;
      } else {
        this._opacity = 0.75;
      }

      this.isMinimized = false;
      this.isHidden = false;

      this.createDOM(opts);
      this.setupDraggable();
      this.setupListeners();

      // Register instance
      FloatingWindow._instances.add(this);
    }

    createDOM(opts) {
      const existing = document.getElementById(this.id);
      if (existing) existing.remove();

      this.element = document.createElement('div');
      this.element.id = this.id;
      this.element.className = 'ufw-container';

      // Dimensions & Positioning
      this.element.style.top = opts.top || '80px';
      this.element.style.left = opts.left || '80px';
      if (opts.width) this.element.style.width = opts.width;
      if (opts.height) this.element.style.height = opts.height;

      this.element.style.opacity = this._opacity;
      this.bringToFront();

      this.element.innerHTML = `
        <div class="ufw-header">
          <div class="ufw-title">${this._titleText}</div>
          <div class="ufw-actions">
            <input type="range" class="ufw-opacity-slider" min="0.25" max="1" step="0.05" value="${this._opacity}" title="Adjust Transparency">
            <button class="ufw-icon-btn ufw-min-btn" title="Minimize/Expand">—</button>
            <button class="ufw-icon-btn ufw-close-btn" title="Hide Window">×</button>
          </div>
        </div>
        <div class="ufw-body"></div>
      `;

      this.headerEl = this.element.querySelector('.ufw-header');
      this.titleEl = this.element.querySelector('.ufw-title');
      this.bodyEl = this.element.querySelector('.ufw-body');
      this.sliderEl = this.element.querySelector('.ufw-opacity-slider');
      this.minBtn = this.element.querySelector('.ufw-min-btn');
      this.closeBtn = this.element.querySelector('.ufw-close-btn');

      this.content(this._contentText);
      this.statusColor(this._statusColor);

      if (document.body) {
        document.body.appendChild(this.element);
      } else {
        document.addEventListener('DOMContentLoaded', () => {
          document.body.appendChild(this.element);
        });
      }
    }

    bringToFront() {
      FloatingWindow._topZIndex += 1;
      this.element.style.zIndex = FloatingWindow._topZIndex;
      return this;
    }

    applyOpacity(val) {
      this._opacity = val;
      this.element.style.opacity = val;
      if (this.sliderEl && Math.abs(parseFloat(this.sliderEl.value) - val) > 0.01) {
        this.sliderEl.value = val;
      }
    }

    // --- Getter / Setter Methods ---

    title(val) {
      if (val === undefined) return this._titleText;
      this._titleText = val;
      this.titleEl.innerHTML = val;
      return this;
    }

    content(val) {
      if (val === undefined) return this.bodyEl.innerHTML;
      this._contentText = val;
      if (typeof val === 'string') {
        this.bodyEl.innerHTML = val;
      } else if (val instanceof HTMLElement) {
        this.bodyEl.innerHTML = '';
        this.bodyEl.appendChild(val);
      }
      return this;
    }

    appendContent(val) {
      if (typeof val === 'string') {
        this.bodyEl.insertAdjacentHTML('beforeend', val);
      } else if (val instanceof HTMLElement) {
        this.bodyEl.appendChild(val);
      }
      return this;
    }

    opacity(val) {
      if (val === undefined) return this._opacity;
      this.applyOpacity(val);
      return this;
    }

    transparency(val) {
      if (val === undefined) return 1 - this._opacity;
      this.applyOpacity(1 - val);
      return this;
    }

    statusColor(val) {
      if (val === undefined) return this._statusColor;
      this._statusColor = val;
      this.element.style.setProperty('--ufw-status-color', val);
      return this;
    }

    set statusColor(val) {
      this.statusColor(val);
    }

    get statusColor() {
      return this._statusColor;
    }

    // --- Window Controls ---

    show() {
      this.element.classList.remove('ufw-hidden');
      this.isHidden = false;
      this.bringToFront();
      return this;
    }

    hide() {
      this.element.classList.add('ufw-hidden');
      this.isHidden = true;
      return this;
    }

    toggle() {
      return this.isHidden ? this.show() : this.hide();
    }

    minimize(state) {
      this.isMinimized = state !== undefined ? state : !this.isMinimized;
      this.element.classList.toggle('ufw-minimized', this.isMinimized);
      this.minBtn.textContent = this.isMinimized ? '□' : '—';
      if (!this.isMinimized) this.bringToFront();
      return this;
    }

    destroy() {
      FloatingWindow._instances.delete(this);
      if (this.element) {
        this.element.remove();
      }
    }

    // --- Internal Events ---

    setupListeners() {
      // Bring window to top whenever user clicks or interacts with it
      this.element.addEventListener('mousedown', () => {
        this.bringToFront();
      });

      this.minBtn.addEventListener('click', () => this.minimize());
      this.closeBtn.addEventListener('click', () => this.hide());

      this.sliderEl.addEventListener('input', (e) => {
        this.applyOpacity(parseFloat(e.target.value));
      });
    }

    setupDraggable() {
      let isDragging = false;
      let offsetX = 0;
      let offsetY = 0;

      this.headerEl.addEventListener('mousedown', (e) => {
        if (e.target.closest('.ufw-icon-btn') || e.target.closest('.ufw-opacity-slider')) return;

        isDragging = true;
        const rect = this.element.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;

        const onMouseMove = (e) => {
          if (!isDragging) return;
          let newLeft = e.clientX - offsetX;
          let newTop = e.clientY - offsetY;

          const maxLeft = window.innerWidth - this.element.offsetWidth;
          const maxTop = window.innerHeight - this.element.offsetHeight;

          newLeft = Math.max(0, Math.min(newLeft, maxLeft));
          newTop = Math.max(0, Math.min(newTop, maxTop));

          this.element.style.left = `${newLeft}px`;
          this.element.style.top = `${newTop}px`;
        };

        const onMouseUp = () => {
          isDragging = false;
          document.removeEventListener('mousemove', onMouseMove);
          document.removeEventListener('mouseup', onMouseUp);
        };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        e.preventDefault();
      });
    }
  }

  // Factory function wrapper
  function floatingWindow(options) {
    return new FloatingWindow(options);
  }

  // Static instance registry & z-index tracker
  FloatingWindow._instances = new Set();
  FloatingWindow._topZIndex = 999999;

  // Export to window / unsafeWindow / globalThis / module environments
  const targets = [
    typeof window !== 'undefined' ? window : null,
    typeof unsafeWindow !== 'undefined' ? unsafeWindow : null,
    typeof globalThis !== 'undefined' ? globalThis : null,
    global
  ].filter(Boolean);

  targets.forEach((t) => {
    t.FloatingWindow = FloatingWindow;
    t.floatingWindow = floatingWindow;
  });

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { FloatingWindow, floatingWindow };
  }

  // Global hotkey: Alt + Shift + F toggles all floating window instances
  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
      e.preventDefault();
      FloatingWindow._instances.forEach((w) => w.toggle());
    }
  });

  // Register Tampermonkey menu command if available
  if (typeof GM_registerMenuCommand !== 'undefined') {
    GM_registerMenuCommand('Toggle All Floating Windows (Alt+Shift+F)', () => {
      FloatingWindow._instances.forEach((w) => w.toggle());
    });
  }

})(typeof window !== 'undefined' ? window : this);
