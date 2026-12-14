// AI coding-agent files. One compact AGENTS.md brief is the source of truth; tool-specific files
// only point to it, skills and subagents load on demand, and ignore rules keep agents out of
// dependencies and build output — all to spend as few tokens as possible on orientation.
import { FRONTENDS, BACKENDS, BACKEND_ARCHITECTURES, STYLING, label } from "../../catalog.js";
import { runScript } from "../../utils/exec.js";
import { DB_LABEL, featureSteps, frontendConventions, backendConventions } from "./readme.js";

/** Display name of a side: the client folder is "frontend/" for web apps and "mobile/" for Expo. */
const sideTitle = (ctx, side) => (side === "backend" ? "Backend" : ctx.mobile ? "Mobile app" : "Frontend");

const LOCKFILES = { npm: "package-lock.json", pnpm: "pnpm-lock.yaml", yarn: "yarn.lock", bun: "bun.lock" };

export function generateAi(ctx) {
  const { project, config } = ctx;
  const ai = config.ai ?? [];
  if (!ai.length) return null;
  const has = (tool) => ai.includes(tool);
  const files = [];
  const add = (rel, content, purpose) => {
    project.add(rel, content);
    if (purpose) files.push([rel, purpose]);
  };
  const sides = sidesOf(ctx);

  add("AGENTS.md", rootBrief(ctx, has), "The project brief every agent reads first: stack, commands, rules, what not to read.");
  if (ctx.fullstack) {
    for (const side of sides) add(`${side}/AGENTS.md`, sideBrief(ctx, side), `${sideTitle(ctx, side)} details, read only when working in \`${side}/\`.`);
  }

  if (has("claude")) {
    add("CLAUDE.md", claudeMd(ctx, has), "Claude Code entry point — imports `AGENTS.md`, adds Claude-only tips.");
    if (ctx.fullstack) for (const side of sides) add(`${side}/CLAUDE.md`, "@AGENTS.md\n");
    add(".claude/settings.json", claudeSettings(ctx), "Lets Claude run the check commands without asking; blocks reads of dependencies, lockfiles, builds and `.env`.");
  }

  if (has("skills")) {
    add(".claude/skills/add-feature/SKILL.md", addFeatureSkill(ctx), "`/add-feature` — exact files to copy and create for a new resource.");
    add(".claude/skills/grill-me/SKILL.md", grillMeSkill(ctx), "`/grill-me` — the agent interviews you until the spec is unambiguous, before coding.");
    add(".claude/skills/verify/SKILL.md", verifySkill(ctx), "`/verify` — runs the right type-check/build and fixes failures.");
  }

  if (has("subagents")) {
    add(".claude/agents/code-reviewer.md", codeReviewer(ctx), "Subagent that reviews the diff against these conventions in its own context.");
    add(".claude/agents/docs-keeper.md", docsKeeper(ctx), "Cheap Haiku subagent that keeps `AGENTS.md` and README in sync with the code.");
  }

  if (has("mcp")) {
    add(
      ".mcp.json",
      { mcpServers: Object.fromEntries(mcpServers(ctx).map((m) => [m.name, m.config])) },
      `MCP servers Claude Code offers to enable: ${mcpServers(ctx).map((m) => `**${m.name}** (${m.why})`).join(", ")}.`
    );
  }

  if (has("cursor")) {
    add(".cursor/rules/project.mdc", cursorRule(ctx, null, has), "Always-on Cursor rule pointing to `AGENTS.md` and the playbooks.");
    if (ctx.fullstack) for (const side of sides) add(`.cursor/rules/${side}.mdc`, cursorRule(ctx, side, has));
    add(".cursorignore", ignoreFile(ctx), "Keeps Cursor's agent and index out of generated files.");
  }

  if (has("copilot")) {
    add(".github/copilot-instructions.md", copilotInstructions(ctx, has), "Copilot repository instructions.");
    if (ctx.fullstack) for (const side of sides) add(`.github/instructions/${side}.instructions.md`, copilotScoped(side));
  }

  if (has("gemini")) {
    add(".gemini/settings.json", { context: { fileName: ["AGENTS.md", "GEMINI.md"] } }, "Makes Gemini CLI load `AGENTS.md` as its context file.");
    add(".geminiignore", ignoreFile(ctx), "Keeps Gemini CLI out of generated files.");
  }

  return { files, tools: ai };
}

// ── Facts shared by every file ─────────────────────────────

/** Run and check commands for one side, relative to that side's folder. */
function commands(ctx, side) {
  const { pm } = ctx.config;
  const pre = ctx.fullstack ? `${side}/` : "";
  const scripts = JSON.parse(ctx.project.files.get(pre + "package.json") ?? "null")?.scripts ?? {};
  const npmCheck = scripts.typecheck ? runScript(pm, "typecheck") : scripts.build ? runScript(pm, "build") : null;
  if (side !== "backend") {
    return {
      run: ctx.mobile
        ? [
            ["Expo dev server", runScript(pm, "dev"), "scan the QR code with Expo Go, or press i / a / w"],
            ["Bundle iOS, Android and web", runScript(pm, "build")],
          ]
        : [
            ["Dev server", `${runScript(pm, "dev")}`, `http://localhost:${ctx.frontendPort}`],
            ["Production build", runScript(pm, "build")],
          ],
      check: npmCheck,
    };
  }
  const be = ctx.config.backend;
  const info = ctx.backendInfo;
  if (be.framework === "express") {
    const entry = info.entry.replace(/\.ts$/, be.language === "ts" ? ".ts" : ".js");
    return { run: [["Dev server", runScript(pm, "dev"), `http://localhost:${ctx.apiPort}/api`]], check: npmCheck ?? `node --check ${entry}` };
  }
  if (be.framework === "dotnet") {
    return { run: [["Dev server", `dotnet watch run --project ${info.apiDir}`, `http://localhost:${ctx.apiPort}/api`]], check: `dotnet build ${info.N}.sln` };
  }
  return {
    run: [["Dev server", `.venv/bin/python -m uvicorn app.main:app --reload --port ${ctx.apiPort}`, `http://localhost:${ctx.apiPort}/api`]],
    check: `.venv/bin/python -c "import app.main"`,
  };
}

/** A command as typed from the repo root. */
const fromRoot = (ctx, side, cmd) => (ctx.fullstack ? `cd ${side} && ${cmd}` : cmd);

function sidesOf(ctx) {
  return [ctx.config.frontend && ctx.feDir, ctx.config.backend && "backend"].filter(Boolean);
}

function checks(ctx) {
  return sidesOf(ctx).map((side) => [side, fromRoot(ctx, side, commands(ctx, side).check)]);
}

function heavyPaths(ctx) {
  const { frontend: fe, backend: be, pm } = ctx.config;
  const dirs = new Set();
  const files = new Set();
  if (fe || be?.framework === "express" || ctx.fullstack) {
    dirs.add("node_modules");
    files.add(LOCKFILES[pm] ?? LOCKFILES.npm);
  }
  if (fe?.framework === "next") dirs.add(".next").add("out");
  else if (ctx.mobile) dirs.add("dist").add(".expo");
  else if (fe) dirs.add("dist");
  if (be?.framework === "express") dirs.add("dist");
  if (be?.framework === "dotnet") dirs.add("bin").add("obj");
  if (be?.framework === "fastapi") dirs.add(".venv").add("__pycache__");
  return { dirs: [...dirs], files: [...files] };
}

function sideSummary(ctx, side) {
  const { frontend: fe, backend: be } = ctx.config;
  const lang = (l) => (l === "ts" ? "TypeScript" : "JavaScript");
  if (side !== "backend") return `${label(FRONTENDS, fe.framework)} · ${lang(fe.language)} · ${fe.styling === "native" ? "StyleSheet" : label(STYLING, fe.styling)}${ctx.apenUi ? " · Apen UI" : ""}${ctx.apenIcons ? " · Apen Icons" : ""}`;
  return [label(BACKENDS, be.framework), be.language && lang(be.language), label(BACKEND_ARCHITECTURES[be.framework], be.architecture), DB_LABEL[be.database]]
    .filter(Boolean)
    .join(" · ");
}

const table = (head, rows) => [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

// ── AGENTS.md ──────────────────────────────────────────────

function rootBrief(ctx, has) {
  const parts = [`# ${ctx.title} — agent guide`];
  const sides = sidesOf(ctx);

  if (ctx.fullstack) {
    const fd = ctx.feDir;
    parts.push(`Monorepo: \`${fd}/\` (${sideSummary(ctx, fd)}) and \`backend/\` (${sideSummary(ctx, "backend")}).

**Before changing a side, read its brief: \`${fd}/AGENTS.md\` or \`backend/AGENTS.md\`.** They map every folder, so you don't need to list or scan the tree.`);
    const pm = ctx.config.pm;
    parts.push(`## Commands (repo root)

${table(
  ["Task", "Command"],
  [
    ["Run both apps", `\`${runScript(pm, "dev")}\` → ${ctx.mobile ? "Expo dev server" : `frontend http://localhost:${ctx.frontendPort}`}, API http://localhost:${ctx.apiPort}/api`],
    ...sides.map((side) => [`Check ${side}`, `\`${fromRoot(ctx, side, commands(ctx, side).check)}\``]),
    ...(ctx.config.extras.includes("docker") && ctx.dockerInfo?.database ? [["Database only", "`docker compose up -d db`"]] : []),
  ]
)}`);
  } else {
    parts.push(`${sideSummary(ctx, sides[0])}. Everything below is all you need to orient — don't list or scan the tree.`);
    parts.push(sideBody(ctx, sides[0]));
  }

  parts.push(`## Done means

${checks(ctx)
  .map(([side, cmd]) => `- \`${cmd}\` passes${ctx.fullstack ? ` (if you touched \`${side}/\`)` : ""}`)
  .join("\n")}
- \`AGENTS.md\` and README updated if you changed folders, commands, env vars or the API`);

  const rules = [
    ctx.config.backend && 'API contract: success `{ "data": ... }`, failure `{ "error": { "message": "..." } }`, from one global error handler.',
    ctx.fullstack &&
      (ctx.mobile
        ? "The app builds API URLs from `env.apiUrl` (in development, the Expo host's LAN address). Don't hard-code `localhost`: a phone can't reach it."
        : "The frontend calls relative `/api/*` URLs; dev proxies them to the backend. Don't hard-code `localhost` or add CORS workarounds."),
    ctx.ai && ctx.config.backend && `Claude API keys stay on the server: clients only call \`POST /api/chat\`, and \`${ctx.fullstack ? "backend/" : ""}${ctx.backendInfo.chatFile}\` calls Claude.`,
    `New features copy the *users* example end to end${has("skills") ? " — playbook: `.claude/skills/add-feature/SKILL.md`" : ""}.`,
    "Match the surrounding code. Don't add dependencies, rename folders or reformat unrelated files unless asked.",
    ctx.config.extras.includes("env") ? "`.env` is git-ignored and holds secrets: never read or commit it. Add new variables to `.env.example`." : "Never commit secrets.",
  ].filter(Boolean);
  parts.push(`## Rules\n\n${rules.map((r) => `- ${r}`).join("\n")}`);

  const heavy = heavyPaths(ctx);
  parts.push(`## Don't read

${[...heavy.dirs.map((d) => `\`${d}/\``), ...heavy.files.map((f) => `\`${f}\``)].join(", ")} — generated, no information for you. ${ctx.fullstack ? "The `README.md` files repeat these guides for humans; open them" : "`README.md` repeats this guide for humans; open it"} only for setup details.`);

  if (has("skills")) {
    parts.push(`## Playbooks

Read the matching file before starting (Claude Code: run it as a slash command).

- \`.claude/skills/add-feature/SKILL.md\` — add a resource/feature
- \`.claude/skills/grill-me/SKILL.md\` — clarify a vague request before coding
- \`.claude/skills/verify/SKILL.md\` — check the work`);
  }
  return parts.join("\n\n") + "\n";
}

function sideBrief(ctx, side) {
  const title = sideTitle(ctx, side);
  return `# ${title} — agent guide

${sideSummary(ctx, side)}. Commands run from \`${side}/\`; repo-wide rules are in \`../AGENTS.md\`.

${sideBody(ctx, side)}
`;
}

/** Commands, folder map, request flow and conventions for one side. Paths are relative to that side. */
function sideBody(ctx, side) {
  const cmd = commands(ctx, side);
  const info = side === "backend" ? ctx.backendInfo : ctx.frontendInfo;
  const parts = [];
  parts.push(`## Commands

${table(
  ["Task", "Command"],
  [...cmd.run.map(([task, c, url]) => [task, `\`${c}\`${url ? ` → ${url}` : ""}`]), ["Check (run before finishing)", `\`${cmd.check}\``]]
)}`);
  parts.push(`## Where things go\n\n${table(["Path", "Purpose"], info.folders.map(([dir, text]) => [`\`${dir}\``, text]))}`);
  parts.push(`## Request flow (the *users* example)\n\n${flowLine(ctx, side)}`);
  const conventions = side === "backend" ? backendConventions(ctx) : frontendConventions(ctx);
  parts.push(conventions.replace(/^### .*/, "## Conventions"));
  return parts.join("\n\n");
}

function flowLine(ctx, side) {
  if (side !== "backend") {
    const f = ctx.frontendInfo.flowFiles;
    const hook = ctx.config.frontend.framework === "vue" ? "Composable" : "Hook";
    return `Component \`${f.component}\` → ${hook} \`${f.hook}\` → Service \`${f.service}\` → \`${f.client}\` (the only place that calls \`fetch\`) → \`/api/users\``;
  }
  return ctx.backendInfo.flowFiles.map(([name, file]) => `${name} \`${file}\``).join(" → ");
}

// ── Claude Code ────────────────────────────────────────────

function claudeMd(ctx, has) {
  const tips = [
    ctx.fullstack && `\`${ctx.feDir}/CLAUDE.md\` and \`backend/CLAUDE.md\` load automatically when you work in those folders — don't open their \`AGENTS.md\` yourself.`,
    has("skills") && "Skills: `/add-feature`, `/grill-me` (use it whenever a request leaves decisions open), `/verify` (before you say you're done).",
    has("subagents") && "Subagents: hand the finished diff to `code-reviewer`; after adding folders, commands, env vars or routes, ask `docs-keeper` to update the docs.",
    "Plan before editing more than three files, and keep the plan short.",
  ].filter(Boolean);
  return `@AGENTS.md

## Claude Code

${tips.map((t) => `- ${t}`).join("\n")}
`;
}

function claudeSettings(ctx) {
  const heavy = heavyPaths(ctx);
  const allow = [
    ...new Set(checks(ctx).map(([, cmd]) => `Bash(${cmd.replace(/^cd \w+ && /, "")})`)),
    "Bash(git status)",
    "Bash(git diff:*)",
    "Bash(git log:*)",
  ];
  const deny = [
    ...heavy.dirs.map((d) => `Read(./**/${d}/**)`),
    ...heavy.files.map((f) => `Read(./**/${f})`),
    "Read(./**/.env)",
    "Read(./**/.env.local)",
  ];
  return { $schema: "https://json.schemastore.org/claude-code-settings.json", permissions: { allow, deny } };
}

// ── Skills ─────────────────────────────────────────────────

function addFeatureSkill(ctx) {
  const rows = [];
  for (const side of sidesOf(ctx)) {
    const pre = ctx.fullstack ? `${side}/` : "";
    if (side !== "backend") {
      const f = ctx.frontendInfo.flowFiles;
      const hook = ctx.config.frontend.framework === "vue" ? "Composable" : "Hook";
      rows.push(["Component", pre + f.component], [hook, pre + f.hook], ["Service", pre + f.service]);
    } else {
      rows.push(...ctx.backendInfo.flowFiles.map(([name, file]) => [name, pre + file]));
    }
  }
  return `---
name: add-feature
description: Add a new end-to-end feature or resource (for example "products" or "orders") to ${ctx.title}, following the project's folder structure and naming. Use when asked to add a feature, entity, resource, CRUD, endpoint or a page backed by the API.
---

# Add a feature

The *users* feature is the template; every layer already exists for it. Copy its patterns — don't invent new ones.

## 1. Read only these files

${table(["Layer", "File"], rows.map(([k, v]) => [k, `\`${v}\``]))}

Open other files only if one of these imports something you need to understand.

## 2. Create the new feature (example: \`products\`)

${featureSteps(ctx).join("\n")}

Rename everything (types, functions, routes, files) using the same pattern as *users*.

## 3. Finish

${checks(ctx)
  .map(([, cmd]) => `- Run \`${cmd}\` and fix errors.`)
  .join("\n")}
- If you added a folder, route or env var, update \`AGENTS.md\` and the README (API table, folders).
- Summarise the files you created in one list.
`;
}

function grillMeSkill(ctx) {
  const { frontend: fe, backend: be } = ctx.config;
  const cover = [
    "**Goal** — who uses it, what problem it solves, what \"done\" looks like.",
    be && `**Data** — fields, types, required/optional, uniqueness, relations to existing entities (${DB_LABEL[be.database]}).`,
    be && "**API** — routes, request/response shapes inside `{ data }` / `{ error }`, status codes, validation rules, pagination.",
    fe && "**UI** — screens, where they sit in navigation, loading / empty / error states, forms and their validation.",
    "**Rules & edge cases** — permissions, duplicates, deletes, limits, what happens on failure.",
    "**Non-goals** — what is explicitly out of scope for now.",
  ].filter(Boolean);
  return `---
name: grill-me
description: Interview the user relentlessly about a plan, feature or design until every decision is pinned down, before any code is written. Use when the user says "grill me", asks to stress-test a plan, or gives a request that would need guesses to implement.
---

# Grill me

Reach a shared, unambiguous spec before touching code. A wrong guess costs a rewrite; a question costs one line.

## How

1. Read \`AGENTS.md\` first. Never ask what the repo already answers — look it up in code instead.
2. Ask **one question at a time**. Give your recommended answer with each, so the user can just reply "yes".
3. Go depth-first: settle a decision before the ones that depend on it.
4. Push back on vague answers ("fast" → how fast?) and on scope creep.
5. Stop when no open question would change the code. Write no code while grilling.

## Cover (skip what doesn't apply)

${cover.map((c) => `- ${c}`).join("\n")}

## Finish

Write a short spec: one line per decision, the files to create or change (follow \`.claude/skills/add-feature/SKILL.md\`), and open risks. Wait for a go-ahead before implementing.
`;
}

function verifySkill(ctx) {
  return `---
name: verify
description: Check that ${ctx.title} still type-checks and builds after a change, and fix what breaks. Use before saying a task is done, after editing code, or when asked to check, build or verify.
---

# Verify

Run only the checks for the parts you changed, from the repo root:

${table(
  ["Part", "Command"],
  checks(ctx).map(([side, cmd]) => [side, `\`${cmd}\``])
)}

- Keep output small: pipe through \`tail -n 40\`, and read only the error lines.
- Fix, then re-run until it passes. Don't silence errors with \`any\`, ignores or deleted code.
- Don't start dev servers to verify — they never exit. If behaviour needs checking, ask the user to start the app${ctx.config.backend ? `, then \`curl http://localhost:${ctx.apiPort}/api/health\`` : ""}.
- Report exactly what you ran and the result. Never claim a check passed without running it.
`;
}

// ── Subagents ──────────────────────────────────────────────

function codeReviewer(ctx) {
  const { frontend: fe, backend: be } = ctx.config;
  const layering = [
    fe && "components never call `fetch` (only the API client does)",
    be && "HTTP handlers stay thin; business rules live in services, data access in repositories",
  ].filter(Boolean);
  return `---
name: code-reviewer
description: Reviews uncommitted changes in ${ctx.title} for bugs and convention breaks. Use proactively after finishing a change, or when asked to review.
tools: Read, Grep, Glob, Bash
model: sonnet
---

Review the current changes. Start with \`git status\` and \`git diff HEAD\`; read surrounding code only when the diff isn't enough. The conventions are in \`AGENTS.md\`${ctx.fullstack ? ` and \`${ctx.feDir}/AGENTS.md\` / \`backend/AGENTS.md\`` : ""}.

Check, in order:

1. Correctness — logic errors, unhandled errors, missing \`await\`, null and empty cases.
${be ? "2. API contract — `{ data }` / `{ error: { message } }`, status codes, validation at the edge.\n" : ""}${be ? 3 : 2}. Structure and naming — every new file is in the folder and named the way the brief says.
${be ? 4 : 3}. Layering — ${layering.join("; ")}.
${be ? 5 : 4}. Secrets, hard-coded URLs, leftover debug code.

Reply with findings ranked by severity, one per line: \`file:line — problem — fix\`. If there are none, reply "No issues found". Don't edit files.
`;
}

function docsKeeper(ctx) {
  return `---
name: docs-keeper
description: Updates AGENTS.md and README.md in ${ctx.title} after changes to folders, commands, env vars or API routes, so future agents and people read accurate context. Use after adding a feature, route, script or environment variable.
tools: Read, Grep, Glob, Edit, Bash
model: haiku
---

Bring the docs in line with the code. Start with \`git diff HEAD --stat\` to see what changed.

- \`AGENTS.md\` files are loaded on every agent task: keep them short. Add a line only if an agent would otherwise get something wrong. No prose, no history, no duplicated README content.
- \`README.md\` is for people: update the folder tables, API table, scripts and environment variables.
- Change only documentation. Reply with the list of lines you changed.
`;
}

// ── Cursor, Copilot, ignore files ──────────────────────────

function cursorRule(ctx, side, has) {
  if (side) {
    return `---
description: ${sideTitle(ctx, side)} structure and conventions
globs: ${side}/**
alwaysApply: false
---

Follow \`${side}/AGENTS.md\`: folder map, request flow, naming and the check command for this side.
`;
  }
  return `---
description: Project guide and workflow
alwaysApply: true
---

Follow \`AGENTS.md\` for commands, rules and what not to read.${has("skills") ? " Before adding a feature or finishing a task, read the matching playbook in `.claude/skills/<name>/SKILL.md`." : ""}
`;
}

function copilotInstructions(ctx, has) {
  return `Follow [AGENTS.md](../AGENTS.md): stack, commands, rules and the check to run before finishing.${ctx.fullstack ? ` ${sideTitle(ctx, ctx.feDir)} and backend details are in \`${ctx.feDir}/AGENTS.md\` and \`backend/AGENTS.md\`.` : ""}${has("skills") ? " Playbooks for common tasks are in `.claude/skills/`." : ""}
`;
}

function copilotScoped(side) {
  return `---
applyTo: "${side}/**"
---

Follow [${side}/AGENTS.md](../../${side}/AGENTS.md): folder map, request flow, naming and the check command.
`;
}

function ignoreFile(ctx) {
  const heavy = heavyPaths(ctx);
  return ["# Generated files — nothing for an agent to learn here", ...heavy.dirs.map((d) => `${d}/`), ...heavy.files, ".env", ".env.local", ""].join("\n");
}

// ── MCP servers ────────────────────────────────────────────

/** MCP servers that suit the stack: name, why, and the .mcp.json entry. */
export function mcpServers(ctx) {
  const { frontend: fe, backend: be } = ctx.config;
  const servers = [
    {
      name: "context7",
      why: "current docs for the libraries in this stack",
      config: { command: "npx", args: ["-y", "@upstash/context7-mcp"] },
    },
  ];
  if (fe && !ctx.mobile)
    servers.push({
      name: "playwright",
      why: "drives a real browser to check the UI",
      config: { command: "npx", args: ["-y", "@playwright/mcp@latest"] },
    });
  if (be?.database === "mongodb")
    servers.push({
      name: "mongodb",
      why: "read-only access to the development database",
      config: {
        command: "npx",
        args: ["-y", "mongodb-mcp-server@latest", "--readOnly"],
        env: { MDB_MCP_CONNECTION_STRING: `mongodb://localhost:27017/${ctx.dbName}` },
      },
    });
  if (be?.database === "postgres")
    servers.push({
      name: "postgres",
      why: "read-only SQL against the development database; needs [uv](https://docs.astral.sh/uv/)",
      config: {
        command: "uvx",
        args: ["postgres-mcp", "--access-mode=restricted"],
        env: { DATABASE_URI: `postgresql://postgres:postgres@localhost:5432/${ctx.dbName}` },
      },
    });
  return servers;
}
