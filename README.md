# SiteLog

A crew time tracker built as a Progressive Web App. Log worker activity by cost
code, then export a CSV for budgeting and payroll. Designed for use one-handed
on site.

Features:
- Live timers + duration entry
- Customisable workers and cost codes (pre-loaded with substation defaults)
- Daily summary with cost-code breakdown
- CSV export with optional wage cost calculation
- Installable on iPhone and Android home screens
- Works offline once installed
- All data stored locally on your device

## Setup (one time)

You need [Node.js](https://nodejs.org) installed (the LTS version is fine).
Open a terminal in this folder and run:

```
npm install
```

This downloads dependencies into `node_modules`. Takes a couple of minutes.

## Run it locally first

```
npm run dev
```

Open the URL it prints (usually `http://localhost:5173`) in your browser.
Edit, refresh, repeat. When you're happy with it, deploy.

## Deploy to Vercel (free, recommended)

Vercel hosts the app on the public internet so you can install it on your phone.

### Option A — drag and drop (no GitHub needed)

1. Build the app:
   ```
   npm run build
   ```
   This creates a `dist/` folder.

2. Go to [vercel.com](https://vercel.com) and create a free account.

3. Click **Add New… → Project**, then choose **Browse all templates →
   Other → Deploy** (or use the deploy button on the Vercel dashboard for
   uploading a folder). On the upload screen, drag the entire `dist` folder in.

4. Vercel gives you a URL like `sitelog-xyz.vercel.app`. That's your app.

### Option B — GitHub auto-deploy (recommended for ongoing edits)

This way, anytime you push code changes, Vercel rebuilds and deploys
automatically.

1. Create a GitHub account at [github.com](https://github.com) if you don't
   have one.

2. Create a new repo (e.g. `sitelog`). Don't initialise it with a README.

3. In a terminal in this folder:
   ```
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/sitelog.git
   git push -u origin main
   ```

4. Go to [vercel.com](https://vercel.com), sign in with GitHub.

5. Click **Add New… → Project**, pick your `sitelog` repo, click **Deploy**.

6. Vercel detects it's a Vite project and builds it automatically. After
   ~30 seconds you get a URL.

## Install on your phone

Once your app is deployed and you've got a Vercel URL:

### iPhone (Safari)
1. Open the Vercel URL in **Safari** (not Chrome — only Safari can install
   PWAs on iOS).
2. Tap the **Share** button (square with up arrow).
3. Scroll down and tap **Add to Home Screen**.
4. Confirm. The SiteLog icon appears on your home screen and opens fullscreen.

### Android (Chrome)
1. Open the Vercel URL in Chrome.
2. Tap the menu (three dots) → **Install app** or **Add to Home screen**.
3. Confirm. The icon appears in your app drawer like a native app.

## Custom domain (optional)

Vercel gives you a `*.vercel.app` URL by default. If you want something
nicer (e.g. `sitelog.yourdomain.com`), buy a domain from any registrar and
add it in your Vercel project settings → Domains.

## Where is my data stored?

Everything (workers, cost codes, time entries) is stored in your phone's
browser via `localStorage`. Nothing is sent to a server. Clearing your
browser data will wipe the app's data — so export CSVs regularly.

Each device has its own data. There's no sync between phone and laptop
unless you add it later (would require a backend).

## Stack

- React 18 + Vite
- Tailwind CSS
- lucide-react icons
- IBM Plex Sans / IBM Plex Mono (bundled, works offline)
- vite-plugin-pwa for service worker + manifest
