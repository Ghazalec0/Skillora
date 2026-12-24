<div align="center">

# 🚀 Skillora

### A Full-Stack Skills Marketplace with Escrow Payments

Clients post needs or order services, talents showcase their work,
and the money stays in escrow until the work is delivered.

[[Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=for-the-badge&logo=vercel)](https://skillora-beta-navy.vercel.app/)
[[Backend](https://img.shields.io/badge/Backend-Railway-0B0D0E?style=for-the-badge&logo=railway)](https://skillora-production-c6ca7eae.up.railway.app)
[[GitHub](https://img.shields.io/badge/GitHub-Skillora-181717?style=for-the-badge&logo=github)](https://github.com/Ghazalec0/Skillora)

</div>

---

## 👥 Team

- **Abdulrahman Taha**
- **Kholoud Omran**
- **Menna Atef**

Built together as a complete full-stack product: marketplace, payments, escrow, disputes, AI advisor, and an admin dashboard.

---

## 📖 What is Skillora?

Skillora is a two-sided skills marketplace connecting **clients** who need work done with **talents** (freelancers) who can do it.

The core idea is trust: the client's money never goes straight to the talent. It is held in **escrow** by the platform while the work is in progress, and released only after delivery and client confirmation. If something goes wrong, an admin resolves the dispute with a real wallet payment: release, refund, or a 50/50 split.

The platform is fully bilingual (**Arabic / English with RTL support**), works in dark and light mode, and is responsive on all screen sizes.

---

## ✨ Features

### 🎯 Marketplace
- **Services** — talents publish ready-to-order services with packages, media, and pricing
- **Explore** — browse with search, categories, sorting, and favourites
- **Smart Match** — describe your need in plain words and get recommended talents
- **Deals Board** — clients post job needs with a budget; talents send proposals with their price
- **Work Showcase** — short-video gallery where talents show real work before being hired
- **Talent profiles** — services, reviews, Trust Score, and earnings pages
- **Client pages** — orders, spending, and activity

### 📝 Orders
Full order lifecycle:

```
Brief → Accept → Pay → Deliver → Revise → Confirm
```

- Client sends a detailed **brief** with the order
- Talent accepts or declines
- Client pays (full or partial) into escrow
- Talent delivers the work inside the order
- Client requests a **revision** or **confirms** receipt
- Private **order chat** with real-time messages
- Ratings and reviews from both sides after completion

### 💳 Payments & Escrow
- **Paymob** — bank cards and mobile wallets (Egypt)
- **PayPal** — international payments
- **Partial payments** — minimum 25% deposit to start, pay the rest anytime
- **Escrow hold** — money is locked by the platform during the order
- **Auto-release** — if the client does not respond after delivery, funds release automatically so talents never get stuck
- **Tiered commission** — 20% / 15% / 10%, decreasing as the talent earns more
- **Server-side confirmation** — every payment is verified directly with the provider via signed webhooks; the browser is never trusted
- **Idempotent processing** — duplicate callbacks and retries cannot double-charge or double-credit
- **Wallet system** — every release, refund, and split is recorded with its reason, visible to both parties

### ⚖️ Disputes & Support
- Either side can open a **dispute** on an order
- A **conference ticket** brings the client, the talent, and the admin together in one thread
- Admin decision is executed as a **real payment**: release to talent, refund to client, or **50/50 split**
- General **support tickets** with status tracking

### 🤖 AI
- **Skillora Advisor** — an AI assistant that knows the platform rules and real services; it suggests services, helps write a professional brief, and estimates budgets
- **Saved chat history** per account
- **On-demand content translation** — view Arabic posts in English and vice versa with one tap

### 🔐 Auth & Security
- **JWT** access tokens + **HttpOnly refresh cookie**
- **Redis-backed sessions** with revocation
- **Email OTP** verification and password reset
- **Google & Facebook** social login (OAuth 2.0)
- **Argon2id** password hashing
- **Joi** request validation on every endpoint
- **Helmet** security headers and **rate limiting**
- **Role-based access control** — Client / Talent / Admin
- Talent applications are **reviewed by the admin** before selling

### 🛠 Admin Dashboard
- Platform **statistics** — users, orders, revenue
- Manage **orders, users, talents, and categories**
- **Talent application review** — approve or reject
- **Timed or permanent bans**
- Dispute resolution with real payment execution

### 🎨 User Experience
- **Arabic / English** interface with full **RTL** layout
- **Dark & light** mode
- Animated icons (Lottie), avatar cropping, media uploads
- Short-video showcase with hover autoplay
- Fully responsive, mobile-first layouts

---

## ⚙️ Tech Stack

### Frontend — deployed on **Vercel**
| Technology | Purpose |
| --- | --- |
| React 18 | UI library |
| Vite | Build tool & dev server |
| React Router | Client-side routing |
| Axios | API communication |
| Lottie | Animated icons |

### Backend — deployed on **Railway**
| Technology | Purpose |
| --- | --- |
| Node.js | Runtime |
| Express 5 | REST API framework |
| MongoDB + Mongoose | Database & ODM |
| Redis | Sessions, caching, queues |
| BullMQ | Background jobs — emails, notifications, escrow release |
| Socket.io | Real-time chat & notifications |
| JWT + Argon2id | Authentication & password hashing |
| Joi + Helmet | Validation & security headers |

### Services
| Service | Purpose |
| --- | --- |
| Paymob | Card & mobile wallet payments |
| PayPal | International payments |
| Cloudinary | Image & video uploads |
| Brevo | Transactional emails (OTP, notifications) |
| MongoDB Atlas | Cloud database |
| Docker | Backend containerization |
| Vercel | Frontend hosting |
| Railway | Backend hosting |

---

## 🏗️ Architecture

```
┌─────────────────────┐        ┌──────────────────────┐
│   React Frontend    │  HTTPS │   Express REST API   │
│     (Vercel)        │ ─────► │      (Railway)       │
│                     │ ◄───── │                      │
└─────────────────────┘  WS    └──────────┬───────────┘
        Socket.io                         │
                          ┌───────────────┼────────────────┐
                          ▼               ▼                ▼
                     MongoDB Atlas      Redis         BullMQ Workers
                     (data)         (sessions)     (email / escrow)
                          │
              ┌───────────┼────────────┐
              ▼           ▼            ▼
           Paymob       PayPal     Cloudinary / Brevo
         (webhooks)   (webhooks)    (media / email)
```

**Payment flow:**

```
Client pays ─► Provider checkout ─► Signed webhook ─► Server verifies
     ─► Funds held in escrow ─► Talent delivers ─► Client confirms
     ─► Commission deducted ─► Wallet credited to talent
```

---

## 📁 Project Structure

```
skillora/
├── frontend/                  # React + Vite app (Vercel)
│   └── src/
│       ├── pages/             # Home, Explore, Gallery, Orders, Advisor, Admin...
│       ├── components/        # ServiceCard, FeedItem, Media, ...
│       └── lib/               # API client, i18n, helpers
├── backend/                   # Node.js + Express API (Railway)
│   └── src/
│       ├── controllers/       # Auth, orders, payments, disputes, admin...
│       ├── models/            # User, Service, Order, Payment, Ticket...
│       ├── routes/            # REST endpoints
│       ├── queues/            # BullMQ: email, media, escrow, notifications
│       ├── middleware/        # Auth, validation, rate limiting
│       └── utils/             # Logger, transliteration, helpers
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- Redis (local, Docker, or Upstash)

### Installation

```bash
git clone https://github.com/Ghazalec0/Skillora.git
cd Skillora
npm run install:all
```

### Environment Variables

Create `backend/.env` (never commit real secrets):

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
REDIS_URL=your_redis_connection_string
JWT_SECRET=your_jwt_secret
JWT_REFRESH_SECRET=your_refresh_secret

GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

FACEBOOK_APP_ID=your_facebook_app_id
FACEBOOK_APP_SECRET=your_facebook_app_secret
FACEBOOK_CALLBACK_URL=http://localhost:5000/api/auth/facebook/callback

PAYMOB_API_KEY=your_paymob_api_key
PAYMOB_HMAC_SECRET=your_paymob_hmac_secret
PAYPAL_CLIENT_ID=your_paypal_client_id
PAYPAL_CLIENT_SECRET=your_paypal_client_secret
PAYMENTS_SANDBOX=true

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_key
CLOUDINARY_API_SECRET=your_cloudinary_secret

BREVO_API_KEY=your_brevo_key
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api/v1
VITE_USE_MOCK=false
```

### Run Locally

```bash
npm run dev
```

This runs the API and the web app together with `concurrently`:

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

---

## ☁️ Deployment

| Part | Platform | URL |
| --- | --- | --- |
| Frontend | Vercel | https://skillora-beta-navy.vercel.app |
| Backend API | Railway | https://skillora-production-c6ca7eae.up.railway.app |
| Database | MongoDB Atlas | — |
| Redis / Queues | Upstash | — |

Production notes:
- OAuth callback URLs point to the Railway domain
- Paymob processed/response callbacks point to the Railway webhook endpoint
- `VITE_API_URL` on Vercel points to the Railway API

---

## 🔗 Links

- **Live Demo:** https://skillora-beta-navy.vercel.app/
- **GitHub:** https://github.com/Ghazalec0/Skillora

---

<div align="center">

Built with ❤️ by **Abdulrahman Taha**, **Kholoud Omran**, and **Menna Atef**

</div>
