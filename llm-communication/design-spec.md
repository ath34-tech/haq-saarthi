# Design Specification — Haq Saathi
> For Codex to implement in the React PWA (Tailwind CSS). This defines look
> and feel ONLY — screen flow and components are in frontend-spec.md and
> mvp-frontend-only-spec.md. This file tells you how things should look.

---

## Design Philosophy — "Trustworthy Government + Familiar Social App"

Our user is a construction worker: often semi-literate, 25-55 years old,
using a low-to-mid-range Android phone, not a frequent app user. Two
reference points guide every design decision:

1. **Good government portals** (UMANG, DigiLocker, eShram) — because this
   product deals with official welfare money, it must *look* official and
   trustworthy. Plain, utilitarian, no-nonsense. A worker should think
   "yeh sarkari cheez hai, bharosa kar sakta hoon" (this is a government
   thing, I can trust it).

2. **Facebook / WhatsApp** — because these are the apps our user already
   knows by muscle memory. Bottom tab bar, chat bubbles, a blue that reads as
   "safe and familiar," large tap targets, simple icons with labels. We
   borrow *interaction patterns* they already know, not corporate startup
   aesthetics (no gradients, no glassmorphism, no trendy illustrations, no
   playful mascots).

**The test for every screen:** would a 45-year-old construction worker who
has used WhatsApp but nothing else understand what to tap, in under 3
seconds, without reading instructions? If not, simplify further.

---

## What to explicitly AVOID

- Gradients, glassmorphism, neumorphism, soft shadows-everywhere
- Playful/startup illustrations, mascots, emoji-heavy UI (emoji OK sparingly
  in chat text, not in UI chrome)
- Thin/light font weights for body text (hard to read for older users)
- Light grey text on white (low contrast — common startup mistake)
- More than one primary action per screen
- Icon-only buttons with no text label
- Small tap targets (anything under 44px height)
- Trendy/custom fonts — stick to highly legible system-adjacent fonts

---

## Color Palette

Muted, institutional, high-contrast. Inspired by Digital India / UMANG blue
plus a restrained tricolor echo (used only as small accents — never a loud
saffron-white-green stripe, that reads as decorative not functional).

```css
:root {
  /* Primary — government blue, used for headers, primary buttons, links */
  --color-primary: #0B4F9C;        /* deep trustworthy blue */
  --color-primary-dark: #073A73;   /* pressed/active state */
  --color-primary-light: #E8F1FB;  /* light blue backgrounds, selected states */

  /* Neutrals — most of the UI lives here */
  --color-text: #1A1A1A;           /* primary text, near-black for max contrast */
  --color-text-muted: #595959;     /* secondary text — still dark enough to read */
  --color-background: #F5F6F7;     /* app background, light warm grey (not stark white) */
  --color-surface: #FFFFFF;        /* cards, input fields */
  --color-border: #D9D9D9;         /* dividers, input borders */

  /* Semantic — status colors, used consistently and ALWAYS paired with an icon/text, never color alone */
  --color-success: #1C7C3F;        /* eligible, matched, done — muted green, not neon */
  --color-success-bg: #E8F5EC;
  --color-warning: #B8690A;        /* urgent, deadline, attention — muted amber/saffron */
  --color-warning-bg: #FCF1E3;
  --color-error: #B3261E;          /* not eligible, error — muted red */
  --color-error-bg: #FBEAE9;

  /* Chat bubbles (WhatsApp-familiar pattern) */
  --color-bubble-user: #DCF0D6;    /* light green, right-aligned — matches WhatsApp mental model */
  --color-bubble-bot: #FFFFFF;     /* white, left-aligned, with border */
}
```

**Usage rule:** Primary blue is for navigation/headers/primary buttons only
— never flood a whole screen with it. Backgrounds stay light neutral grey/
white so text is always the highest-contrast thing on screen.

---

## Typography

```css
font-family: 'Noto Sans Devanagari', 'Noto Sans', -apple-system,
             'Segoe UI', Roboto, Arial, sans-serif;
```

Use Noto Sans Devanagari — it's the most legible, most widely-tested
typeface for Hindi on Android, and pairs cleanly with Latin text for the
English toggle. Load via Google Fonts.

**Type scale (deliberately larger than typical web defaults — audience
includes older users and low-end screens):**

| Use | Size | Weight | Line height |
|---|---|---|---|
| Page heading (e.g. "Haq Saathi") | 24px | 700 (bold) | 1.3 |
| Section heading (e.g. "Aapke liye yojanaen") | 20px | 600 (semibold) | 1.3 |
| Body text / chat message | 17px | 400 (regular) | 1.6 |
| Button label | 17px | 600 (semibold) | 1.2 |
| Small/helper text | 14px | 400 (regular) | 1.5 |
| Scheme benefit amount (emphasis) | 22px | 700 (bold) | 1.2 |

**Never go below 14px anywhere.** Never use font-weight 300 or lighter for
anything a user needs to read.

---

## Spacing & Sizing

Generous spacing — this is not a dense dashboard, it's a conversational app
for someone who isn't a power user.

- Base spacing unit: 8px (use multiples: 8, 16, 24, 32px)
- Minimum tap target: 44x44px (buttons, nav items, checkboxes)
- Primary button height: 52px, full-width on mobile
- Card padding: 16px
- Screen horizontal padding: 16px
- Border radius: 8px (cards, buttons, inputs) — soft but not pill-shaped/
  trendy. 12px for chat bubbles.

---

## Component Specs

### Header / Top Bar
- Solid `--color-primary` background, white text
- App name "Haq Saathi" left-aligned, simple wordmark (no logo graphic needed
  for hackathon — bold text is fine)
- Height: 56px
- No drop shadow — a simple 1px darker border-bottom is enough

### Primary Button
- Background: `--color-primary`, text: white, weight 600
- Full width on mobile, height 52px, border-radius 8px
- Pressed state: `--color-primary-dark`
- Disabled state: `--color-border` background, `--color-text-muted` text
- Only ONE primary button visible per screen — everything else is a
  secondary/text button

### Secondary Button
- White background, `--color-primary` border (2px) and text
- Same height/radius as primary

### Chat Bubbles
- User message: `--color-bubble-user`, right-aligned, radius 12px (flat
  corner on bottom-right, like WhatsApp)
- Bot message: `--color-bubble-bot` with 1px `--color-border`, left-aligned,
  radius 12px (flat corner on bottom-left)
- Max width 80% of screen
- Font size 17px, line-height 1.6 — Hindi text needs breathing room

### Scheme Match Card
- White card, 1px border, radius 8px, padding 16px
- Top row: scheme name (18px, semibold) + benefit amount (22px, bold,
  `--color-primary`)
- Progress bar showing match %: track `--color-border`, fill `--color-success`
  if 100%, `--color-warning` if partial
- Below: met criteria with a checkmark icon (`--color-success`), missing
  criteria with an outline/empty icon (`--color-text-muted`) — icon + text
  together, never color alone
- "Not eligible" variant: same card shape, left border accent in
  `--color-error`, reason_hi shown in `--color-text-muted`, no progress bar

### Status Badges (always icon + text, never color alone)
- Eligible: green background (`--color-success-bg`), green text, checkmark
  icon, label "Eligible" / "Milegi"
- Urgent/deadline: amber background (`--color-warning-bg`), amber text,
  clock/alert icon, label "Jaldi karein"
- Not eligible: red-tinted background (`--color-error-bg`), muted red text,
  outline icon, label "Abhi nahi"

### Bottom Navigation (WhatsApp/Facebook-familiar pattern)
- Fixed bottom bar, white background, 1px top border
- 3 tabs: Chat (speech bubble icon), Profile (person icon), Schemes
  (document/list icon)
- Active tab: `--color-primary` icon + label, inactive: `--color-text-muted`
- Icon above label, both always visible (never icon-only)
- Height: 56px, large tap area per tab

### Form Inputs (onboarding, login)
- Label ALWAYS above the input (never placeholder-only — placeholders
  disappear and confuse users who forget what field means)
- Height 48px, 1px `--color-border`, radius 8px, 16px horizontal padding
- Focus state: 2px `--color-primary` border
- Font size 17px minimum (prevents mobile browsers auto-zooming on focus)

### Document Guide Card (A-to-Z guide display)
- Simple numbered list for process_steps (not icons — numbers are more
  universally understood for "do this, then this, then this")
- "Kahan banta hai" shown as a short bulleted list with a location-pin style
  icon
- Fees and time shown as two small stat chips side by side, not buried in
  paragraph text

---

## Iconography

Use a simple, widely-recognized icon set — **Lucide React** (already in the
tech stack) fits this well: clean line icons, not overly abstract or
modern/geometric. Rules:
- Every icon must have a visible text label next to or below it — no
  icon-only buttons anywhere in the app
- Use the most literal/obvious icon for a concept (checkmark for done, clock
  for time, document for document, map-pin for location) — never a clever/
  abstract metaphor
- Icon size: 20-24px inline with text, 28px in nav/headers

---

## Language & Tone in UI chrome

- All UI chrome (buttons, labels, headers) in Hindi by default, with an
  English toggle (not the other way around)
- Use Hinglish spellings consistent with schemes.json/document-guides.json
  (e.g. "Yojanaen", "Shuru Karen", "Aage Badhein") — same vocabulary
  register as the chatbot's own conversation, so the whole product feels
  like one voice
- Avoid English loanwords in UI labels where a common Hindi/Hinglish word
  works (use "Shuru Karen" not "Start Karen", "Jama Karein" not "Submit
  Karein") — except universally adopted English terms (OTP, PDF) which stay
  as-is

---

## Tailwind config snippet (paste into tailwind.config.js theme.extend)

```javascript
theme: {
  extend: {
    colors: {
      primary: {
        DEFAULT: '#0B4F9C',
        dark: '#073A73',
        light: '#E8F1FB',
      },
      success: { DEFAULT: '#1C7C3F', bg: '#E8F5EC' },
      warning: { DEFAULT: '#B8690A', bg: '#FCF1E3' },
      error:   { DEFAULT: '#B3261E', bg: '#FBEAE9' },
      bubble: { user: '#DCF0D6', bot: '#FFFFFF' },
      surface: '#FFFFFF',
      background: '#F5F6F7',
      border: '#D9D9D9',
      textmuted: '#595959',
    },
    fontFamily: {
      sans: ['"Noto Sans Devanagari"', '"Noto Sans"', '-apple-system', '"Segoe UI"', 'Roboto', 'Arial', 'sans-serif'],
    },
    fontSize: {
      xs: '14px',
      sm: '15px',
      base: '17px',
      lg: '18px',
      xl: '20px',
      '2xl': '22px',
      '3xl': '24px',
    },
    borderRadius: {
      DEFAULT: '8px',
      bubble: '12px',
    },
    spacing: {
      tap: '44px',
    },
  },
},
```

Add Noto Sans Devanagari in `index.html`:
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans:wght@400;600;700&display=swap" rel="stylesheet">
```

---

## Quick checklist before Codex ships any screen

- [ ] Text contrast is high (dark text on light background, never light-grey on white)
- [ ] Only one primary (blue, filled) button on screen
- [ ] Every icon has a text label next to it
- [ ] Tap targets are at least 44px tall
- [ ] No gradients, no decorative illustrations, no mascots
- [ ] Status (eligible/urgent/not-eligible) shown with icon + text + color together, never color alone
- [ ] Hindi is the default language shown
- [ ] Font size is 17px or larger for anything the user reads
