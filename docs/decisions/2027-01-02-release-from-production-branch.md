# Release from a production branch
Status: proposed
Context: merging to `main` deployed the live site, so work could not be merged without releasing it.
Decision: Netlify deploys from the `production` branch. The dev lead releases by fast-forwarding `production` to `main`. A migration the new code needs is still applied before merging; one that would break the live code is applied right after the release.
Consequences: merged work is not live until a release, and a release takes everything on `main`. `main` must always be safe to release. Don't force push `production`. This changes when migrations are applied, not who applies them (`2027-01-01-contributors-push-migrations.md`).
