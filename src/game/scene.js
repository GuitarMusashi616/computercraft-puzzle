// Draws a level, and turns drags into orbiting and clicks into blocks.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { atlasCanvas, tileCanvas } from "./textures.js";
import { buildWorld, buildWater, buildChest, buildTurtle, buildItem, buildOutline, spriteGeometry, TURN } from "./mesh.js";

THREE.ColorManagement.enabled = false; // Light the textures directly, as Minecraft does.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const rad = d => d * Math.PI / 180;
const GLIDE = 0.4; // Seconds for a turtle to move or turn
const towards = (from, to, k) => from + (to - from) * k;

export class Scene {
  constructor(canvas, onClick) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 200);
    this.scene = new THREE.Scene();
    const map = new THREE.CanvasTexture(atlasCanvas());
    map.magFilter = map.minFilter = THREE.NearestFilter;
    map.generateMipmaps = false;
    this.material = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide });
    this.waterMaterial = new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
    this.flatMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.outline = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
    this.addClouds();
    // Points at what the level is about. Always the same size, and never hidden behind anything.
    const arrow = new THREE.CanvasTexture(tileCanvas("arrow"));
    arrow.magFilter = arrow.minFilter = THREE.NearestFilter;
    this.marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrow, depthTest: false, sizeAttenuation: false }));
    this.marker.center.set(0.5, 0);
    this.marker.scale.setScalar(0.075);
    this.marker.renderOrder = 10;
    this.marker.visible = false;
    this.scene.add(this.marker);

    const c = this.controls = new OrbitControls(this.camera, canvas);
    // Mouse: right-drag to orbit, leaving the left button for using things. Touch: one finger orbits, two zoom.
    c.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    c.enablePan = false;
    c.enableDamping = !reducedMotion.matches;
    c.dampingFactor = 0.09;
    c.minPolarAngle = rad(4);
    c.maxPolarAngle = rad(89);

    // A click is a press and release without dragging.
    let down = null, dragged = false;
    canvas.addEventListener("pointerdown", e => { down = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, moved: false } : null; });
    canvas.addEventListener("pointermove", e => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true;
      this.pointer = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null;
      this.setDragging(!!down?.moved && e.pointerType !== "mouse" || (e.buttons & 6) !== 0);
    });
    canvas.addEventListener("pointerup", () => {
      dragged = !down || down.moved;
      down = null;
      this.setDragging(false);
    });
    // Act on "click" rather than "pointerup": after a tap, browsers send a mouse press that would take
    // focus from the computer, and with it the on-screen keyboard.
    canvas.addEventListener("click", e => { if (!dragged) onClick(this.pick(e.clientX, e.clientY)); });
    canvas.addEventListener("pointercancel", () => { down = null; this.setDragging(false); });
    canvas.addEventListener("pointerleave", () => { this.pointer = null; });
    addEventListener("resize", () => this.resize());
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.render());
  }

  setDragging(on) {
    this.dragging = on;
    this.canvas.classList.toggle("dragging", on);
  }

  load(level, world) {
    if (this.root) { this.scene.remove(this.root); this.root.traverse(o => o.geometry?.dispose()); }
    this.world = world;
    this.level = level;
    this.root = new THREE.Group();
    this.fixed = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.root.add(this.fixed);
    this.dynamic = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.water = new THREE.Mesh(new THREE.BufferGeometry(), this.waterMaterial);
    this.root.add(this.dynamic, this.water, this.outline);
    this.rebuild();
    this.chests = world.find("chest").map(b => ({ b, ...buildChest(world, b, this.material), open: false, angle: 0 }));
    this.chests.forEach(c => this.root.add(c.group));
    this.diamonds = [];
    this.turtles = [];
    this.drops = [];
    this.followed = undefined;
    this.scene.add(this.root);
    this.syncTurtles();
    this.syncItems(true);
    this.resetCamera();
  }

  /** Relight and redraw everything. Needed when blocks come or go, or light up. */
  rebuild() {
    this.world.computeLight();
    this.glow = this.world.glow();
    this.fixed.geometry.dispose();
    this.fixed.geometry = buildWorld(this.world, d => !d.dynamic);
    this.water.geometry.dispose();
    this.water.geometry = buildWater(this.world);
    this.refresh();
  }

  /** Catch up with the world: redraw what redstone changes, or everything if the lighting has changed too. */
  update(blocksChanged) {
    if (blocksChanged || this.world.glow() !== this.glow) this.rebuild(); else this.refresh();
    this.syncTurtles();
    this.syncItems();
  }

  /** Set every turtle gliding to where it is now. `swing` waves its tools. */
  syncTurtles(swing) {
    for (const b of this.world.find("turtle")) {
      const look = `${b.left} ${b.right}`, yaw = TURN[b.facing];
      let t = this.turtles.find(t => t.b === b);
      if (!t) this.turtles.push(t = { b, x: b.x, y: b.y, z: b.z, yaw, age: GLIDE, swing: 0, from: null });
      if (t.look !== look) {
        if (t.group) { this.root.remove(t.group); t.group.traverse(o => o.geometry?.dispose()); }
        Object.assign(t, buildTurtle(this.world, b, this.material, this.flatMaterial), { look });
        this.root.add(t.group);
      }
      const at = `${b.x},${b.y},${b.z},${b.facing}`;
      if (t.at !== at) {
        t.at = at;
        // Take the short way round.
        const turn = Math.atan2(Math.sin(yaw - t.yaw), Math.cos(yaw - t.yaw));
        t.from = { x: t.x, y: t.y, z: t.z, yaw: t.yaw };
        t.to = { x: b.x, y: b.y, z: b.z, yaw: t.yaw + turn };
        t.age = 0;
      }
      if (swing === b) t.swing = 1;
    }
  }

  syncItems(still) {
    const { items } = this.world;
    this.drops = this.drops.filter(d => items.includes(d.item) || (this.root.remove(d.mesh), d.mesh.geometry.dispose(), false));
    for (const item of items) {
      if (this.drops.some(d => d.item === item)) continue;
      const { geometry, flat } = buildItem(item.name, this.world.light(item.x, item.y, item.z));
      const mesh = new THREE.Mesh(geometry, flat ? this.flatMaterial : this.material);
      mesh.scale.setScalar(flat ? 0.5 : 0.28);
      this.root.add(mesh);
      this.drops.push({ item, mesh, x: item.x, z: item.z, y: still ? item.y : item.dropped ?? item.y, speed: 0, age: 0 });
    }
  }

  /** Point at a place for a while, or at nothing. */
  point(at, seconds = 10) { this.pointing = at ? { at, left: seconds } : null; }

  /** Bring a place into view, if it is not in view already. The top of the page is under the goal panel. */
  lookAt({ x, y, z }) {
    const v = new THREE.Vector3(x + 0.5, y + 1, z + 0.5).project(this.camera);
    if (Math.abs(v.x) < 0.85 && v.y > -0.8 && v.y < 0.45 && v.z < 1) return;
    this.followed = undefined;
    this.resetCamera();
  }

  /** Rebuild the blocks that change: doors, computers and redstone. */
  refresh() {
    this.dynamic.geometry.dispose();
    this.dynamic.geometry = buildWorld(this.world, d => d.dynamic);
    this.hovered = undefined;
  }

  resetCamera() {
    const { target, yaw, pitch, distance } = this.level.camera;
    const aspect = innerWidth / innerHeight, d = distance * Math.max(1, 1.15 / aspect);
    this.controls.target.set(...target);
    this.camera.position.set(target[0] + Math.sin(rad(yaw)) * Math.cos(rad(pitch)) * d, target[1] + Math.sin(rad(pitch)) * d, target[2] + Math.cos(rad(yaw)) * Math.cos(rad(pitch)) * d);
    // Never let the camera inside the scenery, where it could see through walls.
    let reach = 0;
    for (const b of this.world.blocks.values()) if (b.y >= 1) reach = Math.max(reach, Math.hypot(Math.abs(b.x + 0.5 - target[0]) + 0.5, Math.abs(b.z + 0.5 - target[2]) + 0.5));
    this.controls.minDistance = this.level.camera.near ?? reach + 0.7;
    this.controls.maxDistance = Math.max(34, d * 1.3);
    this.resize();
    this.controls.update();
  }

  /** The bottom of the page is covered, up to this height: centre the view in what is left. */
  setCovered(height) {
    this.covered = height;
    this.resize();
  }

  /** Keep a turtle in the middle of the view, until told otherwise. */
  follow(b) { this.followed = this.turtles.find(t => t.b === b); }

  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    if (this.covered) this.camera.setViewOffset(innerWidth, innerHeight, 0, this.covered / 2, innerWidth, innerHeight); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  pick(x, y) {
    const r = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector3((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    return this.world.raycast(this.camera.position.toArray(), v.toArray());
  }

  /** Where a point in the world appears on the page. */
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
  }

  openChest(block) {
    const chest = this.chests.find(c => c.b === block);
    chest.open = true;
    const geometry = spriteGeometry("diamond");
    for (let i = 0; i < 5; i++) {
      const mesh = new THREE.Mesh(geometry, this.flatMaterial);
      mesh.scale.setScalar(0.42);
      mesh.visible = false;
      this.root.add(mesh);
      this.diamonds.push({ mesh, chest, age: -0.35 - i * 0.12, angle: i / 5 * Math.PI * 2 });
    }
  }

  /** A picture of a level as it starts, on a clear background. */
  picture(level, world, width, height) {
    // Borrow the scene for a moment. Nothing is drawn to the page until the next frame.
    const mine = { ...this }, { position, quaternion } = this.camera.clone(), target = this.controls.target.clone();
    const { minDistance, maxDistance } = this.controls;
    if (this.root) this.scene.remove(this.root);
    this.root = null;
    this.covered = 0;
    this.outline = new THREE.Group();
    this.load(level, world);
    this.clouds.visible = this.marker.visible = false;
    for (const t of this.turtles) { t.group.position.set(t.x + 0.5, t.y, t.z + 0.5); t.group.rotation.y = t.yaw; }
    this.camera.aspect = width / height;
    // Its own shape decides how far back to stand, not the page's.
    this.camera.position.sub(this.controls.target).setLength(level.camera.distance).add(this.controls.target);
    this.camera.updateProjectionMatrix();
    const buffer = new THREE.WebGLRenderTarget(width, height, { samples: 4 }), data = new Uint8Array(width * height * 4);
    this.renderer.setRenderTarget(buffer);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.readRenderTargetPixels(buffer, 0, 0, width, height, data);
    this.renderer.setRenderTarget(null);
    buffer.dispose();
    this.scene.remove(this.root);
    this.root.traverse(o => o.geometry?.dispose());

    Object.assign(this, mine);
    this.clouds.visible = true;
    if (this.root) this.scene.add(this.root);
    Object.assign(this.controls, { minDistance, maxDistance });
    this.controls.target.copy(target);
    this.camera.position.copy(position);
    this.camera.quaternion.copy(quaternion);
    this.resize();

    const canvas = document.createElement("canvas"), g = canvas.getContext("2d");
    canvas.width = width; canvas.height = height;
    const img = g.createImageData(width, height);
    for (let y = 0; y < height; y++) img.data.set(data.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4); // WebGL starts at the bottom.
    g.putImageData(img, 0, 0);
    return canvas;
  }

  addClouds() {
    this.clouds = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4, r = 16 + (i * 7.3) % 40;
      const m = new THREE.Mesh(new THREE.BoxGeometry(6 + i * 5 % 9, 1.4, 4 + i * 3 % 7), material);
      m.position.set(Math.cos(a) * r, -13 - i * 3 % 7, Math.sin(a) * r);
      this.clouds.add(m);
    }
    this.scene.add(this.clouds);
  }

  render() {
    if (!this.world) return;
    const dt = Math.min(this.clock.getDelta(), 0.1), still = reducedMotion.matches;
    this.controls.update();
    if (!still) this.clouds.rotation.y += dt * 0.006;

    for (const c of this.chests) {
      c.angle = still ? +c.open : c.angle + (c.open - c.angle) * Math.min(1, dt * 7);
      c.lid.rotation.x = -c.angle * Math.PI / 2 * 0.95;
    }
    for (const d of this.diamonds) {
      d.age += dt;
      d.mesh.visible = d.age > 0;
      const rise = 1 - Math.exp(-Math.max(0, d.age) * 2.6), spin = still ? 0 : d.age * 1.2, a = d.angle + spin * 0.6;
      d.mesh.position.set(d.chest.b.x + 0.5 + Math.sin(a) * 0.36 * rise, d.chest.b.y + 0.45 + rise * (d.chest.b.rise ?? 0.65) + (still ? 0 : Math.sin(d.age * 2 + d.angle) * 0.04), d.chest.b.z + 0.5 + Math.cos(a) * 0.3 * rise);
      d.mesh.rotation.y = d.angle + spin;
    }

    for (const t of this.turtles) {
      t.age += dt;
      if (t.from) {
        const k = still ? 1 : Math.min(1, t.age / GLIDE);
        for (const a of ["x", "y", "z", "yaw"]) t[a] = towards(t.from[a], t.to[a], k);
        if (k === 1) t.from = null;
      }
      t.group.position.set(t.x + 0.5, t.y, t.z + 0.5);
      t.group.rotation.y = t.yaw;
      t.swing = still ? 0 : Math.max(0, t.swing - dt / GLIDE);
      t.tools.rotation.x = Math.sin(t.swing * Math.PI) * 0.9;
    }
    if (this.followed) {
      const { x, y, z } = this.followed, k = still ? 1 : Math.min(1, dt * 4), { target } = this.controls;
      const by = new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5).sub(target).multiplyScalar(k);
      target.add(by);
      this.camera.position.add(by);
    }
    for (const d of this.drops) {
      d.age += dt;
      if (d.y > d.item.y) { d.speed += dt * 16; d.y = still ? d.item.y : Math.max(d.item.y, d.y - d.speed * dt); }
      else if (d.y < d.item.y) { d.speed = 0; d.y = still ? d.item.y : Math.min(d.item.y, d.y + dt * 9); } else d.speed = 0;
      // Afloat, items glide from block to block.
      for (const a of ["x", "z"]) d[a] = still ? d.item[a] : d[a] + Math.sign(d.item[a] - d[a]) * Math.min(Math.abs(d.item[a] - d[a]), dt * 7);
      d.mesh.position.set(d.x + 0.5, d.y + 0.32 + (still ? 0 : Math.sin(d.age * 2.4) * 0.05), d.z + 0.5);
      d.mesh.rotation.y = still ? 0.5 : d.age * 1.1;
    }

    if (this.pointing && (this.pointing.left -= dt) <= 0) this.pointing = null;
    this.marker.visible = !!this.pointing;
    if (this.pointing) {
      const { x, y, z } = this.pointing.at;
      this.marker.position.set(x + 0.5, y + 1.15 + (still ? 0 : Math.abs(Math.sin(this.pointing.left * 3)) * 0.35), z + 0.5);
    }

    const hovered = this.pointer && !this.dragging ? this.pick(this.pointer.x, this.pointer.y) : undefined;
    if (hovered !== this.hovered) {
      this.hovered = hovered;
      this.outline.visible = !!hovered;
      this.canvas.dataset.hover = hovered?.type ?? "";
      if (hovered) { this.outline.geometry.dispose(); this.outline.geometry = buildOutline(this.world, hovered); }
    }
    this.renderer.render(this.scene, this.camera);
  }
}
