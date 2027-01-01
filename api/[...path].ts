import { createApp } from "../server/src/app.js";
import { parseConfig } from "../server/src/config.js";

// Vercel routes /api/* through this single Express function. A new deployment
// picks up the project environment variables added after the previous build.
// Secrets are read
// only from server-side environment variables; never expose them as VITE_*.
const app = createApp(parseConfig());

export default app;
