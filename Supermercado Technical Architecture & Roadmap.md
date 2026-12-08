# Supermercado — Revised Technical Architecture & Development Roadmap

## 1. Modular Project Structure & Build Strategy
* **Multi-Module Development Structure:** Rather than a single monolithic file during active development, the codebase will use native ES6 Modules (`import`/`export`) organized into clean, domain-specific directories:
  ```text
  /supermercado
  ├── index.html                  # Lightweight entry point & HUD DOM container
  ├── styles/
  │   └── hud.css                 # Responsive mobile/desktop UI styles
  └── src/
      ├── main.js                 # Bootstrap, WebGL capability check, EngineLoop
      ├── core/
      │   ├── EventBus.js         # Decoupled pub/sub messaging
      │   ├── GameState.js        # Central structured state tree
      │   ├── SaveSystem.js       # Compact serialization, validation & atomic saves
      │   └── CurrencyFormatter.js# Colombian Peso (COP) formatting ($ 12.500)
      ├── physics/
      │   └── PhysicsWorld.js     # Frame-rate-independent swept/sub-stepped AABB physics
      ├── player/
      │   ├── PlayerController.js # Movement & mobile/desktop input abstraction
      │   ├── CameraController.js # First-person look, bobbing, FOV & touch look
      │   └── InteractionSystem.js# Raycast + spatial grid item lookup
      ├── world/
      │   ├── StoreShell.js       # Static architecture (walls, floor, lighting, doors)
      │   ├── FurnitureRegistry.js# Shelves, refrigerators, checkout counters, colliders
      │   └── NavigationGrid.js   # Walkable grid & A* pathfinder
      ├── store/
      │   ├── ProductCatalog.js   # Colombian SKUs, pricing, dimensions, materials
      │   ├── InstancedProductRenderer.js # Batched rendering + spatial proxy mapping
      │   ├── ShelfSystem.js      # Slot management & dynamic COP price tags
      │   ├── InventorySystem.js  # Boxes, backroom stock & hand-held items
      │   └── CheckoutSystem.js   # Register, scanner, COP bills/coins & datáfono
      ├── ai/
      │   └── CustomerAI.js       # FSM lifecycle (single-agent validated first)
      ├── economy/
      │   ├── EconomyManager.js   # COP ledger, wholesale orders, expenses
      │   └── TimeSystem.js       # Store hours, day progression
      └── audio/
          └── AudioEngine.js      # Hybrid Web Audio SFX + HTML5/AudioBuffer ambience
  ```
* **Distribution Bundling:** Because the architecture uses standard ES6 modules with zero circular dependencies, a lightweight build step (e.g., esbuild/Rollup) can bundle the entire project into a single distributable `.html` file at any release point without altering source logic.

---

## 2. Core System Specifications (Revised)

### A. `PhysicsWorld` — Frame-Rate-Independent Collision & Resolution
* **Fixed Timestep & Sub-stepping:** Runs on a strict deterministic step ($\Delta t = \frac{1}{60}\text{s}$, clamped max accumulator $0.1\text{s}$). Fast player movement is sub-stepped so displacement per sub-step never exceeds $25\%$ of the player's collider radius, eliminating corner snagging and tunneling.
* **Player Collider:** Represented as a vertical cylinder / XZ-circle + Y-span ($r = 0.35\text{m}$, $h = 1.75\text{m}$) tested against static and dynamic **2.5D AABBs** (walls, shelf uprights, shelf corners, checkout counters, refrigerators, and delivery boxes).
* **Corner & Sliding Resolution:** Uses Minimum Translation Vector (MTV) resolution along the axis of least penetration, paired with a smooth corner-bevel normal push when grazing the sharp corners of shelves or refrigerators. This prevents the player from getting "hooked" on aisle ends while walking at an angle.
* **Collider Layers:** `STATIC_WALL`, `FURNITURE` (shelves, fridges, counters), `DYNAMIC_PROP` (boxes), and `AGENT` (soft separation radius for customers/employees so they do not hard-block the player in aisles).

### B. `InstancedProductRenderer` & Individual Product Interactability
To render hundreds of Colombian products efficiently on mobile GPUs while keeping **every individual product** on a shelf selectable/interactable:
1. **Visual Layer (`THREE.InstancedMesh`):** One `InstancedMesh` per SKU (e.g., *Arroz Diana 1kg*, *Chocoramo*). Each shelf slot (`ShelfSlot`) holds an integer `instanceIndex` pointing into that SKU's instance buffer. Adding/removing an item updates only that specific matrix (moving removed instances to a zero-scale/hidden matrix or swapping with the last active instance) and flags `instanceMatrix.needsUpdate = true`.
2. **Interaction Layer (Logical Spatial Proxy — Zero Extra Draw Calls):**
   * The `InteractionSystem` does **not** raycast against high-poly product meshes.
   * Instead, each `Furniture` unit (shelf/fridge) has a single invisible bounding proxy box. When the player's center-screen ray hits a shelf proxy within reach ($2.2\text{m}$), `InteractionSystem` queries the shelf's local 3D grid coordinates (`row`, `column`, `depthSlot`) at the ray intersection point.
   * It resolves the exact front-most occupied `ShelfSlot` and highlights it using a single shared lightweight wireframe/outline cursor mesh (`SelectionBox`), returning the exact product SKU, price, and slot reference—achieving $O(1)$ lookup speed with **1 draw call** for highlighting.

### C. `SaveSystem` — Compact, Validated & Corruption-Safe Persistence
* **Compact Schema:** Stores numeric SKU IDs, integer centavo/peso amounts, flat arrays for shelf slot occupancy (`[skuId, count]`), and quantized transforms rather than verbose JSON object trees.
* **Integrity Validation:** Computes a fast 32-bit FNV-1a checksum over the serialized payload and embeds a `schemaVersion` header.
* **Atomic Two-Slot Rotation (Anti-Corruption):**
  * Uses `supermercado_save_primary` and `supermercado_save_backup`.
  * Before overwriting `primary`, the existing valid save is copied to `backup`.
  * The new save is written to a staging key, read back, parsed, and verified against its FNV-1a checksum and schema validator. Only after passing verification does it replace `primary`. If `primary` ever fails validation on load, `SaveSystem` automatically recovers from `backup`.

### D. `AudioEngine` — Hybrid Procedural & Asset Architecture
* **Procedural Web Audio Graph:** Synthesizes crisp, zero-latency UI and foley SFX (barcode scanner beep, cash register drawer bell, COP coin clink, footsteps modulated by surface type, cardboard box thud) using oscillators, filtered noise, and envelope generators.
* **Streamed/Buffered Audio Assets:** Supports loading compressed `.ogg`/`.mp3` audio buffers for ambient store atmosphere (refrigerator hum, distant neighborhood street sounds, and an optional in-store Colombian radio loop) with graceful silent fallback if offline or blocked prior to first user touch/click.

---

## 3. Mobile Performance Targets, Memory & Fallbacks

* **Minimum Android Hardware Target:**
  * Mid-range/entry Android devices from ~2020+ (e.g., Snapdragon 665 / Helio G85 class, Adreno 610 / Mali-G52 GPU, 3–4 GB system RAM).
  * **Framerate Target:** Locked **30 FPS minimum** (60 FPS on modern mid/high-tier devices) at dynamic DPR (capped at `1.5` devicePixelRatio).
  * **Draw Call & Triangle Budget:** $< 80$ draw calls and $< 65,000$ visible triangles per frame inside the store; dynamic shadow maps disabled or limited to a single baked/blob shadow pass on mobile.
* **Memory Constraints:**
  * Strict JS heap + WebGL texture/geometry budget of **$< 180\text{ MB}$** total to prevent Android Chrome/WebView tab eviction.
  * Procedural canvas textures (price tags, signage, tiled floors) pooled and capped at $512 \times 512$ resolution; unused geometries/materials explicitly disposed on scene transitions.
* **Graceful Fallback Behavior:**
  * On boot (`main.js`), run a capability check before initializing Three.js:
    1. **WebGL2 / WebGL1 Check:** Attempt WebGL2 context creation, falling back to WebGL1 if unavailable. If neither is supported, render a clean HTML diagnostic screen explaining that hardware acceleration/WebGL is disabled in the browser rather than crashing with a black screen.
    2. **Storage Check:** Detect `localStorage` quota/private-browsing restrictions; if blocked, seamlessly switch `SaveSystem` to an in-memory session store and display a non-intrusive warning banner to the player.

---

## 4. Revised Development Milestones & Dependencies

```text
[M1: Core Shell & Store Environment]
         │
         ▼
[M2: PhysicsWorld & First-Person Movement]  <-- Strictly validated before gameplay
         │
         ▼
[M3: Interaction Proxy, Product Catalog & Stocking]
         │
         ▼
[M4: Navigation Grid & Single-Customer Lifecycle] <-- 1 customer validated end-to-end
         │
         ▼
[M5: Checkout Register, COP Currency & Multi-Customer Scaling]
         │
         ▼
[M6: Wholesale Economy, Day Cycle, Employees & Save/Audio Polish]
```

* **Milestone 1: Core Infrastructure & Static Store Environment**
  * *Deliverables:* ES6 module skeleton, `EventBus`, `EngineLoop`, WebGL capability/fallback handler, and `StoreShell` + `FurnitureRegistry` visual scene (a realistic Colombian neighborhood *supermercado* interior with ceramic tile floor, painted concrete walls, front glass doors, shelving units, beverage coolers, and checkout counter—static visuals only).
  * *Dependencies:* None.
* **Milestone 2: `PhysicsWorld` & Frame-Rate-Independent First-Person Controls**
  * *Deliverables:* Sub-stepped AABB collision system covering walls, shelf corners, counters, and refrigerators; `PlayerController` and `CameraController` supporting Desktop (WASD + PointerLock) and Mobile (left virtual thumbstick + right touch-drag look).
  * *Dependencies:* Requires `FurnitureRegistry` bounds from M1. **Must pass corner-sliding and frame-rate stress tests before M3.**
* **Milestone 3: `InteractionSystem`, Colombian `ProductCatalog` & Shelf Stocking**
  * *Deliverables:* Raycast-to-grid spatial slot lookup (`InstancedProductRenderer` + `SelectionBox`), carrying delivery boxes, stocking individual Colombian products onto shelves, and dynamic COP price tags.
  * *Dependencies:* Requires `PlayerController` (M2) and `FurnitureRegistry` (M1).
* **Milestone 4: `NavigationGrid` & Single-Customer Complete Lifecycle**
  * *Deliverables:* Walkable grid generation from `FurnitureRegistry`, A* pathfinding, and **one single customer** executing the full loop: enter store $\rightarrow$ walk to shelf $\rightarrow$ evaluate COP price $\rightarrow$ pick item from `ShelfSystem` $\rightarrow$ walk to checkout queue $\rightarrow$ wait at register $\rightarrow$ exit store.
  * *Dependencies:* Requires `ShelfSystem` (M3) and `FurnitureRegistry` (M1).
* **Milestone 5: Checkout Register Gameplay, COP Cash/Card & Multi-Customer Scaling**
  * *Deliverables:* Interactive barcode scanning, COP cash denominations (`$2.000` to `$50.000` bills + coins) and change calculation, *datáfono* (card) payments, and scaling `CustomerAI` to multiple simultaneous shoppers with soft local avoidance.
  * *Dependencies:* Requires validated single-customer lifecycle (M4).
* **Milestone 6: Wholesale Ordering, Economy, Employees, SaveSystem & Hybrid Audio**
  * *Deliverables:* Back-office ordering UI, daily bills/profit ledger (`EconomyManager`), `TimeSystem` (open/close store), first autonomous employee (Stocker/Cashier), atomic two-slot `SaveSystem`, and `AudioEngine`.
  * *Dependencies:* Requires all core gameplay loops (M1–M5).
```

Please review this revised architecture and milestone plan. Let me know if you approve or if you would like any further adjustments before we start **Milestone 1**.
