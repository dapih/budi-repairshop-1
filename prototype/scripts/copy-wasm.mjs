import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const srcWasm = path.join(rootDir, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const publicDir = path.join(rootDir, 'public');
const destWasm = path.join(publicDir, 'sql-wasm.wasm');

if (!fs.existsSync(srcWasm)) {
  console.error(`Missing sql-wasm.wasm at ${srcWasm}. Run npm.cmd install first.`);
  process.exit(1);
}

fs.mkdirSync(publicDir, { recursive: true });
fs.copyFileSync(srcWasm, destWasm);
console.log(`Copied sql-wasm.wasm -> ${destWasm}`);
