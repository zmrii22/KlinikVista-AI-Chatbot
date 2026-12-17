import fs from "node:fs";
import path from "node:path";

/**
 * Fails if any tracked / source file contains something that looks like a real
 * API key or secret token. Run before every git push.
 */
const ROOT = process.cwd();
const IGNORE_DIRS = new Set(["node_modules", ".next", ".git", ".vercel"]);
const IGNORE_FILES = new Set([".env.local", ".env", "pnpm-lock.yaml"]);

const PATTERNS = [
  { name: "Google API key", re: /AIza[0-9A-Za-z\-_]{30,}/ },
  { name: "Gemini AQ key", re: /AQ\.[0-9A-Za-z\-_]{30,}/ },
  { name: "Groq key", re: /gsk_[0-9A-Za-z]{20,}/ },
  { name: "OpenAI-style key", re: /sk-[0-9A-Za-z]{20,}/ },
];

const findings = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else {
      if (IGNORE_FILES.has(entry.name)) continue;
      const content = fs.readFileSync(full, "utf8");
      for (const p of PATTERNS) {
        if (p.re.test(content)) {
          findings.push(`${path.relative(ROOT, full)} matched ${p.name}`);
        }
      }
    }
  }
}

walk(ROOT);

if (findings.length) {
  console.error("SECRET CHECK FAILED:\n" + findings.map((f) => ` - ${f}`).join("\n"));
  process.exit(1);
}
console.log("check:secrets PASS — no API keys found in source files.");
