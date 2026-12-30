# Floviate release process

Start release work from `production` and open a pull request **into production**. A merge is the release decision. Direct pushes run CI only. Existing feature branches and `main` do not deploy.

## What runs

* Floviate CI builds the landing project, checks the standalone player and Flight bundle, runs the release tests, and tests and builds the Next.js project. It runs on pull requests and on pushes to the release branch. It has read-only repository access and no publishing credentials.
* A separate GitHub merge event in ChatGPT triggers delivery to the existing Sites. It checks the target branch, exact commit, CI job outcomes, live source and audio hashes before publishing. It skips stale commits, unchanged sites and unrelated merges. GitHub Actions by itself does not have permission to publish a Site.
* The public pages use `landing/` on floviate.com and www.floviate.com. The standalone player uses `web/public/coming-home/` as the contents of `dist/` on app.floviate.com. The rest of the Next.js project is tested only. A release with changes to both sites publishes the player first. The two publishes are independent.

## Reproduce the checks

Use Node 22 and Python 3. See `.github/workflows/floviate-ci.yml` for the clean install and build commands. From the repository root run

```sh
python3 -B -m unittest discover -s tests/release
node scripts/check-release.mjs
node scripts/build-flight.cjs --check
```

The hosted player contains 335 additional intro and Mandala MP3s. A fresh Git checkout lacks those clips. Keep them in the current player Site and verify them against `release/hosted-audio.json`. For full checks use a temporary working copy with the staged Site's complete dist directory copied into web/public/coming-home. Run

```sh
node scripts/check-release.mjs --with-media
node scripts/check-performance.cjs --audio
```

The second check needs ffmpeg. Do not put recordings, credentials, hosting configuration or build output in the repository.

## Stage and recover

Use a clean checkout of the published Site. The two JSON files below are full recursive GitHub Git Trees API responses for the Site's last released source commit and the candidate. Use the release marker at the Site source root when present. The first release starts from the verified production baseline.

```sh
python3 scripts/stage_release.py player before.json after.json /path/to/player-site
python3 scripts/stage_release.py landing before.json after.json /path/to/landing-site
```

The default is a dry run. Fetch each listed non-null blob at the exact candidate commit. Save raw bytes in a separate folder named by blob SHA, then repeat the command with `--blobs /path/to/folder`. Review the staged diff. The script checks all hashes and modes, detects drift and leaves unmapped files in place. It blocks hidden files, symlinks and landing infrastructure or server changes. Reconcile those changes separately. Never replace an entire Site from a GitHub checkout.

If checks fail, leave the current version live. Resolve the failure and merge a corrective PR into production to retry. A Git revert through a PR follows the same checks. For an urgent recovery, republish a previously verified Site version, then reconcile the release marker and GitHub before the next update. A failure on the second site may leave only the player updated.
