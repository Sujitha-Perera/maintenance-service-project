import http from "node:http";
import app from "./app.js";
import pool from "./db/pool.js";
import env from "./config/env.js";

const server = http.createServer(app);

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

async function startServer() {
  try {
    await pool.query("SELECT 1");
  } catch (error) {
    console.error("PostgreSQL connection failed:", error);
    try {
      await pool.end();
    } catch (poolError) {
      console.error("PostgreSQL pool shutdown failed:", poolError);
    }
    process.exitCode = 1;
    return;
  }

  console.log("PostgreSQL connection successful.");
  server.listen(env.port, () => {
    console.log(`Fleet Maintenance API listening on port ${env.port}`);
  });
}

startServer();
