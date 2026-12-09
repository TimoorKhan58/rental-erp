# Runbook: Disaster Recovery

## Scope

Loss of the primary PostgreSQL instance, corrupted data volume, or failed migration that cannot be rolled forward.

## Related documents

| Topic | Document |
|-------|----------|
| Backup procedure | [BACKUP.md](./BACKUP.md) |
| Restore procedure | [RESTORE.md](./RESTORE.md) |
| DB outage incident | [INCIDENT_DATABASE.md](./INCIDENT_DATABASE.md) |
| Migrations | [MIGRATIONS.md](./MIGRATIONS.md) |
| DB operations overview | [DATABASE_OPERATIONS.md](../DATABASE_OPERATIONS.md) |
| Auth/security incidents | [SECURITY_HARDENING.md](../SECURITY_HARDENING.md) (IR section) |
| Application rollback | [ROLLBACK.md](../ROLLBACK.md) |

## RTO / RPO (operator-owned)

Record targets for this deployment (examples only):

| Metric | Target (fill in) | Notes |
|--------|------------------|-------|
| **RPO** | e.g. ≤ 24 h | Driven by backup frequency (`scripts/db/backup.*` + off-host copy) |
| **RTO** | e.g. ≤ 4 h | Restore + migrate catch-up + DNS/Compose restart |

Defaults assumed by tooling: last successful compressed backup in `BACKUP_DIR` (or off-host copy).

## Checklist

1. **Declare incident** — notify stakeholders; freeze writes to any surviving replica/primary if split-brain risk exists
2. **Preserve evidence** — capture Postgres logs, last migrate status, last known-good backup filename
3. **Provision target** — new empty Postgres (same major version preferred) with credentials matching `DATABASE_URL` plan
4. **Restore** — follow [RESTORE.md](./RESTORE.md) from the chosen backup
5. **Migrate catch-up** — if app expects newer schema: `npm run db:migrate:deploy`
6. **Verify** — `db:status`, `/api/health/ready`, login, business smoke tests ([SMOKE_TESTS.md](../SMOKE_TESTS.md))
7. **Repoint** — update `DATABASE_URL` / Compose / DNS; restart app
8. **Resume traffic** — confirm Nginx upstream healthy
9. **Post-mortem** — root cause, backup gaps, improve retention/off-host copies

## Recovery testing

- [ ] Quarterly restore drill on non-production using a recent `.sql.gz`
- [ ] Time the drill; compare to RTO
- [ ] Verify `/api/health/ready` and login after restore
- [ ] Document gaps (missing off-host copy, wrong `DATABASE_URL`, etc.)

## Go-live DR gate

- [ ] Backup automation owner named
- [ ] Off-host retention confirmed
- [ ] Restore runbook accessible to on-call
- [ ] RTO/RPO written above (or in the ops wiki) and accepted by stakeholders

## Assumptions

- No managed-cloud failover or streaming replicas ship in-repo; recovery is **backup restore** oriented
- Operators are responsible for off-host backup copies and scheduler configuration
- Schema is restored from dump; Prisma migrations table must remain consistent with applied SQL
