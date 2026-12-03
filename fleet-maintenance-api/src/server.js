import http from "node:http";
import app from "./app.js";
import pool from "./db/pool.js";
import env from "./config/env.js";

const server = http.createServer(app);

server.listen(env.port, () => {
  console.log(`Fleet Maintenance API listening on port ${env.port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received; shutting down`);
  server.close(async (error) => {
    if (error) {
      console.error("HTTP server shutdown failed:", error);
      process.exitCode = 1;
    }

    try {
      await pool.end();
    } catch (poolError) {
      console.error("PostgreSQL pool shutdown failed:", poolError);
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
