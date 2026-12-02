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
   - Customizable difficulty, question count, and duration.
   - Answer input via text or speech-to-text dictation.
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

## ⚙️ Optional Configuration: Gemini AI Key

ASPIREX includes a built-in semantic rubric evaluation engine that evaluates candidate answers **out-of-the-box with zero setup required**.

If you wish to enable live Gemini AI generation:
1. Duplicate `.env.example` and rename it to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Insert your Google Gemini API key:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   ```
3. Restart the server (`npm start`). The backend will automatically use Gemini for evaluations while keeping your API key completely secure on the server.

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
