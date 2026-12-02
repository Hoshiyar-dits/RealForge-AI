# Local Docker scaling lab

This stack gives customers a dedicated portal and account table, MySQL shared by all API replicas, Redis-backed email jobs, a separately scalable RQ mail worker, and an Nginx gateway in front of the Next.js app and API.

## Start it

1. Keep the existing `.env` file in the repository root. Set `JWT_SECRET_KEY` to a long random value and add SMTP settings if you want verification and other emails delivered.
2. Start the app: `docker compose up --build -d`.
3. Open `http://localhost:8080/customer/sign-up` to create a customer. Staff use the existing `/login` portal.
4. Run `docker compose run --rm api python -m app.seeders` if roles and permissions are not present in the database; create the supported products and technicians in the staff portal.

The first run creates a fresh MySQL volume. The existing local development database is not copied into Docker. Set `MYSQL_PASSWORD` and `MYSQL_ROOT_PASSWORD` in `.env` for non-demo use; compose has development-only defaults for a quick local run.

## Scale services

```sh
docker compose up -d --scale api=3 --scale mail-worker=3
docker compose ps
```

All API replicas use the same MySQL database and Redis queue. Redis also stores shared rate-limit state, while Nginx preserves each client IP for rate-limit accounting. Mail jobs can be handled by any RQ worker. `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `WEB_CONCURRENCY`, and `RATE_LIMIT_DEFAULT` let you tune the number of concurrent DB connections and request rate during your lab. With the defaults, each API process can open up to 10 connections; three replicas with two workers each can therefore use up to 60. The load-test profile uses a higher default request limit; reduce it when testing rate limiting itself. Scale Redis and MySQL vertically for this local lab; production needs managed/high-availability deployments and connection-pool sizing.

To watch a queue and API replica logs:

```sh
docker compose logs -f api mail-worker gateway
docker compose exec redis redis-cli LLEN mail
```

Use a load tool such as k6 against `http://localhost:8080/api/` or the authenticated customer endpoints. Start with 10 virtual users, then increase gradually while watching latency, CPU, database connections, and Redis queue depth. Avoid using an AI chat endpoint as the first load test because model quotas and hardware can dominate the result.

An authenticated k6 scenario is included. Create a customer account in the portal, then run:

```sh
CUSTOMER_EMAIL='customer@example.com' CUSTOMER_PASSWORD='your-password' docker compose --profile loadtest run --rm loadtest
```

It ramps through 10, 25, then 50 virtual users and exercises customer session, supported product catalog, and request history endpoints. Change the stages in `loadtest/customer-portal.js` to run a smaller or larger load.

The local Chroma vector store is mounted as shared disk for convenience. Do not run concurrent document-ingestion workloads across API replicas against that embedded store; move vector storage to a server deployment before measuring AI ingestion scaling. This compose stack is a development load lab, not a production HA configuration.
