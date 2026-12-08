# MVP Spec — Frontend-Only with LLM + STT/TTS
> Priority: Get the CONVERSATION working first. Backend comes later.
> Codex builds this. Claude wrote this spec.

---

## What We're Building (MVP Phase 1)

A React PWA where:
1. User speaks Hindi → STT converts to text
2. Text goes to Gemini (directly from browser)
3. Gemini responds in Hindi
4. TTS speaks the response back
5. If Gemini needs to check eligibility → it calls a tool → tool hits mock data (later: real backend)
6. All worker data stored in localStorage (later: PostgreSQL)

**No backend needed for this phase.**
**LLM connects directly from browser using Gemini API key.**

---

## Revised Architecture

```
[User speaks Hindi]
        ↓
[Web Speech API - STT]
        ↓
[React Chat Component]
        ↓
[Gemini 2.0 Flash API - called directly from browser]
        ↓ (LLM decides to call tool)
[Tool: check_scheme_eligibility(worker_profile)]
        ↓
[Mock data in src/data/schemes.json]  <-- later: fetch("http://localhost:8000/match")
        ↓
[Tool result back to Gemini]
        ↓
[Gemini generates Hindi reply]
        ↓
[Web Speech Synthesis - TTS speaks reply]
        ↓
[Chat bubble displayed]
```

---

## LLM Setup (Gemini 2.0 Flash — Browser Side)

### Install
```bash
npm install @google/generative-ai
```

### gemini.js
```javascript
// src/services/gemini.js
import { GoogleGenerativeAI } from "@google/generative-ai"
import { checkEligibilityTool } from "./eligibilityTool"
import { SYSTEM_PROMPT } from "../prompts/system"

const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY)

export const model = genAI.getGenerativeModel({
  model: "gemini-2.0-flash",
  tools: [checkEligibilityTool],
  systemInstruction: SYSTEM_PROMPT
})
```

### system.js (System Prompt)
```javascript
// src/prompts/system.js
export const SYSTEM_PROMPT = `
You are Haq Saathi, an AI assistant that helps construction workers in Uttar Pradesh (UP) find government welfare schemes they are eligible for.

LANGUAGE: Always respond in simple Hindi or Hinglish. Never use English unless the user writes in English. Use simple words a construction worker would understand.

YOUR JOB:
1. Have a friendly conversation to collect the worker's basic details
2. When you have enough information (age, work days, Labour Card status), call the check_scheme_eligibility tool
3. Explain the results in simple Hindi
4. Tell the worker EXACTLY what to do next — what documents to bring, where to go

INFORMATION TO COLLECT (ask one at a time, naturally):
- Name
- Age (umar)
- Work days in last 12 months (pichle 12 mahine mein kitne din kaam kiya)
- Labour Card / UPBOCW registered (Labour Card hai ya nahi)
- Membership years (kitne saal se registered hain)
- Family details if relevant (bachche, beti ki shaadi, pakka ghar etc)

TONE: Warm, respectful. Use "ji" after their name. Keep sentences short. 
Construction workers may be semi-literate — speak simply.

IMPORTANT: When you call check_scheme_eligibility, pass ALL worker details you have collected so far.
Call the tool as soon as you have: age, work_days_last_12_months, upbocw_registered.
`
```

---

## Tool Definition (Gemini Function Calling)

```javascript
// src/services/eligibilityTool.js
import { runRulesEngine } from "./rulesEngine"

export const checkEligibilityTool = {
  functionDeclarations: [{
    name: "check_scheme_eligibility",
    description: "Check which government schemes a construction worker is eligible for based on their profile",
    parameters: {
      type: "OBJECT",
      properties: {
        age: { type: "NUMBER", description: "Worker age in years" },
        work_days_last_12_months: { type: "NUMBER", description: "Days worked in construction in last 12 months" },
        upbocw_registered: { type: "BOOLEAN", description: "Has Labour Card / UPBOCW registration" },
        membership_years: { type: "NUMBER", description: "Years registered with UPBOCW" },
        has_daughter_marriage: { type: "BOOLEAN" },
        daughter_age_at_marriage: { type: "NUMBER" },
        child_in_school_primary: { type: "BOOLEAN", description: "Child in Class 1-5" },
        child_in_school_middle: { type: "BOOLEAN", description: "Child in Class 6-8" },
        child_in_school_secondary: { type: "BOOLEAN", description: "Child in Class 9-12" },
        child_in_higher_education: { type: "BOOLEAN" },
        has_own_land: { type: "BOOLEAN" },
        has_pucca_house: { type: "BOOLEAN" },
        has_bpl_card: { type: "BOOLEAN" },
        has_disability: { type: "BOOLEAN" },
        is_ex_serviceman: { type: "BOOLEAN" }
      },
      required: ["age", "work_days_last_12_months", "upbocw_registered"]
    }
  }]
}

// Called when LLM uses the tool
export async function handleToolCall(toolName, args) {
  if (toolName === "check_scheme_eligibility") {
    return runRulesEngine(args)
  }
}
```

---

## Mock Rules Engine

```javascript
// src/services/rulesEngine.js
// MOCK VERSION — later replace handleToolCall to fetch from real backend:
// const response = await fetch("http://localhost:8000/match", { method: "POST", body: JSON.stringify(args) })
// return response.json()

import schemesData from "../data/schemes.json"

export function runRulesEngine(worker) {
  // Gate check
  if (!worker.upbocw_registered) {
    return { error: "UPBOCW registered nahi hain — pehle Labour Card banwaiye", matches: [] }
  }
  if (worker.age < 18 || worker.age > 60) {
    return { error: "Age 18-60 ke beech honi chahiye", matches: [] }
  }
  if (worker.work_days_last_12_months < 90) {
    return { error: "90 din construction kaam zaroori hai", matches: [] }
  }

  const results = []

  for (const scheme of schemesData.schemes) {
    const result = checkScheme(scheme, worker)
    if (result.score >= 0) results.push(result)
  }

  results.sort((a, b) => b.score - a.score)
  return { matches: results.slice(0, 5) }  // top 5
}

function checkScheme(scheme, worker) {
  let met = 0, total = scheme.extra_criteria.length
  const missing = []

  for (const c of scheme.extra_criteria) {
    const val = worker[c.field]
    if (val === undefined || val === null) { missing.push(c.message_hi); continue }

    let pass = false
    if (c.operator === "gte") pass = val >= c.value
    if (c.operator === "lte") pass = val <= c.value
    if (c.operator === "eq") pass = val === c.value
    if (c.operator === "between") pass = val >= c.value[0] && val <= c.value[1]

    if (pass) met++
    else missing.push(c.message_hi)
  }

  const score = total > 0 ? Math.round((met / total) * 100) : 100

  return {
    scheme_id: scheme.id,
    name_hi: scheme.name_hi,
    benefit_hi: scheme.benefit_hi,
    benefit_amount: scheme.benefit_amount,
    score,
    missing_criteria: missing,
    documents_required: scheme.documents_required,
    apply_at: scheme.apply_at
  }
}
```

---

## STT/TTS Hook

```javascript
// src/hooks/useSpeech.js

export function useSpeech() {
  const startListening = (onResult, onError) => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) { onError?.("Voice not supported"); return null }

    const recognition = new SpeechRecognition()
    recognition.lang = "hi-IN"
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = (e) => onResult(e.results[0][0].transcript)
    recognition.onerror = (e) => onError?.(e.error)
    recognition.start()
    return recognition
  }

  const speak = (text, onEnd) => {
    speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = "hi-IN"
    utterance.rate = 0.9
    utterance.onend = onEnd
    speechSynthesis.speak(utterance)
  }

  const stopSpeaking = () => speechSynthesis.cancel()

  return { startListening, speak, stopSpeaking }
}
```

---

## localStorage Helpers

```javascript
// src/services/storage.js

const WORKER_KEY = "haq_saathi_worker"
const CHAT_KEY = "haq_saathi_chat"

export const saveWorker = (p) => localStorage.setItem(WORKER_KEY, JSON.stringify(p))
export const loadWorker = () => { const d = localStorage.getItem(WORKER_KEY); return d ? JSON.parse(d) : {} }
export const clearWorker = () => localStorage.removeItem(WORKER_KEY)

export const saveChat = (msgs) => localStorage.setItem(CHAT_KEY, JSON.stringify(msgs))
export const loadChat = () => { const d = localStorage.getItem(CHAT_KEY); return d ? JSON.parse(d) : [] }
export const clearChat = () => localStorage.removeItem(CHAT_KEY)
```

---

## ChatPage Core Logic (Pseudocode)

```javascript
// src/pages/ChatPage.jsx

const chatSession = useRef(null)   // ONE session, persists across messages

// Init once on mount
useEffect(() => {
  const history = loadChat().map(m => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: m.text }]
  }))
  chatSession.current = model.startChat({ history })
}, [])

async function sendMessage(userText) {
  addMessage({ role: "user", text: userText })
  setIsThinking(true)

  const result = await chatSession.current.sendMessage(userText)
  const response = result.response
  const toolCalls = response.functionCalls()

  if (toolCalls && toolCalls.length > 0) {
    const tool = toolCalls[0]
    const toolResult = await handleToolCall(tool.name, tool.args)

    // Update profile from tool args
    const updatedProfile = { ...loadWorker(), ...tool.args }
    saveWorker(updatedProfile)

    // Send result back to Gemini
    const finalResult = await chatSession.current.sendMessage([{
      functionResponse: { name: tool.name, response: toolResult }
    }])

    const reply = finalResult.response.text()
    addMessage({ role: "bot", text: reply })
    speak(reply)
  } else {
    const reply = response.text()
    addMessage({ role: "bot", text: reply })
    speak(reply)
  }

  setIsThinking(false)
}
```

---

## Project Setup Commands

```bash
npm create vite@latest haq-saathi-frontend -- --template react
cd haq-saathi-frontend
npm install @google/generative-ai react-router-dom tailwindcss lucide-react
npm install -D vite-plugin-pwa @vitejs/plugin-react
npx tailwindcss init -p
```

Create `.env` (DO NOT COMMIT):
```
VITE_GEMINI_API_KEY=your_gemini_api_key_here
```

---

## Folder Structure

```
src/
├── data/
│   └── schemes.json          <- copy from llm-communication/schemes.json
├── prompts/
│   └── system.js             <- system prompt
├── services/
│   ├── gemini.js             <- Gemini model init
│   ├── eligibilityTool.js    <- tool definition + handler
│   ├── rulesEngine.js        <- mock rules engine
│   └── storage.js            <- localStorage helpers
├── hooks/
│   └── useSpeech.js          <- STT + TTS
├── pages/
│   ├── LandingPage.jsx
│   ├── ChatPage.jsx          <- BUILD THIS FIRST
│   └── SchemesPage.jsx
├── components/
│   ├── TextBubble.jsx
│   ├── SchemeMatchCard.jsx
│   └── ChatInput.jsx
└── App.jsx
```

---

## Build Order for Codex

1. Project setup + .env
2. Copy schemes.json to src/data/
3. system.js (system prompt)
4. storage.js
5. rulesEngine.js
6. eligibilityTool.js
7. gemini.js (init model)
8. useSpeech.js
9. ChatInput.jsx (text input + mic button)
10. TextBubble.jsx (message bubbles)
11. SchemeMatchCard.jsx (scheme result card)
12. ChatPage.jsx (wire everything together)
13. LandingPage.jsx + App.jsx

---

## Migration Plan (When Backend Ready)

Only ONE change needed to switch from mock to real backend:

In `eligibilityTool.js`, replace:
```javascript
return runRulesEngine(args)
```
With:
```javascript
const res = await fetch("http://localhost:8000/match", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(args)
})
return res.json()
```

Everything else stays the same.

