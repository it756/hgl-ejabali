// Runs the k6 journeys against the load-test API and writes a short report.
//
//   node load-tests/run-load-test.mjs --label baseline
//   node load-tests/run-load-test.mjs --label smoke --vus 10 --ramp 10s --hold 30s
//
// Expects the stack (docker compose up -d) and the API
// (node load-tests/run-medusa.mjs start) to be running.
import { spawn, spawnSync } from "node:child_process"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url))
const rawDir = path.join(here, "results", "raw")
mkdirSync(rawDir, { recursive: true })

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? fallback : args[index + 1]
}

const label = option("label", "run")
const baseUrl = option("base-url", "http://host.docker.internal:9100")
// The journeys identify each simulated shopper the way the storefront does.
const stackSecret =
  readFileSync(path.join(here, "loadtest.env"), "utf8").match(/^STOREFRONT_SHARED_SECRET=(.*)$/m)?.[1].trim() ?? ""
const k6Env = {
  BASE_URL: baseUrl,
  VUS: option("vus", "150"),
  RAMP: option("ramp", "2m"),
  HOLD: option("hold", "5m"),
  COUNTRY: option("country", "de"),
  SHOPPER_IP_SECRET: option("shopper-secret", stackSecret),
}

const psql = (sql) => {
  const result = spawnSync(
    "docker",
    ["compose", "exec", "-T", "postgres", "psql", "-U", "postgres", "-d", "ejabali_loadtest", "-At", "-F", "\t", "-c", sql],
    { cwd: here, encoding: "utf8" }
  )
  if (result.status !== 0) {
    throw new Error(`psql failed: ${result.stderr}`)
  }
  return result.stdout.trim()
}

k6Env.PUBLISHABLE_KEY =
  option("publishable-key", "") ||
  psql("select token from api_key where type = 'publishable' and revoked_at is null and deleted_at is null limit 1")

if (!k6Env.PUBLISHABLE_KEY) {
  console.error("No publishable key found; run the base seed first.")
  process.exit(1)
}

psql("create extension if not exists pg_stat_statements")
psql("select pg_stat_statements_reset()")

// Connection use is sampled from outside the API, so it costs the API nothing.
const connections = { maxTotal: 0, maxActive: 0, samples: 0 }
const sampler = setInterval(() => {
  try {
    const [total, active] = psql(
      "select count(*), count(*) filter (where state = 'active') from pg_stat_activity where datname = 'ejabali_loadtest' and pid <> pg_backend_pid()"
    )
      .split("\t")
      .map(Number)
    connections.maxTotal = Math.max(connections.maxTotal, total)
    connections.maxActive = Math.max(connections.maxActive, active)
    connections.samples++
  } catch {
    // a missed sample is not worth stopping the run for
  }
}, 5000)

const dockerArgs = [
  "run",
  "--rm",
  "--add-host=host.docker.internal:host-gateway",
  "-v",
  `${path.join(here, "k6")}:/scripts:ro`,
  "-v",
  `${rawDir}:/results`,
  ...Object.entries(k6Env).flatMap(([key, value]) => ["-e", `${key}=${value}`]),
  "grafana/k6",
  "run",
  "--quiet",
  "/scripts/journeys.js",
]

const started = Date.now()
const k6 = spawn("docker", dockerArgs, { stdio: "inherit" })

k6.on("exit", (code) => {
  clearInterval(sampler)

  let summary
  try {
    summary = JSON.parse(readFileSync(path.join(rawDir, "summary.json"), "utf8"))
  } catch {
    console.error("k6 produced no summary.")
    process.exit(code || 1)
  }

  const metric = (name) => summary.metrics[name]?.values
  const round = (value) => (typeof value === "number" ? Math.round(value) : null)
  const trend = (name) => {
    const values = metric(name)
    return values
      ? { median: round(values.med), p95: round(values["p(95)"]), p99: round(values["p(99)"]), max: round(values.max), count: values.count }
      : null
  }

  const endpoints = {}
  for (const name of Object.keys(summary.metrics)) {
    const match = name.match(/^http_req_duration\{name:(.+)\}$/)
    if (match) {
      const failed = metric(`http_req_failed{name:${match[1]}}`)?.rate ?? 0
      endpoints[match[1]] = { ...trend(name), failedRate: Math.round(failed * 10000) / 10000 }
    }
  }

  const slowest = psql(
    "select round(total_exec_time)::bigint, calls, round(mean_exec_time::numeric, 1), left(regexp_replace(query, '\\s+', ' ', 'g'), 160) from pg_stat_statements order by total_exec_time desc limit 8"
  )
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [totalMs, calls, meanMs, query] = line.split("\t")
      return { totalMs: Number(totalMs), calls: Number(calls), meanMs: Number(meanMs), query }
    })

  const report = {
    label,
    ranAt: new Date(started).toISOString(),
    settings: { vus: Number(k6Env.VUS), ramp: k6Env.RAMP, hold: k6Env.HOLD },
    requests: metric("http_reqs")?.count ?? 0,
    requestsPerSecond: Math.round((metric("http_reqs")?.rate ?? 0) * 10) / 10,
    failedRate: Math.round((metric("http_req_failed")?.rate ?? 0) * 10000) / 10000,
    rateLimited: metric("rate_limited")?.count ?? 0,
    reads: trend("http_req_duration{kind:read}"),
    writes: trend("http_req_duration{kind:write}"),
    endpoints,
    connections,
    slowestStatements: slowest,
    thresholdsPassed: code === 0,
  }

  writeFileSync(path.join(here, "results", `${label}.json`), `${JSON.stringify(report, null, 2)}\n`)

  const row = (name, t) =>
    t
      ? `${name.padEnd(20)} ${String(t.median).padStart(7)} ${String(t.p95).padStart(7)} ${String(t.p99).padStart(7)} ${String(t.count).padStart(7)}${t.failedRate ? `  ${(t.failedRate * 100).toFixed(1)}% failed` : ""}`
      : ""
  console.log(`\n${label}: ${report.requests} requests, ${report.requestsPerSecond}/s, ${(report.failedRate * 100).toFixed(2)}% failed, ${report.rateLimited} rate limited`)
  console.log(`connections: max ${connections.maxTotal} open, ${connections.maxActive} active (${connections.samples} samples)`)
  console.log(`${"".padEnd(20)} ${"med ms".padStart(7)} ${"p95 ms".padStart(7)} ${"p99 ms".padStart(7)} ${"count".padStart(7)}`)
  console.log(row("all reads", report.reads))
  console.log(row("all writes", report.writes))
  for (const name of Object.keys(endpoints).sort()) {
    console.log(row(name, endpoints[name]))
  }
  process.exit(code ?? 1)
})
