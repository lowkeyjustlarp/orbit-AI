# Orbit AI 🪐

> Formerly called NEXUS AI. The project folder is still named `nexus-ai`, and saved chats and settings carry over.

A multi-mode AI chat app powered by Google Gemini. It's built with React, TypeScript and Tailwind on the frontend and Node.js, Express and the official `@google/genai` SDK on the backend.

- **Six modes:** General, Developer, Study, Creative, Research, Custom
- **26 personalities (+ secret ones), each with its own non-human helper character** (original SVG characters that float, blink, look around, "think" and "talk"):
  - Classic: Orbi the robot (Orbit), Blaze the flame (Hype Buddy), Mochi the slime (Chill Bestie), Sage the cloud (Wise Sensei), Cubey the cube (Sarcastic Bot), Root the sleepy CRT monitor (Grumpy Hacker), Gumshoe the owl detective (Noir Detective), Cap'n Barnacle (Pirate Captain), Lyric (Bard), B0-P (Literal Robot), Neko the cat (Cat), Sarge (Drill Sergeant), Page the book (Storyteller)
  - Anime "dere" types: Tsuki the prickly cactus (Tsundere), Sunny (Deredere), Frost (Kuudere), Boo (Dandere), Princess Jelly (Himedere), Aurelius (Kamidere), Dango (Bakadere), Yami (Yandere, a comedy parody: the "obsession" is only about bugs and tasks)
  - **Chess club** (original chess pieces inspired by chess-stream vibes, not real people): Knightly ♞ the hype commentator, Flash ♝ the blitz speedster, King Calc ♚ the calm grandmaster, Old Rook ♜ the old-school master, Zorp ♟ the alien pawn
  - **Secret characters** unlocked by easter eggs. Some have hints in the Characters window. Some don't 👀
  - **Create your own character:** pick a body, eyes, mouth, color, name and a personality description
  - **Talk to the character:** the helper speaks as itself, greets you first, and the header shows its name with "online" / "typing…" like a chat app. You can turn this off in **Settings → Chat style**
  - Facts and code always stay accurate. No personality flirts or acts romantic, jealous or possessive, and serious topics always get a plain, kind answer. You can switch to theme icons in **Settings → Appearance → AI avatar**
- **Characters feel alive:**
  - Moods: happy after a reply, a little hop when you say thanks, surprised at bugs, sad on errors, sleepy after a minute of no activity. Click a character to poke it
  - Each one arrives with its own entrance animation, and has its own **voice blips** (retro "talking" sounds) while it types
  - **Theme outfits** (beanie in Hacker, flower in Sakura, fedora in Noir, headphones in Lofi…) and **pixel-art** characters in the Arcade theme
  - **Floating companion** you can drag anywhere. It notices the time and gently reminds you to rest late at night
  - **Friendship levels** (♥ New → Buddy → Pal → Best friend → Legend) that unlock **accessories**, plus a **color slider** per character
  - **Duet mode:** two characters answer together (`/duet blitz`)
  - **Memory:** remembers small facts you tell it (editable in **Settings → Characters**)
  - **Mini-games:** rock paper scissors, guess the number, and quizzes (`/play`)
- **Smarter tools:**
  - **Live code preview:** HTML, CSS and JavaScript from a reply run in a side panel (a locked-down sandbox), with a console
  - **Run Python** in your browser with ▶ Run on Python code blocks (Pyodide; the first run downloads about 10 MB)
  - **Pictures:** `/image a pixel-art dragon`, or the 🖼️ Image chip, makes a picture with Gemini's image model
  - **Versions (branches):** editing a message or regenerating a reply keeps the old version, so you can switch with ‹ 1/2 ›
  - **Hands-free voice mode** (🎙️ in the message box): talk, hear the answer, talk again (Chrome/Edge)
  - **Prompt library** (📚): save prompts you use a lot. Manage them in **Settings → Prompts**
  - **Compare models** (`/compare`): one question, two models, side by side
- **Fun:** holiday events (Christmas, New Year, Halloween), 22 achievement badges, a daily streak and quote, character stickers, idle banter (sometimes a friend drops by), Legend evolution at max friendship, and a **text adventure** game (`/adventure`)
- **Export:** save any reply as a pretty image (share button), or the whole chat as a PDF (export menu → PDF)
- **App language:** English or Bahasa Indonesia for the main buttons and menus (**Settings → Chat style → App language**)
- **Six chat styles:** Balanced, Concise, Detailed, Casual, Professional, Socratic. You can also force replies in English or Bahasa Indonesia
- **12 themes, each with its own fonts, colors, corner style and animated background:**
  | Theme | Vibe | Fonts | Background |
  |---|---|---|---|
  | Nexus | classic navy + cyan | Inter | grid glow |
  | Hacker | green terminal | JetBrains Mono + VT323 | matrix rain |
  | Sakura | cute pastel (light) | Nunito + Fredoka | falling petals |
  | Synthwave | 80s neon | Exo 2 + Orbitron | neon grid + sunset |
  | Cyberpunk | yellow neon, sharp corners | Chakra Petch | scanning beam, glitch title |
  | Noir | mystery, candlelight gold | EB Garamond + Cinzel | fog + embers |
  | Arcade | 8-bit retro, square pixels | Pixelify Sans + Press Start 2P | pixel starfield |
  | Aurora | northern lights | Sora | drifting lights |
  | Lofi Café | warm, cozy | DM Sans + DM Serif Display | rain |
  | Abyss | near-black indigo | Outfit | — |
  | Graphite | monochrome minimal | IBM Plex Sans | — |
  | Paper | light, ink on paper | Newsreader | — |

  Each theme also has its own welcome line and message-box placeholder. You can override the accent color, turn animations off, switch to Mono, choose Bubbles or Flat layout, and pick a text size. All fonts are bundled locally, so the app makes no Google Fonts requests.
- **Attach images, PDFs and code/text files:** use the 📎 button, drag & drop, or paste a screenshot (Ctrl+V). Gemini reads them
- **Web search** (🌐 Web chip): answers grounded in Google Search, with source links and Google's search suggestions
- **Automatic chat titles** and **suggested follow-up questions** after each reply
- **Personas:** save several Custom-mode assistants (Code reviewer, Tutor…) and switch from the message box
- **Voice input** (🎤, Chrome/Edge) and **read aloud** (🔊) for replies
- **Folders**, plus a ⋯ menu on every chat (pin, rename, move, export, delete)
- **Command palette** (`Ctrl+K`) for every action, theme and chat, and **slash commands** in the message box (`/theme hacker`, `/style concise`, `/web`, `/new`…)
- **Sound effects** (a different synthesized pack per theme) and a **typewriter** reveal while replies stream
- **Avatars per theme** (terminal, flower, pixel robot, neon sun…) and a few **easter eggs** 🎮
- **Installable app (PWA)**
- Streaming replies with a **Stop** button, plus regenerate, **edit & resend**, copy, Markdown and syntax-highlighted code
- Conversations persist in your browser. You can **pin**, search titles and message text, rename, delete, export to `.md`, `.txt` or JSON, and **import** a JSON backup
- Keyboard shortcuts (see **Settings → Shortcuts**)
- Your Gemini API key stays **on the server only**. The browser never sees it.

---

## 1. Architecture

```
Browser (React, port 5173)
   │  POST /api/chat  (your messages + mode)
   ▼
Vite dev proxy  ──►  Express server (port 8787)
                         │  validates input, rate limits, adds the mode's system instruction
                         │  reads GEMINI_API_KEY from server/.env
                         ▼
                    Gemini API (@google/genai → generateContentStream)
                         │
   ◄──── streamed back as newline-delimited JSON ────┘
```

- **Frontend (`client/`)** handles the UI and saves conversations in `localStorage`. On each request it sends the recent chat history to the backend.
- **Backend (`server/`)** is the only part that talks to Gemini. It holds the API key, keeps the system instructions for each mode, validates every request, enforces size limits and a rate limit, and turns Gemini errors into friendly messages.
- **Streaming:** the server sends one JSON object per line (`{"type":"delta","text":"..."}`, then `{"type":"done",...}`). Pressing **Stop** aborts the browser request, and the server then aborts the Gemini request.

## 2. Gemini SDK and model (checked against the official docs)

| Item | Value used |
|---|---|
| SDK | `@google/genai` (official Google Gen AI SDK for JS/TS), v3.9 |
| Client | `new GoogleGenAI({ apiKey })` |
| Streaming call | `ai.models.generateContentStream({ model, contents, config: { systemInstruction, abortSignal } })` |
| History format | `contents: [{ role: "user" \| "model", parts: [{ text }] }]` |
| Default model | `gemini-3.8-flash` (the current stable Flash model on [ai.google.dev/gemini-api/docs/models](https://ai.google.dev/gemini-api/docs/models)) |

Models change often. To switch, edit `GEMINI_MODEL` and `GEMINI_ALLOWED_MODELS` in `server/.env` and restart the server. You don't need to change any code. If a model isn't available to your key, the app tells you so.

## 3. Project structure

```
nexus-ai/
├── README.md
├── .gitignore
├── server/                      ← backend (Express + Gemini)
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example             ← copy to .env and add your key
│   ├── .gitignore
│   └── src/
│       ├── index.ts             ← app setup: CORS, JSON limit, rate limit, routes
│       ├── config.ts            ← reads environment variables
│       ├── routes/
│       │   ├── chat.ts          ← POST /api/chat (streaming, attachments, web search)
│       │   ├── assist.ts        ← POST /api/assist (chat titles, follow-up suggestions)
│       │   └── meta.ts          ← GET /api/health, GET /api/config
│       └── lib/
│           ├── gemini.ts        ← the only file that calls Gemini (chat + helper tasks)
│           ├── modes.ts         ← system instructions for each mode + chat styles + reply language
│           ├── validation.ts    ← request validation (zod)
│           └── errors.ts        ← safe, friendly error messages
└── client/                      ← frontend (React + Vite + Tailwind)
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts           ← dev proxy /api → localhost:8787
    ├── index.html
    ├── public/
    │   ├── favicon.svg
    │   ├── manifest.webmanifest ← PWA install info
    │   ├── sw.js                ← service worker (offline app shell)
    │   └── icons/               ← app icons
    └── src/
        ├── main.tsx             ← entry point
        ├── App.tsx              ← wires everything together
        ├── index.css            ← theme colors, Markdown + code styles
        ├── types.ts             ← shared types (match the server's API)
        ├── hooks/
        │   ├── useConversations.ts  ← conversation state + localStorage
        │   └── useChat.ts           ← send / stream / stop / regenerate
        ├── lib/
        │   ├── api.ts           ← fetch + stream reader
        │   ├── modes.ts         ← mode names, icons, suggested prompts
        │   ├── appearance.ts    ← themes (greetings, effects), accents, chat styles
        │   ├── fonts.ts         ← bundled theme fonts
        │   ├── attachments.ts   ← file reading/resizing + IndexedDB storage
        │   ├── commands.ts      ← slash commands
        │   ├── characterLife.ts ← time of day, reactions, duet parsing
        │   ├── mascotStore.ts   ← shared character looks (outfits, colors)
        │   ├── sounds.ts        ← synthesized sound packs
        │   ├── speech.ts        ← voice input + read aloud
        │   ├── storage.ts       ← localStorage helpers
        │   ├── toast.tsx        ← small notifications
        │   └── utils.ts         ← ids, dates, export, clipboard
        └── components/
            ├── Sidebar.tsx      ← logo, new chat, search, history, modes, status
            ├── ChatView.tsx     ← header, messages, smart auto-scroll
            ├── MessageBubble.tsx
            ├── Markdown.tsx     ← Markdown + highlighted code with copy button
            ├── Composer.tsx     ← multiline input, send/stop, mode chip
            ├── ModeMenu.tsx     ← mode + chat-style chips in the composer
            ├── ThemeEffects.tsx ← animated theme backgrounds
            ├── ThemeAvatar.tsx  ← the AI's avatar for each theme
            ├── Mascot.tsx       ← all helper characters, moods, outfits, pixel mode
            ├── Companion.tsx    ← the floating, draggable character
            ├── CharacterGallery.tsx ← collection, friendship, outfits, colors, duet, builder
            ├── GamesModal.tsx   ← rock paper scissors, guess the number, quiz
            ├── CommandPalette.tsx
            ├── EasterEggs.tsx
            ├── WelcomeScreen.tsx
            ├── SettingsModal.tsx
            ├── Onboarding.tsx   ← first-run screens
            ├── Logo.tsx
            └── ui/ (Modal, IconButton, ConfirmDialog, ChipMenu)
```

## 4. Requirements

- **Node.js 20.12 or newer** (22 LTS recommended): <https://nodejs.org>. Check it with `node -v`.
- **VS Code**
- A **Google account** for Google AI Studio

## 5. Installation (Windows PowerShell)

Open the `nexus-ai` folder in VS Code (**File → Open Folder…**), then open a terminal (**Terminal → New Terminal**). It opens in PowerShell by default.

```powershell
# 1) Backend dependencies
cd server
npm install

# 2) Create your .env file from the template
Copy-Item .env.example .env

# 3) Frontend dependencies
cd ..\client
npm install
cd ..
```

> If PowerShell says *"running scripts is disabled on this system"* when you run `npm`, run this once:
> `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`, answer `Y`, then try again.

## 6. Get a Gemini API key and configure it safely

1. Go to **<https://aistudio.google.com/apikey>** and sign in.
2. Click **Create API key**. Pick or create a Google Cloud project if it asks.
3. Copy the key.
4. In VS Code, open `server/.env` (**not** `.env.example`) and set:
   ```
   GEMINI_API_KEY=paste_your_key_here
   ```
   No quotes and no spaces around `=`. Save the file.
5. Restart the backend whenever you change `.env`.

**Keep it secret:**
- `.env` is already listed in `.gitignore`, so Git won't upload it. Never paste the key into frontend code, screenshots or chats.
- If a key ever leaks, delete it in AI Studio and create a new one.

## 7. Run it in VS Code (two terminals)

You need **two terminals**: one for the backend and one for the frontend. Open a second one with the **+** button in the terminal panel, or use **Terminal → Split Terminal**.

**Terminal 1: backend**
```powershell
cd server
npm run dev
```
You should see `Orbit AI server running at http://localhost:8787`. If it prints a WARNING about the key, fix `server/.env`.

**Terminal 2: frontend**
```powershell
cd client
npm run dev
```
Then open **<http://localhost:5173>** in your browser.

Keep both terminals running. To stop one, click inside it and press `Ctrl + C`.

## 8. Testing checklist

- [ ] `http://localhost:8787/api/health` shows `"status":"ok"` and `"apiKeyConfigured":true`
- [ ] The first visit shows onboarding, and its system check is green
- [ ] The sidebar footer says **Connected to Gemini**
- [ ] Clicking a suggestion card fills the message box
- [ ] Ask for "a small HTML page with a button", then click **Preview** on the code block
- [ ] Ask for "a Python script that prints the first 10 squares", then click **▶ Run**
- [ ] Click ↻ on a reply, then use ‹ 1/2 › to switch back to the old answer
- [ ] Type `/image a cozy pixel-art cafe` (needs image quota on your key)
- [ ] Type `/adventure space pirates` and pick a choice button
- [ ] **Enter** sends and **Shift+Enter** adds a new line
- [ ] The reply streams in word by word, with formatted Markdown and colored code blocks
- [ ] The **Copy** button on a code block and on a message works
- [ ] **Regenerate** replaces the last reply
- [ ] Asking for something long and pressing **Stop** shows "Generation stopped"
- [ ] A follow-up like "make it shorter" works, which proves the history is sent
- [ ] Switching modes changes behavior. For example, Study mode makes quizzes with an Answers section
- [ ] Custom mode: write instructions in **Settings → Custom mode** and test them
- [ ] Rename and delete a chat from the sidebar
- [ ] Search finds words inside messages, not just titles
- [ ] Reloading the page keeps your chats
- [ ] Export as `.md` / `.txt` (download icon in the header) and as JSON (**Settings → Data & privacy**)
- [ ] **Settings → Appearance** (or the palette icon in the sidebar) switches themes instantly, including fonts, colors, corners and the animated background
- [ ] The **Animated background** switch turns the effects off
- [ ] The style chip next to the mode chip (for example **Concise**) changes how replies sound
- [ ] **Settings → Chat style → Bahasa Indonesia** makes it reply in Indonesian even when you write in English
- [ ] Hovering your own message and clicking the pencil (**Edit & resend**) replaces the replies after it
- [ ] The pin icon on a chat moves it to a **Pinned** group at the top
- [ ] **Import** your exported JSON after clearing history, and your chats come back
- [ ] `Ctrl + Alt + N` starts a new chat, `Ctrl + B` toggles the sidebar, and `Esc` stops a reply
- [ ] **Settings → Usage** shows token counts
- [ ] Attach an image (📎, drag & drop, or paste a screenshot) and ask about it. The reply describes it, and clicking the thumbnail opens it full size
- [ ] Attach a PDF or a `.py`/`.ts` file and ask for a summary
- [ ] Turn on **Web** and ask about today's news. You see "Searching the web…", then **Sources** and Google's suggestion chips
- [ ] After the first reply the chat gets a smart title, and 3 suggested follow-ups appear (clicking one sends it)
- [ ] `Ctrl+K` opens the command palette. Type "hacker" and press Enter
- [ ] In the message box, type `/` to see commands, for example `/theme sakura`, `/personality pirate` or `/party`
- [ ] Click the character on the welcome screen: it reacts with a line and a hop. Leave the mouse alone for a minute: it falls asleep
- [ ] Open **Characters** (👥 in the sidebar): pick Knightly, then click **Duet 🎤** on Flash and send a message. Both answer in separate bubbles
- [ ] Switch to the Hacker theme: characters wear a beanie. Switch to Arcade: the big characters become pixel art
- [ ] Type `/play` and play a round of rock paper scissors
- [ ] Pick a personality from the chip (for example 😤 Tsundere). Replies change voice, and the character next to replies changes: it "thinks" while waiting and "talks" while the reply streams
- [ ] Use a chat's ⋯ menu → **New folder…** and the chat moves into it
- [ ] 🎤 voice input types what you say (Chrome/Edge), and 🔊 reads a reply aloud
- [ ] **Settings → Personas**: create a second persona, switch to **Custom** mode and pick it from the chip
- [ ] Stopping the backend shows "Server offline" and a clear error when you send
- [ ] On a phone-sized window, the sidebar becomes a slide-out menu

### Automated tests

```powershell
cd server
npm test                 # unit tests (validation, prompts)
cd ..\client
npm test                 # unit tests (branches, streaks, parsing…)
npx playwright install chromium   # once
npm run e2e              # starts a fake Gemini + the app, then clicks through it
```

The end-to-end tests use `e2e/mock-gemini.mjs`, so they need no API key and never call Google. `.github/workflows/ci.yml` runs all of this on GitHub for every push. If `nexus-ai` is a subfolder of a bigger repo, move that file to the repo's own `.github/workflows/` folder.

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| `npm` is not recognized | Install Node.js, then **close and reopen VS Code**. |
| "running scripts is disabled" | `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` |
| `npm install` errors (EACCES, ERESOLVE, network) | Check `node -v` (needs 20.12+). Delete `node_modules` and `package-lock.json` in that folder and run `npm install` again. On a school or office network, a proxy may block npm. |
| **"API key missing"** / `apiKeyConfigured:false` | The file must be named exactly `.env` and sit inside `server/`. Run `npm run dev` from the `server` folder. Restart after editing. In Explorer, turn on *View → File name extensions* so you don't end up with `.env.txt`. |
| **"The Gemini API key was rejected"** | The key was copied wrong or has been deleted. Create a new one in AI Studio and paste it with no quotes or spaces. |
| **"Quota or rate limit reached"** | The free tier has per-minute and per-day limits. Wait a minute, try a lighter model (such as Flash-Lite), or check usage in AI Studio. |
| **"Model is not available"** | Your key can't use that model. Change `GEMINI_MODEL` in `.env` to one listed on the models page and restart. |
| **"Too many requests"** (from Orbit itself) | This is the app's own limit. Raise `RATE_LIMIT_PER_MINUTE` in `.env`. |
| **"Can't reach the Orbit AI server"** / "Server offline" | Terminal 1 isn't running or has crashed. Check it for errors. Make sure `PORT=8787` matches the proxy in `client/vite.config.ts`. |
| Port already in use (`EADDRINUSE`) | Another program is using the port. Close the old terminal, or change `PORT` in `.env` and the `target` in `vite.config.ts` to match. For 5173, close the other Vite window. |
| CORS error in the browser console | This only happens if you open the API from a different address. In development, use `http://localhost:5173` (the proxy avoids CORS). In production, set `CLIENT_ORIGIN` to your real frontend URL. |
| "Could not reach Gemini" (network) | Check your internet connection. A firewall, VPN or antivirus may be blocking `generativelanguage.googleapis.com`. |
| Blank page | Check the Terminal 2 output and the browser console (F12). Run `npm run build` in `client` to see TypeScript errors. |

## 10. Build and deploy later (without exposing secrets)

**Option A: one server (simplest).** Express serves the built frontend.

```powershell
cd client
npm run build          # creates client\dist
cd ..\server
npm run build          # creates server\dist
$env:SERVE_CLIENT="true"; $env:NODE_ENV="production"; npm start
```
Then open <http://localhost:8787>.

On a host such as Render, Railway or Fly.io:
- Build command: `cd client && npm install && npm run build && cd ../server && npm install && npm run build`
- Start command: `cd server && npm start`
- Add these **environment variables in the host's dashboard**, never in the code: `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_ALLOWED_MODELS`, `SERVE_CLIENT=true`, `NODE_ENV=production`, `TRUST_PROXY=true`, and `CLIENT_ORIGIN=https://your-app-url`.

**Option V: Vercel (free Hobby plan, personal use).** `server/vercel.json` is already set up:
the React app is copied into `server/public` (served by Vercel's CDN) and the Express API runs as one Vercel Function.
1. On vercel.com: **Add New → Project**, import the GitHub repo.
2. Set **Root Directory** to `server`. Leave the build settings as they are (they come from `vercel.json`).
3. Under **Environment Variables** add: `GEMINI_API_KEY`, `AUTH_MODE=code`, `ACCESS_CODE`, `SESSION_SECRET` (64 random characters), `TRUST_PROXY=true`, `NODE_ENV=production`, and your `DAILY_*` limits.
4. Deploy. Every `git push` deploys again.

Limits on Vercel: only `/tmp` is writable and it is temporary, so use `AUTH_MODE=code` (sign-up accounts would disappear),
and the daily counters and rate limits are kept per running copy of the function, so they are approximate.

**Option B: separate frontend and backend.** Host `client/dist` on a static host and the server elsewhere. You'll need to point `/api` at the server, for example with a rewrite rule on the static host, and set `CLIENT_ORIGIN` to the frontend's URL.

**Before making it public:**
- This app has **no user accounts**. Anyone with the URL can use your API quota. Add authentication, or keep it private, before sharing it widely.
- Keep the rate limit on, and consider setting a budget alert in Google Cloud.
- It is **not** production-hardened. Get a security review before real public use.

## Notes on the AI extras

- **Web search** uses Gemini's *Grounding with Google Search*. Gemini 3 models get a monthly number of free search queries, then searches are billed. Check current limits on the [pricing page](https://ai.google.dev/gemini-api/docs/pricing). Google's terms require showing the "Search suggestions" widget that comes with grounded answers, so Orbit displays it under the sources.
- **Titles, follow-ups and memory** each make one small extra request (memory only every 3rd message you send). Set `GEMINI_ASSIST_MODEL` (for example a Flash-Lite model) in `server/.env` to save quota, or turn them off in **Settings → Chat style**.
- **Attachments:** up to 4 files per message, 7 MB each (1 MB for text files). Big images are resized to 2048 px automatically. Only files from your last 3 messages that had attachments are re-sent with each request, to keep requests small.
- **Voice input** uses your browser's speech recognition. In Chrome, your audio is sent to Google to be transcribed. Firefox doesn't support it, so the mic button is hidden there.

## Install as an app (PWA)

The service worker only runs in production builds:

```powershell
cd client
npm run build
npm run preview        # keep the backend running in the other terminal
```

Open <http://localhost:4173>, then click the **install** icon in Chrome or Edge's address bar. You can also install it from the single-server setup in section 10.

## Notes on code running, pictures and voice

- **Preview** runs code in an `<iframe sandbox="allow-scripts">`: it can run JavaScript but can't read your chats, cookies or storage, or open popups. Only preview code you're OK running.
- **Python** runs inside a Web Worker with Pyodide from the jsDelivr CDN. `input()` doesn't work there, and long runs stop after 30 seconds. Packages like numpy load automatically when imported.
- **Pictures** cost more than text and may not be in your free quota. The server has a separate, smaller rate limit for them. Pictures are saved in your browser (IndexedDB) like attachments. Turn them off with `GEMINI_IMAGE_ENABLED=false`.
- **Voice mode** uses the browser's speech features. In Chrome, speech recognition sends audio to Google to turn it into text.
- **Long chats** stay fast because messages off screen aren't drawn until you scroll to them.

## Protecting your API key (login, access code, daily limits)

On your own computer you don't need any of this. **Before you put Orbit online, turn on at least one**, or anyone with the link can spend your Gemini quota. Set these in `server/.env` (or your host's environment settings), then restart the server.

**Option A: one shared access code** (easiest, good for friends or a demo)

```env
AUTH_MODE=code
ACCESS_CODE=pick-a-long-secret-code
SESSION_SECRET=paste-a-long-random-value
```

**Option B: accounts** (username + password per person)

```env
AUTH_MODE=accounts
SESSION_SECRET=paste-a-long-random-value
ALLOW_SIGNUP=false
```

Add accounts yourself:

```powershell
cd server
npm run users -- add ave a-strong-password
npm run users -- list
npm run users -- remove ave
```

**Option C: people sign up with their email**

```env
AUTH_MODE=accounts
ALLOW_SIGNUP=true
SESSION_SECRET=paste-a-long-random-value
SIGNUP_CODE=            # optional invite code
ALLOWED_EMAIL_DOMAINS=  # optional, e.g. gmail.com
```

Without email settings, people sign up instantly with any email address (it isn't checked). To **confirm emails with a 6-digit code** and turn on **Forgot password?**, add an SMTP account. With Gmail:

1. Turn on 2-Step Verification for the Google account.
2. Go to Google Account → Security → **App passwords** and make one for "Orbit".
3. Add to `server/.env`:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your.address@gmail.com
SMTP_PASS=the-16-letter-app-password
MAIL_FROM=Orbit AI <your.address@gmail.com>
```

Codes work for 15 minutes with 5 tries each. Sending emails is limited to 6 per hour per IP so nobody can spam inboxes. Gmail allows about 500 emails a day, which is plenty for a demo.

**Daily limits** (work in every mode):

```env
DAILY_CHAT_LIMIT=50        # messages per person per day
DAILY_IMAGE_LIMIT=5        # pictures per person per day
DAILY_TOTAL_LIMIT=500      # everyone together
DAILY_TOTAL_IMAGE_LIMIT=30
```

The message box shows how many messages are left. Limits reset at midnight UTC (08:00 in WITA). Also set a **spending limit** in Google AI Studio as a last safety net.

How it works:
- After logging in, the browser gets an HttpOnly, signed cookie (scripts can't read it). Make `SESSION_SECRET` a long random value: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- Passwords are stored only as scrypt hashes in `server/data/users.json`. Daily counts are kept in `server/data/quota.json`. That folder is git-ignored.
- Login attempts are limited to 10 failures per 15 minutes per IP.
- Some free hosts wipe files when they restart. Accounts made there can disappear, so use a host with a persistent disk, or the access-code mode, which stores nothing.
- Chats are still saved only in each person's browser, not on the server.

## Security hardening

See [SECURITY.md](SECURITY.md) for the full list. Highlights:

- Strict **Content Security Policy** and security headers in production (`NODE_ENV=production` or `SERVE_CLIENT=true`)
- **CSRF protection**: API calls must be JSON from the app's own address
- Per-account **lockout** after 8 wrong passwords, common passwords refused
- **Log out everywhere** (Settings → Data); changing the password also signs out other devices
- In production the server **refuses to start** with login turned on but no `SESSION_SECRET`
- CI checks dependencies with `npm audit` and makes sure no `.env` is committed; Dependabot keeps packages updated

## Security and privacy notes

- The API key is read only by the server, from an environment variable, and never sent to the browser.
- Requests are validated: message length, number of messages, total size, an allowlist of models, and a size cap on custom instructions. Custom instructions are wrapped inside the server's own rules.
- Errors sent to the browser never include stack traces or secrets. The server logs error types, not conversation contents.
- Attachments are validated on the server (type allowlist and size limits) before reaching Gemini.
- **localStorage and IndexedDB (attachments) are not encrypted.** Anyone with access to your browser profile can read saved chats. Use **Settings → Data & privacy → Clear all history** on shared computers.
- **Memory** facts are stored in your browser and sent with each message so the character can use them. Gemini is told to skip sensitive details when picking them, but check the list in **Settings → Characters** and delete anything you don't want sent. Turn memory off there too.
- Your own character's description is wrapped inside the server's rules (like custom instructions), with a 600-character limit.
- Messages go to Google's Gemini API. See Google's terms for how API data is handled.

## Customizing

- **Change or add a personality, mode, or chat style:** `server/src/lib/modes.ts` (instructions, plus the character's name and look in `HELPERS`). For a new personality, also add it to `PersonalityId` in `client/src/types.ts`, to `PERSONALITIES` in `client/src/lib/appearance.ts`, and give it a character in `CHARACTERS` in `client/src/components/Mascot.tsx`
- **Accessories, theme outfits and friendship levels:** `ACCESSORIES`, `THEME_OUTFITS` and `FRIENDSHIP_LEVELS` in `client/src/lib/appearance.ts`
- **Add a theme:**
  1. Copy a `[data-theme="..."]` block in `client/src/index.css` and change the colors and fonts.
  2. Add its id to `ThemeId` in `client/src/types.ts` and to `THEME_IDS` in `client/src/lib/storage.ts`.
  3. Add an entry to `THEMES` in `client/src/lib/appearance.ts` (label, greeting, placeholder, effect).
  4. For a new font, run `npm install @fontsource/<font-name>` in `client` and import it in `client/src/lib/fonts.ts`.
- **Animated backgrounds:** `client/src/components/ThemeEffects.tsx` (canvas ones: matrix, stars, rain) and the "ANIMATED BACKGROUNDS" section of `index.css` (CSS ones)
- **Change suggested prompts, mode names or icons:** `client/src/lib/modes.ts`
- **Change colors:** the CSS variables at the top of `client/src/index.css`
- **Change limits:** `limits` in `server/src/config.ts`. The client reads them automatically.
