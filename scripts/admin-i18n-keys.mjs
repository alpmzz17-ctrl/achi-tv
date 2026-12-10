// Lists every admin translation key: string literals passed to at("…") or msg("…")
// in the admin UI and in the server modules whose texts the admin shows.
// Used by tests/unit/admin-i18n.test.ts and handy when adding a language:
//   node scripts/admin-i18n-keys.mjs            → JSON array of keys
//   node scripts/admin-i18n-keys.mjs --missing  → keys missing per locale
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export const ADMIN_I18N_ROOTS = ["src/app/admin", "src/components/admin", "src/server/providers/data", "src/server/services/admin", "src/server/auth/rbac.ts"];

function walk(path, out) {
  const st = statSync(path);
  if (st.isFile()) {
    if (/\.(tsx?|mts)$/.test(path)) out.push(path);
    return out;
  }
  for (const name of readdirSync(path)) walk(join(path, name), out);
  return out;
}

const CALL = /\b(?:at|msg)\(\s*"((?:[^"\\]|\\.)*)"/g;

export function collectAdminKeys(root = process.cwd()) {
  const keys = new Map();
  for (const r of ADMIN_I18N_ROOTS) {
    for (const file of walk(join(root, r), [])) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(CALL)) {
        const key = JSON.parse(`"${m[1]}"`);
        if (!keys.has(key)) keys.set(key, relative(root, file).replaceAll("\\", "/"));
      }
    }
  }
  return keys;
}

export const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

if (/admin-i18n-keys\.mjs$/.test(process.argv[1] ?? "")) {
  const keys = collectAdminKeys();
  if (process.argv.includes("--missing")) {
    const { createJiti } = await import("jiti").catch(() => ({ createJiti: null }));
    if (!createJiti) throw new Error("--missing needs jiti; run the unit test instead");
    const jiti = createJiti(import.meta.url, { alias: { "@": join(process.cwd(), "src") } });
    for (const l of ["uz", "tr", "ru"]) {
      const dict = (await jiti.import(join(process.cwd(), `src/lib/i18n/admin/${l}.ts`))).default;
      const missing = [...keys.keys()].filter((k) => !(k in dict));
      console.log(l, missing.length, JSON.stringify(missing, null, 1));
    }
  } else {
    console.log(JSON.stringify([...keys.keys()], null, 1));
  }
}
