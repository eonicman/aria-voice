# Aria Production Readiness Plan

**Created:** 2026-07-01  
**Status:** Planning  
**Goal:** Get Aria from demo → production-ready for 6 beta testers

---

## Design Principle: Dual Benefit

Every improvement to Aria should also improve QC. They share `twiml-server.js` — the same server, the same codebase. When we:

- Add **language preference persistence** → QC callers also get remembered
- Build **per-business config** → QC's store data becomes a config too
- Implement **Conversation Relay upgrades** → QC can optionally use realtime AI
- Create **dashboard** → QC management dashboard too
- Deploy **cloud hosting** → both services on reliable infrastructure

QC improvements flow back to Aria and vice versa. One codebase, two products.

---

## Current State (What We Have)

### Working Code
- **`twiml-server.js`** (~1200 lines) — full TwiML IVR server
  - QuickChek IVR: 5 full languages + 13 partial, menu navigation, deli, hours, location, rewards
  - Aria IVR: press-1/say-services style demo receptionist
  - **Aria Conversation Relay**: WebSocket-based realtime voice AI

### Aria Conversation Relay (The Realtime Part)
- Endpoint: `/aria-relay/incoming` → generates TwiML connecting to Conversation Relay
- WebSocket: `/websocket` → handles realtime conversation
- LLM: Local Ollama (`glm-5.1:cloud`)
- System prompt: Warm, professional receptionist for Eonic Systems
- Conversation history: Up to 20 turns maintained per call
- Welcome greeting: "Hi! You've reached Eonic Systems..."
- Twilio numbers: +1-855-272-4773 (Aria), +1-201-754-5213 (Hal)

### What's NOT Production-Ready

| Issue | Current | Needed | Priority |
|-------|---------|--------|----------|
| **WebSocket URL** | ngrok tunnel (`linier-cymose-lyda.ngrok-free.dev`) | Stable public URL (Caddy reverse proxy or cloud) | 🔴 Critical |
| **Per-business config** | Single Aria personality (Eonic Systems sales) | Configurable per beta tester | 🔴 Critical |
| **Multilingual voice** | Conversation Relay is `en-US` only | Need to detect/speak caller's language | 🔴 Critical |
| **Call routing** | No routing/transfer capability | Forward urgent calls, take messages, callback queue | 🟡 High |
| **Appointment booking** | Not implemented | Calendar integration or structured booking | 🟡 High |
| **Dashboard** | None | Simple web UI for business owners to review calls | 🟡 High |
| **Error handling** | Basic | Graceful degradation, retries, logging | 🟡 High |
| **Persistence** | In-memory only (Map) | Database for call logs, preferences, messages | 🟠 Medium |
| **Scalability** | Single process, no clustering | PM2 or similar for uptime | 🟠 Medium |
| **Monitoring** | Console logs | Structured logging, alerts | 🟠 Medium |
| **Security** | Twilio validation exists but not enforced | Rate limiting, input sanitization | 🟠 Medium |

---

## Production Readiness Checklist

### Phase 1: Infrastructure (Week 1)

#### 1.1 Cloud Deployment (Render/Railway)
- [ ] Create Render/Railway account and project
- [ ] Set up `twiml-server.js` for cloud deployment
  - Environment variables for Twilio credentials, port, etc.
  - Dockerfile or Node.js buildpack
- [ ] Deploy to cloud with stable public URL
- [ ] Update Twilio webhook URLs from ngrok to production URL
- [ ] Update Conversation Relay WebSocket URL
- [ ] **Dual benefit:** QC IVR also gets stable cloud hosting

#### 1.2 Process Management
- [ ] Cloud platform handles process management (auto-restart, scaling)
- [ ] Add health check endpoint (`/health` already exists ✅)
- [ ] Uptime monitoring via Uptime Kuma (already on Halbox) pointing at cloud URL

#### 1.3 Database / Persistence
- [ ] Add SQLite (or cloud Postgres) for:
  - Call logs (timestamp, caller, duration, outcome, language)
  - Language preferences per caller (currently in-memory Map)
  - Messages/voicemails
  - Business configurations
  - **Dual benefit:** QC language preferences also persist (returning callers skip menu!)

### Phase 2: Per-Business Configuration (Week 2)

#### 2.1 Business Config System
- [ ] Create business config schema:
  ```json
  {
    "business_id": "mario-castro-electric",
    "name": "Mario Castro Electric",
    "phone": "+1-XXX-XXX-XXXX",
    "industry": "electrician",
    "location": "Queens, NYC",
    "languages": ["en-US", "es"],
    "hours": { "weekday": "7:00 AM - 7:00 PM", "weekend": "Closed" },
    "emergency_criteria": ["no power", "sparking", "fire hazard", "flooding"],
    "services": ["residential wiring", "panel upgrades", "outlet installation", "emergency repair"],
    "faq": {
      "hours": "We're open Monday through Friday, 7 AM to 7 PM.",
      "service_area": "We serve all of Queens and parts of Nassau County.",
      "pricing": "We provide free estimates. Emergency calls start at $150."
    },
    "persona": "friendly, professional, Brooklyn-accented warmth"
  }
  ```
- [ ] Load business config dynamically based on called number (Twilio can route by number)
- [ ] Template system for per-business greetings and responses

#### 2.2 Twilio Phone Number Strategy
- [ ] Provision separate Twilio numbers per beta tester (or route by called number)
- [ ] Configure each number's webhook to point to Aria with business_id parameter
- [ ] Set up caller ID display (business name shows on outgoing calls)

### Phase 3: Multilingual Conversation Relay (Week 2-3)

#### 3.1 Language Detection, Switching & Persistence
- [ ] Add language detection to the Conversation Relay WebSocket handler
  - Detect language from caller's first utterance
  - Or let them say their language preference
  - Switch TTS voice per detected language
- [ ] **Persist language preference** (returning callers skip language menu)
  - Already works in QC IVR (in-memory) → migrate to database
  - Apply same logic to Aria Conversation Relay
  - "Change language" always available as an option
- [ ] Map detected language to appropriate Polly voice (we already have the voice config)
- [ ] Support at minimum: English, Spanish, German, Polish (beta testers' languages)
- [ ] **Dual benefit:** QC returning callers also get persisted language preferences

#### 3.2 Multilingual LLM Prompting
- [ ] Make ARIA_SYSTEM prompt dynamic per business + language
  - Business-specific facts (services, hours, pricing)
  - Language-appropriate personality adjustments
- [ ] Test multilingual conversations end-to-end

### Phase 4: Call Handling Features (Week 3-4)

#### 4.1 Emergency Triage
- [ ] Implement urgency detection in LLM prompt
  - Emergency → "Let me connect you right now" + forward call
  - Routine → "I can help you with that" + handle or take message
- [ ] Call forwarding rules per business
  - Emergency → business owner's cell
  - Scheduling → Aria handles it
  - Complex inquiry → take message + SMS notification

#### 4.2 Appointment Booking
- [ ] Simple calendar integration
  - Option A: Google Calendar API (complex but full-featured)
  - Option B: Structured data capture (Aria gathers date/time + sends to business owner)
  - Start with Option B for beta — simpler, faster
- [ ] Confirmation SMS to caller after booking

#### 4.3 Message Taking & Notification
- [ ] Voicemail recording (already exists in `/aria/recorded`)
- [ ] Transcription (already exists via Twilio transcription)
- [ ] SMS/Email notification to business owner for:
  - New voicemails
  - Urgent calls
  - Appointment requests

### Phase 5: Business Owner Dashboard (Week 4-5)

#### 5.1 Simple Web Dashboard
- [ ] Log in with business credentials
- [ ] View call log (date, time, caller, duration, language, outcome)
- [ ] Listen to voicemails
- [ ] Read transcripts
- [ ] Update business info (hours, services, FAQ)
- [ ] View analytics (call volume by language, resolution rate, peak hours)

#### 5.2 Tech Stack for Dashboard
- Option A: Simple Express + EJS server (lightweight, fast to build)
- Option B: React SPA (more polished, takes longer)
- **Recommendation:** Start with Option A, iterate

### Phase 6: Testing & Polish (Week 5-6)

#### 6.1 Internal Testing
- [ ] Peter calls each business number, tests all languages
- [ ] Test emergency scenarios (what happens when someone says "my power is out")
- [ ] Test after-hours behavior
- [ ] Test language switching mid-call
- [ ] Stress test: multiple simultaneous calls

#### 6.2 Beta Tester Onboarding
- [ ] Create intake questionnaire (already drafted in `tester-questionnaire.md`)
- [ ] Set up business configs for all 6 testers
- [ ] Provision Twilio numbers
- [ ] Run test calls with each tester before going live
- [ ] Shadow mode (week 1): Aria answers alongside existing process

---

## Architecture Overview (Production)

```
Caller
  ↓
Twilio Phone Number (per business)
  ↓
Twilio Conversation Relay
  ↓ (WebSocket)
Cloud Server (Render/Railway) → Aria Handler
  ↓               ↓              ↓
Business Config DB   Language DB   Ollama/Cloud LLM
  ↓
Call Log DB ← Dashboard (Halbox dev / Cloud prod)
```

---

## Timeline

| Week | Focus | Milestone |
|------|-------|-----------|
| 1 | Infrastructure | Stable URL, PM2, database, process running reliably |
| 2 | Business Config | Per-business setup, Twilio numbers, dynamic prompts |
| 3 | Multilingual | Language detection, voice switching, test 4 languages |
| 4 | Call Features | Emergency triage, appointment booking, notifications |
| 5 | Dashboard | Web UI for business owners to review calls |
| 6 | Testing | Internal testing, beta onboarding, shadow mode |

---

## Beta Tester Business Configs (Draft)

### Dr. Austen — Manhattan Dentist
- **Languages:** en-US, es (Spanish-speaking patients common)
- **Emergency:** tooth pain, broken tooth, swelling → forward to office
- **Services:** cleanings, fillings, crowns, whitening, emergency
- **Hours:** Mon-Fri 9-5, Sat by appointment
- **Booking:** appointment scheduling (structured data → office)

### Frank Standt — Tennessee Handyman
- **Languages:** en-US, de (German)
- **Emergency:** burst pipe, water damage, structural → forward to Frank's cell
- **Services:** general repair, plumbing, carpentry, painting
- **Hours:** Mon-Sat 8-6, emergency 24/7
- **Booking:** time window scheduling

### Adam Scheller — Travel Agent / Pilot
- **Languages:** en-US, pl (Polish)
- **Emergency:** flight cancellation, urgent travel change → forward to Adam
- **Services:** flight booking, vacation packages, cruise deals, group travel
- **Hours:** "Always open — Aria handles it while Adam flies"
- **Booking:** callback queue for complex itineraries

### Mario Castro — Queens Electrician
- **Languages:** en-US, es (Spanish)
- **Emergency:** no power, sparking, burning smell → forward IMMEDIATELY
- **Services:** residential wiring, panel upgrades, outlet installation, emergency repair
- **Hours:** Mon-Fri 7-7, emergency 24/7
- **Booking:** estimate scheduling

### Karen Santry — Fashion Art Bank
- **Languages:** en-US (confirm with Karen)
- **Services:** TBD (confirm business is still active)
- **Status:** PENDING — Peter calling Karen today

### Diana Wege — Connector
- **Role:** Network hub, referral source
- **May become a tester herself depending on her business

---

## Language Preference (Key UX Feature)

The QC system already does this beautifully: **after the first call, returning callers skip the language menu entirely** and go straight to services in their preferred language. Aria must do the same:

1. First call → detect or ask language preference
2. Save preference to database (phone number → language mapping)
3. Every future call → greet in saved language immediately
4. "Change language" always available as an option

This applies to both the IVR menu AND the Conversation Relay — a returning Spanish-speaking caller should hear Aria speak Spanish from the first word.

1. **Public URL strategy:** Cloud hosting (Render/Railway) — production voice system needs uptime guarantee, auto-scaling, low latency, stable URL. Halbox for dev only.
2. **LLM for production:** Keep Ollama/glm-5.1:cloud or use a cloud model for reliability?
3. **Dashboard priority:** Build now or skip for initial beta?
4. **Calendar integration:** Google Calendar or simple message relay?
5. **Pricing model:** Per-call, monthly subscription, or tiered?

**Decisions made:**
- Cloud hosting (Render/Railway) — production voice needs uptime guarantee
- Language preference persistence — returning callers skip language menu, just like QC

---

## Next Step

Cloud deployment first. Get Aria off ngrok and onto a stable cloud URL.