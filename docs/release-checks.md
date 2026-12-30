# Beatle release checks

## What runs automatically

- Pull requests targeting main and pushes to main run the [release checks](https://github.com/Hardikgarg987/Beatle/actions/workflows/release.yml). The same checks run on Mondays at 04:37 UTC to catch newly published dependency advisories.
- The frontend job audits the complete npm lockfile, installs without lifecycle scripts, enforces clean lint and builds the production app. Chromium checks the comparison, replay controls, keyboard dismissal, mobile layout, theme persistence and absence of demo API requests. The local production build must reject all four live operations.
- The backend job audits the Python lock, checks the approved file list, builds the container and runs the offline tests with no network or writable application files. The checks use no model keys.
- The [deployment monitor](https://github.com/Hardikgarg987/Beatle/actions/workflows/monitor.yml) runs daily at 05:17 UTC and after frontend changes on main. It checks Vercel's deployment status on pushes, then fetches the demo and its CSS and JavaScript. A separate job checks anonymous access denial and authenticated Space metadata. A sleeping private Space is healthy. The monitor never wakes the model backend or submits prompts.
- Failures appear in GitHub Actions. Delivery of notifications follows each user's GitHub settings. These checks do not change branch rules or Vercel's automatic deployment settings.

## Maintenance

Run the release workflow manually after changing dependencies. Use npm ci in frontend and keep package-lock.json in the same commit as package.json. To update Python dependencies, edit backend/requirements.in and run this from backend with uv 0.12.10 or later.

    uv pip compile requirements.in --universal --python-version 3.11 --generate-hashes --output-file requirements.txt --upgrade

Review the resolved changes. Add any intentional new backend files to .github/space-files.txt in Git tree order. The private deployment workflow reruns the container checks and must be dispatched from main. Leave the optional live test unchecked for routine updates.

## Responding to failures

Check the failing job and commit before retrying. For an advisory, patch the dependency and rerun both release jobs. For a failed Vercel deployment, verify the production revision and restore the previous working deployment if necessary. For a privacy failure, confirm Space visibility immediately and keep public submissions disabled. A metadata failure may also indicate an expired deployment credential. Use a manual synthetic check only when real provider access needs testing.

Keep live requests paused until shared metering, billing settings and hosted database permissions have been reviewed.
