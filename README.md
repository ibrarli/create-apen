<p align="center">
  <a href="https://www.apenapps.com">
    <img alt="create-apen by Apen Apps: scaffold production-ready full-stack apps with your folder structure, naming and architecture" src="https://raw.githubusercontent.com/ibrarli/create-apen/main/.github/assets/banner.svg" width="100%">
  </a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/create-apen"><img alt="npm version" src="https://img.shields.io/npm/v/create-apen?color=cb3837&logo=npm"></a>
  <a href="https://www.npmjs.com/package/create-apen"><img alt="npm downloads" src="https://img.shields.io/npm/dm/create-apen"></a>
  <a href="https://github.com/ibrarli/create-apen/actions/workflows/test.yml"><img alt="tests" src="https://github.com/ibrarli/create-apen/actions/workflows/test.yml/badge.svg"></a>
  <img alt="node" src="https://img.shields.io/node/v/create-apen">
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/github/license/ibrarli/create-apen"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-you-can-generate">What you can generate</a> ·
  <a href="#cli-options">CLI options</a> ·
  <a href="https://www.apenapps.com">apenapps.com</a>
</p>

---

```bash
npm create apen@latest
```

`create-apen` asks a few questions (web or mobile, stack, language, styling, state management, how you organise files, naming convention, backend architecture, database, extras), then it:

- generates the web frontend or mobile app and/or the backend, with a working starter feature,
- lays out folders using the structure you chose,
- installs dependencies (npm / pnpm / yarn / bun, `dotnet restore`, Python venv + pip),
- adds Docker, docker-compose with your database, CI, Prettier and `.env` files,
- writes a README that explains the structure and walks through a request from the UI to the database,
- adds `AGENTS.md`, `CLAUDE.md`, skills, subagents, MCP servers and Cursor/Copilot/Gemini rules so AI coding agents work faster on fewer tokens, and can add a Claude-powered chat feature,
- creates a git repository with a first commit.

Built by [Apen Apps](https://www.apenapps.com). The terminal UI uses the Apen brand colors.

## Quick start

```bash
npx create-apen@latest
# or
npm create apen@latest
pnpm create apen
yarn create apen
bun create apen
```

Skip the questions:

```bash
npx create-apen my-shop --preset mern --yes
npx create-apen dashboard --preset next-dotnet --yes --pm pnpm
npx create-apen web --type frontend --frontend vue
npx create-apen admin --preset pern --extras docker,env,apen-ui,apen-icons
npx create-apen app --type mobile --yes
npx create-apen shop --preset expo-express --extras docker,env,ai --ai agents,claude,mcp
```

## What you can generate

### Presets (full-stack)

| Preset | Frontend | Backend | Database |
| --- | --- | --- | --- |
| `mern` | React (Vite) | Express | MongoDB |
| `pern` | React (Vite) | Express | PostgreSQL |
| `next-dotnet` | Next.js | ASP.NET Core | PostgreSQL |
| `react-dotnet` | React (Vite) | ASP.NET Core | SQL Server |
| `next-express` | Next.js | Express | PostgreSQL |
| `vue-fastapi` | Vue 3 (Vite) | FastAPI | PostgreSQL |
| `expo-express` | React Native (Expo) | Express | PostgreSQL |
| `expo-fastapi` | React Native (Expo) | FastAPI | PostgreSQL |
| `custom` | any | any | any |

You can also generate **frontend only**, **mobile app only** or **backend only** projects.

### Frontend options

| Question | Choices |
| --- | --- |
| Framework | React (Vite), Next.js (App Router), Vue 3 (Vite), React Native (Expo) for mobile |
| Language | TypeScript, JavaScript |
| Styling | Tailwind CSS v4, CSS Modules (Vue: scoped styles), plain CSS (BEM) · `StyleSheet` on mobile |
| State & data | TanStack Query, Zustand, Redux Toolkit (React) · Pinia (Vue) |
| Routing | React Router / Vue Router (Next.js uses the App Router, Expo uses Expo Router) |
| **Folder structure** | **Feature-based** (`features/<name>/…` + `shared/`), **Layer-based** (`components/ hooks/ lib/ services/ types/`), **Atomic Design** (`atoms/ molecules/ organisms/ templates/`) |
| **File naming** | PascalCase components + camelCase modules, or kebab-case everything |

### Mobile app (React Native + Expo)

Pick **Mobile app only**, or choose React Native (Expo) as the client of a full-stack project (it goes in `mobile/` next to `backend/`).

- Expo SDK 58 with Expo Router (file-based routes in `src/app/`); runs on iOS, Android and the web.
- The same folder structures, naming conventions, state options and `@/` imports as the web frameworks.
- On a phone, the app reaches the API on your computer through the Expo dev server's LAN address; set `EXPO_PUBLIC_API_URL` to use a deployed API.
- Run it with Expo Go (scan the QR code) or a simulator; build store binaries with EAS Build.

### Backend options

| Framework | Architectures | Databases |
| --- | --- | --- |
| Node.js + Express (TS or JS) | Layered (MVC), Modular, Clean Architecture | MongoDB (Mongoose), PostgreSQL (pg), MySQL (mysql2), in-memory |
| ASP.NET Core Web API | Layered (N-tier), Vertical Slice, Clean Architecture (4 projects) | PostgreSQL / SQL Server (EF Core), MongoDB, in-memory |
| Python + FastAPI | Layered, Modular | PostgreSQL / MySQL / SQLite (SQLAlchemy 2), in-memory |

### Extras

- **Docker**: a Dockerfile per app (multi-stage; nginx for Vite apps; standalone output for Next.js) and `docker-compose.yml` with the database, health checks and volumes.
- **Prettier + EditorConfig**
- **GitHub Actions CI**: builds every app, plus `docker compose build`.
- **.env files**: `.env` and `.env.example` for every app.
- **AI chat feature** (opt-in): `POST /api/chat` on the backend, calling the Claude API (`claude-opus-5-5`) through the official Anthropic SDK for Node.js, Python or .NET, and a chat panel on the home page or screen. The API key stays on the server. Sign in with `ant auth login` or set `ANTHROPIC_API_KEY`.
- **Apen UI** (opt-in, React or Next.js with Tailwind CSS): copies the [Apen UI](https://www.npmjs.com/package/apen-ui) theme and its button, card, badge, alert and skeleton components into your project, and builds the starter screens with them. Add more with `npx apen-ui@latest add dialog sidebar`.
- **Apen Icons** (opt-in, React or Next.js): installs [apen-icons](https://www.npmjs.com/package/apen-icons), 1,000+ rounded icons, and uses them in the starter screens. Works with or without Apen UI.

### AI coding agents

Pick the agents you use and the project ships with context files for them, so they start with the right picture instead of spending tokens exploring:

| Option | What you get |
| --- | --- |
| `agents` | `AGENTS.md`: a short brief with the stack, the exact run/check commands, the rules and what not to read. Read by Codex, Cursor, Copilot, Gemini, Windsurf, Zed and others. Full-stack repos also get `frontend/AGENTS.md` (or `mobile/AGENTS.md`) and `backend/AGENTS.md` with the folder map, request flow and conventions, loaded only when an agent works on that side. |
| `claude` | `CLAUDE.md` (imports `AGENTS.md`, plus per-side `CLAUDE.md` files that load on demand) and `.claude/settings.json`, which allows the check commands and blocks reading `node_modules`, lockfiles, build output and `.env`. |
| `skills` | `.claude/skills/`: `/add-feature` lists the exact files to copy and create for a new resource, `/grill-me` makes the agent interview you until the spec is clear, `/verify` runs the right type-check/build and fixes failures. Skills load only when used. |
| `subagents` | `.claude/agents/`: `code-reviewer` checks the diff against the conventions, and `docs-keeper` (Haiku) keeps `AGENTS.md` and the README current. Each runs in its own context window. |
| `mcp` | `.mcp.json` with MCP servers that fit the stack: Context7 for library docs, Playwright for web UIs, and read-only access to a PostgreSQL or MongoDB development database. Claude Code asks before enabling them. |
| `cursor` | `.cursor/rules/` (always-on pointer plus folder-scoped rules) and `.cursorignore`. |
| `copilot` | `.github/copilot-instructions.md` and path-scoped `.github/instructions/*.instructions.md`. |
| `gemini` | `.gemini/settings.json` (loads `AGENTS.md`) and `.geminiignore`. |

Every tool file points to `AGENTS.md` instead of copying it, so there is one brief to keep current and nothing is loaded twice.

## What the generated project looks like

Each project ships with a small **users** feature that runs through every layer, so the wiring is already in place:

```
UserList (component) → useUsers (hook) → userService → apiClient
    → /api/users → controller → service → repository → database
```

- Every API returns `{ "data": ... }` on success and `{ "error": { "message": "..." } }` on failure.
- In development, the frontend proxies `/api` to the backend (Vite proxy or Next.js rewrites). In Docker, nginx or Next.js does the proxying. The browser never needs CORS.
- The generated README has the folder tree, a Mermaid sequence diagram of the request flow, the conventions in use and the steps for adding a new feature.

## CLI options

```
npx create-apen [project-name] [options]

--preset <name>     mern | pern | next-dotnet | react-dotnet | next-express | vue-fastapi | expo-express | expo-fastapi | custom
--type <type>       fullstack | frontend | mobile | backend
--frontend <name>   react | next | vue | expo
--backend <name>    express | dotnet | fastapi
--extras <list>     comma-separated: docker,prettier,ci,env,ai,apen-ui,apen-icons
--ai <list>         comma-separated: agents,claude,skills,subagents,mcp,cursor,copilot,gemini (or none)
--pm <name>         npm | pnpm | yarn | bun
--no-install        skip installing dependencies
--no-git            skip git init + first commit
-y, --yes           accept defaults for every unanswered question
-v, --version
-h, --help
```

## Requirements

- Node.js 20+
- .NET SDK 8+ for .NET backends. The generated project targets the SDK installed on your machine, or .NET 10 if none is found.
- Python 3.10+ for FastAPI backends
- Expo Go on a phone, or an iOS Simulator / Android emulator, for mobile apps
- Docker (optional)
- For the AI chat feature: Claude API access (`ant auth login`, or an API key from the [Claude Console](https://platform.claude.com))

## Development

```bash
git clone https://github.com/ibrarli/create-apen
cd create-apen
npm install
npm test              # generates every stack/structure/language/database combination and checks the output
node bin/index.js     # run the CLI locally
```

How the code is organised:

```
src/
├── index.js              # orchestration: questions → generate → write → install → git
├── questions.js          # the interactive flow
├── catalog.js            # every option, preset, structure and architecture
├── versions.js           # pinned dependency versions for generated projects
├── ui/                   # Apen-themed prompts (built on @clack/core) and colors
├── utils/                # in-memory project tree, TS→JS emitter, naming, process helpers
└── generators/
    ├── frontend/         # react.js (React + Next.js), vue.js, expo.js (React Native), folder-structure map, styles, apen-ui.js
    ├── backend/          # express.js, dotnet.js, fastapi.js
    └── shared/           # docker, root files (CI, gitignore, scripts), README, AI agent files (ai.js)
```

Templates are written once in TypeScript. JavaScript variants come from stripping the types with [sucrase](https://github.com/alangpierce/sucrase), so the two never drift apart.

Apen UI components are not stored here. They come from the registry inside the `apen-ui` package, pinned to an exact version in `package.json`; bump it to ship newer components.

## Contributing

Issues and pull requests are welcome at [github.com/ibrarli/create-apen](https://github.com/ibrarli/create-apen/issues). Run `npm test` before opening a PR.

## License

MIT © [Apen Apps](https://www.apenapps.com)

---

<p align="center">
  Made by <a href="https://www.apenapps.com"><b>Apen Apps</b></a> · <a href="https://www.apenapps.com">www.apenapps.com</a>
</p>
