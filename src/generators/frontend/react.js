// React (Vite) and Next.js (App Router) generator.
import { layout, styler } from "./structure.js";
import { STYLES, APEN_UI_STYLES, BASE_CSS } from "./styles.js";
import { writeApenUi } from "./apen-ui.js";
import { NPM } from "../../versions.js";
import { writeDataLayer, writeChatData, ENV_GUIDE } from "./core.js";

export function generateReact(ctx) {
  const { project, prefix, fe, apenUi, apenIcons } = ctx;
  const next = fe.framework === "next";
  const ts = fe.language === "ts";
  const L = layout(fe, { apenUi });
  const feature = fe.structure === "feature";
  const useQuery = fe.state.includes("query");
  const useZustand = fe.state.includes("zustand");
  const useRedux = fe.state.includes("redux");
  const hasProviders = useQuery || useRedux;
  const router = !next && fe.router;
  const cssRules = [];
  const serviceName = feature ? "usersApi" : "userService";
  const chatService = feature ? "chatApi" : "chatService";
  const globalCssPath = next ? "src/app/globals.css" : "src/styles/globals.css";

  // Writes a component, wiring its styles for the chosen styling mode.
  const component = (rel, styleKey, build, { client = false } = {}) => {
    const words = styleKey.replace(/([A-Z])/g, " $1").toLowerCase().split(" ");
    const s = styler(fe.styling, words, { ...STYLES[styleKey], ...(apenUi && APEN_UI_STYLES[styleKey]) });
    let code = build(s);
    const fileBase = rel.split("/").pop().replace(/\.tsx$/, "");
    if (fe.styling === "modules" && STYLES[styleKey]) {
      code = code.replace("__STYLES__", `import styles from "./${fileBase}.module.css";`);
      project.add(`${prefix}${rel.replace(/[^/]+$/, `${fileBase}.module.css`)}`, s.css() + "\n");
    } else {
      code = code.replace(/^[ \t]*__STYLES__\n/m, "");
      if (fe.styling === "css" && STYLES[styleKey]) cssRules.push(s.css());
    }
    if (client && next) code = `"use client";\n\n${code}`;
    project.code(prefix + rel, code, fe.language);
  };
  const mod = (role, code, opts) => project.code(prefix + L.path(role), code, fe.language, opts);
  const imp = (role) => L.import(role);
  // Pages import a feature through its public index; everything else imports files directly.
  const pub = (role) => (feature ? imp("featureIndex") : imp(role));

  // Import line for Apen UI components, e.g. ui("card", "Card, CardTitle").
  const ui = (file, names) => `import { ${names} } from "@/${L.dir("button")}/${file}";`;
  // An Apen icon in front of a label, or nothing when the extra is off.
  const icon = (name) => (apenIcons ? `<${name} size={16} /> ` : "");
  const importLines = (...lines) => lines.filter(Boolean).join("\n");

  // ── lib / config / data layer ───────────────────────────
  // With Apen UI, cn() and the base components come from its registry.
  const apen = apenUi
    ? writeApenUi(ctx, L, { components: ["button", "card", "badge", "alert", "skeleton", ...(ctx.ai ? ["input"] : [])], css: globalCssPath })
    : null;
  if (!apen)
    mod(
      "utils",
      `
      /** Joins class names, skipping falsy values. */
      export function cn(...classes: Array<string | false | null | undefined>) {
        return classes.filter(Boolean).join(" ");
      }
      `
    );

  writeDataLayer(ctx, L, { serviceName, envFlavor: next ? "next" : "vite" });

  writeReactState(ctx, L, { serviceName, useQuery, useZustand, useRedux, next });
  if (ctx.ai) {
    writeChatData(ctx, L, { chatService });
    writeUseChat(ctx, L, { chatService, next });
  }

  // ── components ──────────────────────────────────────────
  if (!apen)
    component(
      L.path("button"),
      "button",
      (s) => `
      import type { ButtonHTMLAttributes } from "react";
      import { cn } from "${imp("utils")}";
      __STYLES__

      export function Button({ className, type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
        return <button type={type} className={cn(${s.expr("root")}, className)} {...props} />;
      }
      `
    );

  component(
    L.path("header"),
    "header",
    (s) => `
    import { env } from "${imp("env")}";
    __STYLES__

    export function AppHeader() {
      return (
        <header ${s.attr("root")}>
          <div ${s.attr("inner")}>
            <span ${s.attr("logo")}>{env.appName}</span>
            <span ${s.attr("tagline")}>Scaffolded with create-apen</span>
          </div>
        </header>
      );
    }
    `
  );

  component(
    L.path("mainLayout"),
    "mainLayout",
    (s) => `
    import type { ReactNode } from "react";
    import { AppHeader } from "${imp("header")}";
    __STYLES__

    export function MainLayout({ children }: { children: ReactNode }) {
      return (
        <div ${s.attr("root")}>
          <AppHeader />
          <main ${s.attr("main")}>{children}</main>
        </div>
      );
    }
    `
  );

  component(
    L.path("userCard"),
    "userCard",
    (s) => `
    import type { User } from "${imp("userTypes")}";
    import { cn } from "${imp("utils")}";
    __STYLES__

    interface UserCardProps {
      user: User;
      selected?: boolean;
      onSelect?: (id: string) => void;
    }

    export function UserCard({ user, selected = false, onSelect }: UserCardProps) {
      return (
        <button type="button" className={cn(${s.expr("root")}, selected && ${s.expr("selected")})} onClick={() => onSelect?.(user.id)}>
          <span ${s.attr("name")}>{user.name}</span>
          <span ${s.attr("email")}>{user.email}</span>
        </button>
      );
    }
    `,
    { client: true }
  );

  const selection = useZustand
    ? {
        imports: `import { useUsersStore } from "${imp("usersStore")}";`,
        body: `const selectedUserId = useUsersStore((state) => state.selectedUserId);
      const selectUser = useUsersStore((state) => state.selectUser);`,
      }
    : useRedux
      ? {
          imports: `import { useAppDispatch, useAppSelector } from "${imp("reduxStore")}";
    import { selectUser as selectUserAction } from "${imp("usersSlice")}";`,
          body: `const selectedUserId = useAppSelector((state) => state.users.selectedUserId);
      const dispatch = useAppDispatch();
      const selectUser = (id: string) => dispatch(selectUserAction(id));`,
        }
      : {
          imports: `import { useState } from "react";`,
          body: `const [selectedUserId, selectUser] = useState<string | null>(null);`,
        };

  const apenUserList = (s) => `
    ${importLines(
      selection.imports,
      apenIcons && `import { Refresh, TriangleAlert } from "apen-icons";`,
      ui("alert", "Alert, AlertDescription, AlertTitle"),
      ui("button", "Button"),
      ui("card", "Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle"),
      ui("skeleton", "Skeleton")
    )}
    import { UserCard } from "${imp("userCard")}";
    import { useUsers } from "${imp("useUsers")}";

    export function UserList() {
      const { users, isLoading, error, refetch } = useUsers();
      ${selection.body}

      return (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Users</h2>
            </CardTitle>
            <CardDescription>
              Loaded from <code>GET /api/users</code>
            </CardDescription>
            <CardAction>
              <Button variant="secondary" size="sm" onClick={() => void refetch()} disabled={isLoading}>
                ${icon("Refresh")}{isLoading ? "Loading…" : "Refresh"}
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {error ? (
              <Alert variant="destructive">${apenIcons ? "\n                <TriangleAlert />" : ""}
                <AlertTitle>Could not reach the API</AlertTitle>
                <AlertDescription>{error.message}. Is the backend running?</AlertDescription>
              </Alert>
            ) : isLoading ? (
              <div ${s.attr("grid")}>
                <Skeleton ${s.attr("skeleton")} />
                <Skeleton ${s.attr("skeleton")} />
              </div>
            ) : users.length === 0 ? (
              <p ${s.attr("empty")}>
                No users yet — create one with <code>POST /api/users</code>.
              </p>
            ) : (
              <div ${s.attr("grid")}>
                {users.map((user) => (
                  <UserCard key={user.id} user={user} selected={user.id === selectedUserId} onSelect={selectUser} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      );
    }
    `;

  component(
    L.path("userList"),
    "userList",
    apen ? apenUserList : (s) => `
    ${importLines(selection.imports, apenIcons && `import { Refresh } from "apen-icons";`)}
    import { Button } from "${imp("button")}";
    import { UserCard } from "${imp("userCard")}";
    import { useUsers } from "${imp("useUsers")}";
    __STYLES__

    export function UserList() {
      const { users, isLoading, error, refetch } = useUsers();
      ${selection.body}

      return (
        <section ${s.attr("root")}>
          <div ${s.attr("toolbar")}>
            <h2 ${s.attr("title")}>Users</h2>
            <Button onClick={() => void refetch()} disabled={isLoading}>
              ${icon("Refresh")}{isLoading ? "Loading…" : "Refresh"}
            </Button>
          </div>
          {error ? (
            <p ${s.attr("error")}>Could not reach the API: {error.message}. Is the backend running?</p>
          ) : users.length === 0 && !isLoading ? (
            <p ${s.attr("empty")}>
              No users yet — create one with <code>POST /api/users</code>.
            </p>
          ) : (
            <div ${s.attr("grid")}>
              {users.map((user) => (
                <UserCard key={user.id} user={user} selected={user.id === selectedUserId} onSelect={selectUser} />
              ))}
            </div>
          )}
        </section>
      );
    }
    `,
    { client: true }
  );

  if (feature) {
    const rel = (role) => `./${L.dir(role).replace(/^features\/users\//, "")}/${L.base(role)}`;
    mod(
      "featureIndex",
      `
      // Public API of the users feature. Code outside the feature imports from here only.
      export { UserList } from "${rel("userList")}";
      export { UserCard } from "${rel("userCard")}";
      export { useUsers } from "${rel("useUsers")}";
      export { ${serviceName} } from "${rel("usersApi")}";
      export type { User, CreateUserInput } from "${rel("userTypes")}";
      `
    );
  }

  if (ctx.ai) {
    const chatSetup = `const { messages, isSending, error, send } = useChat();
        const [draft, setDraft] = useState("");

        function onSubmit(event: FormEvent<HTMLFormElement>) {
          event.preventDefault();
          void send(draft);
          setDraft("");
        }`;
    const chatLog = (s) => `{messages.length === 0 && <p ${s.attr("empty")}>Say hi. Your message goes to the backend, which calls Claude.</p>}
              {messages.map((message, index) => (
                <p key={index} className={cn(${s.expr("bubble")}, message.role === "user" ? ${s.expr("user")} : ${s.expr("assistant")})}>
                  {message.content}
                </p>
              ))}
              {isSending && <p className={cn(${s.expr("bubble")}, ${s.expr("assistant")})}>Thinking…</p>}`;
    const apenChatPanel = (s) => `
      import { useState } from "react";
      import type { FormEvent } from "react";
      ${importLines(
        apenIcons && `import { Send } from "apen-icons";`,
        ui("alert", "Alert, AlertDescription"),
        ui("button", "Button"),
        ui("card", "Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle"),
        ui("input", "Input")
      )}
      import { cn } from "${imp("utils")}";
      import { useChat } from "${imp("useChat")}";

      /** A minimal chat with Claude. The backend holds the API key; this only calls /api/chat. */
      export function ChatPanel() {
        ${chatSetup}

        return (
          <Card ${s.attr("root")}>
            <CardHeader>
              <CardTitle>
                <h2>Ask Claude</h2>
              </CardTitle>
              <CardDescription>
                Answers come from <code>POST /api/chat</code>
              </CardDescription>
            </CardHeader>
            <CardContent ${s.attr("content")}>
              <div ${s.attr("log")}>
                ${chatLog(s).replaceAll("\n", "\n  ")}
              </div>
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error.message}</AlertDescription>
                </Alert>
              )}
            </CardContent>
            <CardFooter>
              <form className="flex w-full gap-2" onSubmit={onSubmit}>
                <Input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Ask anything…"
                  aria-label="Message"
                />
                <Button type="submit" disabled={isSending || !draft.trim()}>
                  ${icon("Send")}Send
                </Button>
              </form>
            </CardFooter>
          </Card>
        );
      }
      `;

    component(
      L.path("chatPanel"),
      "chatPanel",
      apen ? apenChatPanel : (s) => `
      import { useState } from "react";
      import type { FormEvent } from "react";${apenIcons ? `\n      import { Send } from "apen-icons";` : ""}
      import { Button } from "${imp("button")}";
      import { cn } from "${imp("utils")}";
      import { useChat } from "${imp("useChat")}";
      __STYLES__

      /** A minimal chat with Claude. The backend holds the API key; this only calls /api/chat. */
      export function ChatPanel() {
        ${chatSetup}

        return (
          <section ${s.attr("root")}>
            <div ${s.attr("toolbar")}>
              <h2 ${s.attr("title")}>Ask Claude</h2>
              <span ${s.attr("hint")}>POST /api/chat</span>
            </div>
            <div ${s.attr("log")}>
              ${chatLog(s)}
            </div>
            {error && <p ${s.attr("error")}>{error.message}</p>}
            <form ${s.attr("form")} onSubmit={onSubmit}>
              <input
                ${s.attr("input")}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Ask anything…"
                aria-label="Message"
              />
              <Button type="submit" disabled={isSending || !draft.trim()}>
                ${icon("Send")}Send
              </Button>
            </form>
          </section>
        );
      }
      `,
      { client: true }
    );
    if (feature) {
      const rel = (role) => `./${L.dir(role).replace(/^features\/chat\//, "")}/${L.base(role)}`;
      mod(
        "chatIndex",
        `
        // Public API of the chat feature.
        export { ChatPanel } from "${rel("chatPanel")}";
        export { useChat } from "${rel("useChat")}";
        export { ${chatService} } from "${rel("chatApi")}";
        export type { ChatMessage, ChatReply } from "${rel("chatTypes")}";
        `
      );
    }
  }
  const chatImport = ctx.ai ? `import { ChatPanel } from "${feature ? imp("chatIndex") : imp("chatPanel")}";` : "";

  const badgeImport = apen ? `\n      ${ui("badge", "Badge")}` : "";

  const stack = JSON.stringify(ctx.stack);
  const homeBody = (s) => `
      <>
        <section ${s.attr("hero")}>
          ${apen ? `<Badge variant="brand">Apen Apps starter</Badge>` : `<p ${s.attr("eyebrow")}>Apen Apps starter</p>`}
          <h1 ${s.attr("title")}>{env.appName}</h1>
          <p ${s.attr("lead")}>
            Your project is ready. The list below is loaded through the component → hook → service → API client
            flow described in the README.
          </p>
          <div ${s.attr("chips")}>
            {STACK.map((item) => (
              ${apen ? `<Badge key={item} variant="secondary">` : `<span key={item} ${s.attr("chip")}>`}
                {item}
              ${apen ? "</Badge>" : "</span>"}
            ))}
          </div>
        </section>
        <UserList />${ctx.ai ? "\n        <ChatPanel />" : ""}
      </>`;

  const providersFile = hasProviders
    ? (() => {
        component(
          L.path("providers"),
          "providers",
          () => `
          import { useState } from "react";
          import type { ReactNode } from "react";
          ${useQuery ? `import { QueryClient, QueryClientProvider } from "@tanstack/react-query";` : ""}
          ${useRedux ? `import { Provider } from "react-redux";\nimport { makeStore } from "${imp("reduxStore")}";` : ""}

          /** App-wide providers: data fetching cache, global store, … */
          export function Providers({ children }: { children: ReactNode }) {
            ${useQuery ? `const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));` : ""}
            ${useRedux ? `const [store] = useState(makeStore);` : ""}
            return (
              ${useRedux ? "<Provider store={store}>" : ""}
              ${useQuery ? "<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>" : "<>{children}</>"}
              ${useRedux ? "</Provider>" : ""}
            );
          }
          `,
          { client: true }
        );
        return true;
      })()
    : false;

  // `pad` is the indentation of the line the link sits on.
  const homeLink = (link, pad) => (apen ? `<Button asChild>\n${pad}  ${link}\n${pad}</Button>` : link);

  if (next) {
    component(
      "src/app/page.tsx",
      "homePage",
      (s) => `
      import { UserList } from "${pub("userList")}";
      ${chatImport}
      import { env } from "${imp("env")}";${badgeImport}
      __STYLES__

      const STACK = ${stack};

      export default function HomePage() {
        return (${homeBody(s)}
        );
      }
      `
    );

    component(
      "src/app/not-found.tsx",
      "notFoundPage",
      (s) => `
      import Link from "next/link";${apen ? `\n      ${ui("button", "Button")}` : ""}
      __STYLES__

      export default function NotFound() {
        return (
          <div ${s.attr("root")}>
            <p ${s.attr("code")}>404</p>
            <p ${s.attr("text")}>This page does not exist.</p>
            ${homeLink(`<Link href="/">Go home</Link>`, " ".repeat(12))}
          </div>
        );
      }
      `
    );

    project.code(
      prefix + "src/app/layout.tsx",
      `
      import type { Metadata } from "next";
      ${apen ? `import { Plus_Jakarta_Sans, Quicksand } from "next/font/google";\n      ` : ""}import type { ReactNode } from "react";
      import { MainLayout } from "${imp("mainLayout")}";
      ${providersFile ? `import { Providers } from "${imp("providers")}";` : ""}
      import "./globals.css";
${apen ? `
      // Apen UI reads these variables for body text and headings.
      const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
      const quicksand = Quicksand({ subsets: ["latin"], variable: "--font-quicksand" });
` : ""}
      export const metadata: Metadata = {
        title: ${JSON.stringify(ctx.title)},
        description: "Scaffolded with create-apen",
      };

      export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
        return (
          <html lang="en"${apen ? " className={`${jakarta.variable} ${quicksand.variable}`}" : ""}>
            <body>
              ${providersFile ? "<Providers>" : ""}
              <MainLayout>{children}</MainLayout>
              ${providersFile ? "</Providers>" : ""}
            </body>
          </html>
        );
      }
      `,
      fe.language
    );
  } else {
    component(
      L.path("homePage"),
      "homePage",
      (s) => `
      import { UserList } from "${pub("userList")}";
      ${chatImport}
      import { env } from "${imp("env")}";${badgeImport}
      __STYLES__

      const STACK = ${stack};

      export function HomePage() {
        return (${homeBody(s)}
        );
      }
      `
    );

    if (router) {
      component(
        L.path("notFoundPage"),
        "notFoundPage",
        (s) => `
        import { Link } from "react-router";${apen ? `\n        ${ui("button", "Button")}` : ""}
        __STYLES__

        export function NotFoundPage() {
          return (
            <div ${s.attr("root")}>
              <p ${s.attr("code")}>404</p>
              <p ${s.attr("text")}>This page does not exist.</p>
              ${homeLink(`<Link to="/">Go home</Link>`, " ".repeat(14))}
            </div>
          );
        }
        `
      );

      component(
        L.path("router"),
        "router",
        () => `
        import { createBrowserRouter, Outlet } from "react-router";
        import { MainLayout } from "${imp("mainLayout")}";
        import { HomePage } from "${imp("homePage")}";
        import { NotFoundPage } from "${imp("notFoundPage")}";

        export const router = createBrowserRouter([
          {
            element: (
              <MainLayout>
                <Outlet />
              </MainLayout>
            ),
            children: [
              { index: true, element: <HomePage /> },
              { path: "*", element: <NotFoundPage /> },
            ],
          },
        ]);
        `
      );
    }

    component(
      L.path("app"),
      "app",
      () =>
        router
          ? `
        import { RouterProvider } from "react-router";
        import { router } from "${imp("router")}";

        export function App() {
          return <RouterProvider router={router} />;
        }
        `
          : `
        import { MainLayout } from "${imp("mainLayout")}";
        import { HomePage } from "${imp("homePage")}";

        export function App() {
          return (
            <MainLayout>
              <HomePage />
            </MainLayout>
          );
        }
        `
    );

    project.code(
      prefix + "src/main.tsx",
      `
      import { StrictMode } from "react";
      import { createRoot } from "react-dom/client";
      import { App } from "${imp("app")}";
      ${providersFile ? `import { Providers } from "${imp("providers")}";` : ""}
      import "./styles/globals.css";

      createRoot(document.getElementById("root")!).render(
        <StrictMode>
          ${providersFile ? "<Providers>" : ""}
          <App />
          ${providersFile ? "</Providers>" : ""}
        </StrictMode>
      );
      `,
      fe.language
    );

    project.add(
      prefix + "index.html",
      `
      <!doctype html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>${ctx.title}</title>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800${apen ? "&family=Quicksand:wght@500;600;700" : ""}&display=swap" rel="stylesheet" />
        </head>
        <body>
          <div id="root"></div>
          <script type="module" src="/src/main.${ts ? "tsx" : "jsx"}"></script>
        </body>
      </html>
      `
    );
    if (ts) project.add(prefix + "src/vite-env.d.ts", `/// <reference types="vite/client" />\n`);
  }

  // ── global stylesheet ───────────────────────────────────
  const globalCss = apen
    ? `@import "tailwindcss";\n${apen.theme}`
    : fe.styling === "tailwind"
      ? `@import "tailwindcss";\n\n@theme {\n  --color-brand-blue: #00aeef;\n  --color-brand-orange: #f15a29;\n  --font-sans: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif;\n}\n`
      : `${BASE_CSS}\n${cssRules.length ? `\n/* Component styles (BEM: block__element) */\n${cssRules.join("\n\n")}\n` : ""}`;
  project.add(prefix + globalCssPath, globalCss);

  // ── config files ────────────────────────────────────────
  const apenPackages = [...new Set([...(apen?.dependencies ?? []), ...(apenIcons ? ["apen-icons"] : [])])].sort();
  writeReactConfig(ctx, { next, ts, useQuery, useZustand, useRedux, router, apenPackages });

  return describe(ctx, L, { next, router, hasProviders, useZustand, useRedux, globalCssPath });
}

function writeReactConfig(ctx, { next, ts, useQuery, useZustand, useRedux, router, apenPackages }) {
  const { project, prefix, fe } = ctx;
  const tailwind = fe.styling === "tailwind";
  const pick = (names) => Object.fromEntries(names.filter(Boolean).map((n) => [n, NPM[n]]));
  const dependencies = pick([
    next && "next",
    "react",
    "react-dom",
    router && "react-router",
    useQuery && "@tanstack/react-query",
    useZustand && "zustand",
    useRedux && "@reduxjs/toolkit",
    useRedux && "react-redux",
    ...apenPackages,
  ]);
  const devDependencies = pick([
    !next && "vite",
    !next && "@vitejs/plugin-react",
    tailwind && "tailwindcss",
    tailwind && (next ? "@tailwindcss/postcss" : "@tailwindcss/vite"),
    ts && "typescript",
    ts && "@types/react",
    ts && "@types/react-dom",
    (ts || !next) && "@types/node",
    ctx.extras.includes("prettier") && "prettier",
  ]);

  const scripts = next
    ? { dev: "next dev", build: "next build", start: "next start", ...(ts && { typecheck: "tsc --noEmit" }) }
    : {
        dev: "vite",
        build: ts ? "tsc --noEmit && vite build" : "vite build",
        preview: "vite preview",
        ...(ts && { typecheck: "tsc --noEmit" }),
      };
  if (ctx.extras.includes("prettier")) scripts.format = "prettier --write .";

  project.add(prefix + "package.json", {
    name: ctx.fullstack ? `${ctx.packageName}-frontend` : ctx.packageName,
    version: "0.1.0",
    private: true,
    type: "module",
    scripts,
    dependencies,
    devDependencies,
  });

  if (next) {
    project.code(
      prefix + "next.config.ts",
      `
      import type { NextConfig } from "next";

      // Requests to /api/* are proxied to the backend, so the browser only ever talks to one origin.
      const apiUrl = process.env.API_URL ?? "http://localhost:${ctx.apiPort}";

      const nextConfig: NextConfig = {
        output: "standalone",
        async rewrites() {
          return [{ source: "/api/:path*", destination: \`\${apiUrl}/api/:path*\` }];
        },
      };

      export default nextConfig;
      `,
      fe.language
    );
    if (!ts) {
      // next.config.js would be CommonJS-ambiguous; .mjs is always ESM.
      const js = project.files.get(prefix + "next.config.js");
      project.files.delete(prefix + "next.config.js");
      project.add(prefix + "next.config.mjs", js);
    }
    if (tailwind) project.add(prefix + "postcss.config.mjs", `export default {\n  plugins: { "@tailwindcss/postcss": {} },\n};\n`);
    project.add(prefix + "public/.gitkeep", "");
    project.add(prefix + (ts ? "tsconfig.json" : "jsconfig.json"), {
      compilerOptions: {
        target: "ES2022",
        lib: ["dom", "dom.iterable", "esnext"],
        ...(ts && { allowJs: true, skipLibCheck: true, strict: true, noEmit: true, isolatedModules: true, incremental: true }),
        module: "esnext",
        moduleResolution: "bundler",
        resolveJsonModule: true,
        jsx: ts ? "react-jsx" : "preserve",
        ...(ts && { esModuleInterop: true, plugins: [{ name: "next" }] }),
        paths: { "@/*": ["./src/*"] },
      },
      include: ts ? ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts", ".next/dev/types/**/*.ts"] : ["**/*.js", "**/*.jsx"],
      exclude: ["node_modules"],
    });
  } else {
    project.code(
      prefix + "vite.config.ts",
      `
      import { fileURLToPath, URL } from "node:url";
      import { defineConfig } from "vite";
      import react from "@vitejs/plugin-react";
      ${tailwind ? `import tailwindcss from "@tailwindcss/vite";` : ""}

      export default defineConfig({
        plugins: [react()${tailwind ? ", tailwindcss()" : ""}],
        resolve: {
          alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
        },
        server: {
          port: 5173,
          // In development, /api/* is forwarded to the backend — no CORS setup needed in the browser.
          proxy: { "/api": { target: process.env.API_URL ?? "http://localhost:${ctx.apiPort}", changeOrigin: true } },
        },
      });
      `,
      fe.language
    );
    project.add(prefix + "public/.gitkeep", "");
    project.add(prefix + (ts ? "tsconfig.json" : "jsconfig.json"), {
      compilerOptions: {
        target: "ES2022",
        lib: ["ES2022", "DOM", "DOM.Iterable"],
        module: "ESNext",
        moduleResolution: "bundler",
        jsx: "react-jsx",
        ...(ts && {
          strict: true,
          noEmit: true,
          isolatedModules: true,
          skipLibCheck: true,
          noUnusedLocals: true,
          noUnusedParameters: true,
          types: ["vite/client"],
        }),
        paths: { "@/*": ["./src/*"] },
      },
      include: ["src"],
    });
  }

  if (ctx.extras.includes("env")) {
    const vars = ENV_GUIDE(ctx, next ? "next" : "vite");
    project.add(prefix + ".env.example", vars);
    project.add(prefix + (next ? ".env.local" : ".env"), vars);
  }
}

// Folder descriptions + metadata for the README generator.
function describe(ctx, L, { next, router, hasProviders, useZustand, useRedux, globalCssPath }) {
  const fe = ctx.fe;
  const where = (role) => `src/${L.dir(role) ? L.dir(role) + "/" : ""}`;
  const folders = [];
  const seen = new Set();
  const add = (role, text) => {
    const dir = where(role);
    if (!seen.has(dir)) folders.push([dir, text]), seen.add(dir);
  };
  if (next) {
    folders.push(["src/app/", "Next.js App Router: routes (`page.tsx`), root `layout.tsx`, `not-found.tsx` and global CSS."]);
    seen.add("src/app/");
  }
  if (fe.structure === "feature") {
    folders.push(["src/features/users/", "Everything about the *users* feature: `components/`, `hooks/`, `api/`, `types/`" + (useZustand || useRedux ? ", `store/`" : "") + " and a public `index` file."]);
    add("button", "Reusable UI primitives shared by every feature.");
    add("header", "App shell pieces (header, layout).");
    add("apiClient", "Framework-agnostic helpers: the `fetch` wrapper (`apiClient`) and `cn()`.");
    add("env", "Typed access to environment variables.");
  } else {
    add("button", fe.structure === "atomic" ? "**Atoms** — smallest building blocks (Button)." : "Generic UI primitives (Button).");
    add("userCard", fe.structure === "atomic" ? "**Molecules** — small groups of atoms (UserCard)." : "Domain components for users.");
    add("userList", fe.structure === "atomic" ? "**Organisms** — complex sections (UserList, AppHeader)." : "Domain components for users.");
    add("header", "Layout components (AppHeader, MainLayout).");
    add("mainLayout", fe.structure === "atomic" ? "**Templates** — page layouts (MainLayout)." : "Layout components.");
    add("useUsers", "Custom hooks — stateful logic reused by components.");
    add("usersApi", "API services — one module per backend resource.");
    add("userTypes", "Shared TypeScript types.");
    add("apiClient", "Helpers: the `fetch` wrapper (`apiClient`) and `cn()`.");
    add("env", "Typed access to environment variables.");
    if (useZustand || useRedux) add(useRedux ? "reduxStore" : "usersStore", "Global client state.");
  }
  if (!next) add("homePage", fe.structure === "atomic" ? "**Pages** — templates filled with real content." : "Route-level page components.");
  if (!next && (router || hasProviders)) add("app", "App entry: root component" + (router ? ", router" : "") + (hasProviders ? ", providers" : "") + ".");
  if (!next) folders.push([globalCssPath.replace(/[^/]+$/, ""), "Global stylesheet."]);

  const js = (p) => (fe.language === "ts" ? p : p.replace(/\.tsx$/, ".jsx").replace(/\.ts$/, ".js"));
  return {
    folders,
    uiDir: L.dir("button"),
    flowFiles: {
      component: js(L.path("userList")),
      hook: js(L.path("useUsers")),
      service: js(L.path("usersApi")),
      client: js(L.path("apiClient")),
    },
    chatFiles: ctx.ai ? { panel: js(L.path("chatPanel")), hook: js(L.path("useChat")) } : null,
  };
}

/** Data hooks and global stores shared by React (web) and React Native (Expo). */
export function writeReactState(ctx, L, { serviceName, useQuery, useZustand, useRedux, next = false }) {
  const { project, prefix, fe } = ctx;
  const mod = (role, code, opts) => project.code(prefix + L.path(role), code, fe.language, opts);
  const imp = (role) => L.import(role);

  mod(
    "useUsers",
    useQuery
      ? `
    import { useQuery } from "@tanstack/react-query";
    import { ${serviceName} } from "${imp("usersApi")}";

    export function useUsers() {
      const query = useQuery({ queryKey: ["users"], queryFn: ${serviceName}.list });
      return { users: query.data ?? [], isLoading: query.isLoading, error: query.error, refetch: query.refetch };
    }
    `
      : `
    import { useCallback, useEffect, useState } from "react";
    import { ${serviceName} } from "${imp("usersApi")}";
    import type { User } from "${imp("userTypes")}";

    export function useUsers() {
      const [users, setUsers] = useState<User[]>([]);
      const [isLoading, setIsLoading] = useState(true);
      const [error, setError] = useState<Error | null>(null);

      const refetch = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
          setUsers(await ${serviceName}.list());
        } catch (err) {
          setError(err instanceof Error ? err : new Error(String(err)));
        } finally {
          setIsLoading(false);
        }
      }, []);

      useEffect(() => {
        void refetch();
      }, [refetch]);

      return { users, isLoading, error, refetch };
    }
    `
  );
  // Hooks are client-only; the directive lets Server Components import the feature's index safely.
  if (next) {
    const hookFile = [...project.files.keys()].find((f) => f.startsWith(prefix + L.path("useUsers").replace(/\.ts$/, "")));
    project.files.set(hookFile, `"use client";\n\n${project.files.get(hookFile)}`);
  }

  if (useZustand) {
    mod(
      "usersStore",
      `
      import { create } from "zustand";

      interface UsersState {
        selectedUserId: string | null;
        selectUser: (id: string | null) => void;
      }

      export const useUsersStore = create<UsersState>()((set) => ({
        selectedUserId: null,
        selectUser: (id) => set({ selectedUserId: id }),
      }));
      `
    );
  }

  if (useRedux) {
    mod(
      "usersSlice",
      `
      import { createSlice } from "@reduxjs/toolkit";
      import type { PayloadAction } from "@reduxjs/toolkit";

      interface UsersState {
        selectedUserId: string | null;
      }

      const initialState: UsersState = { selectedUserId: null };

      export const usersSlice = createSlice({
        name: "users",
        initialState,
        reducers: {
          selectUser(state, action: PayloadAction<string | null>) {
            state.selectedUserId = action.payload;
          },
        },
      });

      export const { selectUser } = usersSlice.actions;
      export default usersSlice.reducer;
      `
    );
    mod(
      "reduxStore",
      `
      import { configureStore } from "@reduxjs/toolkit";
      import { useDispatch, useSelector } from "react-redux";
      import usersReducer from "${imp("usersSlice")}";

      // A factory instead of a singleton, so every app instance (and SSR request) gets its own store.
      export const makeStore = () => configureStore({ reducer: { users: usersReducer } });

      export type AppStore = ReturnType<typeof makeStore>;
      export type RootState = ReturnType<AppStore["getState"]>;
      export type AppDispatch = AppStore["dispatch"];

      export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
      export const useAppSelector = useSelector.withTypes<RootState>();
      `
    );
  }
}

/** useChat(): conversation state for the AI chat feature. */
export function writeUseChat(ctx, L, { chatService, next = false }) {
  const { project, prefix, fe } = ctx;
  project.code(
    prefix + L.path("useChat"),
    `
    ${next ? '"use client";\n' : ""}
    import { useState } from "react";
    import { ${chatService} } from "${L.import("chatApi")}";
    import type { ChatMessage } from "${L.import("chatTypes")}";

    /** Keeps the conversation and sends the whole history to /api/chat on every turn. */
    export function useChat() {
      const [messages, setMessages] = useState<ChatMessage[]>([]);
      const [isSending, setIsSending] = useState(false);
      const [error, setError] = useState<Error | null>(null);

      async function send(text: string) {
        const content = text.trim();
        if (!content || isSending) return;
        const history: ChatMessage[] = [...messages, { role: "user", content }];
        setMessages(history);
        setIsSending(true);
        setError(null);
        try {
          const { reply } = await ${chatService}.send(history);
          setMessages([...history, { role: "assistant", content: reply }]);
        } catch (err) {
          setError(err instanceof Error ? err : new Error(String(err)));
        } finally {
          setIsSending(false);
        }
      }

      return { messages, isSending, error, send, reset: () => setMessages([]) };
    }
    `,
    fe.language
  );
}
