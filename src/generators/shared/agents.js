// Files for AI coding agents: AGENTS.md (read by Codex, Cursor, Copilot, Claude Code via CLAUDE.md, …),
// CLAUDE.md, and .mcp.json with MCP servers that suit the chosen stack.
import { FRONTENDS, BACKENDS, label } from "../../catalog.js";
import { runScript } from "../../utils/exec.js";
import { stackRows, frontendConventions, backendConventions, addFeature, scriptsSection } from "./readme.js";
import { devBackend } from "./root.js";

/** Files this generator writes, so they can be reserved before the README tree is rendered. */
export function agentFileNames(ctx) {
  const { extras } = ctx.config;
  return [extras.includes("agents") && "AGENTS.md", extras.includes("agents") && "CLAUDE.md", extras.includes("mcp") && ".mcp.json"].filter(Boolean);
}

/** MCP servers for this stack: name, why, and the .mcp.json entry. */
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

export function generateAgentFiles(ctx) {
  const { project, config } = ctx;
  if (config.extras.includes("mcp")) {
    project.add(".mcp.json", { mcpServers: Object.fromEntries(mcpServers(ctx).map((s) => [s.name, s.config])) });
  }
  if (!config.extras.includes("agents")) return;

  project.add("AGENTS.md", agentsMd(ctx));
  project.add(
    "CLAUDE.md",
    `
    # CLAUDE.md

    Project instructions live in AGENTS.md so every coding agent reads the same rules.

    @AGENTS.md
    `
  );
}

function agentsMd(ctx) {
  const { config } = ctx;
  const fe = config.frontend;
  const be = config.backend;
  const fdir = ctx.fullstack ? `${ctx.feDir}/` : "";
  const bdir = ctx.fullstack ? "backend/" : "";
  const parts = [];

  parts.push(`# AGENTS.md

Instructions for AI coding agents working in this repository. People should start with [README.md](README.md); it has the same facts in more detail.

**${ctx.title}**: ${ctx.stack.join(" · ")}. Scaffolded with create-apen.`);

  parts.push(`## Stack

${stackRows(ctx)
  .map(([k, v]) => `- **${k}:** ${v}`)
  .join("\n")}`);

  const layout = [];
  if (ctx.fullstack) {
    layout.push(`- \`${fdir}\`: the ${ctx.mobile ? "mobile app" : "web frontend"} (${label(FRONTENDS, fe.framework)}). Its own \`package.json\`.`);
    layout.push(`- \`${bdir}\`: the API (${label(BACKENDS, be.framework)}).`);
    layout.push("- Root `package.json`: scripts that run both apps together.");
  }
  for (const [dir, text] of fe ? ctx.frontendInfo.folders : []) layout.push(`- \`${fdir}${dir}\`: ${text}`);
  for (const [dir, text] of be ? ctx.backendInfo.folders : []) layout.push(`- \`${bdir}${dir}\`: ${text}`);
  parts.push(`## Layout\n\n${layout.join("\n")}`);

  parts.push(commands(ctx));

  const conv = [];
  if (fe) conv.push(frontendConventions(ctx).replace(/^### Frontend conventions/, `### ${ctx.mobile ? "Mobile app" : "Frontend"}`));
  if (be) conv.push(backendConventions(ctx).replace(/^### Backend conventions/, "### Backend"));
  parts.push(`## Conventions\n\n${conv.join("\n\n")}`);

  parts.push(addFeature(ctx).replace(/^## Adding a new feature/, "## Adding a feature"));

  const rules = [
    be && 'Keep the response envelope: `{ "data": ... }` on success, `{ "error": { "message": "..." } }` on failure. Throw the app error type and let the global handler format it.',
    fe && `UI code never calls \`fetch\` directly: ${fe.framework === "vue" ? "components → composables" : "components → hooks"} → services → \`apiClient\`.`,
    fe && "Import across folders with the `@/` alias, not long relative paths.",
    "Follow the folder structure and file naming above for new files, even when a shortcut looks simpler.",
    config.extras.includes("env") && "Never commit `.env` files. Add every new variable to the matching `.env.example` with a comment.",
    ctx.ai && "Claude API keys stay on the server. Clients only call `POST /api/chat`.",
    "Before finishing, run the checks in **Commands** and fix what they report.",
  ].filter(Boolean);
  parts.push(`## Rules\n\n${rules.map((r) => `- ${r}`).join("\n")}`);

  return parts.join("\n\n") + "\n";
}

function commands(ctx) {
  const { config } = ctx;
  const fe = config.frontend;
  const be = config.backend;
  const pm = config.pm;
  const lines = [];
  const scripts = scriptsSection(ctx);
  if (scripts) lines.push(scripts.replace(/^## Scripts\n\n/, ""));

  const checks = [];
  const fcd = ctx.fullstack ? `cd ${ctx.feDir} && ` : "";
  const bcd = ctx.fullstack ? "cd backend && " : "";
  if (fe) {
    if (fe.language === "ts") checks.push(`${fcd}${runScript(pm, "typecheck")}`);
    checks.push(`${fcd}${runScript(pm, "build")}`);
  }
  if (be?.framework === "express") checks.push(be.language === "ts" ? `${bcd}${runScript(pm, "build")}` : `${bcd}node --check ${ctx.backendInfo.entry.replace(/\.ts$/, ".js")}`);
  if (be?.framework === "dotnet") checks.push(`dotnet build ${ctx.fullstack ? "backend/" : ""}${ctx.backendInfo.N}.sln`);
  if (be?.framework === "fastapi") checks.push(`${bcd}.venv/bin/python -c "import app.main"`);

  const run = [];
  if (be) run.push(`- Run the API: \`${devBackend(ctx)}\``);
  return `## Commands\n\n${lines.join("\n")}${run.length ? `\n\n${run.join("\n")}` : ""}\n\nChecks to run before finishing:\n\n\`\`\`bash\n${checks.join("\n")}\n\`\`\``;
}
