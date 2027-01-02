# AI RICH MAKER: investment dashboard demo

Registration, login, and a member area with packages, referrals and a team tree.
React (Vite) front end, FastAPI back end, PostgreSQL database.
All balances and returns are pretend.

## First-time setup

You need PostgreSQL, Node.js and Python 3.11 or newer.

1. Open `backend/.env` and replace `change-me` with your PostgreSQL password.
   If the file is missing, copy `.env.example` to `.env` and also set `SECRET_KEY`.
2. In PowerShell, from this folder:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m app.init_db
cd ..\frontend
npm.cmd install
```

## Run it

Use two terminals, both starting in this folder.

```powershell
cd backend
.venv\Scripts\python -m uvicorn app.main:app --reload
```

```powershell
cd frontend
npm.cmd run dev
```

Open http://localhost:5173. The API reference is at http://127.0.0.1:8000/docs.

## How daily income works

The member dashboard no longer shows the practice plans. Their API and admin tab are still here.

- Daily income = amount x daily rate / 100, rounded to cents.
- The first payment comes 24 hours after investing, then every 24 hours.
- Payments are worked out when the dashboard loads or the user invests. Missed days are caught up.
- Capital returns to the balance on the last day.
- To test quickly, set `ROI_DAY_SECONDS=10` in `backend/.env` and restart the back end.
  This also speeds up existing investments, and income already paid stays paid.

Sample plans are in `backend/app/init_db.py`. They are added only when the plans table is
empty, so change existing plans in the `plans` table with pgAdmin.

## Public pages

Home, Product, Packages, Referrals, How it works, About, FAQ, Contact, Risk disclosure, Terms
and Privacy. The text and colours follow the AI Rich Maker company presentation.

- Shared text, including package prices: `frontend/src/content.jsx`
- Page text: `frontend/src/pages/InfoPages.jsx` and `Home.jsx`
- Colours: the top of `frontend/src/styles.css`

The site does not take payments for packages. Contact messages are saved in the `contact_messages` table; no email is sent.

If you are updating an older copy, run `python -m app.init_db` again to add new tables and columns.
Run `pip install -r requirements.txt` again too.

## Registration and referral links

- A reference code is required to register. `/register` starts with it blank, and a referral
  link, `/register?ref=CODE`, fills it in.
- Only Indian phone numbers (+91) are accepted. They are stored like `+919876543210`. No text message or call is sent.
- Each user gets a random 8-character registration code. It is also the reference code in
  their own link, which is on their Referral & Earnings page.
- For the first user, copy the company referral link from the admin panel. It is based on
  `SECRET_KEY`, so it changes if that key changes.
- Captcha codes work once and are remembered in memory, so run a single server process.

## Member menu

After logging in, members get: My Profile, Package, Daily Payouts, Bank Details, Referral & Earnings,
Tree View, Notifications, Help & Support and Logout. Phones show it under Profile in the bottom bar.

- Choosing a package sends a request. It starts when an admin approves it on the admin Dashboard or Packages page.
- A 0.5% payout is listed as pending for each active package every day at 12 midnight, India time, while
  the back end is running. If it was off, the missed days are added when it starts.
- An admin pays outside the site, then approves the payout on the Dashboard or Payouts page. Only approved
  payouts count as earnings. Approval needs a verified net profit, and other days can be rejected.
- Approving a payout also adds referral commission for the four people above that member: 4%, 3%, 2% and 1%
  of the payout (`REFERRAL_RATES` in `backend/app/packages.py`). Rejected and pending payouts add none.
- Bank account numbers are stored as plain text in the `bank_accounts` table. Members see only
  the last four digits. Admins see the full number while a payout is pending. Encrypt them before collecting real details.
- The tree shows up to 10 levels and 500 people, with names and codes only.

## Admin panel

Open `/admin`. It shows users and contact messages, and lets you edit the practice plans.
The login comes from `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `backend/.env`.

The local password `admin` does not work on a hosted site. There, set `ADMIN_PASSWORD` to a
private value of 12 or more characters. Until you do, admin login stays off.

## Tests

```powershell
cd backend
.venv\Scripts\python -m pytest
```

Tests use a separate database, `investment_demo_test`.

## Host it on Railway

Railway finds the `Dockerfile` and runs the site and API as one service. Missing tables and
sample plans are created when it starts.

1. In Railway, create a project from this GitHub repo.
2. Add a PostgreSQL database to the same project. Keep its name as `Postgres`.
3. In the app service's Variables, open the Raw Editor and add:

```
DB_HOST=${{Postgres.PGHOST}}
DB_PORT=${{Postgres.PGPORT}}
DB_USER=${{Postgres.PGUSER}}
DB_PASSWORD=${{Postgres.PGPASSWORD}}
DB_NAME=${{Postgres.PGDATABASE}}
COOKIE_SECURE=true
ROI_DAY_SECONDS=86400
SECRET_KEY=<a new random value of 32 or more characters>
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<a private password of 12 or more characters>
```

4. Deploy, then create a public address under Settings > Networking > Generate Domain.

## Before using real money

This is a demo. It has no real payments, withdrawals, email verification, password reset,
login rate limiting or identity checks. Offering investments to the public
usually needs a licence, and returns must come from real earnings, never from other
users' deposits. Get legal advice first.
