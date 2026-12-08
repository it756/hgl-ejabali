// Runs a Medusa CLI command against the local load-test stack.
//
//   node load-tests/run-medusa.mjs db:migrate
//   node load-tests/run-medusa.mjs exec ./src/scripts/seed.ts
//   node load-tests/run-medusa.mjs start
//   node load-tests/run-medusa.mjs --no-redis start
//
// Values from loadtest.env are set on the child process, where they take
// precedence over the project's .env (dotenv never overrides existing keys).
import { spawn } from "node:child_process"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url))
const apiDir = path.resolve(here, "..")

const parseEnvFile = (file) => {
  const values = {}
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)
    if (match) {
      values[match[1]] = match[2].trim()
    }
  }
  return values
}

const args = process.argv.slice(2)
const env = { ...process.env, ...parseEnvFile(path.join(here, "loadtest.env")) }

const flag = (name) => {
  const index = args.indexOf(name)
  if (index === -1) {
    return false
  }
  args.splice(index, 1)
  return true
}

// An empty value still counts as set, so .env cannot bring the key back.
if (flag("--no-redis")) {
  env.REDIS_ENABLED = "false"
}

if (!args.length) {
  console.error("Usage: node load-tests/run-medusa.mjs [--no-redis] <medusa command> [args]")
  process.exit(1)
}

const cli = createRequire(path.join(apiDir, "package.json")).resolve("@medusajs/cli/cli.js")

const child = spawn(process.execPath, [cli, ...args], {
  cwd: apiDir,
  env,
  stdio: "inherit",
})

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal))
}

child.on("exit", (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0))
})
