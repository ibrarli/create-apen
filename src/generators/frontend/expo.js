// React Native (Expo + Expo Router) generator. Shares the data layer and React hooks with the web
// generators, so the users/chat flow is identical: screen → hook → service → apiClient → /api.
import { layout } from "./structure.js";
import { NPM } from "../../versions.js";
import { writeDataLayer, writeChatData, ENV_GUIDE } from "./core.js";
import { writeReactState, writeUseChat } from "./react.js";

const BRAND = { blue: "#00aeef", orange: "#f15a29", text: "#171717", muted: "#737373", border: "#e5e5e5", bg: "#fafafa" };

export function generateExpo(ctx) {
  const { project, prefix, fe } = ctx;
  const ts = fe.language === "ts";
  const L = layout(fe);
  const feature = fe.structure === "feature";
  const useQuery = fe.state.includes("query");
  const useZustand = fe.state.includes("zustand");
  const useRedux = fe.state.includes("redux");
  const hasProviders = useQuery || useRedux;
  const serviceName = feature ? "usersApi" : "userService";
  const chatService = feature ? "chatApi" : "chatService";
  const code = (rel, source) => project.code(prefix + rel, source, fe.language);
  const mod = (role, source, opts) => project.code(prefix + L.path(role), source, fe.language, opts);
  const imp = (role) => L.import(role);
  const pub = (role) => (feature ? imp("featureIndex") : imp(role));

  // ── data layer + hooks (shared with React web) ──────────
  writeDataLayer(ctx, L, { serviceName, envFlavor: "expo" });
  writeReactState(ctx, L, { serviceName, useQuery, useZustand, useRedux });
  if (ctx.ai) {
    writeChatData(ctx, L, { chatService });
    writeUseChat(ctx, L, { chatService });
  }

  // ── components ──────────────────────────────────────────
  mod(
    "button",
    `
    import { Pressable, StyleSheet, Text } from "react-native";
    import type { PressableProps } from "react-native";

    interface ButtonProps extends Omit<PressableProps, "children"> {
      title: string;
    }

    export function Button({ title, disabled, style, ...props }: ButtonProps) {
      return (
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          style={(state) => [styles.root, (state.pressed || disabled) && styles.dimmed, typeof style === "function" ? style(state) : style]}
          {...props}
        >
          <Text style={styles.label}>{title}</Text>
        </Pressable>
      );
    }

    const styles = StyleSheet.create({
      root: { borderRadius: 12, backgroundColor: "${BRAND.orange}", paddingHorizontal: 16, paddingVertical: 10, alignItems: "center" },
      dimmed: { opacity: 0.6 },
      label: { color: "#fff", fontSize: 14, fontWeight: "600" },
    });
    `
  );

  mod(
    "header",
    `
    import { StyleSheet, Text, View } from "react-native";
    import { env } from "${imp("env")}";

    export function AppHeader() {
      return (
        <View style={styles.root}>
          <Text style={styles.logo}>{env.appName}</Text>
          <Text style={styles.tagline}>Scaffolded with create-apen</Text>
        </View>
      );
    }

    const styles = StyleSheet.create({
      root: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "${BRAND.border}" },
      logo: { fontSize: 18, fontWeight: "800", color: "${BRAND.text}" },
      tagline: { fontSize: 12, color: "${BRAND.muted}" },
    });
    `
  );

  mod(
    "mainLayout",
    `
    import type { ReactNode } from "react";
    import { ScrollView, StyleSheet } from "react-native";
    import { SafeAreaView } from "react-native-safe-area-context";
    import { AppHeader } from "${imp("header")}";

    /** Screen shell: safe area, header and a scrollable body. */
    export function MainLayout({ children }: { children: ReactNode }) {
      return (
        <SafeAreaView style={styles.root}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <AppHeader />
            {children}
          </ScrollView>
        </SafeAreaView>
      );
    }

    const styles = StyleSheet.create({
      root: { flex: 1, backgroundColor: "${BRAND.bg}" },
      content: { padding: 20, gap: 24 },
    });
    `
  );

  mod(
    "userCard",
    `
    import { Pressable, StyleSheet, Text } from "react-native";
    import type { User } from "${imp("userTypes")}";

    interface UserCardProps {
      user: User;
      selected?: boolean;
      onSelect?: (id: string) => void;
    }

    export function UserCard({ user, selected = false, onSelect }: UserCardProps) {
      return (
        <Pressable style={[styles.root, selected && styles.selected]} onPress={() => onSelect?.(user.id)}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.email}>{user.email}</Text>
        </Pressable>
      );
    }

    const styles = StyleSheet.create({
      root: { borderWidth: 1, borderColor: "${BRAND.border}", borderRadius: 16, backgroundColor: "#fff", padding: 16, gap: 2 },
      selected: { borderColor: "${BRAND.orange}", borderWidth: 2 },
      name: { fontWeight: "600", color: "${BRAND.text}" },
      email: { fontSize: 13, color: "${BRAND.muted}" },
    });
    `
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

  mod(
    "userList",
    `
    ${selection.imports}
    import { StyleSheet, Text, View } from "react-native";
    import { Button } from "${imp("button")}";
    import { UserCard } from "${imp("userCard")}";
    import { useUsers } from "${imp("useUsers")}";

    export function UserList() {
      const { users, isLoading, error, refetch } = useUsers();
      ${selection.body}

      return (
        <View style={styles.root}>
          <View style={styles.toolbar}>
            <Text style={styles.title}>Users</Text>
            <Button title={isLoading ? "Loading…" : "Refresh"} onPress={() => void refetch()} disabled={isLoading} />
          </View>
          {error ? (
            <Text style={styles.error}>Could not reach the API: {error.message}. Is the backend running?</Text>
          ) : users.length === 0 && !isLoading ? (
            <Text style={styles.empty}>No users yet. Create one with POST /api/users.</Text>
          ) : (
            users.map((user) => <UserCard key={user.id} user={user} selected={user.id === selectedUserId} onSelect={selectUser} />)
          )}
        </View>
      );
    }

    const styles = StyleSheet.create({
      root: { gap: 12 },
      toolbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
      title: { fontSize: 18, fontWeight: "600", color: "${BRAND.text}" },
      empty: { borderWidth: 1, borderStyle: "dashed", borderColor: "#d4d4d4", borderRadius: 16, padding: 20, textAlign: "center", color: "${BRAND.muted}" },
      error: { borderWidth: 1, borderColor: "#fecaca", borderRadius: 16, backgroundColor: "#fef2f2", padding: 16, color: "#b91c1c" },
    });
    `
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
    mod(
      "chatPanel",
      `
      import { useState } from "react";
      import { StyleSheet, Text, TextInput, View } from "react-native";
      import { Button } from "${imp("button")}";
      import { useChat } from "${imp("useChat")}";

      /** A minimal chat with Claude. The backend holds the API key; the app only calls /api/chat. */
      export function ChatPanel() {
        const { messages, isSending, error, send } = useChat();
        const [draft, setDraft] = useState("");

        function submit() {
          void send(draft);
          setDraft("");
        }

        return (
          <View style={styles.root}>
            <Text style={styles.title}>Ask Claude</Text>
            {messages.length === 0 && <Text style={styles.empty}>Say hi. Your message goes to the backend, which calls Claude.</Text>}
            {messages.map((message, index) => (
              <Text key={index} style={[styles.bubble, message.role === "user" ? styles.user : styles.assistant]}>
                {message.content}
              </Text>
            ))}
            {isSending && <Text style={[styles.bubble, styles.assistant]}>Thinking…</Text>}
            {error && <Text style={styles.error}>{error.message}</Text>}
            <View style={styles.form}>
              <TextInput
                style={styles.input}
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={submit}
                placeholder="Ask anything…"
                returnKeyType="send"
              />
              <Button title="Send" onPress={submit} disabled={isSending || !draft.trim()} />
            </View>
          </View>
        );
      }

      const styles = StyleSheet.create({
        root: { gap: 8, borderWidth: 1, borderColor: "${BRAND.border}", borderRadius: 16, backgroundColor: "#fff", padding: 16 },
        title: { fontSize: 18, fontWeight: "600", color: "${BRAND.text}" },
        empty: { color: "${BRAND.muted}" },
        bubble: { maxWidth: "85%", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, overflow: "hidden" },
        user: { alignSelf: "flex-end", backgroundColor: "${BRAND.blue}", color: "#fff" },
        assistant: { alignSelf: "flex-start", backgroundColor: "#f5f5f5", color: "${BRAND.text}" },
        error: { color: "#b91c1c" },
        form: { flexDirection: "row", gap: 8, alignItems: "center" },
        input: { flex: 1, borderWidth: 1, borderColor: "#d4d4d4", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
      });
      `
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

  // ── screens ─────────────────────────────────────────────
  mod(
    "homePage",
    `
    import { StyleSheet, Text, View } from "react-native";
    import { MainLayout } from "${imp("mainLayout")}";
    import { UserList } from "${pub("userList")}";
    ${ctx.ai ? `import { ChatPanel } from "${feature ? imp("chatIndex") : imp("chatPanel")}";` : ""}
    import { env } from "${imp("env")}";

    const STACK = ${JSON.stringify(ctx.stack)};

    export function HomeScreen() {
      return (
        <MainLayout>
          <View style={styles.hero}>
            <Text style={styles.eyebrow}>APEN APPS STARTER</Text>
            <Text style={styles.title}>{env.appName}</Text>
            <Text style={styles.lead}>
              Your app is ready. The list below is loaded through the screen → hook → service → API client flow described in
              the README.
            </Text>
            <View style={styles.chips}>
              {STACK.map((item) => (
                <Text key={item} style={styles.chip}>
                  {item}
                </Text>
              ))}
            </View>
          </View>
          <UserList />${ctx.ai ? "\n          <ChatPanel />" : ""}
        </MainLayout>
      );
    }

    const styles = StyleSheet.create({
      hero: { gap: 10 },
      eyebrow: { fontSize: 12, fontWeight: "700", letterSpacing: 1.2, color: "${BRAND.orange}" },
      title: { fontSize: 32, fontWeight: "800", color: "${BRAND.text}" },
      lead: { color: "#525252", lineHeight: 20 },
      chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
      chip: { borderWidth: 1, borderColor: "${BRAND.border}", borderRadius: 999, backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: 4, fontSize: 12, overflow: "hidden" },
    });
    `
  );

  mod(
    "notFoundPage",
    `
    import { Link } from "expo-router";
    import { StyleSheet, Text, View } from "react-native";

    export function NotFoundScreen() {
      return (
        <View style={styles.root}>
          <Text style={styles.code}>404</Text>
          <Text style={styles.text}>This screen does not exist.</Text>
          <Link href="/" style={styles.link}>
            Go home
          </Link>
        </View>
      );
    }

    const styles = StyleSheet.create({
      root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: "${BRAND.bg}" },
      code: { fontSize: 56, fontWeight: "800", color: "${BRAND.blue}" },
      text: { color: "#525252" },
      link: { color: "${BRAND.orange}", fontWeight: "600" },
    });
    `
  );

  if (hasProviders) {
    mod(
      "providers",
      `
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
      `
    );
  }

  // ── Expo Router: src/app/ holds routes only; each re-exports a screen ──
  code(
    "src/app/_layout.tsx",
    `
    import { Stack } from "expo-router";
    import { StatusBar } from "expo-status-bar";
    ${hasProviders ? `import { Providers } from "${imp("providers")}";` : ""}

    export default function RootLayout() {
      return (
        ${hasProviders ? "<Providers>" : "<>"}
          <Stack screenOptions={{ headerShown: false }} />
          <StatusBar style="dark" />
        ${hasProviders ? "</Providers>" : "</>"}
      );
    }
    `
  );
  code("src/app/index.tsx", `export { HomeScreen as default } from "${imp("homePage")}";\n`);
  code("src/app/+not-found.tsx", `export { NotFoundScreen as default } from "${imp("notFoundPage")}";\n`);

  writeExpoConfig(ctx, { ts, useQuery, useZustand, useRedux });
  return describe(ctx, L, { hasProviders, useZustand, useRedux });
}

function writeExpoConfig(ctx, { ts, useQuery, useZustand, useRedux }) {
  const { project, prefix, fe } = ctx;
  const pick = (names) => Object.fromEntries(names.filter(Boolean).map((n) => [n, NPM[n]]));
  const scripts = {
    dev: "expo start",
    start: "expo start",
    android: "expo start --android",
    ios: "expo start --ios",
    web: "expo start --web",
    // Bundles the JavaScript for every platform: a fast "does it build?" check for CI.
    build: "expo export --platform all",
    ...(ts && { typecheck: "tsc --noEmit" }),
    ...(ctx.extras.includes("prettier") && { format: "prettier --write ." }),
  };
  project.add(prefix + "package.json", {
    name: ctx.fullstack ? `${ctx.packageName}-mobile` : ctx.packageName,
    version: "0.1.0",
    private: true,
    main: "expo-router/entry",
    scripts,
    dependencies: {
      ...pick([
        "expo",
        "expo-router",
        "expo-constants",
        "expo-linking",
        "expo-status-bar",
        "@expo/metro-runtime",
        "react-native",
        "react-native-safe-area-context",
        "react-native-screens",
        "react-native-web",
      ]),
      react: NPM["expo-react"],
      "react-dom": NPM["expo-react"],
      ...pick([useQuery && "@tanstack/react-query", useZustand && "zustand", useRedux && "@reduxjs/toolkit", useRedux && "react-redux"]),
    },
    devDependencies: pick([ts && "typescript", ts && "@types/react", ctx.extras.includes("prettier") && "prettier"]),
  });

  const slug = ctx.packageName;
  const bundleId = `com.${slug.replace(/[^a-z0-9]/g, "") || "apen"}.app`;
  project.add(prefix + "app.json", {
    expo: {
      name: ctx.title,
      slug,
      scheme: slug,
      version: "1.0.0",
      orientation: "portrait",
      userInterfaceStyle: "automatic",
      ios: { supportsTablet: true, bundleIdentifier: bundleId },
      android: { package: bundleId },
      web: { bundler: "metro", output: "single" },
      plugins: ["expo-router"],
      experiments: { typedRoutes: ts },
    },
  });

  project.add(
    prefix + (ts ? "tsconfig.json" : "jsconfig.json"),
    ts
      ? {
          extends: "expo/tsconfig.base",
          compilerOptions: { strict: true, paths: { "@/*": ["./src/*"] } },
          include: ["**/*.ts", "**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts"],
        }
      : { compilerOptions: { baseUrl: ".", paths: { "@/*": ["./src/*"] } } }
  );

  if (ctx.extras.includes("env")) {
    const vars = ENV_GUIDE(ctx, "expo");
    project.add(prefix + ".env.example", vars);
    project.add(prefix + ".env", vars);
  }
  void fe;
}

function describe(ctx, L, { hasProviders, useZustand, useRedux }) {
  const fe = ctx.fe;
  const where = (role) => `src/${L.dir(role) ? L.dir(role) + "/" : ""}`;
  const folders = [["src/app/", "Expo Router routes only: `_layout`, `index`, `+not-found`. Each route re-exports a screen."]];
  const seen = new Set(["src/app/"]);
  const add = (role, text) => {
    const dir = where(role);
    if (!seen.has(dir)) folders.push([dir, text]), seen.add(dir);
  };
  if (fe.structure === "feature") {
    folders.push(["src/features/users/", "Everything about the *users* feature: `components/`, `hooks/`, `api/`, `types/`" + (useZustand || useRedux ? ", `store/`" : "") + " and a public `index` file."]);
    if (ctx.ai) folders.push(["src/features/chat/", "The AI chat feature: `ChatPanel`, `useChat`, the chat service and types."]);
    add("button", "Reusable UI primitives shared by every feature.");
    add("header", "App shell pieces (header, screen layout).");
    add("apiClient", "The `fetch` wrapper (`apiClient`).");
    add("env", "Typed access to `EXPO_PUBLIC_*` variables and the dev API host.");
  } else {
    add("button", fe.structure === "atomic" ? "**Atoms** — smallest building blocks (Button)." : "Generic UI primitives (Button).");
    add("userCard", fe.structure === "atomic" ? "**Molecules** — small groups of atoms (UserCard)." : "Domain components for users.");
    add("userList", fe.structure === "atomic" ? "**Organisms** — complex sections (UserList, AppHeader)." : "Domain components for users.");
    add("header", "Layout components (AppHeader, MainLayout).");
    add("mainLayout", fe.structure === "atomic" ? "**Templates** — screen layouts (MainLayout)." : "Layout components.");
    add("useUsers", "Custom hooks — stateful logic reused by components.");
    add("usersApi", "API services — one module per backend resource.");
    add("userTypes", "Shared TypeScript types.");
    add("apiClient", "The `fetch` wrapper (`apiClient`).");
    add("env", "Typed access to `EXPO_PUBLIC_*` variables and the dev API host.");
    if (useZustand || useRedux) add(useRedux ? "reduxStore" : "usersStore", "Global client state.");
  }
  add("homePage", fe.structure === "atomic" ? "**Screens** — templates filled with real content." : "Screen components (what each route renders).");
  if (hasProviders) add("providers", "App-wide providers (query cache, store).");

  const js = (p) => (fe.language === "ts" ? p : p.replace(/\.tsx$/, ".jsx").replace(/\.ts$/, ".js"));
  return {
    folders,
    flowFiles: {
      component: js(L.path("userList")),
      hook: js(L.path("useUsers")),
      service: js(L.path("usersApi")),
      client: js(L.path("apiClient")),
    },
    chatFiles: ctx.ai ? { panel: js(L.path("chatPanel")), hook: js(L.path("useChat")) } : null,
  };
}
