# Deploying FundForge — Backend on Render, Frontend on Vercel

Your database is already live on MongoDB Atlas, so there's nothing to do there.

## Part 1 — Push your code to GitHub

Render and Vercel both deploy by connecting to a GitHub repo.

1. Create two repos on GitHub (or one repo with `backend/` and `frontend/` folders — either works):
   - `crowdfunding-backend`
   - `crowdfunding-frontend`
2. From your project folder:
   ```powershell
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/crowdfunding-backend.git
   git push -u origin main
   ```
   Do the same for the frontend if it's a separate repo. **Do not commit your `.env` file** — the `.gitignore` I added already excludes it.

## Part 2 — Deploy the backend on Render

1. Go to **[render.com](https://render.com)** → sign up / log in
2. **New +** → **Web Service**
3. Connect your GitHub account and select the `crowdfunding-backend` repo
4. Configure:
   - **Name:** `crowdfunding-backend` (this becomes part of your URL)
   - **Region:** closest to you
   - **Branch:** `main`
   - **Root Directory:** leave blank (or `backend` if it's a subfolder in a combined repo)
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
5. Under **Environment Variables**, add every value from your `.env` file one by one:
   ```
   MONGO_URI          = (your real Atlas connection string)
   JWT_SECRET          = (your real secret)
   JWT_EXPIRES_IN      = 7d
   CLOUDINARY_CLOUD_NAME
   CLOUDINARY_API_KEY
   CLOUDINARY_API_SECRET
   RAZORPAY_KEY_ID
   RAZORPAY_KEY_SECRET
   CLIENT_URL          = (leave a placeholder for now, e.g. http://localhost:5500 — you'll update this in Part 4)
   ```
6. Click **Create Web Service**. Render will build and deploy — takes a few minutes.
7. Once live, you'll get a URL like:
   ```
   https://crowdfunding-backend.onrender.com
   ```
8. Test it:
   ```
   https://crowdfunding-backend.onrender.com/api/health
   ```
   Should show `{"status":"ok",...}`.

**Note on Atlas Network Access:** since Render's servers don't have a fixed IP on the free tier, make sure your MongoDB Atlas **Network Access** list still has `0.0.0.0/0` allowed (which you already set up).

**Free tier heads-up:** Render's free web services spin down after 15 minutes of inactivity and take ~30-50 seconds to wake up on the next request. That's normal — not a bug — if your first request after idling feels slow.

## Part 3 — Update your frontend's API URL

In `index.html`, find this line near the top of the `<script type="text/babel">` section:
```js
const API_BASE = 'http://localhost:5000/api';
```
Change it to your real Render URL:
```js
const API_BASE = 'https://crowdfunding-backend.onrender.com/api';
```

## Part 4 — Deploy the frontend on Vercel

1. Go to **[vercel.com](https://vercel.com)** → sign up / log in
2. **Add New** → **Project** → import your `crowdfunding-frontend` repo
3. Since this is a single static `index.html` (no build step needed), set:
   - **Framework Preset:** Other
   - **Build Command:** leave blank
   - **Output Directory:** leave as `.` (root)
4. Click **Deploy**
5. You'll get a URL like:
   ```
   https://crowdfunding.vercel.app
   ```

## Part 5 — Close the loop: update CORS on the backend

Go back to Render → your service → **Environment** → update `CLIENT_URL` to your real Vercel URL:
```
CLIENT_URL=https://crowdfunding.vercel.app
```
Render will auto-redeploy with the new value.

If you still want to test locally at the same time, use a comma-separated list:
```
CLIENT_URL=https://crowdfunding.vercel.app,http://127.0.0.1:5500
```

## Part 6 — Final check

Visit your live Vercel URL and test the same things you tested locally:
- Projects load
- Sign up / log in
- Create a project
- Post a comment
- Try funding (still needs real Razorpay keys to fully complete)

---

### Quick troubleshooting
- **Blank page / projects don't load on Vercel** → open DevTools Console; if you see a CORS error, double-check `CLIENT_URL` on Render matches your Vercel URL *exactly* (no trailing slash).
- **"Cannot reach the backend"** → your Render service may be asleep (free tier); wait ~40s and retry, or check the Render dashboard logs for a crash.
- **Atlas connection refused** → double check `0.0.0.0/0` is still in your Network Access list.
