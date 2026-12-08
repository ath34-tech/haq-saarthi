# Haq Saathi frontend

Run `npm run dev` in this folder. The original Vite template dependencies are sufficient.

## Demo flow

1. Start at `/`, continue to `/login`, and choose the demo number.
2. Answer five onboarding questions to open `/chat`. The same number returns to the conversation within the current tab session.
3. Select **Gemini जोड़ें**, enter a personal development key from Google AI Studio, and save. The key stays in React memory until refresh or removal. The model field defaults to `gemini-flash-latest` and accepts a Gemini model ID available to the key.
4. Choose Hindi, Marathi, Hinglish, or English in chat. English also changes the forms and scheme results. Connect Gemini before selecting **Speak**. The browser streams audio to Gemini Live’s transcription model and displays interim text in the draft while you speak. **Stop** finalizes any remaining words and lets you edit or send. Short transcription requests continue updating the draft if the live connection cannot supply text. Use localhost or HTTPS for microphone access, or choose an audio file if the browser cannot record.
5. Select **योजना की पात्रता जाँचें** in chat for the guided questions. Use `/schemes` for preliminary matches, unmet requirements, missing information, source links, and a local document checklist. The Lucknow school card uses the 2027–28 notice and directs other regions to their own admission notices.
6. Use `/profile` to edit onboarding facts. Open `/admin` in another tab to inspect the demo number. The inspector uses `BroadcastChannel` for updates from the demo tab.

Worker profiles, eligibility answers, document checkmarks, and conversations stay in browser session storage. Chat text and recordings submitted for transcription are sent directly to Google's Gemini API. The initial profile, eligibility answers, and phone number are excluded from those requests. The screen gives a preliminary assessment of the listed criteria. Current scheme details and required documents should be checked with the board.

Live dictation goes to the Gemini transcription model over WebSocket. Uploaded clips and saved-recording fallback go to Gemini over HTTPS. Hindi read-aloud uses Gemini 3.8 Flash-Lite TTS over HTTPS with the same Gemini key. If autoplay is blocked, press Play on the audio control. The chat asks one follow-up at a time and asks users to confirm unclear names, places, dates, or counts before relying on them.

Use the direct key-entry flow for local development. For a public deployment, put the project key behind a server that keeps it private. Deploy the Vite output with an `index.html` fallback for SPA routes.

Implementation handoff by GPT, 2026-12-08. The seven screens follow Claude's frontend spec. This pass uses Vite's existing dependencies, the browser History and Speech APIs, and `fetch` for Gemini.
