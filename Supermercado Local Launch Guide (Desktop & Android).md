# Supermercado — First Playable Run & Local Launch Guide

## 1. Inspection Findings (Structure, Dependencies & Imports)

* **Entry Point & Styles (`index.html` & `styles/hud.css`):**
  * `index.html` loads `./styles/hud.css` and bootstraps `./src/main.js` as `<script type="module">`.
  * Three.js (`0.169.0`) is resolved via an in-page `<script type="importmap">` pointing to `https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js`.
  * There is no `package.json` or local `node_modules` bundler in the project; all source files are native ES modules (`import`/`export`) with relative paths (`./`, `../`).
* **Module Import Chain (`src/main.js`):**
  * `src/main.js` imports:
    * `./core/EventBus.js`
    * `./core/GameState.js`
    * `./core/PerfMonitor.js`
    * `./world/StoreShell.js` (imports `three`)
    * `./world/FurnitureRegistry.js` (imports `three`)
    * `./physics/PhysicsWorld.js`
    * `./player/CameraController.js` (imports `three`)
    * `./player/PlayerController.js`
    * `./store/ProductCatalog.js` (imports `three`)
    * `./store/InstancedProductRenderer.js` (imports `three`)
    * `./store/ShelfSystem.js` (imports `three`)
    * `./store/InventorySystem.js` (imports `three`)
    * `./player/InteractionSystem.js` (imports `three`)
* **Why `file://` (`index.html` opened directly) Is Not Reliable:**
  * Browsers enforce strict CORS and module origin rules on `<script type="module">` and `importmap` requests over `file://`, which frequently blocks ES module loading or external CDN module resolution. A local HTTP server is required.
  * External CDN access (`cdn.jsdelivr.net`) is required on first load unless Three.js is mirrored locally or cached by the browser.
* **Note on Missing Method in Current Artifact State (`InventorySystem.spawnInitialCrates()`):**
  * `src/main.js` calls `this.inventorySystem.spawnInitialCrates()`, while the standalone `src/store/InventorySystem.js` file in the current artifacts omits the `spawnInitialCrates()` method body (it is present in `supermercado-source-bundle.txt`). If you run from the individual files in `src/store/InventorySystem.js`, you will need to ensure `spawnInitialCrates()` is present on `InventorySystem` before starting the app.

---

## 2. Simplest Reliable Launch Method (Local HTTP Server)

Serve the project root directory over HTTP so all relative ES6 module imports (`./src/...`) and `./styles/hud.css` resolve cleanly.

### Option A — Python (Built-in on most Linux/macOS/dev environments)
From the project root directory containing `index.html`:

```bash
python3 -m http.server 8080 --bind 0.0.0.0
```

* **Desktop browser:** Open `http://localhost:8080/` (or `http://127.0.0.1:8080/`).

### Option B — Node.js (`npx serve` or `http-server`, if Node is installed)
From the project root directory containing `index.html`:

```bash
npx --yes serve -l 8080 .
```

* **Desktop browser:** Open `http://localhost:8080/` (check the terminal output for the exact local port if `serve` selects another port).

---

## 3. Launching on an Android Browser

Because the app uses ES modules over HTTP and targets Android browsers (e.g., Snapdragon 665 / Helio G85 class, 3–4 GB RAM), connect the Android device to the same local network or port-forward over USB:

### Method 1 — Same Wi-Fi / Local Hotspot (LAN IP)
1. Start the server bound to all interfaces (`--bind 0.0.0.0` with Python, or `serve` / LAN URL):
   ```bash
   python3 -m http.server 8080 --bind 0.0.0.0
   ```
2. Find your computer's local IPv4 address:
   * **Linux:** `hostname -I | awk '{print $1}'`
   * **macOS:** `ipconfig getifaddr en0`
   * **Windows (PowerShell):** `(Get-NetIPAddress -AddressFamily IPv4 | Where-Object {$_.InterfaceAlias -notlike "*Loopback*"}).IPAddress`
3. On the Android phone/tablet (connected to the same network, with client isolation disabled), open Chrome/browser to:
   ```text
   http://<YOUR_COMPUTER_LAN_IP>:8080/
   ```

### Method 2 — USB Cable + Chrome Port Forwarding (`adb`)
If Wi-Fi blocks peer-to-peer traffic:
1. Enable **USB debugging** on the Android device and connect it via USB.
2. Run port forwarding from your computer:
   ```bash
   adb reverse tcp:8080 tcp:8080
   ```
3. Open `http://localhost:8080/` directly in the Android browser.

---

## 4. What to Check During First Playable Run

* **Renderer & Fallback:** Confirm WebGL initializes without triggering `#webgl-fallback` and `PerfMonitor` displays frame metrics.
* **First-Person Movement & Collisions:** Test `WASD` / virtual thumbstick movement, camera look (PointerLock click on desktop or touch look on mobile), wall/gondola/cooler collisions, and zero-drift stopping when input stops.
* **Crate Pickup, Shelf Stocking & Inventory Sync:** Aim at a crate (`E` or left-click / touch button), carry it, aim at a shelf or beverage cooler (`E` or left-click / touch button), and verify `GameState` / `ShelfSystem` / instanced shelf meshes, price tag text, carried HUD card, and floor crate/item counts update consistently (`Q` or drop button to drop).