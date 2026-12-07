# Fuel Tracker

A minimal offline fuel log for your phone. Enter odometer, litres, and price per litre (NPR) at each fill-up. The dashboard shows mileage, cost per km, monthly spend, and a prediction for your next fill-up. It supports several vehicles.

No accounts and no server: your data stays in the browser on your device.

## Use

- **Add**: enter date, odometer, litres, and price per litre. Untick **Full tank** for a partial fill. Mileage is only measured between two full-tank fills, and partial litres count toward the next full fill.
- **Dashboard**: shows next fill-up (predicted date, odometer, litres, cost), average and last mileage, cost per km, this month's spend, average per month, totals, average gap between fills, and the latest price per litre. Tap a chart to see exact values.
- **History**: lists all fills, with a ✕ to delete one. To fix a mistake, delete the fill and add it again.
- **Vehicles**: use `+` to add a vehicle and `✎` to rename the current one.

## Backup

Your data lives only on this device. If you delete the app from your home screen or clear Safari website data, it is gone.
**History → Export** saves a `.json` backup (on iPhone, choose *Save to Files*). **Import** restores a backup and replaces everything currently in the app.

## Develop

```bash
npm test                      # unit tests (Node 20+, no install needed)
python3 -m http.server 8000   # then open http://localhost:8000
```

There is no build step and there are no dependencies. Files: `index.html`, `style.css`, `app.js` (UI), `calc.js` (math), `chart.js` (SVG charts), `sw.js` (offline), `manifest.webmanifest`.

## Deploy to GitHub Pages

1. On github.com, create a **public** repo named `fuel-tracker-pwa` (leave it empty).
2. Push this repo to it:
   ```bash
   git remote add origin https://github.com/<you>/fuel-tracker-pwa.git
   git push -u origin main
   ```
3. In the repo, go to **Settings → Pages → Build and deployment**, set Source to *Deploy from a branch*, choose branch `main` and folder `/ (root)`, then click **Save**.
4. After about a minute the app is live at `https://<you>.github.io/fuel-tracker-pwa/`.

Updates: push to `main`. The installed app picks up the new version the next time it opens with internet.

## Install on iPhone

1. Open the Pages URL in **Safari**. Other iOS browsers can't add a web app to the home screen properly.
2. Tap **Share** (square with an up arrow), then **Add to Home Screen**, then **Add**.
3. Open **Fuel** from the home screen. It runs full-screen and works offline.
