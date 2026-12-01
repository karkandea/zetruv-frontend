# Zetruv Frontend — agent instructions

- Use Buildkite hosted CI (zetruv-frontend-build) for branch dev; keep feature work on isolated branches.
- Never run npm install, npm ci, or frontend production builds on the VPS as a deployment fallback.
- DEV deployment must consume a successful Buildkite artifact for the exact current dev commit, with all artifact checksums verified.
- Keep the existing main → staging release path separate until its hosted build and artifact delivery are verified.
- Do not deploy from pilot branches, stale commits, incomplete artifacts, or failed builds.
- Preserve DEV/staging API environment guards, release rollback, smoke checks, and static asset permissions.
- Do not add secrets, .env files, customer data, or local build output to Git.
