import * as THREE from 'three';

/**
 * FurnitureRegistry.js
 * Central registry for all supermarket fixtures (gondola shelves, wall shelving,
 * glass beverage refrigerators, checkout counter, and security/entrance fixtures).
 *
 * Responsibilities in Milestone 1:
 * - Construct detailed, accurately proportioned 3D fixtures for the Colombian store.
 * - Register canonical world-space Axis-Aligned Bounding Boxes (AABB) and metadata
 *   (`id`, `type`, `layer`, `min`, `max`) so Milestone 2's PhysicsWorld and Milestone 3's
 *   InteractionSystem consume exact spatial bounds without duplicating geometry math.
 */
export class FurnitureRegistry {
  /**
   * @param {THREE.Scene} scene
   */
  constructor(scene) {
    this.scene = scene;
    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'SupermercadoFurniture';
    this.scene.add(this.rootGroup);

    /**
     * Canonical registry of fixtures and their spatial AABB bounds.
     * @type {Map<string, {
     *   id: string,
     *   type: 'gondola'|'wall_shelf'|'refrigerator'|'checkout'|'promo_bin'|'gate',
     *   layer: 'FURNITURE',
     *   bounds: { minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number },
     *   shelfSpec?: { levels: number, columns: number, usableWidth: number, usableDepth: number }
     * }>}
     */
    this.entries = new Map();

    // Shared PBR materials to keep draw calls and texture memory disciplined
    this._materials = this._createSharedMaterials();
  }

  _createSharedMaterials() {
    const coolerHeaderTex = this._createCoolerHeaderTexture();
    const registerScreenTex = this._createRegisterScreenTexture();

    return {
      // Powder-coated cream/off-white steel typical of Colombian metal shelving
      gondolaCream: new THREE.MeshStandardMaterial({
        color: 0xeae5d9,
        roughness: 0.45,
        metalness: 0.25
      }),
      // Accent red trim strips for price channels (classic neighborhood autoservicio look)
      priceChannelRed: new THREE.MeshStandardMaterial({
        color: 0xb82924,
        roughness: 0.4,
        metalness: 0.1
      }),
      // Dark anthracite steel uprights & kickplates
      darkSteel: new THREE.MeshStandardMaterial({
        color: 0x262b31,
        roughness: 0.5,
        metalness: 0.65
      }),
      // Commercial beverage cooler body (deep blue & white)
      coolerBlue: new THREE.MeshStandardMaterial({
        color: 0x164a84,
        roughness: 0.35,
        metalness: 0.3
      }),
      coolerInterior: new THREE.MeshStandardMaterial({
        color: 0xdbe6f0,
        roughness: 0.3,
        metalness: 0.1,
        emissive: 0x1a2c3d,
        emissiveIntensity: 0.35
      }),
      coolerHeader: new THREE.MeshStandardMaterial({
        map: coolerHeaderTex,
        roughness: 0.3,
        emissive: 0xffffff,
        emissiveMap: coolerHeaderTex,
        emissiveIntensity: 0.45
      }),
      // Anti-reflective cooler glass door
      coolerGlass: new THREE.MeshPhysicalMaterial({
        color: 0xdff2ff,
        transparent: true,
        opacity: 0.26,
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.0 // Kept at 0 to avoid extra multi-pass render targets on mobile
      }),
      // Checkout counter laminate & stainless steel belt/bagging deck
      counterWood: new THREE.MeshStandardMaterial({
        color: 0x7c5334,
        roughness: 0.55,
        metalness: 0.05
      }),
      counterTopSteel: new THREE.MeshStandardMaterial({
        color: 0xb9c2ca,
        roughness: 0.28,
        metalness: 0.8
      }),
      conveyorRubber: new THREE.MeshStandardMaterial({
        color: 0x1d2024,
        roughness: 0.85,
        metalness: 0.05
      }),
      posScreen: new THREE.MeshStandardMaterial({
        map: registerScreenTex,
        emissive: 0xffffff,
        emissiveMap: registerScreenTex,
        emissiveIntensity: 0.55,
        roughness: 0.25
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0xd5dce2,
        roughness: 0.2,
        metalness: 0.9
      })
    };
  }

  /**
   * Procedural backlit signage texture for beverage refrigerators ("BEBIDAS FRÍAS").
   */
  _createCoolerHeaderTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#0d3b6e');
    grad.addColorStop(0.5, '#1b64b0');
    grad.addColorStop(1, '#0d3b6e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    ctx.strokeStyle = '#6ec1ff';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BEBIDAS FRÍAS', 256, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * Procedural POS register screen texture with Colombian Peso formatting.
   */
  _createRegisterScreenTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0f2336';
    ctx.fillRect(0, 0, 256, 192);

    ctx.fillStyle = '#1b3b5a';
    ctx.fillRect(10, 10, 236, 32);

    ctx.fillStyle = '#7fdbff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('CAJA 01 · POS COLOMBIA', 18, 31);

    ctx.fillStyle = '#2ecc71';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('TOTAL: $ 0', 18, 92);

    ctx.fillStyle = '#b0c4d8';
    ctx.font = '14px monospace';
    ctx.fillText('LISTO PARA FACTURAR', 18, 130);
    ctx.fillText('EFECTIVO / DATÁFONO', 18, 155);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * Populate the supermarket floor plan with authentic Colombian neighborhood proportions.
   * Store interior spans X: [-6.0, +6.0] (12m wide) and Z: [-8.0, +8.0] (16m deep).
   * Front entrance is at Z = +8.0; rear wall is at Z = -8.0.
   */
  buildDefaultLayout() {
    // 1. Center Double-Sided Gondola Aisles (leaving >= 1.55m comfortable aisles & cross-walkways)
    // Two parallel gondola runs along Z, each composed of two 1.8m bays = 3.6m total length
    this.addDoubleGondola({
      id: 'gondola_west',
      centerX: -1.65,
      centerZ: -0.6,
      lengthZ: 3.6,
      depthX: 0.86,
      heightY: 1.78,
      levels: 4
    });

    this.addDoubleGondola({
      id: 'gondola_east',
      centerX: 1.65,
      centerZ: -0.6,
      lengthZ: 3.6,
      depthX: 0.86,
      heightY: 1.78,
      levels: 4
    });

    // 2. West Perimeter Wall Shelving (Dry goods, grains, panels, coffee, household)
    this.addWallShelf({
      id: 'wall_shelf_west_north',
      centerX: -5.72,
      centerZ: -3.4,
      lengthZ: 4.2,
      depthX: 0.52,
      heightY: 2.05,
      facing: 'east',
      levels: 5
    });

    this.addWallShelf({
      id: 'wall_shelf_west_south',
      centerX: -5.72,
      centerZ: 1.6,
      lengthZ: 4.2,
      depthX: 0.52,
      heightY: 2.05,
      facing: 'east',
      levels: 5
    });

    // 3. Rear Wall Shelving (Bulk staples: Arroz, Panela, Aceite, Granos)
    this.addWallShelf({
      id: 'wall_shelf_rear',
      centerX: -1.8,
      centerZ: -7.72,
      lengthX: 5.4,
      depthZ: 0.52,
      heightY: 2.05,
      facing: 'south',
      levels: 5
    });

    // 4. Commercial Glass-Door Beverage Refrigerators along Rear-East & East Wall
    this.addBeverageCooler({
      id: 'cooler_rear_east',
      centerX: 3.4,
      centerZ: -7.58,
      widthX: 1.5,
      depthZ: 0.78,
      heightY: 2.12,
      facing: 'south'
    });

    this.addBeverageCooler({
      id: 'cooler_east_north',
      centerX: 5.58,
      centerZ: -4.2,
      widthZ: 1.5,
      depthX: 0.78,
      heightY: 2.12,
      facing: 'west'
    });

    this.addBeverageCooler({
      id: 'cooler_east_mid',
      centerX: 5.58,
      centerZ: -2.4,
      widthZ: 1.5,
      depthX: 0.78,
      heightY: 2.12,
      facing: 'west'
    });

    // 5. Checkout Counter Zone near Front-West Exit (Z = +4.8, X = -3.3)
    this.addCheckoutCounter({
      id: 'checkout_main',
      centerX: -3.3,
      centerZ: 4.9,
      widthX: 2.35,
      depthZ: 0.92,
      heightY: 0.9
    });

    // 6. Entrance Chrome Guide Rail (separates entry flow on East from checkout exit on West)
    this.addEntranceRail({
      id: 'entrance_guide_rail',
      centerX: 0.35,
      centerZ: 5.6,
      lengthZ: 2.2,
      thicknessX: 0.08,
      heightY: 0.95
    });
  }

  /**
   * Build a double-sided commercial gondola unit with base deck, center spine,
   * cantilevered shelves, and red price channels.
   */
  addDoubleGondola({ id, centerX, centerZ, lengthZ, depthX, heightY, levels }) {
    const group = new THREE.Group();
    group.name = id;
    group.position.set(centerX, 0, centerZ);

    // Base kickplate
    const kickGeo = new THREE.BoxGeometry(depthX - 0.06, 0.12, lengthZ - 0.04);
    const kickMesh = new THREE.Mesh(kickGeo, this._materials.darkSteel);
    kickMesh.position.y = 0.06;
    kickMesh.castShadow = true;
    kickMesh.receiveShadow = true;
    group.add(kickMesh);

    // Central perforated back panel
    const spineGeo = new THREE.BoxGeometry(0.05, heightY - 0.12, lengthZ - 0.04);
    const spineMesh = new THREE.Mesh(spineGeo, this._materials.gondolaCream);
    spineMesh.position.y = 0.12 + (heightY - 0.12) / 2;
    spineMesh.castShadow = true;
    spineMesh.receiveShadow = true;
    group.add(spineMesh);

    // Vertical steel uprights (start, mid, end)
    const uprightGeo = new THREE.BoxGeometry(0.08, heightY, 0.05);
    for (const zOff of [-lengthZ / 2 + 0.03, 0, lengthZ / 2 - 0.03]) {
      const upright = new THREE.Mesh(uprightGeo, this._materials.darkSteel);
      upright.position.set(0, heightY / 2, zOff);
      group.add(upright);
    }

    // Horizontal shelf decks + red price strips on both sides
    const shelfGeo = new THREE.BoxGeometry(depthX, 0.03, lengthZ);
    const stripGeo = new THREE.BoxGeometry(0.008, 0.026, lengthZ);

    for (let i = 0; i < levels; i++) {
      const y = 0.14 + i * ((heightY - 0.24) / (levels - 1));
      const shelf = new THREE.Mesh(shelfGeo, this._materials.gondolaCream);
      shelf.position.y = y;
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      group.add(shelf);

      // Front & back red price-tag channels
      for (const side of [-1, 1]) {
        const strip = new THREE.Mesh(stripGeo, this._materials.priceChannelRed);
        strip.position.set(side * (depthX / 2 + 0.002), y, 0);
        group.add(strip);
      }
    }

    this.rootGroup.add(group);

    this.entries.set(id, {
      id,
      type: 'gondola',
      layer: 'FURNITURE',
      bounds: {
        minX: centerX - depthX / 2,
        maxX: centerX + depthX / 2,
        minY: 0,
        maxY: heightY,
        minZ: centerZ - lengthZ / 2,
        maxZ: centerZ + lengthZ / 2
      },
      shelfSpec: {
        levels,
        columns: 12,
        usableWidth: lengthZ - 0.12,
        usableDepth: (depthX - 0.08) / 2
      }
    });
  }

  /**
   * Build single-sided perimeter wall shelving aligned along either X or Z.
   */
  addWallShelf({
    id,
    centerX,
    centerZ,
    lengthZ = null,
    depthX = null,
    lengthX = null,
    depthZ = null,
    heightY,
    facing,
    levels
  }) {
    const spanX = lengthX ?? depthX;
    const spanZ = lengthZ ?? depthZ;

    const group = new THREE.Group();
    group.name = id;
    group.position.set(centerX, 0, centerZ);

    // Base plinth
    const baseGeo = new THREE.BoxGeometry(spanX, 0.12, spanZ);
    const baseMesh = new THREE.Mesh(baseGeo, this._materials.darkSteel);
    baseMesh.position.y = 0.06;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    // Backboard
    const isEastWest = facing === 'east' || facing === 'west';
    const backGeo = isEastWest
      ? new THREE.BoxGeometry(0.03, heightY, spanZ)
      : new THREE.BoxGeometry(spanX, heightY, 0.03);
    const backMesh = new THREE.Mesh(backGeo, this._materials.gondolaCream);
    backMesh.position.y = heightY / 2;
    if (facing === 'east') backMesh.position.x = -spanX / 2 + 0.015;
    if (facing === 'west') backMesh.position.x = spanX / 2 - 0.015;
    if (facing === 'south') backMesh.position.z = -spanZ / 2 + 0.015;
    if (facing === 'north') backMesh.position.z = spanZ / 2 - 0.015;
    backMesh.receiveShadow = true;
    group.add(backMesh);

    // Shelves + red price channel on front edge
    const shelfGeo = new THREE.BoxGeometry(spanX, 0.03, spanZ);
    const stripGeo = isEastWest
      ? new THREE.BoxGeometry(0.008, 0.026, spanZ)
      : new THREE.BoxGeometry(spanX, 0.026, 0.008);

    for (let i = 0; i < levels; i++) {
      const y = 0.14 + i * ((heightY - 0.24) / (levels - 1));
      const shelf = new THREE.Mesh(shelfGeo, this._materials.gondolaCream);
      shelf.position.y = y;
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      group.add(shelf);

      const strip = new THREE.Mesh(stripGeo, this._materials.priceChannelRed);
      strip.position.y = y;
      if (facing === 'east') strip.position.x = spanX / 2 + 0.002;
      if (facing === 'west') strip.position.x = -spanX / 2 - 0.002;
      if (facing === 'south') strip.position.z = spanZ / 2 + 0.002;
      if (facing === 'north') strip.position.z = -spanZ / 2 - 0.002;
      group.add(strip);
    }

    this.rootGroup.add(group);

    this.entries.set(id, {
      id,
      type: 'wall_shelf',
      layer: 'FURNITURE',
      bounds: {
        minX: centerX - spanX / 2,
        maxX: centerX + spanX / 2,
        minY: 0,
        maxY: heightY,
        minZ: centerZ - spanZ / 2,
        maxZ: centerZ + spanZ / 2
      },
      shelfSpec: {
        levels,
        columns: 14,
        usableWidth: Math.max(spanX, spanZ) - 0.12,
        usableDepth: Math.min(spanX, spanZ) - 0.05
      }
    });
  }

  /**
   * Build a commercial double-door glass beverage refrigerator with illuminated header
   * and interior wire racks.
   */
  addBeverageCooler({
    id,
    centerX,
    centerZ,
    widthX = null,
    depthZ = null,
    widthZ = null,
    depthX = null,
    heightY,
    facing
  }) {
    const spanX = widthX ?? depthX;
    const spanZ = widthZ ?? depthZ;
    const localW = facing === 'south' || facing === 'north' ? spanX : spanZ;
    const localD = facing === 'south' || facing === 'north' ? spanZ : spanX;

    const group = new THREE.Group();
    group.name = id;
    group.position.set(centerX, 0, centerZ);

    if (facing === 'west') group.rotation.y = -Math.PI / 2;
    else if (facing === 'east') group.rotation.y = Math.PI / 2;
    else if (facing === 'north') group.rotation.y = Math.PI;

    // Lower compressor grille base
    const baseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(localW, 0.28, localD),
      this._materials.darkSteel
    );
    baseMesh.position.y = 0.14;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    // Outer insulated cabinet walls (left, right, back, top)
    const wallThick = 0.06;
    const bodyH = heightY - 0.28 - 0.24;
    const bodyCenterY = 0.28 + bodyH / 2;

    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(localW, bodyH, wallThick),
      this._materials.coolerBlue
    );
    backWall.position.set(0, bodyCenterY, -localD / 2 + wallThick / 2);
    group.add(backWall);

    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(
        new THREE.BoxGeometry(wallThick, bodyH, localD),
        this._materials.coolerBlue
      );
      sideWall.position.set(side * (localW / 2 - wallThick / 2), bodyCenterY, 0);
      sideWall.castShadow = true;
      group.add(sideWall);
    }

    // Illuminated interior back liner
    const liner = new THREE.Mesh(
      new THREE.PlaneGeometry(localW - wallThick * 2, bodyH - 0.04),
      this._materials.coolerInterior
    );
    liner.position.set(0, bodyCenterY, -localD / 2 + wallThick + 0.005);
    group.add(liner);

    // 4 Interior wire shelves
    const rackGeo = new THREE.BoxGeometry(localW - wallThick * 2.2, 0.018, localD - 0.14);
    for (let i = 0; i < 4; i++) {
      const y = 0.48 + i * 0.34;
      const rack = new THREE.Mesh(rackGeo, this._materials.chrome);
      rack.position.set(0, y, -0.02);
      group.add(rack);
    }

    // Double glass doors with dark aluminum frames & handles
    const doorW = (localW - wallThick * 2 - 0.03) / 2;
    const doorZ = localD / 2 - 0.02;
    for (const side of [-1, 1]) {
      const doorCenterX = side * (doorW / 2 + 0.01);

      const glassPane = new THREE.Mesh(
        new THREE.PlaneGeometry(doorW - 0.06, bodyH - 0.08),
        this._materials.coolerGlass
      );
      glassPane.position.set(doorCenterX, bodyCenterY, doorZ);
      group.add(glassPane);

      // Vertical door mullion frame
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, bodyH, 0.035),
        this._materials.darkSteel
      );
      frame.position.set(side * 0.018, bodyCenterY, doorZ);
      group.add(frame);

      // Door handle
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.28, 0.03),
        this._materials.chrome
      );
      handle.position.set(side * 0.055, bodyCenterY, doorZ + 0.025);
      group.add(handle);
    }

    // Top illuminated lightbox canopy ("BEBIDAS FRÍAS")
    const canopyH = 0.24;
    const canopyY = heightY - canopyH / 2;
    const canopyBox = new THREE.Mesh(
      new THREE.BoxGeometry(localW, canopyH, localD),
      this._materials.coolerBlue
    );
    canopyBox.position.y = canopyY;
    canopyBox.castShadow = true;
    group.add(canopyBox);

    const signFront = new THREE.Mesh(
      new THREE.PlaneGeometry(localW - 0.06, canopyH - 0.04),
      this._materials.coolerHeader
    );
    signFront.position.set(0, canopyY, localD / 2 + 0.002);
    group.add(signFront);

    this.rootGroup.add(group);

    this.entries.set(id, {
      id,
      type: 'refrigerator',
      layer: 'FURNITURE',
      bounds: {
        minX: centerX - spanX / 2,
        maxX: centerX + spanX / 2,
        minY: 0,
        maxY: heightY,
        minZ: centerZ - spanZ / 2,
        maxZ: centerZ + spanZ / 2
      },
      shelfSpec: {
        levels: 4,
        columns: 8,
        usableWidth: localW - 0.14,
        usableDepth: localD - 0.16
      }
    });
  }

  /**
   * Build the checkout counter ("Caja") with conveyor belt, stainless bagging area,
   * barcode scanner glass, POS monitor, and datáfono terminal stand.
   */
  addCheckoutCounter({ id, centerX, centerZ, widthX, depthZ, heightY }) {
    const group = new THREE.Group();
    group.name = id;
    group.position.set(centerX, 0, centerZ);

    // Main counter cabinet
    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(widthX, heightY - 0.04, depthZ),
      this._materials.counterWood
    );
    cabinet.position.y = (heightY - 0.04) / 2;
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    group.add(cabinet);

    // Stainless steel worktop deck
    const topDeck = new THREE.Mesh(
      new THREE.BoxGeometry(widthX + 0.04, 0.04, depthZ + 0.04),
      this._materials.counterTopSteel
    );
    topDeck.position.y = heightY - 0.02;
    topDeck.receiveShadow = true;
    group.add(topDeck);

    // Rubber conveyor belt strip (customer intake side on +X)
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.012, depthZ - 0.24),
      this._materials.conveyorRubber
    );
    belt.position.set(0.45, heightY + 0.004, 0);
    group.add(belt);

    // Flush flatbed barcode scanner window
    const scannerGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.014, 0.26),
      this._materials.coolerGlass
    );
    scannerGlass.position.set(-0.22, heightY + 0.005, 0);
    group.add(scannerGlass);

    // POS Touch Terminal on chrome riser
    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.035, 0.24, 12),
      this._materials.chrome
    );
    riser.position.set(-0.32, heightY + 0.12, -0.26);
    group.add(riser);

    const monitorHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.04),
      this._materials.darkSteel
    );
    monitorHousing.position.set(-0.32, heightY + 0.28, -0.26);
    monitorHousing.rotation.x = -0.22;
    group.add(monitorHousing);

    const screenPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.29, 0.21),
      this._materials.posScreen
    );
    screenPlane.position.set(-0.32, heightY + 0.28, -0.238);
    screenPlane.rotation.x = -0.22;
    group.add(screenPlane);

    // Compact Datáfono (card payment terminal) mount facing customer aisle
    const datafonoStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.025, 0.15, 10),
      this._materials.chrome
    );
    datafonoStand.position.set(-0.18, heightY + 0.075, 0.28);
    group.add(datafonoStand);

    const datafonoBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.15, 0.04),
      this._materials.darkSteel
    );
    datafonoBody.position.set(-0.18, heightY + 0.17, 0.28);
    datafonoBody.rotation.x = 0.35;
    group.add(datafonoBody);

    this.rootGroup.add(group);

    this.entries.set(id, {
      id,
      type: 'checkout',
      layer: 'FURNITURE',
      bounds: {
        minX: centerX - widthX / 2,
        maxX: centerX + widthX / 2,
        minY: 0,
        maxY: heightY,
        minZ: centerZ - depthZ / 2,
        maxZ: centerZ + depthZ / 2
      }
    });
  }

  /**
   * Build chrome pedestrian guide rail near the entrance.
   */
  addEntranceRail({ id, centerX, centerZ, lengthZ, thicknessX, heightY }) {
    const group = new THREE.Group();
    group.name = id;
    group.position.set(centerX, 0, centerZ);

    const postGeo = new THREE.CylinderGeometry(0.028, 0.035, heightY, 12);
    for (const zOff of [-lengthZ / 2, lengthZ / 2]) {
      const post = new THREE.Mesh(postGeo, this._materials.chrome);
      post.position.set(0, heightY / 2, zOff);
      post.castShadow = true;
      group.add(post);
    }

    const railGeo = new THREE.CylinderGeometry(0.022, 0.022, lengthZ, 12);
    railGeo.rotateX(Math.PI / 2);

    for (const yOff of [heightY - 0.04, heightY * 0.52]) {
      const bar = new THREE.Mesh(railGeo, this._materials.chrome);
      bar.position.set(0, yOff, 0);
      bar.castShadow = true;
      group.add(bar);
    }

    this.rootGroup.add(group);

    this.entries.set(id, {
      id,
      type: 'gate',
      layer: 'FURNITURE',
      bounds: {
        minX: centerX - thicknessX / 2,
        maxX: centerX + thicknessX / 2,
        minY: 0,
        maxY: heightY,
        minZ: centerZ - lengthZ / 2,
        maxZ: centerZ + lengthZ / 2
      }
    });
  }

  /**
   * Return all registered AABB colliders for PhysicsWorld (Milestone 2).
   * @returns {Array<object>}
   */
  getAllColliders() {
    return Array.from(this.entries.values()).map((entry) => ({
      id: entry.id,
      type: entry.type,
      layer: entry.layer,
      ...entry.bounds
    }));
  }
}