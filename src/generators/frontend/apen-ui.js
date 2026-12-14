// Apen UI: copies components from the registry bundled in the apen-ui package. Same result as
// `npx apen-ui init` + `npx apen-ui add …`, but offline, and in whatever folder the chosen structure uses.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const registryItem = (name) => require(`apen-ui/registry/${name}.json`);

/** The items plus everything they depend on, dependencies first. */
function resolve(names, seen = new Map()) {
  for (const name of names) {
    if (seen.has(name)) continue;
    const item = registryItem(name);
    resolve(item.registryDependencies, seen);
    seen.set(name, item);
  }
  return [...seen.values()];
}

/**
 * Writes cn(), the components and apen.json (so `npx apen-ui add` keeps working in the project).
 * Component files stay kebab-case in every naming convention: that is how the apen-ui CLI finds them.
 * Returns the theme CSS and the npm packages the copied code imports.
 */
export function writeApenUi({ project, prefix, fe }, L, { components, css }) {
  const next = fe.framework === "next";
  const uiDir = L.dir("button");
  const theme = registryItem("theme");
  const dependencies = new Set(theme.dependencies);

  for (const item of resolve(components)) {
    item.dependencies.forEach((dep) => dependencies.add(dep));
    for (const file of item.files) {
      const target = file.type === "registry:lib" ? L.path("utils") : `src/${uiDir}/${file.path.split("/").pop()}`;
      let code = file.content.replaceAll("@/components/ui/", `@/${uiDir}/`).replaceAll("@/lib/utils", L.import("utils"));
      if (!next) code = code.replace(/^["']use client["'];?\s*\n/, "");
      project.code(prefix + target, code, fe.language);
    }
  }

  project.add(prefix + "apen.json", {
    $schema: "https://cdn.jsdelivr.net/npm/apen-ui@latest/schema.json",
    tsx: fe.language === "ts",
    rsc: next,
    css,
    aliases: { components: `@/${uiDir.replace(/\/[^/]+$/, "")}`, ui: `@/${uiDir}`, utils: L.import("utils") },
  });

  return { theme: theme.files[0].content, dependencies: [...dependencies].sort() };
}
