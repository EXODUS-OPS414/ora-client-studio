// Resolves the app's "@/..." import alias for `node --test`, mirroring jsconfig.json.
import { register } from "node:module";
import { pathToFileURL } from "node:url";

register(
  "data:text/javascript," +
    encodeURIComponent(`
      import { existsSync } from "node:fs";
      import { fileURLToPath } from "node:url";
      const SRC = ${JSON.stringify(pathToFileURL(process.cwd() + "/src/").href)};
      export async function resolve(specifier, context, next) {
        if (specifier.startsWith("@/")) {
          const base = new URL(specifier.slice(2), SRC);
          for (const ext of ["", ".js", ".jsx", "/index.js"]) {
            const candidate = new URL(base.href + ext);
            if (existsSync(fileURLToPath(candidate)) && !fileURLToPath(candidate).endsWith("/")) return next(candidate.href, context);
          }
        }
        if (specifier.startsWith(".") && !/\\.[cm]?jsx?$/.test(specifier) && context.parentURL?.startsWith(SRC)) {
          const candidate = new URL(specifier + ".js", context.parentURL);
          if (existsSync(fileURLToPath(candidate))) return next(candidate.href, context);
        }
        return next(specifier, context);
      }
    `),
  import.meta.url,
);
