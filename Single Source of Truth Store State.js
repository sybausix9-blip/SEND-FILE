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
    return Object.freeze({ ...this.state[slice] });
  }

  /**
   * Update store world metadata once StoreShell and FurnitureRegistry finish building.
   * @param {{ isBuilt: boolean, furnitureCount: number, colliderCount: number }} metrics
   */
  setWorldReady(metrics) {
    Object.assign(this.state.world, metrics);
    this.eventBus.emit('state:worldReady', this.getSlice('world'));
  }

  /**
   * Update active static inspection camera preset.
   * @param {string} presetId
   */
  setCameraPreset(presetId) {
    if (this.state.view.activePreset === presetId) return;
    this.state.view.activePreset = presetId;
    this.eventBus.emit('state:cameraPresetChanged', { presetId });
  }
}