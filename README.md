# FundForge Backend

Node.js + Express + MongoDB (Mongoose) API for the crowdfunding platform.

## Setup

```bash
cd backend
npm install
cp .env.example .env   # then fill in your real values
npm run dev             # starts on http://localhost:5000 with nodemon
```

Fill in `.env`:
- `MONGO_URI` — MongoDB Atlas connection string (create a free cluster, a DB user, and allow `0.0.0.0/0` in Network Access for development)
- `JWT_SECRET` — any long random string
- `CLOUDINARY_*` — from your Cloudinary dashboard (used for project image uploads)
- `RAZORPAY_*` — from your Razorpay dashboard (used for the funding/payment flow)

Optional: seed the database with demo users/projects so the frontend has data immediately:
```bash
npm run seed
```
This creates 3 creator accounts + 1 backer account, all with password `password123`.

## Folder structure

```
backend/
├── config/         # DB, Cloudinary, Razorpay setup
├── controllers/    # route handler logic
├── middleware/     # auth (JWT), file upload, error handling
├── models/         # Mongoose schemas: User, Project, Donation, Comment
├── routes/         # Express routers
├── server.js       # app entry point
└── seed.js         # demo data loader
```

## API Reference

### Auth — `/api/auth`
| Method | Endpoint     | Auth | Description                     |
|--------|--------------|------|----------------------------------|
| POST   | `/register`  | —    | `{ name, email, password, role }` → `{ user, token }` |
| POST   | `/login`     | —    | `{ email, password }` → `{ user, token }` |
| GET    | `/me`        | ✅   | Current user profile             |
| PUT    | `/me`        | ✅   | Update `{ name, bio, profileImage }` |

### Projects — `/api/projects`
| Method | Endpoint  | Auth              | Description |
|--------|-----------|-------------------|-------------|
| GET    | `/`       | —                 | Query: `category, search, sort (trending\|newest\|ending\|funded), page, limit` |
| GET    | `/mine`   | ✅ creator/admin  | Projects owned by the logged-in user |
| GET    | `/:id`    | —                 | Single project detail |
| POST   | `/`       | ✅ creator/admin  | multipart/form-data with `image` file + project fields |
| PUT    | `/:id`    | ✅ owner/admin    | Update project fields / image |
| DELETE | `/:id`    | ✅ owner/admin    | Delete a project |

### Donations / Funding — `/api/donations`
| Method | Endpoint            | Auth | Description |
|--------|---------------------|------|-------------|
| POST   | `/order`            | ✅   | `{ projectId, amount, rewardId? }` → creates a Razorpay order |
| POST   | `/verify`           | ✅   | Verifies Razorpay signature, then updates `raisedAmount`, `backersCount`, and releases any milestones just reached |
| GET    | `/mine`             | ✅   | Backer's own contribution history |
| GET    | `/project/:projectId`| ✅ owner/admin | List of backers for a project (creator dashboard) |

### Comments — `/api/comments`
| Method | Endpoint       | Auth | Description |
|--------|----------------|------|-------------|
| GET    | `/:projectId`  | —    | List comments on a project |
| POST   | `/:projectId`  | ✅   | `{ text }` |
| DELETE | `/:id`         | ✅ author/admin | Remove a comment |

### Analytics — `/api/analytics`
| Method | Endpoint  | Auth              | Description |
|--------|-----------|-------------------|-------------|
| GET    | `/mine`   | ✅ creator/admin  | Real aggregate stats across the logged-in creator's projects: total raised/backers/views, conversion rate, daily donations (last 14 days), monthly funding (last 6 months), and a per-project breakdown. Computed live from the `Donation` and `Project` collections — no mock numbers. |

## Notes on the funding flow

1. Frontend calls `POST /api/donations/order` → gets back a Razorpay `order` + `key` to open the Razorpay checkout widget.
2. On success, Razorpay returns `razorpay_payment_id` and `razorpay_signature` to the frontend.
3. Frontend calls `POST /api/donations/verify` with those values. The backend recomputes the HMAC signature server-side — this is the step that actually confirms the payment was real, so **never** mark a donation as paid based only on a frontend callback.
4. Once verified, the project's `raisedAmount`/`backersCount` update and any milestone whose `percentage` threshold has now been crossed is marked `done`. Milestone completion here just means "the funding threshold was reached" — actually paying out to the creator's bank account is a separate manual/admin step outside this API.

## Connecting the existing frontend

The provided `index.html` currently uses in-memory mock data. To wire it to this API:
- Replace `MOCK_PROJECTS` with a `fetch('/api/projects')` call in `App`'s initial state / a `useEffect`.
- Point `AuthModal`'s submit handler at `/api/auth/login` and `/api/auth/register`, and store the returned `token` (e.g. in React state — avoid `localStorage` inside Claude artifacts, but it's fine in a real deployed app).
- Point `FundModal`'s submit handler at `/api/donations/order` → open Razorpay checkout → `/api/donations/verify`.
- Point `CreateProjectModal`'s submit handler at `POST /api/projects`.
