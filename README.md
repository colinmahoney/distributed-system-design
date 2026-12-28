# JBL Distributed System Design

This repository contains the browser-based JBL DSD prototype in [`dsd-app`](./dsd-app/), the original HTML example in [`mbox-example`](./mbox-example/), and a workspace screenshot.

## Run the app locally

```powershell
cd dsd-app
npm install
npm run dev
```

See [`dsd-app/README.md`](./dsd-app/README.md) for validation commands, project status, and implementation notes.

See [`TODO.md`](./TODO.md) for planned work and open questions.

## Publish the app

Every push to `main` tests the app and publishes it to GitHub Pages at <https://colinmahoney.github.io/distributed-system-design/>. This needs **Settings > Pages > Source** set to **GitHub Actions**.
