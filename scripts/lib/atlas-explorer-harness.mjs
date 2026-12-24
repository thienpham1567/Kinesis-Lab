// Runs the Atlas explorer's and the recall hook's event handlers without React DOM or a WebGL context.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as corrections from "../../src/lib/clinical/atlas-catalog-corrections.mjs";
import * as anatomyEvidence from "../../src/lib/clinical/anatomy-evidence.mjs";
import { createAppLoader } from "./load-app-module.mjs";

/** The loader compiles TypeScript only; native modules are handed over as they are. */
export const NATIVE = { "./atlas-catalog-corrections.mjs": corrections, "./anatomy-evidence.mjs": anatomyEvidence };
const manifest = JSON.parse(readFileSync(new URL("../../public/anatomy/3d/manifest.json", import.meta.url)));

export function nodes(node) {
  if (Array.isArray(node)) return node.flatMap(nodes);
  return node?.props ? [node, ...nodes(node.props.children)] : [];
}

function fakeReact() {
  const slots = [], effects = [];
  let cursor = 0;
  return {
    react: {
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
      useEffectEvent: handler => handler,
      useMemo: compute => compute(),
      useSyncExternalStore: (_subscribe, get) => get(),
    },
    run(body) {
      cursor = 0;
      const result = body();
      for (const effect of effects.splice(0)) effect();
      return result;
    },
  };
}

/** storage: what localStorage starts with, or "blocked"; full: it can be read but takes nothing more. clock.now can be moved; clock.reset(ms) sets the device's time without time passing. comeBack(): the tab is shown again. */
function browser({ storage = {}, full = false, fetchRecall = async () => { throw new Error("offline"); } } = {}) {
  let resets = 0;
  const clock = { now: Date.now(), reset(ms) { clock.now += ms; resets += ms; } };
  const shown = new Set();
  const document = {
    visibilityState: "visible",
    addEventListener: (type, listener) => { if (type === "visibilitychange") shown.add(listener); },
    removeEventListener: (_type, listener) => { shown.delete(listener); },
  };
  class Clock extends Date {
    constructor(...args) { if (args.length) super(...args); else super(clock.now); }
    static now() { return clock.now; }
  }
  const blocked = () => { throw new Error("blocked"); };
  const localStorage = storage === "blocked" ? { getItem: blocked, setItem: blocked, removeItem: blocked } : {
    getItem: key => storage[key] ?? null,
    setItem: (key, value) => { if (full) throw new Error("full"); storage[key] = String(value); },
    removeItem: key => { delete storage[key]; },
  };
  return { clock, storage, comeBack: () => shown.forEach(listener => listener()), globals: { URLSearchParams, Date: Clock, localStorage, fetch: fetchRecall,
    document, performance: { now: () => clock.now - resets },
    window: { addEventListener() {}, removeEventListener() {} } } };
}

/** The recall hook on its own: `hook()` is one render. */
export function recallHook({ structures = manifest.structures, area = "full", ...options } = {}) {
  const env = browser(options);
  const { react, run } = fakeReact();
  const load = createAppLoader({ mocks: { ...NATIVE, react }, globals: env.globals });
  const { useAtlasRecall } = load("src/components/atlas3d/useAtlasRecall.ts");
  const shown = [];
  const hook = () => run(() => useAtlasRecall({ structures, area, onShow: (...args) => shown.push(args) }));
  return { ...env, hook, shown };
}

export async function atlasExplorer({ area = "hip", structure = null, ...options } = {}) {
  const env = browser(options);
  const { react, run } = fakeReact();
  const load = createAppLoader({ mocks: { ...NATIVE, react }, globals: env.globals });
  const jsx = (type, props) => ({ type, props });
  const exports = {};
  const location = new URL(`http://localhost/atlas?area=${area}`);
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
    "@/lib/clinical/atlas-3d": load("src/lib/clinical/atlas-3d.ts"),
    "@/lib/clinical/atlas-names": load("src/lib/clinical/atlas-names.ts"),
    "@/lib/clinical/atlas-recall": load("src/lib/clinical/atlas-recall.ts"),
    "@/lib/clinical/muscle-hypertrophy-atlas": load("src/lib/clinical/muscle-hypertrophy-atlas.ts"),
    "@/lib/clinical/training-atlas": load("src/lib/clinical/training-atlas.ts"),
    "./region-learning": load("src/components/atlas3d/region-learning.ts"),
    "./hip-material-policy": load("src/components/atlas3d/hip-material-policy.ts"),
    "./useAtlasRecall": load("src/components/atlas3d/useAtlasRecall.ts"),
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
  const render = () => nodes(run(() => exports.default({ initialArea: area, initialStructure: structure })));
  render();
  await new Promise(resolve => setImmediate(resolve));
  return { ...env, location, render };
}
