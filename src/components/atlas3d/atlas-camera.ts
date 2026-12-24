import * as THREE from "three";

export type AtlasCamera = THREE.PerspectiveCamera | THREE.OrthographicCamera;
export const ATLAS_FOV = 35;
export const ATLAS_HALF_FOV = THREE.MathUtils.degToRad(ATLAS_FOV) / 2;

export function setOrthographicSpan(
  camera: THREE.OrthographicCamera,
  halfHeight: number,
  aspect: number,
) {
  camera.top = halfHeight;
  camera.bottom = -halfHeight;
  camera.left = -halfHeight * aspect;
  camera.right = halfHeight * aspect;
  camera.zoom = 1;
  camera.updateProjectionMatrix();
}

/** A finite, interruptible transition. No scheduled work remains once idle. */
export class CameraTransition {
  private frame: number | null = null;
  private generation = 0;
  private resume: (() => void) | null = null;
  /** Returns what carries the stopped move on from where it was; null when nothing was moving. */
  cancel = (): (() => void) | null => {
    this.generation++;
    if (this.frame === null) return null;
    cancelAnimationFrame(this.frame);
    this.frame = null;
    return this.resume;
  };

  run(update: (progress: number) => void, immediate: boolean) {
    this.resume = null;
    if (immediate) {
      this.cancel();
      update(1);
      return;
    }
    this.play(update, 0);
  }

  private play(update: (progress: number) => void, from: number) {
    this.cancel();
    let reached = from;
    const resume = () => {
      // Not once another move has taken over.
      if (this.resume === resume) this.play(update, reached);
    };
    this.resume = resume;
    const started = performance.now() - from * 280;
    const generation = this.generation;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / 280);
      reached = progress;
      // Clear before updating: input or disposal can cancel from a change callback.
      this.frame = null;
      update(1 - Math.pow(1 - progress, 3));
      if (progress < 1 && generation === this.generation)
        this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
}
