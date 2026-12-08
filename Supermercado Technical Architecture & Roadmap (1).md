# Supermercado — Final Approved Architecture & Roadmap

## 1. Modular Architecture & Build Strategy
* **Multi-Module ES6 Structure (Development):** Clean, decoupled domain modules (`import`/`export`), ready for optional single-file HTML bundling at release:
  ```text
  /supermercado
  ├── index.html                    # Entry point, HUD container & optional DevPerf overlay
  ├── styles/hud.css                # Responsive mobile/desktop HUD styles
  └── src/
      ├── main.js                   # Bootstrap, WebGL capability check, EngineLoop
      ├── core/
      │   ├── EventBus.js           # Decoupled pub/sub messaging
      │   ├── GameState.js          # Single source of truth for store & transaction state
      │   ├── SaveSystem.js         # Compact serialization, FNV-1a checksum & atomic backup
      │   ├── CurrencyFormatter.js  # Colombian Peso (COP) formatting ($ 12.500)
      │   └── PerfMonitor.js        # Lightweight dev-mode FPS, frame-time, draw call & memory tracker
      ├── physics/
      │   └── PhysicsWorld.js       # Sub-stepped, frame-rate-independent AABB collision
      ├── player/
      │   ├── PlayerController.js   # Movement & mobile/desktop input abstraction
      │   ├── CameraController.js   # First-person look, touch-drag & desktop PointerLock
      │   └── InteractionSystem.js  # Raycast-to-shelf-grid spatial proxy lookup
      ├── world/
      │   ├── StoreShell.js         # Static store shell (walls, floor, lighting, doors)
      │   ├── FurnitureRegistry.js  # Shelves, refrigerators, counters & collider definitions
      │   └── NavigationGrid.js     # Walkable grid & A* pathfinder
      ├── store/
      │   ├── ProductCatalog.js     # Canonical Colombian SKUs, COP prices & dimensions
      │   ├── InstancedProductRenderer.js # Batched rendering + spatial proxy sync
      │   ├── ShelfSystem.js        # Slot state & dynamic COP price tags
      │   ├── InventorySystem.js    # Delivery boxes, backroom stock & hand-held items
      │   └── CheckoutSystem.js     # Register, scanner, COP cash/datáfono & transaction records
      ├── ai/
      │   └── CustomerAI.js         # FSM lifecycle (single-agent end-to-end validated first)
      ├── economy/
      │   ├── EconomyManager.js     # COP ledger, wholesale orders & transaction settlement
      │   └── TimeSystem.js         # Store hours & day progression
      └── audio/
          └── AudioEngine.js        # Hybrid Web Audio SFX + streamed/buffered ambience
  ```

---

## 2. Core Technical Specifications

* **`PhysicsWorld` (Sub-Stepped 2.5D AABB):** Fixed $\Delta t = \frac{1}{60}\text{s}$ (clamped accumulator $\le 0.1\text{s}$), sub-stepped so displacement never exceeds $25\%$ of player radius ($r = 0.35\text{m}$). Resolves collisions via Minimum Translation Vector (MTV) plus corner-bevel sliding normals across `STATIC_WALL`, `FURNITURE`, `DYNAMIC_PROP`, and soft `AGENT` layers.
* **`InstancedProductRenderer` & Spatial Proxy:** One `THREE.InstancedMesh` per SKU. `InteractionSystem` raycasts against invisible shelf bounding boxes and maps the hit point directly to the local `(row, column, depthSlot)` in `ShelfSystem` ($O(1)$ lookup, 1 shared highlight box draw call).
* **Shared Canonical Transaction Data:** `ProductCatalog`, `ShelfSystem`, `InventorySystem`, `CheckoutSystem`, and `EconomyManager` operate on identical `skuId` and integer `priceCOP` records inside `GameState` so stock decrements, register totals, and cash/card ledger updates remain strictly consistent.
* **`SaveSystem`:** Compact flat-array schema with `schemaVersion`, 32-bit FNV-1a integrity checksum, staging verification, and two-slot atomic rotation (`primary` / `backup`).
* **`AudioEngine`:** Procedural Web Audio API synthesis for responsive foley/UI SFX paired with `.ogg`/`.mp3` audio assets for store ambience and radio.
* **Android Targets, Profiling & Fallbacks:**
  * *Hardware Profile:* Snapdragon 665 / Helio G85 class, 3–4 GB RAM.
  * *Performance & Memory Budgets (Measured Targets):* $\ge 30\text{ FPS}$, $< 80$ draw calls, $< 65\text{k}$ visible triangles, $< 180\text{ MB}$ total JS + WebGL memory—treated as empirical targets to be measured on real devices via `PerfMonitor.js` (togglable dev HUD displaying FPS, frame ms, draw calls, triangles, and `performance.memory` / texture estimates).
  * *Fallbacks:* Pre-boot WebGL2 $\rightarrow$ WebGL1 check with clean HTML diagnostic screen if unsupported; automatic in-memory storage fallback with warning banner if `localStorage` is restricted.

---

## 3. Revised Milestones, Dependencies & Acceptance Gates

```text
[M1: Core Shell & Store Environment]
         │
         ▼
[M2: PhysicsWorld & First-Person Controls] ──► GATE: Must pass 6 collision/movement criteria
         │
         ▼
[M3: Interaction Proxy, Catalog & Stocking]
         │
         ▼
[M4: NavigationGrid & Single-Customer E2E] ──► GATE: Must complete full checkout transaction
         │
         ▼
[M5: Checkout Polish (Cash/Card) & Multi-Customer Scaling]
         │
         ▼
[M6: Wholesale Economy, Day Cycle, Employees, SaveSystem & Audio]
```

* **Milestone 1: Core Infrastructure, `PerfMonitor` & Static Store Environment**
  * *Scope:* ES6 module skeleton, `EventBus`, `GameState`, `PerfMonitor` (dev toggle), WebGL capability fallback, and static Colombian neighborhood *supermercado* shell (`StoreShell` + `FurnitureRegistry` visuals).
  * *Dependencies:* None.
* **Milestone 2: `PhysicsWorld` & Frame-Rate-Independent First-Person Movement**
  * *Scope:* Sub-stepped AABB collision and `PlayerController` / `CameraController` (Desktop WASD/PointerLock + Mobile virtual thumbstick/touch look).
  * *Dependencies:* `FurnitureRegistry` bounds (M1).
  * *Mandatory Acceptance Criteria (Blocking M3):*
    1. **Wall Blocking:** Zero penetration or jitter when walking/sprinting straight or diagonally into perimeter and interior walls.
    2. **Shelf-Corner Sliding:** Smooth deflection around sharp $90^\circ$ gondola shelf ends without snagging or getting stuck.
    3. **Refrigerator Collision:** Solid, accurate blocking against glass beverage coolers and display fridges.
    4. **Narrow-Aisle Navigation:** Reliable traversal through tight store aisles (e.g., $1.2\text{m}$–$1.4\text{m}$ clearance) without false collision lockups.
    5. **Stable Stopping:** Immediate, zero-drift velocity arrest upon input release on both desktop and mobile controls.
    6. **Frame-Rate Independence:** Identical movement speed, stopping distance, and collision resolution across simulated $20\text{ FPS}$, $30\text{ FPS}$, $60\text{ FPS}$, and $120\text{ FPS}$ caps.
* **Milestone 3: `InteractionSystem`, Colombian `ProductCatalog` & Shelf Stocking**
  * *Scope:* Spatial grid proxy selection, carrying delivery boxes, stocking individual Colombian products onto shelves, and dynamic COP price tags.
  * *Dependencies:* `PlayerController` (M2), `FurnitureRegistry` (M1).
* **Milestone 4: `NavigationGrid` & Complete Single-Customer Transaction Lifecycle**
  * *Scope:* Walkable grid + A* pathfinding, minimal `CheckoutSystem` transaction pipeline, and **one single customer** completing the full end-to-end loop:
    1. Enter store and pathfind to a stocked shelf.
    2. Select and remove an actual stocked product (`ShelfSystem` + `InstancedProductRenderer` + `InventorySystem` updated consistently).
    3. Pathfind to the checkout counter.
    4. Complete a real transaction through `CheckoutSystem` (scanning/registering the exact product SKU and COP price, updating `EconomyManager` / `GameState`).
    5. Exit the store cleanly.
  * *Dependencies:* `ShelfSystem` & `InventorySystem` (M3), `FurnitureRegistry` (M1).
* **Milestone 5: Full Checkout Gameplay (COP Cash & Datáfono) & Multi-Customer Scaling**
  * *Scope:* Manual barcode scanning, COP bill/coin change calculation, *datáfono* card terminal, checkout queueing, and multiple simultaneous customers with local avoidance.
  * *Dependencies:* Validated single-customer transaction loop (M4).
* **Milestone 6: Wholesale Ordering, Day Cycle, Employees, `SaveSystem` & `AudioEngine`**
  * *Scope:* Back-office restock ordering, daily P&L ledger, `TimeSystem`, autonomous employee AI, two-slot validated `SaveSystem`, and hybrid `AudioEngine`.
  * *Dependencies:* Core gameplay systems (M1–M5).