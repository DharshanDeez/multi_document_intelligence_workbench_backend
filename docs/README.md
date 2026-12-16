# Backend documentation

Install, run, and configure the API from the [backend README](../README.md).

These notes describe the whole workbench and the Node.js API.

The common architecture and flows are also kept in `frontend/docs`.

Read in this order:

1. [Architecture](./architecture.md) — common system design and the API role
2. [Flows](./flows.md) — common product path and the API steps
3. [Project structure](./structure.md)
4. [Database schema](./schema.md)
5. [Errors](./errors.md)
6. [Tradeoffs and limitations](./tradeoffs-and-limitations.md)

The live schema is [`../src/infrastructure/db/schema.sql`](../src/infrastructure/db/schema.sql). A copy of the same statements is in [`schema.sql`](./schema.sql).
Environment keys are listed in [`../.env.example`](../.env.example).
Sample synthetic files are in [`../sample-docs`](../sample-docs).
There is no customer seed data. Startup applies the schema to an empty SQLite file.
