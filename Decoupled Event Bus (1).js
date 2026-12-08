/**
 * EventBus.js
 * Decoupled publish/subscribe event dispatcher allowing independent game modules
 * (world, physics, player, store, economy, UI) to communicate without tight coupling.
 */
export class EventBus {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this._listeners = new Map();
  }

  _validateEventName(eventName) {
    if (typeof eventName !== 'string' || eventName.trim().length === 0) {
      throw new TypeError('EventBus requires a non-empty string event name');
    }
  }

  /**
   * Subscribe to a named event.
   * @param {string} eventName
   * @param {Function} handler
   * @returns {Function} Unsubscribe callback
   */
  on(eventName, handler) {
    this._validateEventName(eventName);
    if (typeof handler !== 'function') {
      throw new TypeError(`EventBus.on requires a function handler for "${eventName}"`);
    }
    if (!this._listeners.has(eventName)) {
      this._listeners.set(eventName, new Set());
    }
    const handlers = this._listeners.get(eventName);
    handlers.add(handler);

    return () => this.off(eventName, handler);
  }

  /**
   * Subscribe to an event once; automatically unsubscribes after first invocation.
   * @param {string} eventName
   * @param {Function} handler
   * @returns {Function} Unsubscribe callback
   */
  once(eventName, handler) {
    this._validateEventName(eventName);
    if (typeof handler !== 'function') {
      throw new TypeError(`EventBus.once requires a function handler for "${eventName}"`);
    }
    const wrapper = (payload) => {
      this.off(eventName, wrapper);
      handler(payload);
    };
    return this.on(eventName, wrapper);
  }

  /**
   * Remove a specific listener from an event.
   * @param {string} eventName
   * @param {Function} handler
   */
  off(eventName, handler) {
    if (typeof eventName !== 'string') return;
    const handlers = this._listeners.get(eventName);
    if (!handlers) return;
    handlers.delete(handler);
    if (handlers.size === 0) {
      this._listeners.delete(eventName);
    }
  }

  /**
   * Emit an event synchronously to all registered subscribers.
   * Isolates handler errors so one failing listener cannot crash the frame loop.
   * @param {string} eventName
   * @param {*} [payload]
   */
  emit(eventName, payload) {
    this._validateEventName(eventName);
    const handlers = this._listeners.get(eventName);
    if (!handlers || handlers.size === 0) return;

    for (const handler of [...handlers]) {
      try {
        handler(payload);
      } catch (err) {
        console.error(`[EventBus] Error in listener for "${eventName}":`, err);
      }
    }
  }

  /**
   * Remove all listeners (used on teardown/reset).
   */
  clear() {
    this._listeners.clear();
  }
}