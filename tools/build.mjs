// Bundles everything into a single classic script (game.js) so the game works both on
// GitHub Pages and by double-clicking index.html. `node tools/build.mjs --serve` rebuilds on change.
import * as esbuild from "esbuild";
import { readdirSync, readFileSync, mkdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { patchFengari } from "./fengari-patches.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const romDir = join(root, "src/rom");

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
}

const romPlugin = {
  name: "rom",
  setup(build) {
    build.onResolve({ filter: /^virtual:rom$/ }, () => ({ path: "rom", namespace: "rom" }));
    build.onLoad({ filter: /.*/, namespace: "rom" }, () => {
      const files = walk(romDir);
      const out = Object.fromEntries(files.map(f => [relative(romDir, f).replaceAll("\\", "/"), readFileSync(f, "latin1")]));
      return { contents: JSON.stringify(out), loader: "json", watchFiles: files };
    });
  },
};

const fengariPlugin = {
  name: "fengari",
  setup(build) {
    build.onLoad({ filter: /[\\/]fengari[\\/]src[\\/][^\\/]+\.js$/ }, args => ({
      contents: patchFengari(args.path.split(/[\\/]/).pop(), readFileSync(args.path, "utf8")),
      loader: "js",
    }));
  },
};

const common = { bundle: true, target: "es2021", logLevel: "warning", absWorkingDir: root, legalComments: "eof" };

// The computer runs in a Web Worker. Its code is embedded as a string, because
// browsers refuse to load worker scripts from file:// URLs.
const workerPlugin = {
  name: "worker",
  setup(build) {
    build.onResolve({ filter: /^virtual:worker$/ }, () => ({ path: "worker", namespace: "worker" }));
    build.onLoad({ filter: /.*/, namespace: "worker" }, async () => {
      const r = await esbuild.build({
        ...common, entryPoints: ["src/computer/worker.js"], write: false, minify: true, format: "iife",
        plugins: [romPlugin, fengariPlugin], metafile: true,
      });
      return { contents: r.outputFiles[0].text, loader: "text", watchFiles: [...Object.keys(r.metafile.inputs).filter(f => !f.includes(":")).map(f => join(root, f)), ...walk(romDir)] };
    });
  },
};

const game = {
  ...common, entryPoints: ["src/main.js"], outfile: "game.js", minify: true, format: "iife", plugins: [workerPlugin],
};

if (process.argv.includes("--serve")) {
  const ctx = await esbuild.context(game);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: root, port: 8000 });
  console.log(`http://localhost:${port}/`);
} else {
  await esbuild.build(game);
  // Node-importable copy of the machine, for the tests.
  mkdirSync(join(root, "test/.out"), { recursive: true });
  await esbuild.build({ ...common, entryPoints: ["src/computer/machine.js"], outfile: "test/.out/machine.mjs", format: "esm", plugins: [romPlugin, fengariPlugin] });
}
