# Documentation

- [ThaiTerm migration assessment](thaiterm-data-migration-assessment.md) — preliminary file findings and safe integration steps; no implementation is authorized yet.

## Current guide

- [DAWH product and engineering guide](DAWH.md) is the current project reference.
- [คู่มือโครงสร้างไฟล์ Flow และ Feature](PROJECT_CODEBASE_GUIDE_TH.md) อธิบายรายไฟล์และ flow ปัจจุบัน (ภาษาไทย)
- [Sales และ A/R requirements](requirements/sales-ar.md): ข้อกำหนด UX/UI, ข้อตกลงที่ implement แล้ว (§8) และเรื่องที่ยังรอกำหนด (§7) For system behavior and database structure, follow the application code and active Supabase migrations; older documents may describe superseded designs.

## Historical archive

Files under [`history/`](history/) are retained as project records and are not current implementation contracts. The archive is grouped by subject:

- [`history/warehouse/`](history/warehouse/) — warehouse designs, implementation notes, status, schema snapshots, and audits.
- [`history/api/`](history/api/) — API handoff material.
- [`history/report/`](history/report/) — reports and follow-up analysis.
- [`history/superpowers/`](history/superpowers/) — dated plans and specifications.

Check the current guide, code, and migrations before relying on historical details.
