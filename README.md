# CampusConnect

[![Next.js](https://img.shields.io/badge/Next.js-16.3-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-blue?logo=react)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express%205-green?logo=node.js)](https://nodejs.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-v4-38bdf8?logo=tailwindcss)](https://tailwindcss.com/)
[![Socket.io](https://img.shields.io/badge/Socket.io-Real--Time-black?logo=socket.io)](https://socket.io/)
[![License](https://img.shields.io/badge/License-ISC-purple.svg)](LICENSE)

**CampusConnect** is a multi-campus, peer-to-peer academic platform built for college students. It brings together a verified gear marketplace with AI image checks, real-time 1-on-1 direct messaging, same-college peer skill matching, live study group rooms, and a cryptographically verified in-person handshake workflow.

---

## Key Features

### 1. Multi-Campus Onboarding & Real Profile Data
- **Open Email Support**: Students can sign up or sign in with any personal email (Gmail, Yahoo, Outlook) or institutional domain.
- **College-First Registration**: Select your college from the built-in directory or enter a custom institution during sign-up.
- **No Hardcoded Peers or Demo Listings**: Only real student accounts and verified user-submitted listings appear in the marketplace, peer skill matcher, and campus member views.
- **Profile Setup Prompt**: Newly registered users are prompted via a modal (`ProfileSetupPromptModal`) to fill in their real roll number, department, academic year, section, bio, and skills rather than auto-filled placeholders.

### 2. Campus Marketplace with Gemini Vision Verification
- **Direct Price-Based Listings**: List and purchase textbooks, lab coats, drafting tools, and electronics priced directly in INR with condition grades and seller notes.
- **Strict Image Verification**: Every listing requires an uploaded image or valid HTTP(S) image URL. Before publishing, the backend sends the image to the Gemini Vision API (`server/services/imageVerifier.js`) to confirm it genuinely matches the listing title and category, rejecting memes, blank photos, screenshots, and unrelated objects.
- **Swappable Verification Provider**: Image moderation sits behind a single `verifyListingImage()` interface so a custom self-trained model can replace Gemini without changing controller logic.
- **Buyer-Seller Pre-Purchase Chat**: Clicking **Buy Now** opens a dedicated 1-on-1 chat modal (`ItemChatModal`) tied to that listing so buyers and sellers can confirm condition, negotiate price, and pick a meetup spot before initiating the handshake.

### 3. Real-Time 1-on-1 Direct Messaging
- **Unified Messages Inbox (`/messages`)**: Manage all marketplace enquiries and mentor/peer direct messages in one real-time split inbox with search and filters (**All**, **Marketplace**, **Mentors/Peers**).
- **Socket.io + REST Fallback**: Messages broadcast instantaneously over Socket.io (`join_direct_chat`, `send_direct_message`, `receive_direct_message`) with a 30 messages/minute throttle and automatic REST API fallback.
- **Start New DMs**: Pick any matched peer or mentor from your campus to open a direct conversation.
- **One-Click Handshake Launch**: Marketplace threads include a **Verify & Buy** button to move directly into the secure meetup screen.

### 4. Same-College Peer Skill Exchange & Mentorship
- **Authenticated Same-College Filtering**: `/api/v1/skills/match` requires authentication and returns only peers registered at the logged-in user's college.
- **Search & Level Filters**: Filter mentors by subject or skill keyword (e.g., DBMS, React, DSA, Python) and experience level.
- **Direct Messaging & Session Booking**: Message a mentor directly or schedule a 1-on-1 mentorship study room at a campus location.

### 5. Real-Time Study Group Finder & Live Rooms
- **Active Campus Sessions**: Browse or host subject-based study rooms tagged with subject codes and physical campus meetup spots (library pods, CS labs, courtyards).
- **Live Room Chat**: Real-time group coordination powered by Socket.io (`join_study_room`, `send_message`, `receive_message`).

### 6. Cryptographic Handshake Verification & Peer Ratings
- **Dual-Mode Interface**: Switch cleanly between **Buyer (Verify)** and **Seller (Show Code)** views.
- **CSPRNG OTP & Ephemeral QR Code**: Initiating a purchase generates a random 6-digit OTP (hashed with SHA-256) and a signed JWT QR payload with a 15-minute TTL countdown.
- **Constant-Time Verification**: Server-side `crypto.timingSafeEqual` verifies the submitted OTP or QR payload with lockout protection after 5 failed attempts.
- **Cancel Trade & Empty State**: Users with no active trade see a clear empty state instead of mock data, and active pending handshakes can be cancelled at any time.
- **Post-Exchange Reviews**: After verification completes, buyers can submit star ratings, quick endorsement tags, and feedback that appear on peer profiles and unlock trust badges.

### 7. Dark Grey Theme Toggle & Branding
- **System-Aware Dark Mode**: Toggle between light mode (Ocean Sunset palette) and a dark grey surface theme via `ThemeToggle` in the navbar and landing page header. Preferences persist in `localStorage` (`cc_theme`).
- **Custom Brand Identity**: Includes the CampusConnect icon (`public/campusconnect-icon.png`) rendered consistently across all pages via the reusable `BrandLogo` component.

### 8. Fully Responsive Layout
- Engineered for mobile phones (320px+), tablets, laptops, and wide desktops using Tailwind CSS v4 breakpoints and `dvh` viewport units.
- Includes a mobile-friendly navigation menu with a compact scrollable tab bar, a master-detail toggle for the Messages inbox (with a Back button on screens narrower than `lg`), 320px-safe 6-box OTP inputs, horizontal scroll protection (`overflow-x: clip`), and scrollable full-height modals.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| **Styling & Icons** | Tailwind CSS v4, Lucide React |
| **Backend API** | Node.js, Express 5 (REST API) |
| **Real-Time Messaging** | Socket.io (study rooms, 1-on-1 DMs, handshake sync) |
| **Database & Persistence** | MongoDB / Mongoose with automatic in-memory fallback store |
| **AI Image Moderation** | Google Gemini Vision API (`gemini-3.5-flash-lite` default) |
| **Security & Auth** | JWT, Node.js `crypto` (`randomInt`, SHA-256, `timingSafeEqual`), Helmet, Express Rate Limit, Firebase Admin SDK (with `MOCK_AUTH` mode) |

---

## Project Structure

```text
Campus_Connect/
|-- public/
|   `-- campusconnect-icon.png     # CampusConnect brand icon
|-- server/
|   |-- config/                    # MongoDB connection and Firebase Admin setup
|   |-- controllers/               # auth, chat, exchange, marketplace, rating, skills, studyGroup, user
|   |-- middlewares/               # JWT/Firebase auth middleware and rate limiters
|   |-- models/                    # Mongoose schemas (User, Listing, StudySession, Transaction, Rating)
|   |-- routes/                    # Express routers under /api/v1
|   |-- services/
|   |   |-- cryptoService.js       # CSPRNG OTP, SHA-256 hashing, timingSafeEqual, QR JWT
|   |   |-- imageVerifier.js       # Gemini Vision marketplace image verification service
|   |   `-- storeService.js        # Dual-mode MongoDB and in-memory persistence layer
|   |-- sockets/                   # Socket.io room, DM, and handshake handlers
|   |-- utils/                     # Standardized API response and email validation helpers
|   `-- server.js                  # Express and Socket.io server entry point
|-- src/
|   |-- app/
|   |   |-- (auth)/                # login, register, setup-profile pages
|   |   |-- (dashboard)/           # dashboard, marketplace, messages, skills, study-groups, handshake, profile
|   |   |-- globals.css            # Tailwind v4 setup, theme overrides, responsive utilities
|   |   |-- layout.tsx             # Root layout, fonts, viewport config, providers
|   |   `-- page.tsx               # Responsive landing page
|   |-- components/                # BrandLogo, Navbar, ThemeToggle, AuthModal, ItemChatModal, ProfileSetupPromptModal
|   |-- context/                   # AuthContext and ThemeContext
|   |-- lib/                       # apiClient (Axios), colleges list, socket manager
|   `-- types/                     # Shared TypeScript interfaces
|-- tests/
|   `-- e2e_verification.js        # End-to-end API smoke test script
|-- .env.example                   # Environment variable template
|-- next.config.ts                 # Next.js configuration (API rewrite proxy to port 5000)
|-- nodemon.json                   # Backend auto-reload configuration
|-- package.json                   # Unified dependencies and npm scripts
|-- postcss.config.mjs             # PostCSS / Tailwind CSS configuration
|-- tsconfig.json                  # TypeScript compiler configuration
`-- README.md
```

---

## Installation & Setup

### Prerequisites
- Node.js v18 or higher (v20+ recommended)
- npm v9 or higher
- Git

### 1. Clone the Repository
```bash
git clone https://github.com/YatharthaSrivastava/Campus_Connect.git
cd Campus_Connect
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create `.env` (backend) and `.env.local` (frontend) based on `.env.example`:

```bash
cp .env.example .env
cp .env.example .env.local
```

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database (Optional - falls back to in-memory mode if omitted or placeholder)
MONGODB_URI=mongodb://localhost:27017/campus_connect

# Authentication & Security
JWT_SECRET=your_super_secret_jwt_key_here
MOCK_AUTH=true
ALLOWED_DOMAINS=psit.ac.in

# CORS / Frontend URL
FRONTEND_URL=http://localhost:3000

# Gemini Vision API (required for marketplace listing image verification)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite

# Client-Side Endpoints (.env.local)
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
NEXT_PUBLIC_MOCK_AUTH=true
```

> Do not commit `.env`, `.env.local`, private keys, or API secrets to version control. Only `.env.example` should be tracked.

---

## Running Locally

Start the backend and frontend in separate terminals from the repository root.

### Backend API & WebSocket Server (Port 5000)
```bash
npm run dev:backend
# or
npm run dev:server
```
- API base URL: `http://localhost:5000/api/v1`
- WebSocket server: `ws://localhost:5000`
- Health check: `http://localhost:5000/health`

### Frontend Dev Server (Port 3000)
```bash
npm run dev:frontend
# or
npm run dev
```
- Local URL: `http://localhost:3000`
- Requests to `/api/v1/*` are proxied to `http://localhost:5000/api/v1/*` via `next.config.ts`.

### Production Build
```bash
npm run build
npm run start
npm run start:server
```

---

## API Overview

| Module | Base Path | Highlights |
| :--- | :--- | :--- |
| **Auth** | `/api/v1/auth` | `POST /register`, `POST /login`, `POST /verify`, `GET /session` |
| **Users** | `/api/v1/users` | `PATCH /profile`, `GET /leaderboard` (same-college peers), `GET /search`, `GET /transactions/my`, `GET /:userId` |
| **Marketplace** | `/api/v1/marketplace` | `GET /` (filter by category/status), `POST /` (Gemini image verification), `GET /:id` |
| **Chat** | `/api/v1/chat` | `GET /conversations`, `POST /conversations`, `GET /:roomId`, `POST /:roomId` |
| **Skills** | `/api/v1/skills` | `GET /match` (authenticated, same-college matching) |
| **Study Groups** | `/api/v1/study-groups` | `GET /`, `POST /` |
| **Exchange** | `/api/v1/exchange` | `POST /initiate` (OTP + QR JWT), `POST /verify` (constant-time OTP/QR check with rate limit) |
| **Ratings** | `/api/v1/ratings` | `POST /`, `GET /user/:userId` |

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` / `npm run dev:frontend` | Start Next.js development server on port 3000 |
| `npm run dev:backend` / `npm run dev:server` | Start Express + Socket.io backend with nodemon on port 5000 |
| `npm run build` | Build Next.js production bundle |
| `npm run start` | Start Next.js production server |
| `npm run start:server` | Start Express backend without nodemon |
| `npm run lint` | Run ESLint across the project |
| `npm run test:e2e` | Run the end-to-end verification script against localhost:5000 |

---

## Contributing
1. Keep TypeScript and ESLint checks clean (`npx tsc --noEmit`, `npm run lint`).
2. Preserve constant-time verification (`crypto.timingSafeEqual`) for all handshake checks.
3. Ensure new marketplace flows keep image verification enabled and do not reintroduce hardcoded user or listing data.

---

## License
This project is licensed under the ISC License.
