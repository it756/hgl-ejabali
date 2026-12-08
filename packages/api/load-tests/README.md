# Load tests

Shopper journeys against the store API, run with k6 on a local stack. They show
where the API slows down first and whether a change made it better or worse.
They do not show production capacity: for that, point the same script at the
production host with `--base-url`.

## What is here

- `docker-compose.yml`: throwaway Postgres (port 5433) and Redis (port 6380).
- `loadtest.env`: settings for that stack. Local values only.
- `run-medusa.mjs`: runs any Medusa command against the stack.
- `seed-catalog.ts`: grows the seeded catalogue to a realistic size.
- `vary-catalog.sql`: puts some offers out of stock, makes one seller premium,
  gives some products tied prices and adds three collections, so those rules
  and pages are exercised.
- `k6/journeys.js`: the journeys, using the same requests the storefront sends.
- `run-load-test.mjs`: runs k6 in Docker and writes `results/<label>.json`.

## First run

Docker must be running. From `packages/api`:

```bash
docker compose -f load-tests/docker-compose.yml up -d
node load-tests/run-medusa.mjs db:migrate
node load-tests/run-medusa.mjs exec ./src/scripts/seed.ts
node load-tests/run-medusa.mjs exec ./load-tests/seed-catalog.ts 2000
docker compose -f load-tests/docker-compose.yml exec -T postgres psql -U postgres -d ejabali_loadtest < load-tests/vary-catalog.sql
```

The `baseline-150` and `hardened-150` results were recorded before
`vary-catalog.sql` existed and before product grids used `/store/product-winners`.

## Each run

Start the API on port 9100 and leave it running. It takes a few minutes to come up.

```bash
node load-tests/run-medusa.mjs start
```

In a second terminal:

```bash
node load-tests/run-load-test.mjs --label my-change
```

Options: `--vus 150`, `--ramp 2m`, `--hold 5m`, `--base-url <url>`.

To compare set-ups, start the API differently:

```bash
node load-tests/run-medusa.mjs --no-redis start     # everything in memory
node load-tests/run-medusa.mjs start --cluster 4    # four API processes
```

## Reading the result

Each simulated shopper does one action, then waits 3 to 5 seconds. About four
actions in five are reads. The report lists median and 95th-percentile response
times per request, the failure rate, how many requests were rate limited, the
most database connections open at once, and the statements Postgres spent the
most time on.

The run fails if 95% of reads take longer than 500 ms, 95% of writes longer than
1.5 s, or more than 1% of requests fail. A rate-limit refusal is not a failure.

The journeys call the API directly, so nothing is served from the storefront's
cache. Real traffic reaches the API less often than this.

## Clean up

```bash
docker compose -f load-tests/docker-compose.yml down -v
```
