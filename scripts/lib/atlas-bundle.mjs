// Reads a published Atlas bundle in Node with the same Draco decoder the browser gets.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import * as THREE from "three";

const root = new URL("../../public/anatomy/3d/", import.meta.url);
export const manifest = JSON.parse(readFileSync(new URL("manifest.json", root)));
export const structures = new Map(manifest.structures.map(s => [s.id, s]));
// A plain script that leaves DracoDecoderModule behind; the package calls every .js a module, so it cannot be imported.
const decoderScript = readFileSync(new URL("draco/draco_decoder.js", root), "utf8");
const draco = await vm.runInThisContext(`(function(require,__dirname){${decoderScript}\nreturn DracoDecoderModule;})`)(createRequire(import.meta.url), root.pathname)();

/** id -> meshes placed as in the Atlas. only: ids to read; every id when left out. */
export function loadBundle(name, only) {
  const file = readFileSync(new URL(`${name}.glb`, root)), size = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + size)), data = file.subarray(28 + size), decoder = new draco.Decoder();
  const found = new Map();
  for (const node of gltf.nodes) {
    if (node.mesh === undefined || (only && !only.has(node.name))) continue;
    const place = new THREE.Matrix4().compose(new THREE.Vector3(...(node.translation ?? [0, 0, 0])),
      new THREE.Quaternion(...(node.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(node.scale ?? [1, 1, 1])));
    found.set(node.name, gltf.meshes[node.mesh].primitives.map(primitive => {
      const packed = primitive.extensions.KHR_draco_mesh_compression, view = gltf.bufferViews[packed.bufferView];
      const bytes = data.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength), shape = new draco.Mesh();
      const status = decoder.DecodeArrayToMesh(new Int8Array(bytes.buffer, bytes.byteOffset, bytes.length), bytes.length, shape);
      if (!status.ok()) throw new Error(`${name} ${node.name}: ${status.error_msg()}`);
      const geometry = new THREE.BufferGeometry(), count = shape.num_points() * 3;
      for (const [key, attribute] of [["position", packed.attributes.POSITION], ["normal", packed.attributes.NORMAL]]) {
        const values = new draco.DracoFloat32Array();
        decoder.GetAttributeFloatForAllPoints(shape, decoder.GetAttributeByUniqueId(shape, attribute), values);
        geometry.setAttribute(key, new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => values.GetValue(i)), 3));
        draco.destroy(values);
      }
      const corners = shape.num_faces() * 3, heap = draco._malloc(corners * 4);
      decoder.GetTrianglesUInt32Array(shape, corners * 4, heap);
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(draco.HEAPU32.buffer, heap, corners).slice(), 1));
      draco._free(heap);
      draco.destroy(shape);
      const mesh = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ name: gltf.materials[primitive.material].name }));
      mesh.userData.structureId = node.name;
      place.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.updateMatrixWorld(true);
      return mesh;
    }));
  }
  draco.destroy(decoder);
  return found;
}
