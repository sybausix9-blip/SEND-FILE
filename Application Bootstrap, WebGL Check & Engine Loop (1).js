import * as THREE from 'three';
import { EventBus } from './core/EventBus.js';
import { GameState } from './core/GameState.js';
import { PerfMonitor } from './core/PerfMonitor.js';
import { StoreShell } from './world/StoreShell.js';
import { FurnitureRegistry } from './world/FurnitureRegistry.js';

/**
 * Guard against duplicate SupermercadoApp instances during initialization.
 */
let activeAppInstance = null;

/**
 * Static inspection camera viewpoints for Milestone 1 verification.
 * (In Milestone 2, CameraController & PlayerController will take over first-person control.)
 */
const INSPECTION_CAMERAS = {
  entrance: {
    pos: [1.5, 1.65, 6.8],
    target: [-0.4, 1.35, -1.0],
    label: 'Vista de entrada mirando hacia los pasillos y caja'
  },
  aisle: {
    pos: [0.0, 1.65, 2.6],
    target: [0.0, 1.25, -4.5],
    label: 'Pasillo central entre góndolas de abarrotes'
  },
  coolers: {
    pos: [2.6, 1.65, -2.2],
    target: [5.4, 1.35, -3.4],
    label: 'Zona de neveras de bebidas frías'
  },
  checkout: {
    pos: [-1.2, 1.65, 6.2],
    target: [-3.3, 1.05, 4.8],
    label: 'Puesto de pago (Caja 01 y datáfono)'
  },
  overview: {
    pos: [4.8, 2.85, 6.9],
    target: [-1.2, 1.0, -1.5],
    label: 'Panorámica general del autoservicio'
  }
};

/**
 * Detect WebGL2 with automatic WebGL1 fallback and return structured diagnostics.
 * @returns {{ supported: boolean, version: 'WebGL 2.0'|'WebGL 1.0'|null, rendererInfo: string, userAgent: string }}
 */
function detectWebGLCapabilities() {
  const probeCanvas = document.createElement('canvas');
  let gl = null;
  let version = null;

  try {
    gl = probeCanvas.getContext('webgl2', { antialias: true });
    if (gl) {
      version = 'WebGL 2.0';
    } else {
      gl =
        probeCanvas.getContext('webgl', { antialias: true }) ||
        probeCanvas.getContext('experimental-webgl');
      if (gl) {
        version = 'WebGL 1.0';
      }
    }
  } catch (err) {
    console.warn('[Bootstrap] WebGL context probe threw:', err);
  }

  let rendererInfo = 'Desconocido';
  if (gl) {
    try {
      const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugExt) {
        rendererInfo = gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || 'WebGL estándar';
      } else {
        rendererInfo = gl.getParameter(gl.RENDERER) || 'WebGL estándar';
      }
    } catch (err) {
      console.warn('[Bootstrap] WebGL renderer info query failed:', err);
    }
  }

  return {
    supported: Boolean(gl),
    version,
    rendererInfo,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Desconocido'
  };
}

function escapeHTML(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Display the diagnostic screen for missing WebGL support or startup/module errors.
 * @param {object} options
 * @param {string} options.title
 * @param {string} options.description
 * @param {string[]} options.items
 */
function showDiagnosticFallback({ title, description, items }) {
  const hudRoot = document.getElementById('hud-root');
  const fallbackEl = document.getElementById('webgl-fallback');
  const titleEl = document.getElementById('fallback-title');
  const descEl = document.getElementById('fallback-description');
  const diagList = document.getElementById('webgl-diagnostic-list');

  if (hudRoot) hudRoot.classList.add('hidden');
  if (fallbackEl) fallbackEl.classList.remove('hidden');
  if (titleEl) titleEl.textContent = title;
  if (descEl) descEl.textContent = description;

  if (diagList) {
    diagList.innerHTML = items.map((line) => `<li>${escapeHTML(line)}</li>`).join('');
  }
}

/**
 * Determine whether a keyboard event originates from an editable or text-entry control.
 * @param {KeyboardEvent} event
 * @returns {boolean}
 */
function isEditableTarget(event) {
  const target = event.target;
  if (!target || !(target instanceof Element)) return false;

  if (target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) {
    return true;
  }

  const tagName = target.tagName;
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }

  return Boolean(target.isContentEditable);
}

class SupermercadoApp {
  constructor(caps) {
    this.caps = caps;
    this.eventBus = new EventBus();
    this.gameState = new GameState(this.eventBus);

    this.viewportEl = document.getElementById('app-viewport');
    this.statusEl = document.getElementById('hud-status-text');

    if (!this.viewportEl) {
      throw new Error('Contenedor #app-viewport no encontrado en el DOM.');
    }

    this._initRendererAndScene();
    this._buildStoreEnvironment();
    this._initPerfMonitor();
    this._bindHUDControls();

    this._lastTimeMs = performance.now();
    this._rafId = null;
    this._disposed = false;
  }

  _initRendererAndScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdce8f2);
    this.scene.fog = new THREE.Fog(0xdce8f2, 18, 34);

    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(65, width / height, 0.1, 60);
    this._applyCameraPreset('entrance');

    // Cap device pixel ratio at 1.5 per approved mobile memory/fill-rate budget
    const cappedDpr = Math.min(window.devicePixelRatio || 1, 1.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(cappedDpr);
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Clear any existing canvas before appending to prevent duplicate canvases
    this.viewportEl.replaceChildren(this.renderer.domElement);

    this._handleResize = () => this._onResize();
    this._handleContextLost = (event) => {
      event.preventDefault();
      this._stopLoop();
      showDiagnosticFallback({
        title: 'Contexto WebGL Perdido',
        description:
          'El navegador interrumpió el contexto gráfico WebGL. Recarga la página para restaurar la sesión.',
        items: [
          `Backend previo: ${this.caps.version || 'Desconocido'}`,
          `GPU / Renderer: ${this.caps.rendererInfo}`,
          `Resolución: ${window.innerWidth}x${window.innerHeight}`
        ]
      });
    };

    window.addEventListener('resize', this._handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this._handleContextLost, false);
  }

  _buildStoreEnvironment() {
    const dims = this.gameState.getSlice('world');

    this.storeShell = new StoreShell(this.scene, dims);
    this.storeShell.build();

    this.furnitureRegistry = new FurnitureRegistry(this.scene);
    this.furnitureRegistry.buildDefaultLayout();

    const totalColliders =
      this.storeShell.wallColliders.length + this.furnitureRegistry.getAllColliders().length;

    this.gameState.setWorldReady({
      isBuilt: true,
      furnitureCount: this.furnitureRegistry.entries.size,
      colliderCount: totalColliders
    });

    if (this.statusEl) {
      this.statusEl.textContent =
        `Local listo (${dims.widthMeters}m × ${dims.depthMeters}m) · ` +
        `${this.furnitureRegistry.entries.size} muebles y ${totalColliders} límites AABB registrados`;
    }
  }

  _initPerfMonitor() {
    const panelEl = document.getElementById('perf-monitor-panel');
    this.perfMonitor = new PerfMonitor({
      container: panelEl,
      renderer: this.renderer,
      backendLabel: this.caps.version || 'WebGL',
      initiallyVisible: true
    });
  }

  _bindHUDControls() {
    const presetButtons = document.querySelectorAll('.camera-presets [data-view]');
    presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const presetId = btn.getAttribute('data-view');
        if (!presetId || !INSPECTION_CAMERAS[presetId]) return;

        presetButtons.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');

        this._applyCameraPreset(presetId);
        this.gameState.setCameraPreset(presetId);
      });
    });

    const perfBtn = document.getElementById('btn-toggle-perf');
    const togglePerf = () => {
      const isVisible = this.perfMonitor.setVisible();
      if (perfBtn) {
        perfBtn.setAttribute('aria-pressed', String(isVisible));
      }
    };

    if (perfBtn) {
      perfBtn.addEventListener('click', togglePerf);
    }

    this._handleKeyDown = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableTarget(e)) return;

      if (e.key === 'p' || e.key === 'P') {
        togglePerf();
      }
    };

    window.addEventListener('keydown', this._handleKeyDown);
  }

  _applyCameraPreset(presetId) {
    const spec = INSPECTION_CAMERAS[presetId] || INSPECTION_CAMERAS.entrance;
    this.camera.position.set(...spec.pos);
    this.camera.lookAt(...spec.target);
    if (this.statusEl) {
      this.statusEl.textContent = spec.label;
    }
  }

  _onResize() {
    if (this._disposed) return;
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  _stopLoop() {
    this._disposed = true;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  start() {
    if (this._rafId !== null) return;

    const tick = (nowMs) => {
      if (this._disposed) return;
      this._rafId = requestAnimationFrame(tick);

      // Clamp delta time to <= 0.1s to remain stable across tab switches
      const deltaSec = Math.min(Math.max(0, (nowMs - this._lastTimeMs) / 1000), 0.1);
      this._lastTimeMs = nowMs;

      this.renderer.render(this.scene, this.camera);
      this.perfMonitor.update(deltaSec);
    };

    this._rafId = requestAnimationFrame(tick);
  }
}

function bootstrap() {
  if (activeAppInstance) {
    return;
  }

  try {
    const caps = detectWebGLCapabilities();
    if (!caps.supported) {
      showDiagnosticFallback({
        title: 'Gráficos 3D No Disponibles',
        description:
          'Supermercado requiere soporte para WebGL 2.0 o WebGL 1.0 con aceleración por hardware para renderizar el entorno 3D.',
        items: [
          'WebGL 2.0: No disponible',
          'WebGL 1.0: No disponible',
          `GPU / Renderer: ${caps.rendererInfo}`,
          `Resolución pantalla: ${window.innerWidth}x${window.innerHeight}`,
          `Plataforma: ${caps.userAgent}`
        ]
      });
      return;
    }

    const app = new SupermercadoApp(caps);
    activeAppInstance = app;
    app.start();
  } catch (err) {
    console.error('[Bootstrap] Error fatal al inicializar Supermercado:', err);
    showDiagnosticFallback({
      title: 'Error al Iniciar Supermercado',
      description:
        'Ocurrió un error durante la carga o inicialización de los módulos del entorno 3D.',
      items: [
        `Error: ${err && err.message ? err.message : String(err)}`,
        `Resolución pantalla: ${window.innerWidth}x${window.innerHeight}`,
        `Plataforma: ${typeof navigator !== 'undefined' ? navigator.userAgent : 'Desconocido'}`
      ]
    });
  }
}

window.addEventListener('error', (event) => {
  if (activeAppInstance) return;
  showDiagnosticFallback({
    title: 'Error de Carga de Script o Módulo',
    description:
      'No se pudo cargar o ejecutar un módulo requerido de la aplicación.',
    items: [
      `Mensaje: ${event.message || 'Error desconocido'}`,
      `Archivo: ${event.filename || 'N/A'}${event.lineno ? `:${event.lineno}` : ''}`
    ]
  });
});

window.addEventListener('unhandledrejection', (event) => {
  if (activeAppInstance) return;
  const reason = event.reason instanceof Error ? event.reason.message : String(event.reason);
  showDiagnosticFallback({
    title: 'Error Asíncrono de Inicialización',
    description: 'Una promesa durante el arranque falló antes de completar la escena.',
    items: [`Motivo: ${reason}`]
  });
});

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}