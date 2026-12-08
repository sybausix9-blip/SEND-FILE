import * as THREE from 'three';

/**
 * StoreShell.js
 * Constructs the static architectural shell of a believable Colombian neighborhood
 * supermarket ("Autoservicio La Esquina"):
 * - Light ceramic tiled floor with subtle grout lines & realistic specular sheen
 * - Painted concrete masonry walls with characteristic yellow/ochre lower dado band
 * - Acoustic suspended ceiling grid with warm-white fluorescent/LED troffer fixtures
 * - Realistic glass storefront facade (Z = +8.0) with aluminum framing, double glass
 *   entrance doors, exterior sidewalk & warm Colombian daylight spill
 * - Interior cultural signage ("BIENVENIDOS", "GRANOS Y ABARROTES", "BEBIDAS", "CAJA")
 * - Static perimeter wall colliders exposed for Milestone 2 PhysicsWorld
 */
export class StoreShell {
  /**
   * @param {THREE.Scene} scene
   * @param {{ widthMeters: number, depthMeters: number, ceilingHeightMeters: number }} dimensions
   */
  constructor(scene, dimensions) {
    this.scene = scene;
    this.width = dimensions.widthMeters; // 12.0m (X: -6 to +6)
    this.depth = dimensions.depthMeters; // 16.0m (Z: -8 to +8)
    this.height = dimensions.ceilingHeightMeters; // 3.4m (Y: 0 to 3.4)

    this.shellGroup = new THREE.Group();
    this.shellGroup.name = 'StoreShell';
    this.scene.add(this.shellGroup);

    /** @type {Array<{ id: string, layer: 'STATIC_WALL', minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number }>} */
    this.wallColliders = [];
  }

  /**
   * Build all architectural geometry, procedural textures, signage, and lighting.
   */
  build() {
    this._buildFloor();
    this._buildPerimeterWalls();
    this._buildStorefrontFacade();
    this._buildCeilingAndLighting();
    this._buildAisleSignage();
    this._buildExteriorContext();
  }

  /**
   * Procedural 60x60cm ceramic floor tiles with subtle speckled stone variation and grout.
   */
  _createCeramicTileTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Grout background
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(0, 0, 512, 512);

    const tileSize = 256;
    const grout = 4;

    for (let gx = 0; gx < 2; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        const x = gx * tileSize + grout / 2;
        const y = gy * tileSize + grout / 2;
        const w = tileSize - grout;
        const h = tileSize - grout;

        // Warm off-white / ivory ceramic base
        const shade = (gx + gy) % 2 === 0 ? '#e6e2d8' : '#e1ddd3';
        ctx.fillStyle = shade;
        ctx.fillRect(x, y, w, h);

        // Subtle ceramic mineral speckles
        for (let i = 0; i < 90; i++) {
          const sx = x + Math.random() * w;
          const sy = y + Math.random() * h;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(160,152,140,0.18)' : 'rgba(255,255,255,0.25)';
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    // 1 texture repeat = 1.2m x 1.2m (four 60x60cm tiles)
    tex.repeat.set(this.width / 1.2, this.depth / 1.2);
    tex.anisotropy = 4;
    return tex;
  }

  /**
   * Procedural concrete wall texture with painted cream upper wall, warm ochre/yellow
   * lower dado band, and dark protective baseboard (classic Colombian retail aesthetic).
   */
  _createConcreteWallTexture(repeatX) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Upper painted stucco/concrete (#f2efe6)
    ctx.fillStyle = '#f0ece1';
    ctx.fillRect(0, 0, 512, 330);

    // Subtle plaster grain
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.025)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(Math.random() * 512, Math.random() * 330, 3, 3);
    }

    // Accent trim stripe
    ctx.fillStyle = '#c83e2b';
    ctx.fillRect(0, 330, 512, 10);

    // Lower painted concrete dado (warm neighborhood ochre/mustard #d9a336)
    ctx.fillStyle = '#d8a238';
    ctx.fillRect(0, 340, 512, 148);

    // Dark ceramic/rubber skirting baseboard
    ctx.fillStyle = '#33383e';
    ctx.fillRect(0, 488, 512, 24);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(repeatX, 1);
    return tex;
  }

  _buildFloor() {
    const tileTex = this._createCeramicTileTexture();
    const floorMat = new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.32,
      metalness: 0.06
    });

    const floorGeo = new THREE.PlaneGeometry(this.width, this.depth);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.name = 'CeramicFloor';
    floorMesh.receiveShadow = true;
    this.shellGroup.add(floorMesh);

    // Entrance welcome rubber mat inside the glass doors (Z = +7.1, X = 1.6)
    const matGeo = new THREE.BoxGeometry(2.2, 0.012, 1.2);
    const matMaterial = new THREE.MeshStandardMaterial({
      color: 0x22262b,
      roughness: 0.9
    });
    const entranceMat = new THREE.Mesh(matGeo, matMaterial);
    entranceMat.position.set(1.6, 0.006, this.depth / 2 - 0.85);
    entranceMat.receiveShadow = true;
    this.shellGroup.add(entranceMat);
  }

  _buildPerimeterWalls() {
    const halfW = this.width / 2; // 6.0m
    const halfD = this.depth / 2; // 8.0m
    const wallThick = 0.25;

    const sideWallMat = new THREE.MeshStandardMaterial({
      map: this._createConcreteWallTexture(4),
      roughness: 0.78
    });

    const endWallMat = new THREE.MeshStandardMaterial({
      map: this._createConcreteWallTexture(3),
      roughness: 0.78
    });

    // West Wall (X = -6.0)
    const westWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallThick, this.height, this.depth + wallThick * 2),
      sideWallMat
    );
    westWall.position.set(-halfW - wallThick / 2, this.height / 2, 0);
    westWall.receiveShadow = true;
    this.shellGroup.add(westWall);

    // East Wall (X = +6.0)
    const eastWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallThick, this.height, this.depth + wallThick * 2),
      sideWallMat
    );
    eastWall.position.set(halfW + wallThick / 2, this.height / 2, 0);
    eastWall.receiveShadow = true;
    this.shellGroup.add(eastWall);

    // Rear North Wall (Z = -8.0) with backroom stock door frame on East-Rear
    const rearWall = new THREE.Mesh(
      new THREE.BoxGeometry(this.width, this.height, wallThick),
      endWallMat
    );
    rearWall.position.set(0, this.height / 2, -halfD - wallThick / 2);
    rearWall.receiveShadow = true;
    this.shellGroup.add(rearWall);

    // Backroom metal door visual (Bodega / Almacén) at X = 1.4, Z = -7.98
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 2.2, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x3a4149, roughness: 0.5, metalness: 0.5 })
    );
    doorFrame.position.set(1.3, 1.1, -halfD + 0.02);
    this.shellGroup.add(doorFrame);

    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 2.12, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x626c75, roughness: 0.45, metalness: 0.6 })
    );
    doorLeaf.position.set(1.3, 1.06, -halfD + 0.035);
    this.shellGroup.add(doorLeaf);

    // Register perimeter wall AABB colliders for PhysicsWorld (Milestone 2)
    this.wallColliders.push(
      {
        id: 'wall_west',
        layer: 'STATIC_WALL',
        minX: -halfW - wallThick,
        maxX: -halfW,
        minY: 0,
        maxY: this.height,
        minZ: -halfD,
        maxZ: halfD
      },
      {
        id: 'wall_east',
        layer: 'STATIC_WALL',
        minX: halfW,
        maxX: halfW + wallThick,
        minY: 0,
        maxY: this.height,
        minZ: -halfD,
        maxZ: halfD
      },
      {
        id: 'wall_rear',
        layer: 'STATIC_WALL',
        minX: -halfW,
        maxX: halfW,
        minY: 0,
        maxY: this.height,
        minZ: -halfD - wallThick,
        maxZ: -halfD
      }
    );
  }

  /**
   * Build the front glass storefront facade at Z = +8.0 with aluminum mullions,
   * double glass entrance doors (X = 0.6 to 2.6), transom windows, and exterior fascia sign.
   */
  _buildStorefrontFacade() {
    const frontZ = this.depth / 2; // +8.0m
    const halfW = this.width / 2; // 6.0m

    const aluminumMat = new THREE.MeshStandardMaterial({
      color: 0x2c3238,
      roughness: 0.35,
      metalness: 0.75
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f4ff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.06,
      metalness: 0.05
    });

    const kneeWallMat = new THREE.MeshStandardMaterial({
      color: 0xd8a238,
      roughness: 0.65
    });

    // Concrete knee-wall sections flanking the entrance doorway (door opening: X in [0.6, 2.6])
    // Left window knee-wall: X in [-6.0, 0.6] (width 6.6m)
    const leftKnee = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, 0.55, 0.22),
      kneeWallMat
    );
    leftKnee.position.set(-2.7, 0.275, frontZ);
    leftKnee.castShadow = true;
    leftKnee.receiveShadow = true;
    this.shellGroup.add(leftKnee);

    // Right window knee-wall: X in [2.6, 6.0] (width 3.4m)
    const rightKnee = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.55, 0.22),
      kneeWallMat
    );
    rightKnee.position.set(4.3, 0.275, frontZ);
    rightKnee.castShadow = true;
    rightKnee.receiveShadow = true;
    this.shellGroup.add(rightKnee);

    // Upper header beam across entire storefront (Y = 2.45 to 3.40)
    const headerBeam = new THREE.Mesh(
      new THREE.BoxGeometry(this.width, 0.95, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xf0ece1, roughness: 0.7 })
    );
    headerBeam.position.set(0, 2.925, frontZ);
    this.shellGroup.add(headerBeam);

    // Storefront glass panes (left & right display windows)
    const windowH = 1.9;
    const windowY = 0.55 + windowH / 2;

    const leftGlass = new THREE.Mesh(new THREE.PlaneGeometry(6.5, windowH), glassMat);
    leftGlass.position.set(-2.7, windowY, frontZ);
    this.shellGroup.add(leftGlass);

    const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(3.3, windowH), glassMat);
    rightGlass.position.set(4.3, windowY, frontZ);
    this.shellGroup.add(rightGlass);

    // Vertical aluminum mullions
    const mullionPositionsX = [-5.96, -3.8, -1.6, 0.6, 2.6, 4.3, 5.96];
    const mullionGeo = new THREE.BoxGeometry(0.06, 2.45, 0.08);
    for (const mx of mullionPositionsX) {
      const mullion = new THREE.Mesh(mullionGeo, aluminumMat);
      mullion.position.set(mx, 1.225, frontZ);
      this.shellGroup.add(mullion);
    }

    // Double Glass Entrance Doors at X = 1.6 (opening 2.0m wide, 2.35m tall)
    const doorW = 0.96;
    const doorH = 2.35;
    for (const side of [-1, 1]) {
      const doorCenterX = 1.6 + side * (doorW / 2 + 0.01);

      const doorGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(doorW - 0.08, doorH - 0.14),
        glassMat
      );
      doorGlass.position.set(doorCenterX, doorH / 2, frontZ);
      this.shellGroup.add(doorGlass);

      // Horizontal push-bar handle
      const pushBar = new THREE.Mesh(
        new THREE.BoxGeometry(doorW - 0.14, 0.035, 0.06),
        aluminumMat
      );
      pushBar.position.set(doorCenterX, 1.05, frontZ);
      this.shellGroup.add(pushBar);
    }

    // Storefront Window Colliders (leaving doorway X in [0.6, 2.6] open for entry/exit)
    this.wallColliders.push(
      {
        id: 'storefront_left',
        layer: 'STATIC_WALL',
        minX: -halfW,
        maxX: 0.6,
        minY: 0,
        maxY: this.height,
        minZ: frontZ - 0.12,
        maxZ: frontZ + 0.12
      },
      {
        id: 'storefront_right',
        layer: 'STATIC_WALL',
        minX: 2.6,
        maxX: halfW,
        minY: 0,
        maxY: this.height,
        minZ: frontZ - 0.12,
        maxZ: frontZ + 0.12
      }
    );
  }

  /**
   * Build suspended ceiling panels, commercial LED troffer light fixtures,
   * and balanced Three.js lighting (warm Colombian sun + crisp interior LEDs).
   */
  _buildCeilingAndLighting() {
    // Suspended acoustic ceiling plane
    const ceilingGeo = new THREE.PlaneGeometry(this.width, this.depth);
    ceilingGeo.rotateX(Math.PI / 2);
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: 0xe9ecef,
      roughness: 0.85
    });
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.position.y = this.height;
    this.shellGroup.add(ceiling);

    // Commercial LED ceiling light panels (3 columns x 4 rows)
    const fixtureFrameGeo = new THREE.BoxGeometry(0.35, 0.05, 1.25);
    const diffuserGeo = new THREE.PlaneGeometry(0.29, 1.19);
    diffuserGeo.rotateX(Math.PI / 2);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xd0d5da, roughness: 0.4 });
    const diffuserMat = new THREE.MeshBasicMaterial({ color: 0xfffcf2 });

    const colsX = [-3.6, 0.0, 3.6];
    const rowsZ = [-5.4, -1.8, 1.8, 5.4];

    for (const lx of colsX) {
      for (const lz of rowsZ) {
        const housing = new THREE.Mesh(fixtureFrameGeo, frameMat);
        housing.position.set(lx, this.height - 0.025, lz);
        this.shellGroup.add(housing);

        const panel = new THREE.Mesh(diffuserGeo, diffuserMat);
        panel.position.set(lx, this.height - 0.052, lz);
        this.shellGroup.add(panel);
      }
    }

    // Scene Lighting (kept disciplined for mobile GPU budget: 1 shadow-casting directional + hemisphere + 3 fill point lights)
    const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xb8afa2, 1.15);
    hemiLight.position.set(0, this.height, 0);
    this.scene.add(hemiLight);

    // Warm tropical sunlight entering through front glass storefront
    const sunLight = new THREE.DirectionalLight(0xfff2d6, 1.35);
    sunLight.position.set(3.5, 6.5, 13.5);
    sunLight.target.position.set(0, 0, 1.5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 26;
    sunLight.shadow.camera.left = -8;
    sunLight.shadow.camera.right = 8;
    sunLight.shadow.camera.top = 10;
    sunLight.shadow.camera.bottom = -10;
    sunLight.shadow.bias = -0.0005;
    this.scene.add(sunLight);
    this.scene.add(sunLight.target);

    // Interior overhead LED fill lights (no shadows to stay well within mobile draw/shader budget)
    const interiorPoints = [
      { x: 0, z: -4.2, intensity: 14 },
      { x: 0, z: 0.4, intensity: 14 },
      { x: -1.5, z: 4.8, intensity: 12 }
    ];

    for (const pt of interiorPoints) {
      const pointLight = new THREE.PointLight(0xfff9eb, pt.intensity, 14, 1.6);
      pointLight.position.set(pt.x, this.height - 0.25, pt.z);
      this.scene.add(pointLight);
    }
  }

  /**
   * Add hanging Colombian store department signs to give immediate spatial orientation.
   */
  _buildAisleSignage() {
    const signs = [
      { text: 'ABARROTES Y GRANOS', x: -1.65, y: 2.68, z: -0.6, rotY: 0 },
      { text: 'DESPENSA Y HOGAR', x: 1.65, y: 2.68, z: -0.6, rotY: 0 },
      { text: 'CAJA · PAGUE AQUÍ', x: -3.3, y: 2.55, z: 4.9, rotY: 0 }
    ];

    for (const spec of signs) {
      const tex = this._createHangingSignTexture(spec.text);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.34, 0.03),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
      );
      board.position.set(spec.x, spec.y, spec.z);
      board.rotation.y = spec.rotY;
      this.shellGroup.add(board);

      // Suspension wires
      const wireGeo = new THREE.CylinderGeometry(0.005, 0.005, this.height - spec.y, 6);
      const wireMat = new THREE.MeshBasicMaterial({ color: 0x555555 });
      for (const xOff of [-0.65, 0.65]) {
        const wire = new THREE.Mesh(wireGeo, wireMat);
        wire.position.set(spec.x + xOff, spec.y + (this.height - spec.y) / 2, spec.z);
        this.shellGroup.add(wire);
      }
    }
  }

  _createHangingSignTexture(label) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#b82924';
    ctx.fillRect(0, 0, 512, 112);

    ctx.strokeStyle = '#f5b041';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 102);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 58);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * Build exterior sidewalk and bright Colombian neighborhood backdrop visible through
   * the front glass doors so the storefront feels grounded rather than floating in void.
   */
  _buildExteriorContext() {
    const sidewalk = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 8),
      new THREE.MeshStandardMaterial({ color: 0xb5b2aa, roughness: 0.88 })
    );
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.set(0, -0.02, this.depth / 2 + 4.0);
    sidewalk.receiveShadow = true;
    this.shellGroup.add(sidewalk);

    // Opposite neighborhood facade across the street so glass reflections & sightlines look natural
    const streetBuilding = new THREE.Mesh(
      new THREE.BoxGeometry(26, 7, 1),
      new THREE.MeshStandardMaterial({ color: 0xe6cfa8, roughness: 0.85 })
    );
    streetBuilding.position.set(0, 3.5, this.depth / 2 + 11.5);
    this.shellGroup.add(streetBuilding);
  }
}