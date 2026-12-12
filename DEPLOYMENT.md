# Paws & Prizes deployment

This project is deployed as the existing Cloudflare Worker `paws-and-prizes`.

## Deployment configuration

- Wrangler configuration: `wrangler.jsonc`
- Deploy command: `npx wrangler deploy`
- Worker entry point: `src/index.js`
- Static assets: repository root, bound as `ASSETS`
- D1 binding: `DB`, using the existing `paws-and-prizes-db` database

Cloudflare runtime variables and secrets are managed in the Cloudflare dashboard and must not be committed to this repository.

Deployments should preserve the existing D1 database and its records. Do not create a replacement database or run destructive migrations as part of routine deployment.

Paid entries, checkout and payment processing are not enabled as part of this pre-launch build.
