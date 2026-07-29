const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const backendDir = path.join(repoRoot, "backend");
const clientIndex = path.join(repoRoot, "node_modules", ".prisma", "client", "index.js");

try {
  const output = execSync("npx prisma generate", {
    cwd: backendDir,
    encoding: "utf8",
    stdio: "pipe",
  });
  process.stdout.write(output);
  process.exit(0);
} catch (error) {
  const output = `${error.stdout || ""}\n${error.stderr || ""}`;
  const isWindowsEngineLock =
    process.platform === "win32" &&
    output.includes("EPERM: operation not permitted, rename") &&
    output.includes("query_engine-windows.dll.node");

  if (isWindowsEngineLock && fs.existsSync(clientIndex)) {
    process.stdout.write(error.stdout || "");
    process.stderr.write(error.stderr || "");
    console.warn("[prisma] Generate hit a Windows query-engine file lock.");
    console.warn("[prisma] Existing generated Prisma client found; continuing with TypeScript build.");
    console.warn("[prisma] To fully regenerate later, stop running Node/backend processes and run: npx prisma generate");
    process.exit(0);
  }

  process.stdout.write(error.stdout || "");
  process.stderr.write(error.stderr || "");
  process.exit(1);
}
