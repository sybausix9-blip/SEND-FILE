/**
 * PerfMonitor.js
 * Lightweight development HUD tracking empirical rendering and memory metrics:
 * - Rolling FPS & frame time (ms)
 * - WebGL draw calls & visible triangles (via renderer.info)
 * - Active geometries & textures in GPU memory
 * - JS heap usage (when exposed by browser) + estimated texture footprint
 *
 * Strict target thresholds: <80 draw calls, <65,000 visible triangles, >=30 FPS, <180 MB.
 * All targets are empirical goals to be measured on target hardware, not assumed guarantees.
 * Texture memory values are rough estimates only, not measured GPU memory.
 */
export class PerfMonitor {
  static MAX_DRAW_CALLS = 80;
  static MAX_VISIBLE_TRIANGLES = 65000;

  /**
   * @param {object} options
   * @param {HTMLElement} options.container
   * @param {import('three').WebGLRenderer} options.renderer
   * @param {string} options.backendLabel
   * @param {boolean} [options.initiallyVisible=true]
   */
  constructor({ container, renderer, backendLabel, initiallyVisible = true }) {
    this.container = container;
    this.renderer = renderer;
    this.backendLabel = backendLabel;
    this.visible = initiallyVisible;

    this._frameCount = 0;
    this._accumulatedTime = 0;
    this._fps = 0;
    this._frameMs = 0;
    this._sampleIntervalSec = 0.25; // Update DOM 4x/sec to keep HUD overhead negligible

    this._buildDOM();
    this.setVisible(this.visible);
  }

  _buildDOM() {
    if (!this.container) return;

    this.container.innerHTML = `
      <div class="perf-panel__header">
        <span>DEV PERF MONITOR</span>
        <span>${this.backendLabel}</span>
      </div>
      <div class="perf-row">
        <span class="perf-row__label">FPS / Frame:</span>
        <span class="perf-row__value" data-metric="fps">--</span>
      </div>
      <div class="perf-row">
        <span class="perf-row__label">Draw Calls:</span>
        <span class="perf-row__value" data-metric="calls">--</span>
      </div>
      <div class="perf-row">
        <span class="perf-row__label">Visible Tris:</span>
        <span class="perf-row__value" data-metric="tris">--</span>
      </div>
      <div class="perf-row">
        <span class="perf-row__label">Geo / Tex:</span>
        <span class="perf-row__value" data-metric="resources">--</span>
      </div>
      <div class="perf-row">
        <span class="perf-row__label">JS Heap / Est. Tex:</span>
        <span class="perf-row__value" data-metric="memory">--</span>
      </div>
      <div class="perf-panel__note">
        Targets: &ge;30 FPS, &lt;${PerfMonitor.MAX_DRAW_CALLS} calls, &lt;65k tris (est. tex only; measure on device)
      </div>
    `;

    this._els = {
      fps: this.container.querySelector('[data-metric="fps"]'),
      calls: this.container.querySelector('[data-metric="calls"]'),
      tris: this.container.querySelector('[data-metric="tris"]'),
      resources: this.container.querySelector('[data-metric="resources"]'),
      memory: this.container.querySelector('[data-metric="memory"]')
    };
  }

  /**
   * Toggle visibility of the developer HUD.
   * @param {boolean} [forceState]
   * @returns {boolean} New visibility state
   */
  setVisible(forceState) {
    this.visible = typeof forceState === 'boolean' ? forceState : !this.visible;
    if (this.container) {
      this.container.classList.toggle('hidden', !this.visible);
    }
    return this.visible;
  }

  /**
   * Record frame delta and refresh metrics periodically.
   * @param {number} deltaSec Frame duration in seconds
   */
  update(deltaSec) {
    if (!this.visible || !this._els) return;

    this._frameCount += 1;
    this._accumulatedTime += deltaSec;

    if (this._accumulatedTime < this._sampleIntervalSec) return;

    this._fps = Math.round(this._frameCount / this._accumulatedTime);
    this._frameMs = (this._accumulatedTime / this._frameCount) * 1000;

    this._frameCount = 0;
    this._accumulatedTime = 0;

    const info = this.renderer.info;
    const drawCalls = info.render.calls;
    const triangles = info.render.triangles;
    const geometries = info.memory.geometries;
    const textures = info.memory.textures;

    // Update FPS & Frame Time
    this._els.fps.textContent = `${this._fps} FPS (${this._frameMs.toFixed(1)} ms)`;
    this._els.fps.className = `perf-row__value ${
      this._fps >= 50
        ? 'perf-row__value--good'
        : this._fps >= 30
        ? 'perf-row__value--warn'
        : 'perf-row__value--bad'
    }`;

    // Strictly fewer than 80 draw calls allowed
    const callsWithinLimit = drawCalls < PerfMonitor.MAX_DRAW_CALLS;
    this._els.calls.textContent = `${drawCalls} / <${PerfMonitor.MAX_DRAW_CALLS}`;
    this._els.calls.className = `perf-row__value ${
      callsWithinLimit ? 'perf-row__value--good' : 'perf-row__value--bad'
    }`;

    // Strictly fewer than 65,000 visible triangles allowed
    const trisWithinLimit = triangles < PerfMonitor.MAX_VISIBLE_TRIANGLES;
    const triFormatted =
      triangles >= 1000 ? `${(triangles / 1000).toFixed(1)}k` : `${triangles}`;
    this._els.tris.textContent = `${triFormatted} / <65k`;
    this._els.tris.className = `perf-row__value ${
      trisWithinLimit ? 'perf-row__value--good' : 'perf-row__value--bad'
    }`;

    // Update GPU resource counts
    this._els.resources.textContent = `${geometries} geo · ${textures} tex`;

    // JS Heap (when exposed) + rough texture estimate (explicitly labeled as an estimate)
    const jsHeapMB =
      typeof performance !== 'undefined' && performance.memory
        ? `${(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1)} MB`
        : 'N/A';
    const estTexMB = (textures * 1.35).toFixed(1);
    this._els.memory.textContent = `${jsHeapMB} · ~${estTexMB} MB est.`;
  }
}