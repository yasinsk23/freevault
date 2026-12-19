import { copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const workerDir = path.resolve(scriptDir, "..");
const source = path.resolve(workerDir, "..", "backend", "app", "direct_downloads.json");
const destination = path.resolve(workerDir, "src", "data", "direct_downloads.json");

await copyFile(source, destination);
console.log(`Synced direct download catalog to ${destination}`);
