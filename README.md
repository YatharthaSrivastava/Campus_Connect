# CampusConnect

[![Next.js](https://img.shields.io/badge/Next.js-16.3-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-blue?logo=react)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express%205-green?logo=node.js)](https://nodejs.org/)
[![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas%20%2F%20Mongoose%209-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/atlas)
[![Firebase Auth](https://img.shields.io/badge/Firebase-Auth-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Cloudinary](https://img.shields.io/badge/Cloudinary-CDN-3448C5?logo=cloudinary&logoColor=white)](https://cloudinary.com/)
[![Socket.io](https://img.shields.io/badge/Socket.io-Real--Time-black?logo=socket.io)](https://socket.io/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-v4-38bdf8?logo=tailwindcss)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-ISC-purple.svg)](LICENSE)

**CampusConnect** (`Multi-Campus Connected`) is a production-ready, multi-campus peer-to-peer academic platform built for college students. It combines **Firebase Auth (Google Sign-In, email verification, and password reset)**, a **MongoDB Atlas–backed marketplace** with **Gemini Vision image verification** and **Cloudinary CDN uploads**, **persistent real-time 1-on-1 messaging**, **same-college peer skill matching**, **live study group rooms**, and a **cryptographically verified real-time in-person handshake workflow**.

---

## Live Deployment

| Layer | Host | URL |
| :--- | :--- | :--- |
| **Frontend (Next.js)** | Vercel | https://campus-connect-dusky-gamma.vercel.app |
| **Backend API & WebSockets** | Render (`render.yaml` Blueprint) | https://campusconnect-api-sbch.onrender.com |
| **API Health Check** | Render (monitored via UptimeRobot every 10 min) | https://campusconnect-api-sbch.onrender.com/health |
| **Database** | MongoDB Atlas | Cloud replica set (`campusconnect`) |
| **Media Storage** | Cloudinary | HTTPS CDN URLs (`res.cloudinary.com`) |

---

## Key Features & Current Functionality

### 1. Secure Authentication & Multi-Campus Onboarding
- **Continue with Google**: One-click Google Sign-In powered by Firebase Auth (`signInWithPopup`) with automatic profile name & avatar sync.
- **Email Verification**: Email/password sign-ups receive a Firebase verification link (`sendEmailVerification`) with a **Resend verification email** option. Unverified email accounts are blocked from full sign-in (`403 EMAIL_NOT_VERIFIED`).
- **Forgot Password / Self-Service Reset**: Built-in **Forgot password?** flow on both the Auth Modal and `/login` page sends secure reset links (`sendPasswordResetEmail`).
- **Backend Token Exchange & Legacy Compatibility**: Verified Firebase ID tokens are exchanged via `POST /api/v1/auth/verify` for app-signed JWTs (`7d` expiry), while `bcryptjs` password hashing remains available for direct/legacy accounts.
- **College-First Onboarding**: Students pick their college from the built-in directory or enter a custom institution. New accounts are prompted via `ProfileSetupPromptModal` to fill in real roll number, department, year, section, bio, and skills — no hardcoded demo peers or listings.

### 2. Persistent MongoDB Atlas Data Layer
- **7 Mongoose Collections**: `User`, `Listing`, `Conversation`, `ChatMessage`, `StudySession`, `Transaction`, and `Rating` with production compound, text, sparse unique, and `2dsphere` geospatial indexes.
- **Resilient Connection Management**: Dynamic `readyState` tracking, connection pooling (`maxPoolSize: 20`, `minPoolSize: 2`), disconnect/reconnect listeners, graceful `SIGTERM`/`SIGINT` shutdown, fail-fast startup in production, and automatic public DNS fallback for restricted local `mongodb+srv://` resolvers.
- **Preserved Transaction History**: Pending OTP handshakes expire after 15 minutes via an `expiresAt` TTL index that is `$unset` upon completion or cancellation — so completed and cancelled trade history is **never** auto-deleted.

### 3. Verified Campus Marketplace with AI Moderation & Cloud CDN
- **Direct Price-Based Listings**: Buy and sell textbooks, lab coats, drafting tools, and electronics priced in INR with condition grades, seller notes, search, category pills, and **All Status / Active / Sold** server-backed filtering.
- **Client-Side Image Compression**: Uploaded photos are automatically resized (`max 1280px`) and compressed as JPEG (`0.82` quality) in the browser via `<canvas>` to keep uploads fast and avoid `413` payload errors on mobile photos.
- **Strict Gemini Vision Moderation**: Every listing requires an image verified by `verifyListingImage()` (`server/services/imageVerifier.js`) to confirm the photo genuinely matches the item title and category — rejecting memes, blank photos, screenshots, and unrelated objects.
- **Cloudinary CDN Storage**: Verified images are uploaded via signed Cloudinary REST API (`server/services/storageService.js`), storing only lightweight `https://res.cloudinary.com/...` URLs in MongoDB.
- **Pre-Purchase 1-on-1 Chat**: Clicking **Buy Now** opens a dedicated listing chat (`ItemChatModal`) to confirm condition, negotiate price, and agree on a campus meetup spot before starting the handshake.

### 4. Real-Time 1-on-1 Direct Messaging (`/messages`)
- **Persistent MongoDB Chat**: All conversations and messages persist in `conversations` and `chatmessages` collections — history survives server restarts and device switches.
- **Unified Split Inbox**: Manage marketplace enquiries and mentor/peer DMs with search and filters (**All**, **Marketplace**, **Mentors/Peers**).
- **JWT-Authenticated Socket.io + REST Fallback**: Real-time delivery (`join_direct_chat`, `send_direct_message`, `receive_direct_message`) with `30 msgs/min` throttling and automatic REST fallback.
- **Strict Participant Authorization**: Non-participants receive `403 Forbidden` on both REST endpoints and WebSocket events.
- **One-Click Handshake Launch**: Marketplace threads include a **Verify & Buy** button to jump directly to the verification screen.

### 5. Real-Time Cryptographic Handshake & Seller Notifications (`/handshake`)
- **Database-Synced Dual Views**: Active pending handshakes load directly from `GET /api/v1/exchange/active` (not just `localStorage`), automatically opening **Seller (Show Code)** for the seller and **Buyer (Verify)** for the buyer.
- **Live Incoming Sale Alert Banner**: When a buyer clicks **Verify & Buy**, Socket.io instantly pushes `handshake_initiated` to the seller's personal room (`user_<id>`), displaying a live notification banner + badge dot in `Navbar` on **any** dashboard page with a 1-click **Show Handshake Code →** button.
- **Seller-Only Secret Protection**: The 6-digit CSPRNG OTP is stored hashed with **SHA-256** for verification and encrypted with **AES-256-GCM** solely while pending so **only the seller** can view the OTP & ephemeral signed JWT QR code (never exposed to the buyer, and `$unset` on completion/cancel).
- **Constant-Time Verification & Atomic Completion**: Uses `crypto.timingSafeEqual` with DB-persisted 5-attempt lockout, atomic `findOneAndUpdate` to prevent double-completion race conditions, real-time `transaction_completed` sync to both users, and a DB-backed **Cancel Trade** button (`POST /api/v1/exchange/cancel`).
- **Post-Exchange Ratings**: Buyers can submit 1–5 star ratings, quick endorsement tags, and written feedback (enforced unique per transaction + reviewer).

### 6. Same-College Peer Skill Exchange & Study Group Rooms
- **Same-College Peer Matching (`/skills`)**: Authenticated `/api/v1/skills/match` returns only peers from the logged-in user's campus (indexed via `collegeNameLower`), keeping private emails redacted via `sanitizePublicUser`.
- **Subject-Based Study Groups (`/study-groups`)**: Browse or host campus-scoped study rooms with subject codes, meetup spots, optional coordinates (`2dsphere` index), and live Socket.io room chat.

### 7. Security, Performance & UX
- **Zero-Trust API Hardening**: Helmet headers, production CORS origin allowlist (`FRONTEND_URL`), fail-fast `JWT_SECRET` (32+ chars in production), `ObjectId` validation, and campus Wi-Fi NAT-friendly rate limiting (per-user keys when authenticated).
- **WebSocket Authentication**: Every Socket.io connection verifies the JWT during handshake (`io.use(...)`) and derives sender identity strictly from `socket.user`.
- **Dark Grey Theme & Brand Identity**: Persistent light/dark toggle (`cc_theme` in `localStorage`) and custom `BrandLogo` icon across every page.
- **Fully Responsive Design**: Mobile-first layout (`320px+`), `dvh` viewport units, compact mobile tab bar, master-detail `/messages` toggle, 320px-safe 6-box OTP input, and scrollable modals.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Lucide React |
| **Backend API** | Node.js, Express 5 (REST API), Render (`render.yaml` Blueprint) |
| **Real-Time** | Socket.io 4 (JWT-authenticated rooms, personal alerts, DMs, study chat, handshake sync) |
| **Database** | MongoDB Atlas, Mongoose 9 (with dev-only in-memory fallback) |
| **Authentication** | Firebase Auth (Google, Email Verification, Password Reset), Firebase Admin SDK, JWT, `bcryptjs` |
| **Image Pipeline** | HTML5 `<canvas>` compression, Google Gemini Vision API (`gemini-3.5-flash-lite`), Cloudinary CDN |
| **Security** | Node `crypto` (`randomInt`, SHA-256, `timingSafeEqual`, AES-256-GCM), Helmet, Express Rate Limit, CORS allowlist |
| **Monitoring** | `/health` endpoint (DB + storage status) + UptimeRobot 10-min keep-awake monitor |

---

## Project Structure

```text
Campus_Connect/
|-- public/
|   `-- campusconnect-icon.png         # CampusConnect brand icon
|-- render.yaml                        # Render Blueprint for backend deployment
|-- server/
|   |-- config/
|   |   |-- db.js                      # MongoDB Atlas pool, listeners, DNS SRV fallback, fail-fast prod check
|   |   |-- firebase.js                # Safe Firebase Admin SDK initializer (auto-skips if unset)
|   |   `-- jwt.js                     # Centralized JWT_SECRET validator
|   |-- controllers/                   # auth, chat, exchange, marketplace, rating, skills, studyGroup, user
|   |-- middlewares/                   # JWT/Firebase auth middleware & campus-safe rate limiters
|   |-- models/                        # User, Listing, Conversation, ChatMessage, StudySession, Transaction, Rating
|   |-- routes/                        # Express routers under /api/v1
|   |-- services/
|   |   |-- cryptoService.js           # CSPRNG OTP, SHA-256, timingSafeEqual, AES-256-GCM, QR JWT
|   |   |-- imageVerifier.js           # Gemini Vision marketplace image verification
|   |   |-- storageService.js          # Signed Cloudinary CDN uploader (dev-only inline fallback)
|   |   `-- storeService.js            # MongoDB Atlas + dev fallback persistence layer
|   |-- sockets/
|   |   `-- socketHandler.js           # JWT-authenticated Socket.io rooms, DMs & live handshake events
|   |-- utils/                         # Standardized API response & email validation helpers
|   `-- server.js                      # Express + Socket.io entry point, CORS, health, graceful shutdown
|-- src/
|   |-- app/
|   |   |-- (auth)/                    # login, register, setup-profile
|   |   |-- (dashboard)/               # dashboard, marketplace, messages, skills, study-groups, handshake, profile
|   |   |-- globals.css                # Tailwind v4 styles, dark grey theme, responsive utilities
|   |   |-- layout.tsx                 # Root layout & providers
|   |   `-- page.tsx                   # Responsive landing page ("Multi-Campus Connected")
|   |-- components/                    # AuthModal, Navbar (live sale banner), ItemChatModal, BrandLogo, ThemeToggle, ProfileSetupPromptModal
|   |-- context/                       # AuthContext (Firebase + legacy fallback) & ThemeContext
|   |-- lib/                           # apiClient (Axios), firebaseClient, socket, colleges
|   `-- types/                         # Shared TypeScript interfaces
|-- tests/
|   `-- e2e_verification.js            # End-to-end API verification script
|-- .env.example                       # Complete environment variable template
|-- next.config.ts                     # Dynamic BACKEND_URL rewrite proxy & Cloudinary remotePatterns
`-- package.json                       # Unified dependencies and scripts
```

---

## Local Setup & Environment Variables

### Prerequisites
- Node.js v18+ (v20+ recommended) & npm v9+
- MongoDB Atlas cluster (`MONGODB_URI`)
- Gemini API key (`GEMINI_API_KEY`)
- *(Recommended)* Cloudinary account for image CDN
- *(Recommended)* Firebase project for Google Sign-In, Email Verification & Forgot Password

### 1. Clone & Install
```bash
git clone https://github.com/YatharthaSrivastava/Campus_Connect.git
cd Campus_Connect
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` into `.env` (backend) and `.env.local` (frontend):

```env
# ── Backend (.env) ──────────────────────────────────────────────────────────
PORT=5000
NODE_ENV=development
JSON_BODY_LIMIT=10mb

# MongoDB Atlas (required in production)
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster-host>/campusconnect?retryWrites=true&w=majority

# JWT (must be 32+ random characters in production)
JWT_SECRET=replace_with_a_strong_32_plus_char_random_secret
JWT_EXPIRES_IN=7d

# CORS allowlist (comma-separated, no trailing slash)
FRONTEND_URL=http://localhost:3000

# Gemini Vision API (strict listing image verification)
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite

# Cloudinary CDN (required in production for listing photo uploads)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Firebase Admin SDK (from Service Accounts -> Generate new private key JSON)
MOCK_AUTH=false
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY\n-----END PRIVATE KEY-----\n"

# ── Frontend (.env.local / Vercel) ──────────────────────────────────────────
BACKEND_URL=http://localhost:5000
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000

# Firebase Client SDK (enables Google Sign-In, Email Verification & Forgot Password)
NEXT_PUBLIC_FIREBASE_API_KEY=your_web_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_APP_ID=your_web_app_id
```

> Never commit `.env`, `.env.local`, or Firebase service account `.json` files to Git.

### 3. Run Locally
Open two terminals from the repository root:

```bash
# Terminal 1 — Backend API & WebSocket server (port 5000)
npm run dev:backend

# Terminal 2 — Next.js frontend (port 3000)
npm run dev
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000/api/v1`
- Health check: `http://localhost:5000/health`

---

## Deploying to Production (Vercel + Render + Atlas + Firebase)

1. **Backend (Render)**:
   - Connect this repository via **New → Blueprint** (uses [render.yaml](render.yaml)) or create a Node Web Service (`npm install` / `npm run start:server` / health check `/health`).
   - Add `MONGODB_URI`, `FRONTEND_URL`, `GEMINI_API_KEY`, `CLOUDINARY_*`, and `FIREBASE_*` (`JWT_SECRET` is auto-generated).
   - Ensure **MongoDB Atlas → Network Access** allows Render's connections.
2. **Frontend (Vercel)**:
   - Add `BACKEND_URL`, `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_API_URL`, and the 4 `NEXT_PUBLIC_FIREBASE_*` variables.
   - Add your Vercel domain to **Firebase Console → Authentication → Settings → Authorized domains**.
   - **Redeploy** Vercel so `next.config.ts` and client Firebase vars are baked into the build.
3. **Keep Backend Warm (Optional, Free)**:
   - Configure **UptimeRobot** or **cron-job.org** to ping `https://<your-render-url>/health` every **10 minutes**.

---

## API Overview

| Module | Base Path | Endpoints |
| :--- | :--- | :--- |
| **Auth** | `/api/v1/auth` | `POST /register`, `POST /login`, `POST /verify` (Firebase ID token → JWT, enforces email verification), `GET /session` |
| **Users** | `/api/v1/users` | `PATCH /profile`, `GET /leaderboard` (same-college), `GET /search`, `GET /transactions/my`, `GET /:userId` (public fields redacted for others) |
| **Marketplace** | `/api/v1/marketplace` | `GET /` (`category`, `status=active\|sold\|all`, `college`, `page`, `limit`), `POST /` (Gemini verify + Cloudinary upload), `GET /:id` |
| **Chat** | `/api/v1/chat` | `GET /conversations`, `POST /conversations`, `GET /:roomId`, `POST /:roomId` (participants only, `403` otherwise) |
| **Skills** | `/api/v1/skills` | `GET /match` (authenticated, same-college filtering) |
| **Study Groups** | `/api/v1/study-groups` | `GET /`, `POST /` (campus-scoped) |
| **Exchange** | `/api/v1/exchange` | `GET /active` (role-scoped pending handshakes; OTP/QR for seller only), `POST /initiate` (alerts seller via Socket.io), `POST /verify` (constant-time OTP/QR, DB lockout), `POST /cancel` |
| **Ratings** | `/api/v1/ratings` | `POST /` (unique per transaction + reviewer), `GET /user/:userId` |

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` / `npm run dev:frontend` | Start Next.js dev server on port `3000` |
| `npm run dev:backend` / `npm run dev:server` | Start Express + Socket.io server with nodemon on port `5000` |
| `npm run build` | Build Next.js production bundle |
| `npm run start` | Start Next.js production server |
| `npm run start:server` | Start Express backend for production |
| `npm run lint` | Run ESLint |
| `npm run test:e2e` | Run `tests/e2e_verification.js` against `http://localhost:5000` (or `E2E_BASE_URL`) |

---

## License
Licensed under the **ISC License**.
