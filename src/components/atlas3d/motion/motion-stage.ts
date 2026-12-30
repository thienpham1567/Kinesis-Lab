import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { ATLAS_FOV } from "../atlas-camera";
import { resolveRenderQuality, type AtlasPresentation } from "../render-policy";
import { scrollFriendlyCanvas } from "../scroll-friendly-canvas";
import { StudioRenderer } from "../studio-renderer";
import { createTissueMaterial, TISSUE_COLORS } from "../tissue-materials";
import { angleAt, changeOf, poseVertices, type Motion, type MotionDirection, type MotionPart } from "./elbow-motion";

/** Keep in step with the swatches in ElbowMotion.tsx. */
export const CHANGE_COLORS = { shorter: 0xd9772e, longer: 0x3f7fbf };

const QUIET = new THREE.Color(0xb5aaa0);
/** Bones that must stay in view through the movement, next to all the muscles. */
const FRAMED = new Set(["Radius", "Ulna"]);

type Muscle = { part: MotionPart; mesh: THREE.Mesh; belly: THREE.MeshPhysicalMaterial };

/** The moving arm. Owns its GPU resources and DOM events, and draws only when something changed. */
export class MotionStage {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(ATLAS_FOV, 1, 0.01, 20);
  private renderer: THREE.WebGLRenderer;
  private studio: StudioRenderer;
  private controls: OrbitControls;
  private observer: ResizeObserver;
  private arm = new THREE.Group();
  private forearm = new THREE.Group();
  private muscles: Muscle[] = [];
  private materials = new Set<THREE.Material>();
  private motion: Motion | null = null;
  private t = 0;
  private posed = -1;
  private pending: number | null = null;
  private disposed = false;
  /** The learner has turned or zoomed the view, so a resize leaves it alone. */
  private moved = false;
  private gesture = false;
  /** Points the view has to hold, over the whole movement. */
  private extent: THREE.Vector3[] = [];
  private pressed: { x: number; y: number } | null = null;

  constructor(
    private host: HTMLElement,
    private options: { side: "left" | "right"; presentation?: AtlasPresentation; onPick: (partId: string) => void },
  ) {
    // The file holds the left arm. three.js turns the faces of a mirrored group the right way out by itself.
    if (options.side === "right") this.arm.scale.x = -1;
    this.arm.add(this.forearm);
    this.scene.add(this.arm);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.studio = new StudioRenderer(this.renderer, this.scene, this.camera);
    this.studio.setPresentation(options.presentation);
    const canvas = this.renderer.domElement;
    canvas.style.cssText = "width:100%;height:100%;display:block";
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      "Cánh tay 3D đang gập duỗi. Kéo để xoay, giữ Shift cùng phím mũi tên để xoay bằng bàn phím, phím + và − để thu phóng, chạm vào một cơ để chọn cơ đó.",
    );
    host.appendChild(canvas);
    this.controls = new OrbitControls(this.camera, canvas);
    scrollFriendlyCanvas(canvas);
    this.controls.enableDamping = false;
    this.controls.enablePan = false;
    this.controls.minDistance = 0.15;
    this.controls.maxDistance = 4;
    // Before the controls' own listener, which would swallow the plain arrow keys that scroll the page.
    canvas.addEventListener("keydown", this.key);
    this.controls.listenToKeyEvents(canvas);
    this.controls.addEventListener("change", this.changed);
    this.controls.addEventListener("start", this.gestureStart);
    this.controls.addEventListener("end", this.gestureEnd);
    canvas.addEventListener("pointerdown", this.press);
    canvas.addEventListener("pointerup", this.release);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(host);
    this.resize();
  }

  show(motion: Motion) {
    if (this.disposed) return;
    this.motion = motion;
    const shared = new Map<string, THREE.MeshPhysicalMaterial>();
    const material = (kind: MotionPart["groups"][number]["kind"]) => {
      const made = createTissueMaterial(kind);
      this.materials.add(made);
      return made;
    };
    for (const part of motion.parts) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(part.rest, (q) => q * motion.quantum), 3));
      geometry.setIndex(new THREE.BufferAttribute(part.index, 1));
      geometry.computeVertexNormals();
      let belly: THREE.MeshPhysicalMaterial | null = null;
      const materials = part.groups.map(({ kind, start, count }, i) => {
        geometry.addGroup(start, count, i);
        if (kind === "muscle") return (belly = material(kind));
        if (!shared.has(kind)) shared.set(kind, material(kind));
        return shared.get(kind)!;
      });
      const mesh = new THREE.Mesh(geometry, materials);
      mesh.name = part.id;
      mesh.castShadow = mesh.receiveShadow = true;
      (part.moves ? this.forearm : this.arm).add(mesh);
      if (part.deltas && belly) this.muscles.push({ part, mesh, belly });
    }
    // What has to stay in view: the muscles and the forearm bones from straight to bent.
    const box = new THREE.Box3();
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      this.pose(t);
      this.scene.updateMatrixWorld(true);
      for (const { mesh } of this.muscles) this.keep(mesh, 12);
      for (const mesh of this.forearm.children) if (FRAMED.has(motion.parts.find(({ id }) => id === mesh.name)!.english)) this.keep(mesh as THREE.Mesh, 6);
      box.expandByObject(this.arm);
    }
    this.studio.setBounds(box);
    this.posed = -1;
    this.reframe();
  }

  private keep(mesh: THREE.Mesh, every: number) {
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i += every)
      this.extent.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
  }

  /** 0 straight, 1 bent. */
  seek(t: number) {
    this.t = t;
    this.invalidate();
  }

  /** Colours say what each muscle does in this direction; null keeps them all muscle-red while the question is open. */
  paint(selected: readonly string[], direction: MotionDirection | null) {
    for (const { part, belly } of this.muscles) {
      const color = direction && part.role ? CHANGE_COLORS[changeOf(part.role, direction)] : TISSUE_COLORS.muscle;
      const chosen = selected.includes(part.id);
      belly.color.set(color);
      // Three muscles share a colour, so the others step back. The outline needs the detailed renderer; phones have only this.
      if (!chosen) belly.color.lerp(QUIET, 0.25);
      belly.emissive.set(chosen ? color : 0);
      belly.emissiveIntensity = 0.2;
    }
    this.studio.setSelection(this.muscles.filter(({ part }) => selected.includes(part.id)).map(({ mesh }) => mesh), true);
    this.invalidate();
  }

  setPresentation(presentation?: AtlasPresentation) {
    this.studio.setPresentation(presentation);
    this.invalidate();
  }

  /** The whole movement in view, from the front and the outside. */
  reframe() {
    this.moved = false;
    if (!this.extent.length) return;
    const toward = new THREE.Vector3(this.options.side === "left" ? 0.8 : -0.8, 0.12, 0.7).normalize();
    this.camera.position.copy(toward);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, 0, 0);
    const right = new THREE.Vector3(), up = new THREE.Vector3();
    this.camera.matrix.extractBasis(right, up, new THREE.Vector3());
    const spread = (axis: THREE.Vector3) => {
      const at = this.extent.map((point) => point.dot(axis));
      return (Math.min(...at) + Math.max(...at)) / 2;
    };
    const target = new THREE.Vector3().addScaledVector(right, spread(right)).addScaledVector(up, spread(up)).addScaledVector(toward, spread(toward));
    const tall = Math.tan(THREE.MathUtils.degToRad(ATLAS_FOV) / 2) * 0.92, wide = tall * this.camera.aspect;
    const distance = Math.max(...this.extent.map((point) => {
      const p = point.clone().sub(target);
      return p.dot(toward) + Math.max(Math.abs(p.dot(right)) / wide, Math.abs(p.dot(up)) / tall);
    }));
    this.camera.position.copy(target).addScaledVector(toward, distance);
    this.controls.target.copy(target);
    this.controls.update();
    this.invalidate();
  }

  private pose(t: number) {
    const { motion } = this;
    if (!motion) return;
    for (const { part, mesh } of this.muscles) {
      const { position } = mesh.geometry.attributes;
      poseVertices(motion, part, t, position.array as Float32Array);
      position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      // Both, or taps miss whatever has left the box of an earlier pose.
      mesh.geometry.computeBoundingSphere();
      mesh.geometry.computeBoundingBox();
    }
    const point = new THREE.Vector3(...motion.axis.point);
    this.forearm.quaternion.setFromAxisAngle(new THREE.Vector3(...motion.axis.dir).normalize(), THREE.MathUtils.degToRad(angleAt(motion, t)));
    this.forearm.position.copy(point).sub(point.clone().applyQuaternion(this.forearm.quaternion));
  }

  private invalidate = () => {
    if (!this.disposed) this.pending ??= requestAnimationFrame(this.draw);
  };
  private draw = () => {
    this.pending = null;
    const started = performance.now();
    if (this.posed !== this.t) {
      this.pose(this.t);
      this.posed = this.t;
      this.studio.invalidateShadows();
    }
    this.studio.render();
    // Main-thread time for one frame, not GPU time.
    this.renderer.domElement.dataset.frameCpuMs = (performance.now() - started).toFixed(2);
  };

  private resize = () => {
    const { width, height } = this.host.getBoundingClientRect();
    if (!width || !height || this.disposed) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    this.studio.configure(resolveRenderQuality("auto", { width: window.innerWidth, coarsePointer }), true);
    this.studio.resize(width, height);
    if (this.moved) this.invalidate();
    else this.reframe();
  };

  // A press alone, such as a tap on a muscle, does not count as moving the view.
  private gestureStart = () => {
    this.gesture = true;
  };
  private gestureEnd = () => {
    this.gesture = false;
  };
  private changed = () => {
    if (this.gesture) this.moved = true;
    this.invalidate();
  };
  private key = (event: KeyboardEvent) => {
    if (event.key.startsWith("Arrow")) {
      if (event.shiftKey) this.moved = true;
      else event.stopImmediatePropagation();
      return;
    }
    const closer = event.key === "+" || event.key === "=";
    if ((!closer && event.key !== "-") || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    this.moved = true;
    const { target } = this.controls;
    this.camera.position.sub(target).multiplyScalar(closer ? 0.8 : 1.25).add(target);
    this.controls.update(); // keeps to the nearest and farthest distance
    this.invalidate();
  };
  private press = (event: PointerEvent) => {
    this.pressed = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
  };
  private release = (event: PointerEvent) => {
    const from = this.pressed;
    this.pressed = null;
    if (!from || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 5) return;
    const { left, top, width, height } = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2), this.camera);
    const hit = ray.intersectObject(this.arm, true)[0];
    if (hit) this.options.onPick(hit.object.name);
  };

  dispose() {
    this.disposed = true;
    if (this.pending !== null) cancelAnimationFrame(this.pending);
    this.pending = null;
    this.observer.disconnect();
    this.controls.removeEventListener("change", this.changed);
    this.controls.removeEventListener("start", this.gestureStart);
    this.controls.removeEventListener("end", this.gestureEnd);
    this.controls.dispose();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("keydown", this.key);
    canvas.removeEventListener("pointerdown", this.press);
    canvas.removeEventListener("pointerup", this.release);
    this.arm.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    this.materials.forEach((material) => material.dispose());
    this.studio.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    canvas.remove();
  }
}
