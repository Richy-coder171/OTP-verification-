# Skills Pulse Email Verification

A small email sign-up app built with Express, MongoDB, and Nodemailer. A visitor enters a name and email address, receives a six-digit one-time password (OTP), and verifies the address before an account record is created.

## Features

- Sends six-digit verification codes by email.
- Stores only an HMAC hash of each code in MongoDB.
- Expires codes after five minutes and limits verification to five attempts.
- Enforces a 60-second resend delay.
- Provides an opt-in local demo mode that prints codes to the server terminal and keeps data in memory.

## Requirements

- Node.js 20 or newer
- MongoDB locally or a MongoDB Atlas connection string
- A Gmail account with 2-Step Verification and an App Password, or another SMTP account

## 
 goood day 
 

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and set the values described below.

   ```sh
   cp .env.example .env
   ```

3. Start the development server:

   ```sh
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

For a non-watching start, use `npm start`.

## Environment variables

| Variable | Description |
| --- | --- |
| `PORT` | HTTP port; defaults to `3000`. |
| `MONGODB_URL` | MongoDB connection string. |
| `SMTP_HOST` | SMTP server hostname, such as `smtp.gmail.com`. |
| `SMTP_PORT` | SMTP port, typically `587` for STARTTLS. |
| `SMTP_SECURE` | Set to `false` for port 587; use `true` for implicit TLS, usually port 465. |
| `SMTP_USER` | SMTP account username, usually your full email address. |
| `SMTP_PASS` | SMTP password. For Gmail, use a Google App Password, not your regular account password. |
| `EMAIL_FROM` | Sender name and email address, for example `Skills Pulse <you@gmail.com>`. |
| `OTP_HASH_SECRET` | Private random secret of at least 32 characters used to HMAC OTPs. |
| `LOCAL_DEMO_MODE` | Set to `true` to use an in-memory demo without MongoDB or SMTP. Keep unset for normal operation. |

Keep `.env` private. It is ignored by Git. Never commit SMTP credentials or the OTP hash secret.

### Gmail setup

Enable 2-Step Verification on the sending Google account, then create an App Password in Google Account security settings. Put that value in `SMTP_PASS` and use the same account for `SMTP_USER` and `EMAIL_FROM`. Google may not offer App Passwords for some managed or protected accounts.

### Local demo mode

To run without MongoDB or email credentials, start the server with demo mode enabled:

```sh
LOCAL_DEMO_MODE=true npm run dev
```

The page and API still run through Express. OTPs are printed in the terminal and all demo data is lost when the process stops. Demo mode binds to `127.0.0.1`; do not use it as a production deployment.

## API

### Request or resend a code

`POST /api/auth/send-otp`

```json
{
  "name": "Alex Morgan",
  "email": "alex@example.com"
}
```

### Verify a code

`POST /api/auth/verify-otp`

```json
{
  "email": "alex@example.com",
  "otp": "123456"
}
```

Successful verification creates a user with `emailVerified: true`. The health endpoint is `GET /api/health`.

## Project structure

```text
controllers/   OTP send and verification logic
models/        Mongoose user and OTP schemas
routes/        Authentication API routes
public/        Browser app, styles, and HTML
server.js      Express app and startup configuration
```
