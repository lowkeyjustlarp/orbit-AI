# Security

## Reporting a problem

If you find a security issue in Orbit AI, please **don't open a public issue**.
Use GitHub's **Security → Report a vulnerability** on this repository instead, and include
steps to reproduce it. You'll get an answer as soon as possible.

## How Orbit AI protects you

- **API key stays on the server.** The browser never sees the Gemini key; it lives only in `server/.env`, which is git-ignored.
- **Login options:** a shared access code, or accounts with email sign-up. Passwords are stored as scrypt hashes, never in plain text. Very common passwords are refused.
- **Sessions:** a signed, HttpOnly, SameSite cookie (`__Host-` prefixed and Secure over HTTPS). Changing your password or **Log out everywhere** ends every other session.
- **Brute-force protection:** failed logins are limited per IP (10 per 15 minutes) and per account (8 wrong passwords lock that account for 15 minutes). Email codes allow 5 tries and expire after 15 minutes.
- **CSRF protection:** API calls must be JSON and come from the app's own address.
- **Content Security Policy** and other headers (HSTS, no framing, limited browser features) in production.
- **Code preview** runs in a sandboxed iframe on a separate page with no access to your chats, cookies or storage.
- **Limits:** request size limits, rate limits, and optional daily limits per person and in total.
- **No conversation logging** on the server. Errors are logged without message contents.

## What it does not do (yet)

- Chats are stored in each browser's localStorage, which isn't encrypted.
- Accounts live in a JSON file (`server/data/users.json`). Back it up, and use a host with a persistent disk.
- It has not had a professional security review. Don't use it for sensitive data.

## If a key leaks

1. Delete the key in [Google AI Studio](https://aistudio.google.com/apikey) and create a new one.
2. Put the new key in `server/.env` and restart the server.
3. If it was committed to git, deleting the file isn't enough: the old key stays in the history, so always rotate it.
