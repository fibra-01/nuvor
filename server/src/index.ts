import "dotenv/config";
import fs from "node:fs";
import path from "node:path";

import { createApp } from "./app.js";
import { parseConfig, type AppConfig } from "./config.js";

let config: AppConfig;

try {
  config = parseConfig();
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Invalid server configuration.",
  );
  process.exit(1);
}

const staticDir = path.resolve(process.cwd(), "dist");
const serveFrontend =
  config.nodeEnv === "production" &&
  fs.existsSync(path.join(staticDir, "index.html"));

const app = createApp(config, serveFrontend ? { staticDir } : {});

const server = app.listen(config.port, () => {
  console.log(`NUVOR API running on http://localhost:${config.port}`);
  if (serveFrontend) {
    console.log("Serving the built NUVOR frontend from dist/");
  }
});

server.headersTimeout = 15_000;
server.requestTimeout = Math.max(config.ai.timeoutMs + 5_000, 35_000);
server.on("error", (error) => {
  console.error("NUVOR API failed to start:", error.message);
  process.exit(1);
});

function shutdown(signal: string) {
  console.log(`Received ${signal}. Shutting down NUVOR API.`);

  server.close((error) => {
    if (error) {
      console.error("Error while shutting down NUVOR API:", error.message);
      process.exit(1);
    }
    process.exit(0);
  });

  setTimeout(() => {
    console.error("Forced shutdown after timeout.");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
