/**
 * GameState.js
 * Single source of truth for Supermercado runtime state.
 * In Milestone 1, manages store identity, dimensions, camera inspection preset,
 * and static architectural readiness flags. Subsequent milestones extend this
 * canonical state with inventory, shelf slots, cash/COP balances, and transactions.
 */
export class GameState {
  /**
   * @param {import('./EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    if (!eventBus || typeof eventBus.emit !== 'function') {
      throw new TypeError('GameState requires a valid EventBus instance');
    }

    this.eventBus = eventBus;

    this.state = {
      meta: {
        milestone: 1,
        storeName: 'Autoservicio La Esquina',
        neighborhood: 'Barrio El Prado',
        currency: 'COP'
      },
      world: {
        widthMeters: 12.0,
        depthMeters: 16.0,
        ceilingHeightMeters: 3.4,
        isBuilt: false,
        furnitureCount: 0,
        colliderCount: 0
      },
      view: {
        activePreset: 'entrance'
      },
      economy: {
        cashCOP: 0,
        bankCOP: 0
      }
    };
  }

  /**
   * Read-only snapshot accessor for a top-level domain slice.
   * @param {'meta'|'world'|'view'|'economy'} slice
   * @returns {object}
   */
  getSlice(slice) {
    if (!Object.prototype.hasOwnProperty.call(this.state, slice)) {
      throw new RangeError(`Unknown GameState slice: "${slice}"`);
    }
    return Object.freeze({ ...this.state[slice] });
  }

  /**
   * Update store world metadata once StoreShell and FurnitureRegistry finish building.
   * @param {{ isBuilt: boolean, furnitureCount: number, colliderCount: number }} metrics
   */
  setWorldReady(metrics) {
    if (!metrics || typeof metrics !== 'object') {
      throw new TypeError('GameState.setWorldReady requires a metrics object');
    }

    if (typeof metrics.isBuilt === 'boolean') {
      this.state.world.isBuilt = metrics.isBuilt;
    }
    if (typeof metrics.furnitureCount === 'number' && Number.isFinite(metrics.furnitureCount)) {
      this.state.world.furnitureCount = Math.max(0, Math.floor(metrics.furnitureCount));
    }
    if (typeof metrics.colliderCount === 'number' && Number.isFinite(metrics.colliderCount)) {
      this.state.world.colliderCount = Math.max(0, Math.floor(metrics.colliderCount));
    }

    this.eventBus.emit('state:worldReady', this.getSlice('world'));
  }

  /**
   * Update active static inspection camera preset.
   * @param {string} presetId
   */
  setCameraPreset(presetId) {
    if (typeof presetId !== 'string' || presetId.trim().length === 0) return;
    if (this.state.view.activePreset === presetId) return;
    this.state.view.activePreset = presetId;
    this.eventBus.emit('state:cameraPresetChanged', { presetId });
  }
}