# Admin report — emergency moderation @Sub3063 (2026-11-29)

## Account

| Field | Value |
| --- | --- |
| Display | `@Sub3063` |
| Internal anon ID | `amwywnn3ojr3t623r82` |
| Username | `anon_amwywnn3ojr3t623r82` |
| Suspension | **suspended** (tombstone profiles + permanent client/server blocklist) |

## Removal counts

| Category | Count |
| --- | --- |
| Posts removed from public view | **9** |
| Stories removed | **0** |
| ID / PEA publications removed | **0** |
| Images / videos deleted from R2 | **0** (Worker DELETE undeployed / no admin token) |
| Images / videos blocked on site media proxy | **9** (deploy required) |
| Notifications scrubbed | **15** |

Publication IDs: `4279, 4282, 4286, 4296, 4388, 4389, 4405, 4436, 4437`

## Integrity

- Other users' posts untouched.
- Coin wallets / payment ledgers not modified.
- Operation is idempotent (`scripts/purge-user-sub3063.js --execute`).

## Manual cleanup still required

These 9 media objects remain reachable on Cloudflare R2 / Worker until deleted with admin credentials:

```
1795779537699-51b140ef-bb1a-4977-b678-f0b9c48a9d0c.jpg
1795784563714-b941a7ac-f128-4621-9610-4770bf395c8f.jpg
1795788775933-17fea3f8-514e-4da7-9f9c-7de70fdf2d7d.jpg
1795811586568-1b2a7ec3-68ec-46b7-8098-65c8f0b34370.jpg
1795849215352-619c381e-625e-4674-839c-046d5891e960.jpg
1795854019651-21967c12-d29f-49c7-ad29-804c43843b29.jpg
1795880034517-f092f371-1556-4212-8b58-1c09abd50ff8.jpg
1795933407648-a2c96aaa-27d0-4f4a-8240-235e237c58f6.jpg
1795933734789-b2431b37-c696-4f5d-8f49-e42e85242d50.jpg
```

After deploying `workers/media-delete.js`, re-run:

```bash
CF_ADMIN_TOKEN=… node scripts/purge-user-sub3063.js --execute
```

Restricted evidence: `docs/MODERATION_EVIDENCE_SUB3063_2026-11-29.json`
