# 🎓 ASPIREX

> **Learn · Practice · Get Placed**  
> An expert-led technical career platform helping students crack placements with interactive courses, structured roadmaps, notes, session recordings, problem-solving trackers, timed mock assessments, and an intelligent AI mock interview simulator.

---

## 🌟 Modules Included

1. **Home**: Hero section featuring an interactive Three.js 3D character, dynamic stats counter, community links (WhatsApp, Instagram, Telegram), testimonials, and FAQs.
2. **Courses Catalog & Detail View**: Live online courses with syllabus breakdown, hands-on capstone projects, and the supplied enrollment QR image in a responsive course popup.
3. **Roadmaps**: Structured stage-by-stage learning roadmaps (e.g., Full Stack, Java Backend, Python, Data Science) with milestone checkboxes.
4. **Notes**: Handwritten revision notes, AI summaries, and PDFs with categorical filters and download links.
5. **Recordings**: Class recordings and technical masterclasses with direct video links.
6. **Practice Problem Tracker**: Curated LeetCode problems (DSA, Python, SQL) with progress tracking, category filters, real-time search, and state persistence.
7. **Mock Tests & Assessments**: Timed placement exam simulator across Aptitude, Computer Networks, Operating Systems, DBMS, SQL, and CS Fundamentals with instant question-by-question scoring and retake capabilities.
8. **AI Mock Interview Hub**: Realistic placement interview simulator offering:
   - Technical, HR, Core CS, and Resume-based tracks.
   - Female or male HeyGen LiveAvatar selection, provider voice previews, spoken-language selection, and professional, friendly, or strict-corporate communication styles.
   - Live streamed interviewer video with provider-rendered speech and lip synchronization; candidate answers are captured with LiveAvatar push-to-talk transcription and evaluated by ASPIREX's adaptive interview engine.
   - The chosen interviewer and voice stay consistent across questions and follow-ups; interviewer settings are saved with completed interview history. Personality changes wording only, not scoring fairness or difficulty.
   - Customizable difficulty, question count, and duration.
   - A speaking interviewer with mouth animation synchronized to generated audio, plus browser speech-synthesis fallback when Gemini TTS is not configured or unavailable.
   - Camera and microphone permission are requested only after the candidate starts. Live preview and device status are shown during the session, and all media tracks and speech recognition are stopped when the interview ends or the candidate leaves.
   - Answer input via push-to-talk or text. Raw camera and microphone recordings are not stored.
   - Rubric-based scoring (Technical, Communication, Problem Solving), model solutions, and personalized course/roadmap recommendations.
9. **Student Dashboard**: Persistent profile tracking enrolled courses, solved problem streak, mock test scores, and AI interview performance history.
10. **Theme Toggle**: One-click light and dark mode switching with modern glassmorphism design.

---

## 🚀 Quick Start Guide

### Option 1: Running in Google Antigravity

1. Open **Google Antigravity**.
2. Open this folder (`aspirex-Shared`) as your workspace.
3. Install dependencies and start the project by opening the terminal in Antigravity and running:
   ```bash
   npm install
   npm start
   ```
4. Open your browser and navigate to:
   - **http://localhost:8080/** (or `http://localhost:5500/` / `http://localhost:3000/`)

---

### Option 2: Running with Node.js (Any Terminal)

Ensure [Node.js](https://nodejs.org/) (v16 or higher) is installed.

```bash
# 1. Navigate to the project directory
cd aspirex-Shared

# 2. Install dependencies and start the server
npm install
npm start
```

Open **http://localhost:8080/** in your browser.

---

## ⚙️ LiveAvatar Setup

The live interview room requires HeyGen LiveAvatar credentials and production avatar IDs. The provider API key stays on the backend; the browser receives only a short-lived session token.

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Set the LiveAvatar API key and the male/female avatar IDs from your HeyGen account:
   ```env
   LIVEAVATAR_API_KEY=your_liveavatar_api_key
   LIVEAVATAR_SANDBOX=false
   LIVEAVATAR_AVATAR_FEMALE=your_female_avatar_uuid
   LIVEAVATAR_AVATAR_MALE=your_male_avatar_uuid
   ```
   Optional default voice IDs can also be supplied:
   ```env
   LIVEAVATAR_VOICE_FEMALE=your_female_voice_uuid
   LIVEAVATAR_VOICE_MALE=your_male_voice_uuid
   ```
3. Restart the server with `npm start`, sign in, and open the AI interview module. The candidate must grant camera access for the local preview and microphone access when starting a spoken answer.

`LIVEAVATAR_SANDBOX=true` is for provider testing and supports only HeyGen's Wayne male avatar; it cannot provide the female interviewer. Production avatar IDs are required for both interviewer options. The LiveAvatar Web SDK is loaded from a pinned CDN version in `frontend/index.html`; no client-side API secret or additional SDK install is needed.

The interview evaluation engine can use `GEMINI_API_KEY` for generated adaptive evaluation. Without Gemini, ASPIREX uses its built-in semantic rubric engine. Configure Gemini separately if needed:
```env
GEMINI_API_KEY=your_gemini_api_key
```

---

## 📁 Project Structure

```text
aspirex-Shared/
├── assets/
│   └── favicon.svg           # Application SVG logo and favicon
├── css/
│   └── style.css             # Complete design system, glassmorphism & responsive styles
├── js/
│   ├── app.js                # Core single-page router, controllers, state & AI interview logic
│   ├── data.js               # Central course catalog, questions, practice trackers & roadmaps
│   └── scene.js              # Three.js 3D animated robot character
├── index.html                # Main HTML markup containing all 10 application views
├── package.json              # Project definition & launch scripts
├── server.js                 # Production-ready backend server (static assets & AI proxy)
├── supabase_schema.sql       # Optional PostgreSQL / Supabase schema for cloud storage
├── .env.example              # Template for backend environment variables
├── .gitignore                # Git exclusions (credentials, node_modules)
└── README.md                 # Project documentation
```

---

## 🔒 Security & Privacy

- **No Exposed API Keys**: Gemini and email-delivery credentials are kept strictly on the backend and are never sent to the client browser.
- **Local Persistence**: Student accounts, course enrollments, solved problems, and test history are stored in the server's local `.data/cc_db.local.json` database. Course enrollment writes are authenticated and validated by the server.
- **Student Authentication**: All website sections require a signed-in student session. Sessions persist for seven days; signing out clears the session and returns to the dedicated login page.
- **Password Recovery**: Configure `RESEND_API_KEY`, a verified `RESEND_FROM_EMAIL`, and the public `APP_BASE_URL` in `.env` to send single-use password reset links. Reset links expire after 30 minutes. Password reset is unavailable until email delivery is configured.
- **Course QR Code**: The supplied PNG is served from `assets/enrollment-qr.png`. Course enrollment status is written only through the authenticated server endpoint.

---

### Password Reset Email Setup

Add these values to `.env` (never commit the file):

```env
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=ASPIREX <verified-sender@your-domain.example>
APP_BASE_URL=https://your-public-aspirex-domain.example
```

The sender address/domain must be verified with Resend. `APP_BASE_URL` must be the public site origin without a path, query, or trailing slash.

---

## 📄 License
This project is open-source under the [MIT License](LICENSE).
