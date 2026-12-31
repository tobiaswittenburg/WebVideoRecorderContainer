// Lets node:test import the React components by compiling .jsx on the fly.
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";

registerHooks({
  load(url, context, nextLoad) {
    if (!url.endsWith(".jsx")) return nextLoad(url, context);
    const { code } = transformSync(readFileSync(fileURLToPath(url), "utf8"), { loader: "jsx", jsx: "automatic", format: "esm" });
    return { format: "module", source: code, shortCircuit: true };
  }
});
