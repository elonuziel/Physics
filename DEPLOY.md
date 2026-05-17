# Deploying to GitHub Pages

A step-by-step guide to putting the 3-Body Coulomb Simulator live on the internet for free using GitHub Pages. No server, no build step — just static files.

---

## What You'll Need

- A [GitHub account](https://github.com/join) (free)
- [Git](https://git-scm.com/downloads) installed on your computer
- This project folder already on your local machine ✓

---

## Step 1 — Create a GitHub Repository

1. Go to [github.com/new](https://github.com/new)
2. Fill in:
   - **Repository name:** `Physics` *(or any name you like)*
   - **Visibility:** Public *(required for free GitHub Pages)*
   - Leave "Initialize repository" **unchecked** — you already have the files
3. Click **Create repository**
4. Copy the repository URL shown (e.g. `https://github.com/YourUsername/Physics.git`)

---

## Step 2 — Push Your Code

Open a terminal / PowerShell in the `Physics/` folder:

```powershell
# Navigate to your project root
cd "C:\Users\Elon\Documents\GitHub\Physics"

# Initialize git (if not already done)
git init

# Add all files
git add .

# First commit
git commit -m "Initial commit: Coulomb 3-Body Simulator"

# Link to GitHub
git remote add origin https://github.com/YourUsername/Physics.git

# Push
git push -u origin main
```

> **Tip:** If the push asks for authentication, use your GitHub username and a [Personal Access Token](https://github.com/settings/tokens) (not your password).

---

## Step 3 — Enable GitHub Pages

1. On GitHub, open your repository
2. Click the **Settings** tab (⚙️)
3. In the left sidebar, click **Pages**
4. Under **Source**, select:
   - **Branch:** `main`
   - **Folder:** `/ (root)`
5. Click **Save**

GitHub will show a banner:
> *"Your site is being published at `https://YourUsername.github.io/Physics/`"*

It usually takes **30–120 seconds** to go live.

---

## Step 4 — Access the Simulator

The URL will be:

```
https://YourUsername.github.io/Physics/3body-sim/
```

Replace `YourUsername` with your actual GitHub username and `Physics` with your repo name.

> **Share this URL** — it works on any device, any browser, with no installation.

---

## Making the Root URL Open the Simulator Directly (Optional)

If you want `https://YourUsername.github.io/Physics/` to open the simulator automatically (without `/3body-sim/`), add a redirect file at the repo root:

**Create `Physics/index.html`:**
```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta http-equiv="refresh" content="0; url=./3body-sim/">
  <title>Redirecting…</title>
</head>
<body>
  <p>Redirecting to <a href="./3body-sim/">3-Body Simulator</a>…</p>
</body>
</html>
```

Then push it:
```powershell
git add index.html
git commit -m "Add root redirect to 3body-sim"
git push
```

---

## Updating the Site Later

After you make changes locally:

```powershell
git add .
git commit -m "Describe what you changed"
git push
```

GitHub Pages automatically re-deploys within ~30 seconds.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Page shows a 404 error | Wait 2 minutes and refresh — first deploy can be slow |
| Styles missing / JS not loading | Make sure all paths in `index.html` are **relative** (they already are: `js/simulation.js`, `style.css`) — not absolute |
| "Repository not found" on push | Double-check the remote URL: `git remote -v` |
| Push rejected | Run `git pull origin main --rebase` first, then push again |
| Changes not showing | Hold `Ctrl+Shift+R` to hard-refresh (bypass browser cache) |
| Pages option not visible | Your repository must be **Public** for free Pages |

---

## Using a Custom Domain (Optional)

If you own a domain (e.g. `mycoolphysics.com`):

1. In **Settings → Pages → Custom domain**, enter your domain
2. At your DNS provider, add a CNAME record:
   ```
   www  →  YourUsername.github.io
   ```
3. Check **Enforce HTTPS** once the DNS propagates (up to 24h)

---

## Quick Reference

```
Local file:   C:\Users\Elon\Documents\GitHub\Physics\3body-sim\index.html
GitHub repo:  https://github.com/YourUsername/Physics
Live URL:     https://YourUsername.github.io/Physics/3body-sim/
```
