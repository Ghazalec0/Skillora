# Skillora

Marketplace website for local skills: clients post needs or order services, talents offer work, and the money stays in escrow until the work is delivered.

- `backend/`  Node + Express + MongoDB + Redis API
- `frontend/` React + Vite website

Start here: **[INTEGRATION.md](./INTEGRATION.md)** (how the two parts are connected, how to run them, the business rules, and what changed).

```bash
npm run install:all && npm install
npm run seed      # demo data (password for every demo account: Demo@1234)
npm run dev       # API on :5000, website on :5173
```
