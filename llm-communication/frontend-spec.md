# Frontend Specification — Haq Saathi v1 (UI/Screen Reference)
> This file is the UI/screen-flow reference for Codex — 7 screens, components,
> navigation. For the CURRENT build approach (frontend-only MVP, LLM direct
> from browser, mock data), see mvp-frontend-only-spec.md — that supersedes
> the backend-wiring assumptions below, but the screen/component spec here
> is still the reference for what to build.

---

## Framework Decision: React (Vite + PWA)

### React vs Vanilla JS — Why React wins here

| Factor | React | Vanilla JS |
|---|---|---|
| Hackathon speed | Fast — components reusable | Slow — everything from scratch |
| Scalability | Excellent — component architecture | Poor — becomes spaghetti fast |
| PWA setup | Vite PWA plugin — 10 min setup | Manual service worker — complex |
| State management | useState/useContext — simple | Manual DOM — error prone |
| Hiring signal | Strong — React is industry standard | Weak |
| Chat UI | React makes chat bubbles trivial | Painful to build |

**Decision: React + Vite + vite-plugin-pwa**

Why not Next.js: overkill for hackathon, adds SSR complexity we don't need.
Why Vite not CRA: faster, modern, lighter.

---

## Tech Stack (Frontend)

| Layer | Technology |
|---|---|
| Framework | React 18 |
| Build tool | Vite |
| PWA | vite-plugin-pwa |
| Routing | React Router v6 |
| Styling | Tailwind CSS |
| Icons | Lucide React |
| HTTP client | Axios (for later backend integration) |
| LLM | @google/generative-ai (Gemini 2.0 Flash, called directly from browser) |
| Voice (STT) | Web Speech API (browser built-in) |
| Voice (TTS) | Web Speech Synthesis (browser built-in) |
| State | React Context + useState (no Redux needed) |

---

## Screen Inventory (7 screens)

| Route | Screen | Who sees it |
|---|---|---|
| `/` | Landing Page | Everyone |
| `/login` | Login / Phone Entry | New + returning users |
| `/onboarding` | Onboarding Questions | New users only (one-time) |
| `/chat` | Chat Screen | Main app screen |
| `/profile` | Worker Profile | Logged-in users |
| `/schemes` | Scheme Results | Logged-in users |
| `/admin` | Admin Inspector | Judges / demo only |

---

## Screen Flow (Navigation)

```
[/] Landing Page
        |
        | Click "Shuru Karen"
        v
[/login] Phone Number Entry
        |
        |-- Returning user (phone exists in localStorage/DB) ---> [/chat]
        |
        |-- New user --------------------------------------------> [/onboarding]
                                                                          |
                                                                          | Complete onboarding
                                                                          v
                                                                     [/chat] <--- Main App
                                                                     /      \
                                                         [/profile]          [/schemes]
                                                         (tab 2)             (tab 3)

[/admin] -- completely separate, no auth needed for hackathon
```

---

## Screen 1: Landing Page (`/`)

**Purpose:** First impression. Simple, Hindi-first, mobile-optimized.

**Components:**
- App logo / name: "Haq Saathi" in large text
- Tagline: "Apna haq, apne saath" (Hindi)
- Subtext: "Construction workers ke liye sarkari yojanaon ka guide"
- Primary CTA button: "Shuru Karen →"
- Language toggle: Hindi | English (top right)

**Flow:** Click CTA → go to `/login`

---

## Screen 2: Login (`/login`)

**Purpose:** Identify the worker. Phone number = identity + memory key.

**Components:**
- Heading: "Apna number daalo"
- Phone number input (numeric, +91 prefix)
- Submit button: "Aage Badho"
- Note: "Aapki jankari safe hai" (small text below)

**Logic:**
- On submit → check localStorage (MVP) / backend `/worker/{phone}` (post-migration)
- If exists → load profile → navigate to `/chat`
- If not exists → navigate to `/onboarding`

**Note for hackathon:** No real OTP. Phone number = identity. Keep it simple.

---

## Screen 3: Onboarding (`/onboarding`)

**Purpose:** Collect 5 key facts upfront before chat starts. One question per step.

**Components:**
- Progress bar (step 1 of 5)
- Large question text (Hindi)
- Large input / option buttons
- "Aage" (Next) button
- "Peeche" (Back) button

**5 Steps:**

| Step | Question (Hindi) | Input Type |
|---|---|---|
| 1 | "Aapka naam kya hai?" | Text input |
| 2 | "Aapki umar kitni hai?" | Number input |
| 3 | "Pichle 12 mahine mein kitne din construction mein kaam kiya?" | Number input |
| 4 | "Kya aapke paas Labour Card / UPBOCW card hai?" | Yes / No buttons |
| 5 | "Aap UP ke kaunse district mein kaam karte hain?" | Dropdown / text |

**On completion:** Send all onboarding facts as first chat message, navigate to `/chat`

---

## Screen 4: Chat (`/chat`) — MAIN SCREEN

**Purpose:** Core product. WhatsApp-style conversation.

**Components:**
- Top bar: "Haq Saathi" + worker name
- Message list: chat bubbles (user = right/green, bot = left/white)
- Scheme match card: appears as a special bubble when match % is ready
- Input bar at bottom:
  - Text input field
  - Mic button (voice input via Web Speech API)
  - Send button
- Bottom navigation tabs: Chat | Profile | Schemes

**Message types:**
- Regular text bubble (user / bot)
- Scheme match card bubble (special component):
  ```
  +----------------------------------+
  | Kanya Vivah Sahayata Yojana      |
  | [=====>      ] 60% match         |
  | Missing: Birth certificate       |
  | [Aur jaankari dekhen]            |
  +----------------------------------+
  ```

**Voice flow:**
- Tap mic → Web Speech API starts listening → shows "Sun raha hoon..."
- On result → auto-fill text input → auto-send

---

## Screen 5: Profile (`/profile`)

**Purpose:** Worker sees all facts collected so far + document status.

**Components:**
- Worker name + phone at top
- Facts section: age, work days, district, labour card status — each with edit pencil icon
- Documents checklist: ✓ green = has it, ✗ red = doesn't have it, ? grey = not asked yet
- "Data delete karo" button at bottom (red)

---

## Screen 6: Scheme Results (`/schemes`)

**Purpose:** Show all matched schemes ranked by %, AND schemes not yet eligible with reason.

**Components:**
- Heading: "Aapke liye yojanaen"
- Scheme card (one per matched scheme):
  ```
  +----------------------------------+
  | Mahatma Gandhi Pension           |
  | Category: Pension                |
  | [==========>] 85% criteria met  |
  |                                  |
  | Met (3):                         |
  | ✓ Age above 60                  |
  | ✓ Registered worker             |
  | ✓ UP resident                   |
  |                                  |
  | Missing (1):                     |
  | ✗ 10 years membership proof     |
  |                                  |
  | Documents needed:                |
  | ✗ Bank passbook (tap for guide) |
  | ? Aadhaar card (not asked yet)  |
  |                                  |
  | Next step: Visit Labour Office  |
  | Bring: Aadhaar, Bank passbook   |
  +----------------------------------+
  ```
- Tap scheme → expand full details
- Tap a missing document → show its A-to-Z guide (from document-guides.json
  / backend `/documents/{id}`)
- Optional section below matches: "Abhi nahi milegi" (not eligible) schemes,
  each showing its `reason_hi` plainly

---

## Screen 7: Admin Inspector (`/admin`)

**Purpose:** Live dashboard for judges during hackathon demo. Shows AI intelligence in real time.

**Components:**
- Left panel: Worker profile JSON (live, auto-refreshes every 3s)
- Right panel: Matched schemes with % scores (live)
- Bottom: Last 5 chat messages
- Header: "Haq Saathi — Live Demo Inspector"

**Note:** Hardcode demo phone number for hackathon. No auth needed.

---

## Component Hierarchy

```
App
├── Router
│   ├── LandingPage
│   ├── LoginPage
│   ├── OnboardingPage
│   │   └── OnboardingStep (reusable)
│   ├── ChatPage
│   │   ├── ChatHeader
│   │   ├── MessageList
│   │   │   ├── TextBubble
│   │   │   └── SchemeMatchCard
│   │   └── ChatInput (text + mic + send)
│   ├── ProfilePage
│   │   ├── FactsList
│   │   └── DocumentChecklist
│   ├── SchemesPage
│   │   ├── SchemeCard (expandable)
│   │   └── DocumentGuideModal (shows A-to-Z steps for a document)
│   └── AdminPage
│       ├── ProfilePanel
│       └── MatchPanel
└── BottomNav (Chat | Profile | Schemes)
```

---

## Global State (React Context)

```javascript
WorkerContext = {
  phone: string,
  name: string,
  language: "hi" | "en",
  isOnboarded: boolean,
  profile: UserProfile | null,
  candidateMatches: SchemeMatchResult[],
  notEligible: SchemeMatchResult[],
  setPhone, setProfile, setMatches  // setters
}
```

---

## Priority order for what Codex builds first

See mvp-frontend-only-spec.md "Build Order" section for the current,
concrete file-by-file order (gemini.js, rulesEngine.js, eligibilityTool.js,
useSpeech.js, storage.js, then the screens above in priority: Chat first,
then Landing/Login/Onboarding, then Profile/Schemes, then Admin).
