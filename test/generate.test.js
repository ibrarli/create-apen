import { test } from "node:test";
import assert from "node:assert/strict";
import { buildProject, parseArgs } from "../src/index.js";
import { DATABASES, BACKEND_ARCHITECTURES, AI_TOOLS } from "../src/catalog.js";
import { collectConfig } from "../src/questions.js";

const EXTRAS = ["docker", "prettier", "ci", "env"];
const AI = AI_TOOLS.map((t) => t.value);

function config({ frontend = null, backend = null, extras = EXTRAS, ai = AI }) {
  return { name: "demo-app", packageName: "demo-app", dir: "/tmp/demo-app", frontend, backend, extras, ai, pm: "npm" };
}

const AI_EXTRAS = [...EXTRAS, "ai"];

function check(ctx, label) {
  for (const [file, content] of ctx.project.files) {
    const where = `${label} → ${file}`;
    assert.ok(!/(?<!\| )undefined/.test(content), `"undefined" leaked into ${where}`);
    assert.ok(!content.includes("__STYLES__"), `style placeholder leaked into ${where}`);
    assert.ok(!/\[object Object\]/.test(content), `object leaked into ${where}`);
    if (file.endsWith(".json")) assert.doesNotThrow(() => JSON.parse(content), `invalid JSON in ${where}`);
    if (file.endsWith(".py") && content.trim()) assert.match(content, /^\S/, `indented first line in ${where}`);
    if (/\.(ts|tsx|js|jsx|cs)$/.test(file)) assert.match(content, /^\S/, `indented first line in ${where}`);
  }
}

const frontends = [];
for (const framework of ["react", "next", "vue"])
  for (const language of ["ts", "js"])
    for (const styling of ["tailwind", "modules", "css"])
      for (const structure of ["feature", "layer", "atomic"])
        for (const naming of ["pascal", "kebab"]) {
          const state = framework === "vue" ? ["pinia"] : ["query", "zustand", "redux"];
          frontends.push({ framework, language, styling, structure, naming, state, router: true });
        }

const backends = [];
for (const framework of ["express", "dotnet", "fastapi"])
  for (const { value: database } of DATABASES[framework])
    for (const { value: architecture } of BACKEND_ARCHITECTURES[framework])
      for (const language of framework === "express" ? ["ts", "js"] : [null]) backends.push({ framework, database, architecture, language });

test("every frontend combination generates cleanly", () => {
  for (const fe of frontends) check(buildProject(config({ frontend: fe })), JSON.stringify(fe));
});

test("every backend combination generates cleanly", () => {
  for (const be of backends) check(buildProject(config({ backend: be })), JSON.stringify(be));
});

test("full-stack projects get root scripts, compose and per-app READMEs", () => {
  const ctx = buildProject(config({ frontend: frontends[0], backend: backends[0] }));
  for (const f of ["package.json", "docker-compose.yml", "README.md", "frontend/README.md", "backend/README.md", ".github/workflows/ci.yml"])
    assert.ok(ctx.project.has(f), `missing ${f}`);
  assert.match(JSON.parse(ctx.project.files.get("package.json")).scripts.dev, /concurrently/);
});

test("minimal state options still produce a working React app", () => {
  const fe = { ...frontends[0], state: [], router: false };
  check(buildProject(config({ frontend: fe })), "react minimal");
});

const mobiles = [];
for (const language of ["ts", "js"])
  for (const structure of ["feature", "layer", "atomic"])
    for (const naming of ["pascal", "kebab"])
      for (const state of [["query"], ["zustand"], ["redux"], []])
        mobiles.push({ framework: "expo", language, styling: "native", structure, naming, state, router: true });

test("every mobile (Expo) combination generates cleanly", () => {
  for (const fe of mobiles) {
    const ctx = buildProject(config({ frontend: fe, extras: AI_EXTRAS }));
    check(ctx, JSON.stringify(fe));
    const pkg = JSON.parse(ctx.project.files.get("package.json"));
    assert.equal(pkg.main, "expo-router/entry");
    assert.ok(pkg.dependencies.expo && pkg.dependencies["react-native"], "expo dependencies");
    assert.ok(!ctx.project.has("Dockerfile"), "a mobile app is not containerised");
  }
});

test("AI chat and MCP config generate for every backend", () => {
  for (const be of backends) {
    const ctx = buildProject(config({ backend: be, extras: AI_EXTRAS }));
    const label = `ai ${JSON.stringify(be)}`;
    check(ctx, label);
    const chatFile = ctx.backendInfo.chatFile;
    assert.ok(chatFile && ctx.project.has(chatFile), `${label}: missing chat file ${chatFile}`);
    assert.match(ctx.project.files.get(chatFile), /server-side-fallback-2026-07-01/, `${label}: fallbacks`);
    for (const f of ["AGENTS.md", "CLAUDE.md", ".mcp.json"]) assert.ok(ctx.project.has(f), `${label}: missing ${f}`);
    assert.match(ctx.project.files.get("AGENTS.md"), /## Commands[\s\S]*## Rules[\s\S]*POST \/api\/chat/, `${label}: AGENTS.md sections`);
    assert.match(ctx.project.files.get("README.md"), /## AI chat \(Claude\)/, `${label}: README section`);
    const mcp = JSON.parse(ctx.project.files.get(".mcp.json")).mcpServers;
    assert.ok(mcp.context7, `${label}: context7`);
    if (be.database === "postgres") assert.ok(mcp.postgres, `${label}: postgres MCP`);
    if (be.database === "mongodb") assert.ok(mcp.mongodb, `${label}: mongodb MCP`);
    if (be.framework === "express") assert.ok(JSON.parse(ctx.project.files.get("package.json")).dependencies["@anthropic-ai/sdk"]);
    if (be.framework === "fastapi") assert.match(ctx.project.files.get("requirements.txt"), /^anthropic>=/m);
    if (be.framework === "dotnet") assert.ok([...ctx.project.files].some(([f, c]) => f.endsWith(".csproj") && c.includes('Include="Anthropic"')));
  }
});

test("AI chat adds a chat screen to every frontend", () => {
  const samples = [
    ...["react", "next", "vue"].flatMap((framework) =>
      ["ts", "js"].map((language) => ({ ...frontends.find((f) => f.framework === framework && f.language === language) }))
    ),
    mobiles[0],
    mobiles.find((f) => f.language === "js"),
  ];
  for (const fe of samples) {
    const ctx = buildProject(config({ frontend: fe, backend: backends[0], extras: AI_EXTRAS }));
    check(ctx, `ai ${fe.framework}/${fe.language}`);
    const { panel, hook } = ctx.frontendInfo.chatFiles;
    for (const f of [panel, hook]) assert.ok(ctx.project.has(`${ctx.feDir}/${f}`), `missing ${ctx.feDir}/${f}`);
  }
});

test("mobile full-stack projects live in mobile/ and only containerise the API", () => {
  const ctx = buildProject(config({ frontend: mobiles[0], backend: backends[0], extras: AI_EXTRAS }));
  for (const f of ["mobile/package.json", "mobile/app.json", "backend/package.json", "docker-compose.yml", "AGENTS.md", "mobile/AGENTS.md", "mobile/CLAUDE.md", ".cursor/rules/mobile.mdc"])
    assert.ok(ctx.project.has(f), `missing ${f}`);
  for (const [f, content] of ctx.project.files)
    if (/(^|\/)(AGENTS|CLAUDE)\.md$|^\.(claude|cursor|github)\//.test(f)) assert.doesNotMatch(content, /frontend\//, `${f} points at frontend/ in a mobile repo`);
  assert.ok(!ctx.project.has("frontend/package.json"));
  const root = JSON.parse(ctx.project.files.get("package.json"));
  assert.ok(root.scripts["dev:mobile"], "root dev:mobile script");
  assert.doesNotMatch(ctx.project.files.get("docker-compose.yml"), /^ {2}frontend:/m);
});

test("AI agent files share one AGENTS.md brief and load per side", () => {
  const ctx = buildProject(config({ frontend: frontends[0], backend: backends[0] }));
  for (const f of [
    "AGENTS.md",
    "frontend/AGENTS.md",
    "backend/AGENTS.md",
    "CLAUDE.md",
    "frontend/CLAUDE.md",
    ".claude/settings.json",
    ".claude/skills/add-feature/SKILL.md",
    ".claude/skills/grill-me/SKILL.md",
    ".claude/skills/verify/SKILL.md",
    ".claude/agents/code-reviewer.md",
    ".claude/agents/docs-keeper.md",
    ".cursor/rules/project.mdc",
    ".cursor/rules/backend.mdc",
    ".github/copilot-instructions.md",
    ".github/instructions/frontend.instructions.md",
    ".gemini/settings.json",
    ".geminiignore",
  ])
    assert.ok(ctx.project.has(f), `missing ${f}`);
  assert.match(ctx.project.files.get("CLAUDE.md"), /^@AGENTS\.md/);
  for (const f of [...ctx.project.files.keys()].filter((f) => f.endsWith("SKILL.md") || f.startsWith(".claude/agents/")))
    assert.match(ctx.project.files.get(f), /^---\nname: [a-z-]+\ndescription: .{40,}/, `bad frontmatter in ${f}`);
  const deny = JSON.parse(ctx.project.files.get(".claude/settings.json")).permissions.deny;
  assert.ok(deny.includes("Read(./**/node_modules/**)"));
  assert.match(ctx.project.files.get("README.md"), /## Working with AI agents/);
  // The root brief is read on every task, so it has to stay small.
  assert.ok(ctx.project.files.get("AGENTS.md").length < 3000, "root AGENTS.md is too long");
});

// Every "@/…" import must point at a generated file, with the exact same casing.
function checkImports(ctx, label) {
  for (const [file, content] of ctx.project.files) {
    if (!/\.(ts|tsx|js|jsx)$/.test(file)) continue;
    for (const [, spec] of content.matchAll(/from "@\/([^"]+)"/g)) {
      const found = ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.js"].some((ext) => ctx.project.has(`src/${spec}${ext}`));
      assert.ok(found, `${label} → ${file} imports missing @/${spec}`);
    }
  }
}

test("Apen UI and Apen Icons generate for every React and Next.js combination", () => {
  for (const fe of frontends.filter((f) => f.framework !== "vue"))
    for (const picked of [["apen-ui"], ["apen-icons"], ["apen-ui", "apen-icons"]]) {
      const ctx = buildProject(config({ frontend: fe, extras: [...AI_EXTRAS, ...picked] }));
      const label = `${picked} ${JSON.stringify(fe)}`;
      const files = ctx.project.files;
      check(ctx, label);
      checkImports(ctx, label);
      const ui = picked.includes("apen-ui") && fe.styling === "tailwind";
      const icons = picked.includes("apen-icons");
      const deps = JSON.parse(files.get("package.json")).dependencies;
      assert.equal("radix-ui" in deps, ui, `${label}: radix-ui`);
      assert.equal("apen-icons" in deps, icons, `${label}: apen-icons`);
      assert.ok(Object.values(deps).every(Boolean), `${label}: dependency without a version`);
      const source = [...files].filter(([f]) => f.startsWith("src/")).map(([, c]) => c).join("\n");
      assert.equal(source.includes('from "apen-icons"'), icons, `${label}: icon imports`);
      assert.equal(ctx.project.has("apen.json"), ui, `${label}: apen.json`);
      if (ui) {
        const { aliases, css } = JSON.parse(files.get("apen.json"));
        const ext = fe.language === "ts" ? "tsx" : "jsx";
        assert.ok(ctx.project.has(`${aliases.ui.replace("@/", "src/")}/button.${ext}`), `${label}: button.${ext}`);
        assert.ok(![...files.keys()].some((f) => /\/Button\.\w+$/.test(f)), `${label}: second Button file`);
        assert.match(files.get(css), /^@import "tailwindcss";\n@import "tw-animate-css";[\s\S]*Apen UI theme/, `${label}: theme`);
        assert.match(files.get("AGENTS.md"), /npx apen-ui@latest add/, `${label}: AGENTS.md`);
      }
    }
});

test("extras the frontend can't use are dropped", async () => {
  const pick = async (args) => (await collectConfig(parseArgs([...args, "--yes", "--extras", "env,apen-ui,apen-icons"]))).extras;
  assert.deepEqual(await pick(["a", "--type", "frontend", "--frontend", "next"]), ["env", "apen-ui", "apen-icons"]);
  assert.deepEqual(await pick(["a", "--type", "frontend", "--frontend", "vue"]), ["env"]);
  assert.deepEqual(await pick(["a", "--type", "mobile"]), ["env"]);
  assert.deepEqual(await pick(["a", "--type", "backend"]), ["env"]);
  const defaults = await collectConfig(parseArgs(["a", "--preset", "mern", "--yes"]));
  assert.ok(!defaults.extras.some((e) => e.startsWith("apen-")), "Apen UI and Apen Icons are opt-in");
});

test("no AI tools means no AI files", () => {
  const ctx = buildProject(config({ backend: backends[0], ai: [] }));
  assert.ok(!ctx.project.has("AGENTS.md"));
  assert.ok(![...ctx.project.files.keys()].some((f) => f.startsWith(".claude/")));
});

test("parseArgs reads flags", () => {
  const flags = parseArgs(["shop", "--preset", "mern", "-y", "--no-install", "--extras", "docker,ci"]);
  assert.equal(flags.name, "shop");
  assert.equal(flags.preset, "mern");
  assert.equal(flags.yes, true);
  assert.equal(flags.install, false);
  assert.deepEqual(flags.extras, ["docker", "ci"]);
  assert.throws(() => parseArgs(["--preset", "nope"]));
  assert.deepEqual(parseArgs(["--ai", "claude,skills"]).ai, ["claude", "skills"]);
  assert.deepEqual(parseArgs(["--ai", "none"]).ai, []);
  assert.throws(() => parseArgs(["--ai", "clippy"]));
  assert.equal(parseArgs(["app", "--type", "mobile"]).type, "mobile");
  assert.deepEqual(parseArgs(["--extras", "ai, docker"]).extras, ["ai", "docker"]);
  assert.throws(() => parseArgs(["--extras", "docker,nope"]));
});
