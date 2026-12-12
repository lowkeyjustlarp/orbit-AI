// Vercel build: builds the React app and puts it in server/public,
// which Vercel serves from its CDN. The Express API becomes a Vercel Function.
import { execSync } from "node:child_process";
import { cpSync, rmSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const clientDir = path.resolve(serverDir, "../client");
const publicDir = path.join(serverDir, "public");

const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: "inherit" });

run("npm ci --include=dev", clientDir);
run("npm run build", clientDir);

rmSync(publicDir, { recursive: true, force: true });
cpSync(path.join(clientDir, "dist"), publicDir, { recursive: true });
if (!existsSync(path.join(publicDir, "index.html"))) throw new Error("Client build has no index.html");
console.log("Copied client/dist to server/public");
