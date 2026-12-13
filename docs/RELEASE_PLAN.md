# RentCore completion plan

**Decision · 13 December 2026** — Deliver a reliable Windows installation first. Promote the same tested rental workflows to hosted multi-business use second. Work from the dashboard V2 branch. Keep existing data, tenant boundaries, branding and permissions. V3.1 is a design proposal pending review.

## What counts as ready

A desk operator must be able to start the app, take a booking, reserve available goods, dispatch them, receive and inspect them, charge the correct amount, collect payment, close the day and recover after a PC failure. An owner must be able to trace the numbers back to orders, invoices and the ledger. A blocked transaction must explain what to do next without leaving partial writes.

The source inventory at d27035e contains 106 page files, 176 API route files and 23 database migrations. These counts measure scope only. Use the current code and repeatable checks for release decisions. The July master spec and archived roadmap predate multi-business support. For example, the reserve decision document says proposed, while the active reserve service already locks inventory and re-reads the order.

## Release 1 · Local Windows

| Order | Work and code area | Evidence to close the step | State |
| --- | --- | --- | --- |
| W1 | First run, identity, settings and starter data | Clean install, seed twice, choose the right business, sign in, restart on port 3000, catch missing templates and mismatched URLs | Passed in isolated Linux QA. Windows repeat open |
| W2 | Customer, catalog, warehouse and rental order through posting | Reconcile stock, invoice and ledger in PostgreSQL. Reject excess reservations and repeated payments. Repeat from browser controls as owner and worker | Service test passed. Browser journey open |
| W3 | Stock exceptions, hire-in, repair, maintenance, assets and supplier procurement | Verify partial dispatch and return, damaged, missing and lost goods, supplier cover and cancellation. Match physical, reserved, rented and repair quantities per warehouse | Open |
| W4 | Advances, invoices, payments, supplier bills, expenses and accounting | Reconcile deposits, staged receipts, outstanding amounts, reversals and journals. Require equal debits and credits. Compare invoice printout, cash book and P&L against the same dated fixture | Open |
| W5 | Compact dashboard and operator screens | Review one screen at a time. Check keyboard, narrow screen, Urdu product names, loading, zero data, errors, printing and role visibility. Use the measures below | Open |
| W6 | Recovery, upgrade and handover | Back up an isolated populated Windows database and uploads. Restore to a second empty target, compare tenant counts, sample invoice, ledger and attachments. Rehearse upgrade, restart and rollback. Record Windows build, versions and timings | Release blocker |

**Next integration run** — Use a dedicated Windows QA database. Follow [the operator runbook](local/LOCAL-FIRST-WINDOWS-RUNBOOK.md). Keep the current customer database separate. Create a fixture with 10 chairs and a one-day rental of 4 at PKR 100 each. Before sending, a second overlapping request for 7 must fail with 6 available. Check that dispatch leaves 6 on hand and zero reserved. Return all 4 in good condition. Stock must return to 10. Issue a PKR 400 invoice and post PKR 400 once. Check zero balance, no second posting and PKR 400 revenue with no expenses. Repeat with partial payment and a damaged item in a separate fixture. Save anonymized trace and failure details.

**Screen order** — Overview, order list and creation, availability, dispatch, receiving, inspection, invoice, payment, outstanding balances, inventory, customer and supplier records, then reports and settings. Keep worker actions available without financial cards. At 1440 × 900 prioritize overdue work before scrolling. Keep one chart per question. Paginate the catalog and preserve filters on return. Compare booked value by order creation date, earned revenue by journal date and cash by payment date. Never infer profit from bookings. Show missing comparisons explicitly. Drill down to the contributing records. Do not ship sample values. Defer quotation conversion and per-order margin until the data sources and cost allocation are verified.

## Release 2 · Hosted SaaS

1. **Business isolation and access.** Test two independent businesses through authenticated browser sessions. Exercise owner, manager, worker, accountant, viewer and platform owner permissions on direct routes, exports, downloads, notifications, background jobs and session changes. Verify plan limits and deactivation. Require zero cross-business results.
2. **Staging and resilience.** Rehearse tenant onboarding, migration, seeded reference data, HTTPS login, branded documents, backup and restore with separate staging data. Test concurrent reservations and posting retries on the selected hosted PostgreSQL version. Capture response times for large catalogs and multi-year reports.
3. **Controlled pilot.** Record release commit, monitoring, alert recipient, rollback steps, recovery results and operator acceptance. Pilot with one consenting business before wider rollout. Verify the hosted service separately from localhost. Production deployment and transfer of customer records require an explicit release decision.

## Verification log · 13 December 2026

- Baseline V2 passed 3,915 unit and 181 UI tests. The original PostgreSQL suite passed 41 tests. Existing Playwright coverage focuses on login, customer volume and users.
- On disposable PostgreSQL 16.14 with a non-superuser application role, all 23 migrations applied. A migration-only setup with the owner role lacked the order confirmation template. The new local check detected missing roles and eight templates. Seeding twice added zero duplicates on the second pass. An intentionally mismatched login URL failed the check.
- Node 22 local QA verified two-business selection and hidden password input in a terminal. A separate fresh installation returned HTTP 200 for sign-in, the protected dashboard, its summary, business insights and daily P&L. These are HTTP checks, separate from a rendered Windows browser test.
- The new [database journey](../src/modules/rental-order/application/rental-lifecycle.db.test.ts) brings the database suite to 42 passing tests. It runs through application services with a disposable business. It verifies W2's one-day example including overbooking and payment replay. It does not exercise browser permissions.
- Follow up on the PostgreSQL client warning about simultaneous queries and the existing Edge runtime warning in environment validation. Do not count a Windows restore or a hosted deployment as tested.

For every release candidate record the commit, test environment, failed checks and fixes, repeatable steps, and evidence of operator acceptance. Stop release on data loss, incorrect balances, broken permissions, failed recovery or a blocked primary workflow. Run database tests only on a throwaway migrated instance. The PR workflow includes the database suite.
