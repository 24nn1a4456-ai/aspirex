# AspireX – AI Interview module (source bundle)

This bundle contains the original AI-interview-related source files extracted from `job-readiness-main.zip`, plus the local frontend imports, voice assets, interview backend endpoints, database schema and setup references.

## Important compatibility note

This is **not a guaranteed drop-in AspireX plugin** because the AspireX source tree, router, authentication provider, API client and database schema were not included with the source ZIP. The main interview page is coupled to the original app's `AppContext`, `api.js`, local-storage/auth conventions and Tailwind theme. Keep the business logic, but adapt those integration points to AspireX rather than overwriting AspireX files.

## Bundle layout

- `frontend/src/pages/candidate/AIMockInterviewPage.jsx` – complete interview experience (large page component).
- `frontend/src/utils/resumeParser.js` – resume parsing, role defaults, question generation and skill-gap helpers.
- `frontend/src/services/proctoringService.js` – MediaPipe face/object detection helpers.
- `frontend/src/components/interview/AnimatedAvatar.jsx` – animated interviewer UI.
- `frontend/src/components/analytics/InterviewAnalysisSection.jsx` – interview analysis report UI.
- `frontend/src/data/interviewAudioManifest.js` and `frontend/public/audio/interview/` – prerecorded speech phrases.
- `backend/src/controllers/interview.controller.js` – interview session, answer, telemetry and scoring endpoints.
- `backend/src/routes/interview.routes.js` – interview API routes.
- `backend/src/routes/stt.routes.js`, `tts.routes.js`, `stt-stream.routes.js` and `services/sarvamService.js` – speech-to-text / text-to-speech proxy.
- `backend/prisma/schema.prisma` – original full Prisma schema, including interview models.
- `backend/src/db/schema.js` – original DB initialization logic.

## Frontend integration steps

1. Copy the relevant files under `frontend/src/` into equivalent locations in AspireX. Preserve relative folder structure where possible.
2. Install/verify dependencies used by the source page:
   - `react`, `react-dom`, `react-router-dom`
   - `lucide-react`
   - `@mediapipe/tasks-vision`
   - `pdfjs-dist` (resume PDF parsing)
   - `chart.js`, `react-chartjs-2` if using the analytics report components
   - `html2canvas`, `jspdf` if using report export features
3. Add a route in AspireX's router, e.g. `/ai-interview`, rendering `AIMockInterviewPage` behind AspireX's existing authenticated-student guard.
4. Adapt `frontend/src/context/AppContext.jsx` usage inside `AIMockInterviewPage.jsx` to AspireX's auth/user context. The source expects `useApp()` and original user fields.
5. Adapt `frontend/src/services/api.js` to AspireX's API base URL, token/cookie strategy and error response shape. Do not copy the source auth/localStorage implementation over AspireX's.
6. Keep Tailwind enabled or translate the page's utility classes to AspireX CSS. It uses `brand-*` theme classes; add those tokens or replace them with AspireX's design tokens.
7. Copy `frontend/public/audio/interview/` into AspireX's public audio folder if you want the prerecorded voice clips. If omitted, the page's live TTS/browser fallback may be used where configured.

## Backend integration steps

1. Copy the interview controller and routes into AspireX's backend, then merge the route registrations from `backend/src/index.js` into the existing Express server. Do **not** replace AspireX's server entry point.
2. Mount routes at:
   - `/api/interview` → `interview.routes.js`
   - `/api/stt` → `stt.routes.js`
   - `/api/tts` → `tts.routes.js`
3. Reconcile `authenticateToken`, `requireRole`, and `canReadCandidate` with AspireX's authentication and authorization middleware. These are not interchangeable without checking the user object and role claims.
4. The controller uses Prisma and a PostgreSQL pool. Merge the interview models/tables from `backend/prisma/schema.prisma` and the SQL setup in `backend/src/db/schema.js` into AspireX's existing database schema. Do not replace the entire AspireX Prisma schema or run destructive reset commands.
5. Keep provider credentials server-side only. Optional voice configuration:
   - `SARVAM_API_KEY`
   - `SARVAM_VOICE_ID` (default `shubh`)
   - `SARVAM_VOICE_MALE`, `SARVAM_VOICE_FEMALE`
   - `SARVAM_LANGUAGE_CODE` (default `en-IN`)
   - `SARVAM_TTS_MODEL`, `SARVAM_STT_MODEL`, `SARVAM_STT_MODE`
   - `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` (fallback TTS)
6. The source speech endpoints require the same authenticated session/token as the interview API. Ensure AspireX's frontend sends credentials or bearer tokens consistently.
7. Node.js 20+ is expected by the source backend. `ws`, `express`, `pg`, Prisma client/adapter and `dotenv` are used by the backend source.

## What the source actually does

- Resume handling and role-aware question preparation are primarily in the frontend `resumeParser.js` and interview page.
- The backend stores sessions, questions, answers, telemetry and analysis in PostgreSQL.
- The backend has content-driven scoring logic in `interview.controller.js`; do not describe it as a fully LLM-based evaluator without adding an LLM integration yourself.
- Speech-to-text and text-to-speech are proxied by the backend. Sarvam is the primary provider; ElevenLabs is a TTS fallback. Browser speech APIs are also used by the frontend.
- Face/attention signals are generated on the client with MediaPipe and sent as telemetry. They should be treated as approximate interview coaching signals, not objective psychological or hiring judgments.
- HeyGen is not required for the bundled animated-avatar component; `AnimatedAvatar.jsx` is a local React/CSS avatar.

## API surface from the source

Interview routes (mounted under `/api/interview`):
- `GET /settings`
- `GET /attempts`
- `POST /session`
- `GET /session/latest/user`
- `GET /session/:id`
- `GET /session/:id/questions`
- `POST /session/:id/telemetry`
- `POST /session/:id/complete`
- `GET /session/:id/analysis`
- `POST /question/:id/answer`
- `POST /analyze-frame`

Speech routes:
- `POST /api/stt/transcribe`
- `POST /api/tts/speak`
- Streaming STT WebSocket initialization is in `stt-stream.routes.js`.

## Before production

- Add AspireX-specific ownership checks and rate limits.
- Validate upload size/type and avoid storing raw resume content unless needed.
- Add consent and clear disclosure before microphone/camera access.
- Provide a no-camera/no-proctoring option and an accessible text-only interview path.
- Test migrations on a copy of the database and back up production before applying changes.
- Run the AspireX frontend and backend test/build commands after adapting imports and routes.
