const { spawn } = require("child_process");
const fs = require("fs");
const net = require("net");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const mongoPath = process.env.MONGOD_PATH || "C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe";
const mongoPort = Number(process.env.MONGO_PORT || 27018);
const replicaSet = process.env.MONGO_REPLICA_SET || "rs0";
const dbPath = process.env.MONGO_DB_PATH || path.join(rootDir, "mongodb_data");

function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
    socket.setTimeout(1000, () => {
      socket.destroy();
      resolve(false);
    });
  });
}

function waitForPort(port, timeoutMs = 20000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const check = async () => {
      if (await isPortOpen(port)) {
        resolve();
        return;
      }
      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error(`MongoDB did not start on port ${port} within ${timeoutMs}ms`));
        return;
      }
      setTimeout(check, 500);
    };
    check();
  });
}

function spawnInherited(command, args, options = {}) {
  return spawn(command, args, {
    cwd: rootDir,
    stdio: "inherit",
    shell: process.platform === "win32",
    ...options,
  });
}

async function main() {
  let mongoProcess = null;

  if (await isPortOpen(mongoPort)) {
    console.log(`[dev] MongoDB already running on port ${mongoPort}.`);
  } else {
    if (!fs.existsSync(mongoPath)) {
      console.error(`[dev] MongoDB executable not found: ${mongoPath}`);
      console.error("[dev] Set MONGOD_PATH to your mongod.exe path, or install MongoDB locally.");
      process.exit(1);
    }

    fs.mkdirSync(dbPath, { recursive: true });
    console.log(`[dev] Starting MongoDB on port ${mongoPort} with replica set ${replicaSet}...`);
    mongoProcess = spawn(mongoPath, [
      "--replSet",
      replicaSet,
      "--port",
      String(mongoPort),
      "--dbpath",
      dbPath,
      "--bind_ip",
      "127.0.0.1",
    ], {
      cwd: rootDir,
      stdio: "inherit",
    });

    mongoProcess.once("exit", (code) => {
      if (code !== 0 && code !== null) {
        console.error(`[dev] MongoDB exited with code ${code}.`);
      }
    });

    await waitForPort(mongoPort);
    console.log("[dev] MongoDB is ready.");
  }

  const backend = spawnInherited("npm", ["run", "dev", "--workspace=backend"]);

  const shutdown = () => {
    if (!backend.killed) backend.kill();
    if (mongoProcess && !mongoProcess.killed) mongoProcess.kill();
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  backend.once("exit", (code) => {
    if (mongoProcess && !mongoProcess.killed) mongoProcess.kill();
    process.exit(code || 0);
  });
}

main().catch((error) => {
  console.error(`[dev] ${error.message}`);
  process.exit(1);
});
