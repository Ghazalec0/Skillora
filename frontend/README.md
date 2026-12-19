# Skillora Frontend (React + Vite)

    npm install
    npm run dev        # http://localhost:5173

- Runs on mock data by default (`VITE_USE_MOCK=true`). Demo login: demo@skillora.com / Demo1234. OTP code: 123456.
- When the backend is ready, set `VITE_USE_MOCK=false` in `.env`. All API calls are in `src/api/` (the pages do not change).
- Languages: edit `src/i18n/translations.js`. Theme and language are saved in the browser.

- Icons:
  - Skill icons (Home tiles/chips/marquee, service cards, Skillora Gallery, login background) = Lordicon. Put Lottie files in `public/lordicon/` named `cat-<category>.json` (see `src/config/catIcons.js`). Until a file exists a UseAnimations icon is shown.
  - Every other icon = UseAnimations (`react-useanimations`). All of them are listed in ONE file: `src/config/anims.js` (change the import to change an icon). Use them with `<Anim name="heart" />`.
  - The dark/light toggle keeps its own sun/moon icon (Navbar.jsx).
- Bans (demo data): admin page `/admin/users`. Demo logins: banned@skillora.com (timed) and permaban@skillora.com (permanent), password Demo1234.
  Backend contract for later: `POST /admin/users/:email/ban {reason, days}` (days 0 = permanent), `DELETE /admin/users/:email/ban`, `GET /admin/talents`,
  and login answers `403 {code:"ACCOUNT_BANNED", ban:{reason, at, until, permanent}}`. Posts of a banned talent are soft-hidden (admin sees `hiddenByBan: true`).
- Photos: put files in `public/images/` named service-1.jpg ... service-8.jpg, reel-1.jpg ... reel-4.jpg (Skillora Gallery). A missing photo falls back to the skill icon.
