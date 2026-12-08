import * as THREE from 'three';
import { EventBus } from './core/EventBus.js';
import { GameState } from './core/GameState.js';
import { PerfMonitor } from './core/PerfMonitor.js';
import { StoreShell } from './world/StoreShell.js';
import { FurnitureRegistry } from './world/FurnitureRegistry.js';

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
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugExt) {
      rendererInfo = gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || 'WebGL estándar';
    } else {
      rendererInfo = gl.getParameter(gl.RENDERER) || 'WebGL estándar';
    }
  }

  return {
    supported: Boolean(gl),
    version,
    rendererInfo,
    userAgent: navigator.userAgent
  };
}

/**
 * Display the diagnostic screen if neither WebGL2 nor WebGL1 is available.
 * @param {ReturnType<typeof detectWebGLCapabilities>} caps
 */
function showWebGLFallback(caps) {
  const hudRoot = document.getElementById('hud-root');
  const fallbackEl = document.getElementById('webgl-fallback');
  const diagList = document.getElementById('webgl-diagnostic-list');

  if (hudRoot) hudRoot.classList.add('hidden');
  if (fallbackEl) fallbackEl.classList.remove('hidden');

  if (diagList) {
    diagList.innerHTML = `
      <li>WebGL 2.0: No disponible</li>
      <li>WebGL 1.0: No disponible</li>
      <li>GPU / Renderer: ${caps.rendererInfo}</li>
      <li>Resolución pantalla: ${window.innerWidth}x${window.innerHeight}</li>
      <li>Plataforma: ${caps.userAgent}</li>
    `;
  }
}

class SupermercadoApp {
  constructor(caps) {
    this.caps = caps;
    this.eventBus = new EventBus();
    this.gameState = new GameState(this.eventBus);

    this.viewportEl = document.getElementById('app-viewport');
    this.statusEl = document.getElementById('hud-status-text');

    this._initRendererAndScene();
    this._buildStoreEnvironment();
    this._initPerfMonitor();
    this._bindHUDControls();

    this._lastTimeMs = performance.now();
    this._rafId = null;
  }

  _initRendererAndScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdce8f2);
    this.scene.fog = new THREE.Fog(0xdce8f2, 18, 34);

    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(65, width / height, 0.1, 60);
    this._applyCameraPreset('entrance');

    // Clamp pixelRatio to <= 2 to protect mobile fill-rate and memory budgets
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.viewportEl.appendChild(this.renderer.domElement);

    window.addEventListener('resize', () => this._onResize());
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
      backendLabel: this.caps.version,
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

    window.addEventListener('keydown', (e) => {
      if (e.key === 'p' || e.key === 'P') {
        togglePerf();
      }
    });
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
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  start() {
    const tick = (nowMs) => {
      this._rafId = requestAnimationFrame(tick);

      // Clamp delta time to <= 0.1s to remain stable across tab switches
      const deltaSec = Math.min((nowMs - this._lastTimeMs) / 1000, 0.1);
      this._lastTimeMs = nowMs;

      this.renderer.render(this.scene, this.camera);
      this.perfMonitor.update(deltaSec);
    };

    this._rafId = requestAnimationFrame(tick);
  }
}

// Bootstrap entry point
window.addEventListener('DOMContentLoaded', () => {
  const caps = detectWebGLCapabilities();
  if (!caps.supported) {
    showWebGLFallback(caps);
    return;
  }

  const app = new SupermercadoApp(caps);
  app.start();
});