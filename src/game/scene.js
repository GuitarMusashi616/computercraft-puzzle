// Draws a level, and turns drags into orbiting and clicks into blocks.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { atlasCanvas, tileCanvas } from "./textures.js";
import { buildWorld, buildChest, buildOutline } from "./mesh.js";

THREE.ColorManagement.enabled = false; // Light the textures directly, as Minecraft does.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const rad = d => d * Math.PI / 180;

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
    this.outline = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
    this.addClouds();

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
    world.computeLight();
    this.root = new THREE.Group();
    this.root.add(new THREE.Mesh(buildWorld(world, d => !d.dynamic), this.material));
    this.dynamic = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.root.add(this.dynamic, this.outline);
    this.chests = world.find("chest").map(b => ({ b, ...buildChest(world, b, this.material), open: false, angle: 0 }));
    this.chests.forEach(c => this.root.add(c.group));
    this.diamonds = [];
    this.scene.add(this.root);
    this.refresh();
    this.resetCamera();
  }

  /** Rebuild the blocks that change: doors and computers. */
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
    this.controls.minDistance = reach + 0.7;
    this.controls.maxDistance = Math.max(34, d * 1.3);
    this.resize();
    this.controls.update();
  }

  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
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
    const geometry = diamondGeometry(), material = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (let i = 0; i < 5; i++) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.scale.setScalar(0.42);
      mesh.visible = false;
      this.root.add(mesh);
      this.diamonds.push({ mesh, chest, age: -0.35 - i * 0.12, angle: i / 5 * Math.PI * 2 });
    }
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
      d.mesh.position.set(d.chest.b.x + 0.5 + Math.sin(a) * 0.36 * rise, d.chest.b.y + 0.45 + rise * 0.65 + (still ? 0 : Math.sin(d.age * 2 + d.angle) * 0.04), d.chest.b.z + 0.5 + Math.cos(a) * 0.3 * rise);
      d.mesh.rotation.y = d.angle + spin;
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

/** The diamond sprite, given thickness like an item lying in the world. */
function diamondGeometry() {
  const data = tileCanvas("diamond").getContext("2d").getImageData(0, 0, 16, 16).data;
  const position = [], color = [], index = [];
  const at = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && data[(y * 16 + x) * 4 + 3] > 0;
  const quad = (pts, rgb, shade) => {
    const i = position.length / 3;
    for (const p of pts) { position.push(p[0] / 16 - 0.5, 0.5 - p[1] / 16, p[2] / 16); color.push(...rgb.map(v => v / 255 * shade)); }
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (!at(x, y)) continue;
    const rgb = [...data.slice((y * 16 + x) * 4, (y * 16 + x) * 4 + 3)], z = 0.6;
    quad([[x, y + 1, z], [x + 1, y + 1, z], [x + 1, y, z], [x, y, z]], rgb, 1);
    quad([[x + 1, y + 1, -z], [x, y + 1, -z], [x, y, -z], [x + 1, y, -z]], rgb, 1);
    if (!at(x, y - 1)) quad([[x, y, z], [x + 1, y, z], [x + 1, y, -z], [x, y, -z]], rgb, 1);
    if (!at(x, y + 1)) quad([[x, y + 1, -z], [x + 1, y + 1, -z], [x + 1, y + 1, z], [x, y + 1, z]], rgb, 0.5);
    if (!at(x - 1, y)) quad([[x, y + 1, -z], [x, y + 1, z], [x, y, z], [x, y, -z]], rgb, 0.7);
    if (!at(x + 1, y)) quad([[x + 1, y + 1, z], [x + 1, y + 1, -z], [x + 1, y, -z], [x + 1, y, z]], rgb, 0.7);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  return g;
}
