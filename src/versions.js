// Dependency versions written into generated projects.
// Majors are pinned to releases whose APIs the templates are written against.
export const NPM = {
  // frontend
  react: "^19.3.1",
  "react-dom": "^19.3.1",
  "@types/react": "^19.3.0",
  "@types/react-dom": "^19.3.0",
  "react-router": "^7.18.4",
  vite: "^8.3.5",
  "@vitejs/plugin-react": "^6.1.2",
  "@vitejs/plugin-vue": "^6.0.10",
  vue: "^3.5.44",
  "vue-router": "^4.6.4",
  "vue-tsc": "^3.3.13",
  "@vue/tsconfig": "^0.9.1",
  pinia: "^3.0.4",
  next: "^16.4.2",
  tailwindcss: "^4.3.3",
  "@tailwindcss/vite": "^4.3.3",
  "@tailwindcss/postcss": "^4.3.3",
  zustand: "^5.0.16",
  "@reduxjs/toolkit": "^2.13.0",
  "react-redux": "^9.3.0",
  "@tanstack/react-query": "^5.104.5",
  // Apen UI + Apen Icons (component source comes from the apen-ui dependency in package.json)
  "apen-icons": "^1.7.0",
  "class-variance-authority": "^0.7.1",
  clsx: "^2.1.1",
  "radix-ui": "^1.8.4",
  "tailwind-merge": "^3.7.3",
  "tw-animate-css": "^1.4.0",
  // mobile (Expo SDK 58 — versions from expo/bundledNativeModules.json)
  expo: "~58.1.2",
  "expo-router": "~58.0.35",
  "expo-constants": "~58.0.16",
  "expo-linking": "~58.0.17",
  "expo-status-bar": "~58.0.6",
  "react-native": "0.88.2",
  "react-native-safe-area-context": "~5.11.1",
  "react-native-screens": "~4.31.0",
  "react-native-web": "~0.21.4",
  "@expo/metro-runtime": "~58.0.19",
  "expo-react": "19.3.0",
  // AI
  "@anthropic-ai/sdk": "^1.19.0",
  // backend
  express: "^5.3.0",
  cors: "^2.8.6",
  helmet: "^8.3.0",
  morgan: "^1.12.1",
  dotenv: "^17.4.2",
  zod: "^4.6.7",
  mongoose: "^9.11.3",
  pg: "^8.23.1",
  mysql2: "^3.24.6",
  tsx: "^4.23.15",
  nodemon: "^3.1.14",
  "@types/express": "^5.0.6",
  "@types/cors": "^2.8.19",
  "@types/morgan": "^1.9.10",
  "@types/pg": "^8.23.1",
  // shared
  typescript: "^5.9.3",
  "@types/node": "^22.20.5",
  prettier: "^3.9.10",
  concurrently: "^10.0.6",
};

export const PYTHON = {
  fastapi: "fastapi[standard]>=0.115",
  sqlalchemy: "SQLAlchemy>=2.0",
  psycopg: "psycopg[binary]>=3.2",
  pymysql: "PyMySQL>=1.1",
  pydanticSettings: "pydantic-settings>=2.4",
  anthropic: "anthropic>=2.19",
};

export const NUGET = {
  anthropic: ["Anthropic", "13.*"],
};

/** Default Claude model for the generated AI chat feature (override with ANTHROPIC_MODEL). */
export const CLAUDE_MODEL = "claude-opus-5-5";

export const DOTNET_DEFAULT_MAJOR = 10;
