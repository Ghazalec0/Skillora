# Skillora

**Trusted Skills Marketplace API**

Skillora is a scalable service marketplace that connects clients with skilled providers — carpenters, designers, developers, photographers, lawyers, personal trainers, and more.  
The platform acts as a trusted middleman with escrow payments, verified profiles, real ratings, and order tracking so both sides feel safe.

---

## Why Skillora?

Finding reliable people for services is still messy. People search random Facebook groups, risk paying upfront for bad work, or never get paid after delivering.  
Skillora fixes that by bringing everything into one place with:

- Verified profiles + real reviews
- Escrow payment system (money stays locked until the work is accepted)
- Advanced search & filters (price, location, skill, rating)
- Real-time notifications + direct chat
- Clear order status flow: Pending → Accepted → In Progress → Delivered → Completed

Every user can be both a **Client** and a **Talent** at the same time.

---

## Core Features

### Authentication
- Register with email + password
- OTP verification (stored in Redis, 10-min TTL)
- Login / Logout with JWT in HttpOnly cookies
- Forgot & Reset password

### Talent Side
- Create / edit / delete services
- Upload portfolio images (Cloudinary)
- Set base price or price range + coverage areas
- View incoming orders and accept / reject / request changes
- Deliver work inside the platform

### Client Side
- Search services by keyword or category
- Filter by price, rating, location, experience
- View talent profile + portfolio + reviews
- Create service requests with description, requirements & budget
- Track order status in real time
- Confirm delivery → release payment (minus platform fee)

### Platform
- Escrow payments (Stripe / PayPal planned)
- Reviews & average rating calculation
- Admin panel (view/block/soft-delete users, services, orders, tickets)
- Secure middleware (Auth, Validation, Rate limiting, isAdmin)

---

## Tech Stack

| Layer              | Technology                          |
|--------------------|-------------------------------------|
| Runtime            | Node.js                             |
| Framework          | Express 5                           |
| Database           | MongoDB + Mongoose                  |
| Cache / OTP        | Redis                               |
| Auth               | JWT + bcrypt                        |
| Validation         | Joi                                 |
| File Upload        | Multer + Cloudinary                 |
| Email              | Nodemailer                          |
| Real-time (future) | Socket.io                           |
| Payments (future)  | Stripe + PayPal                     |
| Security           | Helmet, express-rate-limit          |
| Logging            | Pino                                |

---

## Project Structure
```bash
src/
├── config/       # DB & Redis connection
├── models/       # Mongoose schemas (User, Service, Order, Review...)
├── controllers/ # Request handlers
├── services/     # Business logic
├── routes/      # API routes
├── middlewares/  # Auth, Validation, Upload, isAdmin, Error handler
├── utils/        # OTP, email, Cloudinary helpers, AppError, ApiResponse
├── app.js
└── server.js
```

---

## Getting Started

### Prerequisites
- Node.js +18
- MongoDB
- Redis
- Cloudinary account (for image uploads)

### 1. Clone the repo
```bash
git clone https://github.com/Ghazalec0/Skillora.git
cd Skillora

```
2. Install dependencies
npm install

3. Environment variables
Create a `.env` file in the root:
```bash
PORT=5000
NODE_ENV=development

MONGODB_URI=mongodb://localhost:27017/skillora
REDIS_URL=redis://localhost:6379

JWT_SECRET=your_super_secret_key
JWT_EXPIRES_IN=7d

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
```

4. Run the project
```bash
# Development
npm run dev

# Production
npm start
```
The API will be available at `http://localhost:5000`.

---

## Current Development Status
| Phase | Status | Description |
|-------|--------|-------------|
| **Phase 1 – Foundation** | ✅ Complete | Auth system, MongoDB + Redis connection, OTP flow |
| **Phase 2 – Core** | 🔜 Next | Services, Orders, Search, Upload |
| **Phase 3 – Finish** | Later | Payments (Escrow), Reviews, Admin panel |

---

## API Overview (High Level)

### Auth
- `POST /api/auth/register`
- `POST /api/auth/verify-otp`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/forgot-password`  
- `POST /api/auth/reset-password`

### Services (Phase 2)
- `POST   /api/services`
- `GET    /api/services`
- `GET    /api/services/:id`
- `PATCH  /api/services/:id`
- `DELETE /api/services/:id`

### Tickets
- `POST   /api/v1/ticket/add` (client / provider: support, dispute, cancellation)
- `GET    /api/v1/ticket` / `GET /api/v1/ticket/:id` / `GET /api/v1/ticket/stats` (admin)
- `POST   /api/v1/ticket/:id/messages`
- `PATCH  /api/v1/ticket/:id/status` (admin, a closed ticket is never reopened)
- `PATCH  /api/v1/ticket/:id/approve-refund` and `/decline` (admin, cancellation only)

### User management (admin)
- `PATCH  /api/v1/user/:id/block` / `unblock`
- `DELETE /api/v1/user/:id` (soft delete) / `PATCH /api/v1/user/:id/restore` / `GET /api/v1/user/deleted`

### Orders (Phase 2)
- `POST   /api/orders`
- `GET    /api/orders/my-orders`
- `PATCH  /api/orders/:id/status`

---

## Security Practices
- Passwords hashed with bcrypt
- JWT stored in HttpOnly + Secure cookies
- Helmet for secure headers
- Rate limiting on auth & OTP endpoints
- Joi validation on every input
- Centralized error handling (`AppError` + `ApiResponse`)
- Role-based access (Client / Talent / Admin)

---

## Future Improvements
- Real-time chat inside orders (Socket.io)
- Milestone-based payments
- Verification badges (Verified / Pro / Fast Response)
- Geo-search for nearby talents
- Proper dispute center
- Featured profiles packages
- Smart in-app + email notifications

---

## 👥 Authors
| Abdulrahman Taha | Kholoud Omraan | Menna Atef |
| :---: | :---: | :---: |

*October 2026 - Skillora Team*

---

## License
This project is currently private / under development.  
