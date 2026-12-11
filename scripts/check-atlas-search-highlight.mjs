import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { createAppLoader } from "./lib/load-app-module.mjs";

const manifest = JSON.parse(readFileSync(new URL("../public/anatomy/3d/manifest.json", import.meta.url)));
const { structures } = manifest;
const load = createAppLoader({ globals: { URLSearchParams } });
const atlas = load("src/lib/clinical/atlas-3d.ts");
const names = load("src/lib/clinical/atlas-names.ts");
const ids = rows => Array.from(rows, row => row.id).sort();
const internal = structures.filter(row => row.english === "Internal abdominal oblique muscle");

function nodes(node) {
  if (Array.isArray(node)) return node.flatMap(nodes);
  return node?.props ? [node, ...nodes(node.props.children)] : [];
}

async function hipExplorer() {
  // Exercise the explorer's event handlers without needing a WebGL context.
  const slots = [], effects = [];
  let cursor = 0;
  const react = {
    useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof initial === "function" ? initial() : initial;
      return [slots[i], next => { slots[i] = typeof next === "function" ? next(slots[i]) : next; }];
    },
    useRef(initial) { return slots[cursor++] ??= { current: initial }; },
    useEffect(effect, deps) {
      const i = cursor++;
      const previous = slots[i];
      if (!previous || deps.some((dep, j) => !Object.is(dep, previous.deps[j]))) {
        effects.push(() => { previous?.cleanup?.(); slots[i] = { deps, cleanup: effect() }; });
      }
    },
    useMemo: compute => compute(),
  };
  const jsx = (type, props) => ({ type, props });
  const exports = {};
  const location = new URL("http://localhost/atlas?area=hip");
  const file = "src/components/atlas3d/Atlas3DExplorer.tsx";
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const modules = {
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "next/dynamic": { default: () => "Atlas3DCanvas" },
    "@/lib/chat/study-context": { publishStudyContext() {} },
    "@/components/ThemeProvider": { useTheme: () => ({ resolved: "light" }) },
    "@/lib/clinical/atlas-catalog": { resolveAtlasManifest: data => data },
    "@/lib/clinical/atlas-3d": atlas,
    "@/lib/clinical/atlas-names": names,
    "@/lib/clinical/muscle-hypertrophy-atlas": load("src/lib/clinical/muscle-hypertrophy-atlas.ts"),
    "@/lib/clinical/training-atlas": load("src/lib/clinical/training-atlas.ts"),
    "./region-learning": load("src/components/atlas3d/region-learning.ts"),
    "./hip-material-policy": load("src/components/atlas3d/hip-material-policy.ts"),
    "./HipMaterialStudyControls": { default: "HipMaterialStudyControls" },
  };
  vm.runInNewContext(outputText, {
    exports, AbortController, setTimeout, clearTimeout,
    fetch: async () => ({ ok: true, json: async () => manifest }),
    document: { addEventListener() {}, removeEventListener() {} },
    window: { location, history: { replaceState: (_state, _title, href) => {
      location.href = new URL(href, location).href;
    } } },
    require: id => modules[id] ?? new Proxy({}, { get: (_target, name) => name }),
  }, { filename: file });
  function render() {
    cursor = 0;
    const tree = exports.default({ initialArea: "hip" });
    for (const run of effects.splice(0)) run();
    return nodes(tree);
  }
  render();
  await new Promise(resolve => setImmediate(resolve));
  return { location, render };
}

test("selecting on the model keeps the hip material sample open", async () => {
  const { location, render } = await hipExplorer();
  render().find(node => node.type === "HipMaterialStudyControls").props.onSample("muscle");
  const canvas = () => render().find(node => node.type === "Atlas3DCanvas").props;
  const sample = canvas();
  assert.equal(sample.materialStudy, true);
  sample.onSelect(sample.selectedId);
  const selected = canvas();
  assert.equal(location.searchParams.get("area"), "hip");
  assert.equal(selected.selectedId, sample.selectedId);
  assert.equal(selected.materialStudy, true);
  assert.equal(selected.searchTargetIds.size, 0);
});

test("choosing a search suggestion opens the full body and highlights only that structure", async () => {
  const { location, render } = await hipExplorer();
  render().find(node => node.props.id === "atlas-structure-search")
    .props.onChange({ target: { value: "Oblique" } });
  const suggestion = render().find(node => node.props["aria-label"] === "Gợi ý tìm kiếm cấu trúc");
  const result = nodes(suggestion).find(node => node.type === "button" && node.props["aria-pressed"] === false);
  result.props.onClick();
  const canvas = render().find(node => node.type === "Atlas3DCanvas").props;
  assert.equal(location.searchParams.get("area"), "full");
  assert.deepEqual([...canvas.searchTargetIds], [canvas.selectedId]);
  assert.ok(structures.some(row => row.id === canvas.selectedId && /oblique/i.test(row.english)));
});

test("Internal Oblique resolves to both source sides and excludes External Oblique", () => {
  assert.equal(typeof atlas.resolveAtlasSearch, "function");
  const result = atlas.resolveAtlasSearch(structures, "Internal Oblique", "full");
  assert.equal(result.kind, "match");
  assert.deepEqual(ids(result.targets), ids(internal));
  assert.equal(result.targets.length, 2);
  assert.equal(result.area, "full");
});

test("Vietnamese, unaccented Vietnamese and Latin identify the same catalog structures", () => {
  for (const query of ["Cơ chéo bụng trong", "co cheo bung trong", "Musculus obliquus internus abdominis", "  INTERNAL   OBLIQUE  "]) {
    const result = atlas.resolveAtlasSearch(structures, query, "full");
    assert.equal(result.kind, "match", query);
    assert.deepEqual(ids(result.targets), ids(internal), query);
  }
});

test("side-qualified searches highlight only the requested side", () => {
  for (const [query, side] of [["Internal Oblique right", "right"], ["Cơ chéo bụng trong trái", "left"]]) {
    const result = atlas.resolveAtlasSearch(structures, query, "full");
    assert.equal(result.kind, "match");
    assert.deepEqual(ids(result.targets), ids(internal.filter(row => row.side === side)));
  }
});

test("search opens the whole-body bundle even from a regional view", () => {
  const result = atlas.resolveAtlasSearch(structures, "Internal Oblique", "upper");
  assert.equal(result.kind, "match");
  assert.equal(result.area, "full");
  assert.equal(manifest.bundles[result.area].structures, structures.length);
});

test("source-named heads of one muscle can be highlighted together", () => {
  const result = atlas.resolveAtlasSearch(structures, "Pectoralis major", "full");
  assert.equal(result.kind, "match");
  assert.equal(result.targets.length, 6);
  assert.ok(result.targets.every(row => /of pectoralis major muscle$/.test(row.english)));
});

test("ambiguous names require a choice rather than selecting an unrelated muscle", () => {
  for (const query of ["Oblique", "biceps", "internal"]) {
    const result = atlas.resolveAtlasSearch(structures, query, "full");
    assert.equal(result.kind, "ambiguous", query);
    assert.ok(result.results.length > 2);
    assert.equal(result.targets.length, 0);
  }
});

test("every displayed muscle name takes priority over incidental substring matches", () => {
  for (const structure of structures.filter(row => row.layer === "muscle")) {
    for (const query of [names.atlasShortEnglishName(structure), names.atlasVietnameseName(structure)].filter(Boolean)) {
      const result = atlas.resolveAtlasSearch(structures, query, "full");
      assert.equal(result.kind, "match", query);
      assert.ok(result.targets.some(target => target.id === structure.id), query);
      const family = names.atlasShortEnglishName(structure).split(" · ")[0];
      assert.ok(result.targets.every(target => names.atlasShortEnglishName(target).split(" · ")[0] === family), query);
      if (structure.side) {
        const sideQuery = `${query} ${structure.side === "left" ? "trái" : "phải"}`;
        const sided = atlas.resolveAtlasSearch(structures, sideQuery, "full");
        assert.equal(sided.kind, "match", sideQuery);
        assert.ok(sided.targets.some(target => target.id === structure.id), sideQuery);
        assert.ok(sided.targets.every(target => target.side === structure.side && names.atlasShortEnglishName(target).split(" · ")[0] === family), sideQuery);
      }
    }
  }
});

test("exact-name priority also honors Vietnamese side qualifiers", () => {
  for (const query of ["Brachialis trái", "trái Brachialis", "trai Brachialis", "Cơ cánh tay phải", "Cơ bán gân phải"]) {
    const result = atlas.resolveAtlasSearch(structures, query, "full");
    assert.equal(result.kind, "match", query);
    assert.equal(result.targets.length, 1, query);
    assert.equal(result.targets[0].side, /trái|trai/.test(query) ? "left" : "right", query);
  }
});

test("missing and blank queries do not retain search targets or invent catalog entries", () => {
  const before = JSON.stringify(structures);
  const missing = atlas.resolveAtlasSearch(structures, "NoSuchMuscle98765", "trunk");
  assert.equal(missing.kind, "missing");
  assert.equal(missing.results.length, 0);
  assert.equal(missing.targets.length, 0);
  const idle = atlas.resolveAtlasSearch(structures, "  ", "trunk");
  assert.equal(idle.kind, "idle");
  assert.equal(idle.targets.length, 0);
  assert.ok(idle.results.every(row => row.areas.includes("trunk")));
  assert.equal(JSON.stringify(structures), before);
});

test("search highlights the target over an opaque whole body without fading other anatomy", () => {
  assert.equal(typeof atlas.atlasSearchAppearance, "function");
  const targetIds = new Set(internal.map(row => row.id));
  for (const target of internal) {
    const result = atlas.atlasSearchAppearance(target, null, targetIds, 0);
    assert.equal(result.highlighted, true);
    assert.equal(result.opacity, 1, "even when the muscle slider had hidden the target");
    assert.equal(result.overlay, true, "deep targets must remain visible over opaque covering tissues");
  }
  for (const layer of ["muscle", "bone", "joint"]) {
    const result = atlas.atlasSearchAppearance({ id: "context", layer }, "context", targetIds, 1);
    assert.equal(result.highlighted, false, "old selection must not stay highlighted");
    assert.equal(result.opacity, 1, "the rest of the body stays opaque");
    assert.equal(result.overlay, false);
  }
  assert.equal(atlas.atlasSearchAppearance(internal[0], null, new Set(), 0.4).opacity, 0.4);
  assert.equal(atlas.atlasSearchAppearance({ id: "bone", layer: "bone" }, null, new Set(), 0.4).opacity, 1);
  assert.equal(atlas.atlasSearchAppearance(internal[0], null, new Set(), 1).overlay, false);
});

