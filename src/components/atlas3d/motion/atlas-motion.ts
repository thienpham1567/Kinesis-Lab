import * as THREE from "three";
import { poseJointPart, segmentPose, type JointMotion, type JointPart, type MotionRole } from "./joint-motion";

/** The motion file and the loaded model are not the same shapes: moving one with the other would tear it. */
export class MotionMismatch extends Error {}

const SAME = 0.0001;
/** The right limb is the left one mirrored, except that a few small structures were modelled separately. */
const MIRRORED = 0.0035;
const CELL = 0.001;

type Matched = { mesh: THREE.Mesh; points: Uint32Array; toLocal: THREE.Matrix4; source: Float32Array; position: Float32Array; normal: Float32Array; stale: boolean };
type Bending = { part: JointPart; meshes: Matched[]; rest: Float32Array; pose: Float32Array; faces: Uint32Array; restNormal: Float32Array; normal: Float32Array };
type Rigid = { segment: number; mesh: THREE.Mesh; matrix: THREE.Matrix4; auto: boolean };

/** Finds the nearest of a part's points. */
function finder(points: Float32Array) {
  const cells = new Map<number, number[]>();
  const key = (x: number, y: number, z: number) => ((x + 4096) * 8192 + y + 4096) * 8192 + z + 4096;
  const cell = (v: number) => Math.floor(v / CELL);
  for (let i = 0; i < points.length; i += 3) {
    const k = key(cell(points[i]), cell(points[i + 1]), cell(points[i + 2])), list = cells.get(k);
    if (list) list.push(i);
    else cells.set(k, [i]);
  }
  return (x: number, y: number, z: number, reach: number) => {
    let best = -1, least = reach * reach;
    for (let a = cell(x - reach); a <= cell(x + reach); a++)
      for (let b = cell(y - reach); b <= cell(y + reach); b++)
        for (let c = cell(z - reach); c <= cell(z + reach); c++)
          for (const i of cells.get(key(a, b, c)) ?? []) {
            const far = (points[i] - x) ** 2 + (points[i + 1] - y) ** 2 + (points[i + 2] - z) ** 2;
            if (far <= least) [best, least] = [i, far];
          }
    return best;
  };
}

/** Outward or inward, all the same way: only how far a normal turns is used. */
function pointNormals(points: Float32Array, faces: Uint32Array, out: Float32Array) {
  out.fill(0);
  for (let f = 0; f < faces.length; f += 3) {
    const a = faces[f], b = faces[f + 1], c = faces[f + 2];
    const ux = points[b] - points[a], uy = points[b + 1] - points[a + 1], uz = points[b + 2] - points[a + 2];
    const vx = points[c] - points[a], vy = points[c + 1] - points[a + 1], vz = points[c + 2] - points[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    // Written out, and no Math.hypot below: this runs over every face on every frame.
    out[a] += x; out[a + 1] += y; out[a + 2] += z;
    out[b] += x; out[b + 1] += y; out[b + 2] += z;
    out[c] += x; out[c + 1] += y; out[c + 2] += z;
  }
  for (let i = 0; i < out.length; i += 3) {
    const x = out[i], y = out[i + 1], z = out[i + 2], size = Math.sqrt(x * x + y * y + z * z) || 1;
    out[i] /= size;
    out[i + 1] /= size;
    out[i + 2] /= size;
  }
}

/** Moves the Atlas model's own meshes. Everything is worked out as a left limb; the right one is mirrored on the way in and out. */
export class AtlasMotion {
  readonly roles = new Map<string, MotionRole>();
  private bending: Bending[] = [];
  private rigid: Rigid[] = [];
  private mirror: THREE.Matrix4;
  private release: (() => void)[] = [];

  constructor(readonly motion: JointMotion, readonly side: "left" | "right", meshes: ReadonlyMap<string, THREE.Mesh[]>) {
    const reach = side === "left" ? SAME : MIRRORED;
    this.mirror = new THREE.Matrix4().makeScale(side === "left" ? 1 : -1, 1, 1);
    for (const part of motion.parts) {
      const id = part.ids[side === "left" ? 0 : 1];
      if (!id) continue;
      const own = meshes.get(id);
      if (!own?.length) throw new MotionMismatch(`${id} is not in this model`);
      if (part.role) this.roles.set(id, part.role);
      const rest = Float32Array.from(part.rest, (q) => q * motion.quantum);
      if (part.level === "rigid") {
        const box = new THREE.Box3();
        // Point by point: a turned mesh's own box is larger than the shape in it.
        for (const mesh of own) box.union(new THREE.Box3().setFromArray(this.placed(mesh).source));
        const corners = [...box.min.toArray(), ...box.max.toArray()];
        // Of a structure the model has on the right only, the file already holds the mirrored box.
        if (corners.some((x, i) => Math.abs(x - rest[i]) > reach)) throw new MotionMismatch(`${id} has another shape`);
        for (const mesh of own) this.rigid.push({ segment: part.segment, mesh, matrix: mesh.matrix.clone(), auto: mesh.matrixAutoUpdate });
        continue;
      }
      const find = finder(rest), faces: number[] = [];
      const matched = own.map((mesh): Matched => {
        const { source, toLocal } = this.placed(mesh);
        const points = new Uint32Array(source.length / 3);
        for (let i = 0; i < source.length; i += 3) {
          const at = [source[i], source[i + 1], source[i + 2]] as const;
          let hit = find(...at, SAME);
          if (hit < 0 && reach > SAME) hit = find(...at, reach);
          if (hit < 0) throw new MotionMismatch(`${id} has another shape`);
          points[i / 3] = hit;
        }
        const { index, attributes } = mesh.geometry;
        for (let i = 0; i < (index?.count ?? points.length); i++) faces.push(points[index ? index.getX(i) : i]);
        return {
          mesh, points, toLocal, source, stale: false,
          position: (attributes.position.array as Float32Array).slice(),
          normal: (attributes.normal.array as Float32Array).slice(),
        };
      });
      const entry: Bending = {
        part, meshes: matched, rest, pose: new Float32Array(rest.length), faces: Uint32Array.from(faces),
        restNormal: new Float32Array(rest.length), normal: new Float32Array(rest.length),
      };
      pointNormals(rest, entry.faces, entry.restNormal);
      this.bending.push(entry);
    }
    // Only now, with everything matched, is the model touched.
    for (const { meshes: moved } of this.bending)
      for (const entry of moved) {
        const { mesh } = entry, cast = mesh.raycast;
        // A search tree is refitted when something asks for it, not on every frame.
        mesh.raycast = (ray, hits) => {
          if (entry.stale) mesh.geometry.boundsTree?.refit();
          entry.stale = false;
          cast.call(mesh, ray, hits);
        };
        this.release.push(() => {
          mesh.raycast = cast;
        });
      }
  }

  /** A mesh's points as a left limb in the world, and the way back into the mesh. */
  private placed(mesh: THREE.Mesh) {
    mesh.updateWorldMatrix(true, false);
    const place = this.mirror.clone().multiply(mesh.matrixWorld);
    const source = Float32Array.from(mesh.geometry.attributes.position.array), point = new THREE.Vector3();
    for (let i = 0; i < source.length; i += 3) point.fromArray(source, i).applyMatrix4(place).toArray(source, i);
    return { source, toLocal: place.invert() };
  }

  /** 0 is the first stored angle, 1 the last. */
  seek(t: number) {
    const { motion } = this;
    const moves = motion.segments.map((_, segment) => {
      const { turn, centre, shift } = segmentPose(motion, segment, t);
      const move = new THREE.Matrix4().compose(new THREE.Vector3(...centre).add(new THREE.Vector3(...shift)), new THREE.Quaternion(...turn), new THREE.Vector3(1, 1, 1));
      move.multiply(new THREE.Matrix4().makeTranslation(-centre[0], -centre[1], -centre[2]));
      return move.premultiply(this.mirror).multiply(this.mirror);
    });
    for (const { segment, mesh, matrix } of this.rigid) {
      const parent = mesh.parent?.matrixWorld ?? new THREE.Matrix4();
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(parent).invert().multiply(moves[segment]).multiply(parent).multiply(matrix);
      mesh.updateMatrixWorld(true);
    }
    for (const { part, meshes, rest, pose, faces, restNormal, normal } of this.bending) {
      poseJointPart(motion, part, t, pose);
      pointNormals(pose, faces, normal);
      for (const entry of meshes) {
        const { mesh, points, toLocal, source } = entry;
        const { position, normal: shading } = mesh.geometry.attributes;
        const out = position.array as Float32Array, lit = shading.array as Float32Array, given = entry.normal;
        const m = toLocal.elements;
        // Normals go into the mesh by the inverse transpose of toLocal, and come out by the reverse.
        const place = toLocal.clone().invert().elements;
        let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
        for (let v = 0, i = 0; v < points.length; v++, i += 3) {
          const p = points[v];
          const wx = source[i] + pose[p] - rest[p], wy = source[i + 1] + pose[p + 1] - rest[p + 1], wz = source[i + 2] + pose[p + 2] - rest[p + 2];
          const x = m[0] * wx + m[4] * wy + m[8] * wz + m[12], y = m[1] * wx + m[5] * wy + m[9] * wz + m[13], z = m[2] * wx + m[6] * wy + m[10] * wz + m[14];
          out[i] = x;
          out[i + 1] = y;
          out[i + 2] = z;
          if (x < x0) x0 = x;
          if (y < y0) y0 = y;
          if (z < z0) z0 = z;
          if (x > x1) x1 = x;
          if (y > y1) y1 = y;
          if (z > z1) z1 = z;
          // The model's own shading, turned as far as the surface under it has turned.
          const ax = restNormal[p], ay = restNormal[p + 1], az = restNormal[p + 2], bx = normal[p], by = normal[p + 1], bz = normal[p + 2];
          const nx = m[0] * given[i] + m[1] * given[i + 1] + m[2] * given[i + 2], ny = m[4] * given[i] + m[5] * given[i + 1] + m[6] * given[i + 2], nz = m[8] * given[i] + m[9] * given[i + 1] + m[10] * given[i + 2];
          const c = ax * bx + ay * by + az * bz, ux = ay * bz - az * by, uy = az * bx - ax * bz, uz = ax * by - ay * bx;
          const k = (ux * nx + uy * ny + uz * nz) / Math.max(1 + c, 1e-3);
          const tx = c * nx + uy * nz - uz * ny + k * ux, ty = c * ny + uz * nx - ux * nz + k * uy, tz = c * nz + ux * ny - uy * nx + k * uz;
          const lx = place[0] * tx + place[1] * ty + place[2] * tz, ly = place[4] * tx + place[5] * ty + place[6] * tz, lz = place[8] * tx + place[9] * ty + place[10] * tz;
          const size = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
          lit[i] = lx / size;
          lit[i + 1] = ly / size;
          lit[i + 2] = lz / size;
        }
        const box = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
        mesh.geometry.boundingBox = box;
        mesh.geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
        entry.stale = true;
        position.needsUpdate = shading.needsUpdate = true;
      }
    }
  }

  /** Every point, normal, place and search tree as it was. */
  restore() {
    for (const { mesh, matrix, auto } of this.rigid) {
      mesh.matrix.copy(matrix);
      mesh.matrixAutoUpdate = auto;
      mesh.updateMatrixWorld(true);
    }
    for (const { mesh, position, normal } of this.bending.flatMap(({ meshes }) => meshes)) {
      const { geometry } = mesh;
      (geometry.attributes.position.array as Float32Array).set(position);
      (geometry.attributes.normal.array as Float32Array).set(normal);
      geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = true;
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      geometry.boundsTree?.refit();
    }
    for (const undo of this.release.splice(0)) undo();
  }

  /** Everything that moves, for framing the view. */
  get meshes(): THREE.Mesh[] {
    return [...this.rigid.map(({ mesh }) => mesh), ...this.bending.flatMap(({ meshes }) => meshes.map(({ mesh }) => mesh))];
  }
}
