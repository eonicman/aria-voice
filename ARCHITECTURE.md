# QuickChek AI Phone System - Technical Architecture

## System Overview

This document describes the technical architecture for the QuickChek AI Night Shift Phone Agent - a 24/7 automated phone system that handles customer calls for convenience stores.

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           CUSTOMER CALLS IN                                  │
│                     +1 (201) 754-5213 (QuickChek)                            │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              TWILIO                                          │
│                    (PSTN → VoIP Gateway)                                     │
│                                                                              │
│  Functions:                                                                  │
│  - DTMF (keypad) collection                                                 │
│  - Speech recognition (Twilio Speech-to-Text)                               │
│  - Text-to-Speech (Polly voices)                                            │
│  - Call recording & transcription                                           │
│  - Webhook delivery to OpenClaw                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          NGROK TUNNEL                                        │
│                    (Public HTTPS → Local)                                   │
│                                                                              │
│  URL: https://linier-cymose-lyda.ngrok-free.dev                             │
│  Routes to: localhost:3335 (OpenClaw Gateway)                              │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         OPENCLAW GATEWAY                                     │
│                    (Port 3335, Local Mode)                                  │
│                                                                              │
│  Endpoints:                                                                 │
│  - POST /voice/webhook     → Incoming call handler                           │
│  - POST /voice/join       → Voice call join (for Hal's number)              │
│  - POST /voice/incoming   → (proposed) Custom TwiML endpoint               │
│                                                                              │
│  Plugins:                                                                   │
│  - voice-call: Handles Twilio integration                                    │
│  - lossless-claw: Context preservation                                      │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                       VOICE-CALL PLUGIN                                      │
│                                                                              │
│  Current Configuration:                                                      │
│  - provider: twilio                                                          │
│  - accountSid: AC_YOUR_TWILIO_ACCOUNT_SID                                                     │
│  - authToken: (configured)                                                   │
│  - fromNumber: +12017545213 (QuickChek) / +12014823621 (Hal)                │
│                                                                              │
│  Capabilities:                                                               │
│  - initiate_call: Outbound calls                                            │
│  - continue_call: AI conversation                                           │
│  - speak_to_user: TTS during call                                           │
│  - end_call: Hang up                                                        │
│  - get_status: Call status                                                   │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          AI BACKEND                                          │
│                    (OpenClaw Agent - Hal)                                   │
│                                                                              │
│  Models Available:                                                           │
│  - Primary: qwen-portal/coder-model (128k context, cloud)                  │
│  - Fallback: ollama/gpt-oss (131k context, local)                          │
│  - Voice: Polly.Joanna (English), Polly.Lupe (Spanish)                      │
│                                                                              │
│  Skills:                                                                     │
│  - voice-call: Twilio integration                                            │
│  - lossless-claw: Context management                                         │
│                                                                              │
│  Memory:                                                                     │
│  - LCM SQLite database for conversation history                              │
│  - Daily notes in memory/YYYY-MM-DD.md                                       │
│  - Long-term memory in MEMORY.md                                            │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## TwiML Flow Diagrams

### Incoming Call Flow (Main Menu)

```
Customer calls (201) 754-5213
        │
        ▼
    [RING]
        │
        ▼
    ┌──────────────────────────────────────┐
    │  GREETING + LANGUAGE SELECTION       │
    │                                      │
    │  "Thank you for calling QuickChek.   │
    │   For Spanish, press 2.              │
    │   For Deli and Hot Food, press 1.    │
    │   For Store Hours, press 3.          │
    │   For Rewards, press 4.              │
    │   For Location, press 5.            │
    │   To speak to someone, press 0."    │
    └──────────────────────────────────────┘
        │
        ▼
    <Gather numDigits="1">
        │
        ├─── Digit 1 ───► DELI MENU
        ├─── Digit 2 ───► SPANISH MODE (redirect with lang=spanish)
        ├─── Digit 3 ───► HOURS (speak hours, hang up)
        ├─── Digit 4 ───► REWARDS (collect phone number)
        ├─── Digit 5 ───► LOCATION (speak address, hang up)
        ├─── Digit 0 ───► OPERATOR (transfer to store)
        └─── Timeout ───► "Please call back when ready", hang up
```

### Deli Menu Flow

```
    [DELI MENU]
        │
        ▼
    ┌──────────────────────────────────────┐
    │  "Deli Menu.                          │
    │   For Breakfast Sandwiches, press 1. │
    │   For Subs and Sandwiches, press 2.  │
    │   For Hot Food and Coffee, press 3.  │
    │   For Beverages, press 4.            │
    │   For Groceries, press 5.            │
    │   For Main Menu, press 9."           │
    └──────────────────────────────────────┘
        │
        ▼
    <Gather numDigits="1">
        │
        ├─── Digit 1 ───► BREAKFAST SANDWICHES (list items)
        ├─── Digit 2 ───► SUBS & SANDWICHES (list items)
        ├─── Digit 3 ───► HOT FOOD (list items)
        ├─── Digit 4 ───► BEVERAGES (list items)
        ├─── Digit 5 ───► GROCERIES (list items)
        └─── Digit 9 ───► MAIN MENU (redirect)
```

### Rewards Flow

```
    [REWARDS]
        │
        ▼
    ┌──────────────────────────────────────┐
    │  "Thank you for being a QuickChek    │
    │   Rewards member. Please enter your │
    │   10-digit phone number to check    │
    │   your points balance."             │
    └──────────────────────────────────────┘
        │
        ▼
    <Gather numDigits="10">
        │
        ▼
    ┌──────────────────────────────────────┐
    │  "Thank you! You have XXX points in │
    │   your QuickChek Rewards account.   │
    │   You can redeem your points for    │
    │   discounts on your next purchase. │
    │   Thank you for calling QuickChek!" │
    └──────────────────────────────────────┘
        │
        ▼
    [HANG UP]
```

---

## Integration Points

### 1. Twilio Configuration

**Phone Numbers:**
| Number | Purpose | Voice URL |
|--------|---------|-----------|
| +12017545213 | QuickChek (inbound) | `/voice/webhook` |
| +12014823621 | Hal (outbound) | `/voice/join` |

**Twilio Console Settings:**
- Voice Method: POST
- Fallback URL: (optional)
- Status Callback: (optional, for call logs)

### 2. OpenClaw Gateway Configuration

**Required in openclaw.json:**
```json
{
  "plugins": {
    "entries": {
      "voice-call": {
        "enabled": true,
        "config": {
          "provider": "twilio",
          "twilio": {
            "accountSid": "AC_YOUR_TWILIO_ACCOUNT_SID",
            "authToken": "f1746a59d0d6a7a56410e032ecba6c07",
            "fromNumber": "+12017545213"
          },
          "inboundGreeting": "Thank you for calling QuickChek. For Spanish, press 2. For Deli and Hot Food, press 1.",
          "inboundLanguage": "en-US"
        }
      }
    }
  }
}
```

### 3. Speech Recognition (Optional Enhancement)

**Twilio Speech-to-Text:**
Add `<Gather input="speech dtmf">` to allow voice input instead of just keypad.

**Example:**
```xml
<Gather input="speech dtmf" timeout="3" speechTimeout="auto" action="/voice/menu">
  <Say voice="Polly.Joanna">
    Thank you for calling QuickChek. What would you like?
    You can say things like "order a sandwich", "store hours", or press a number.
  </Say>
</Gather>
```

### 4. Future: AI-Powered Conversations

**Option A: ElevenLabs ElevenAgents**
- Natural conversational AI
- Real-time speech-to-speech
- Higher cost, better UX
- Requires ElevenLabs API key

**Option B: OpenAI Whisper + GPT-4**
- Speech-to-text (Whisper)
- AI response generation (GPT-4)
- Text-to-speech (Polly)
- More latency, lower cost

**Option C: Local LLM + TTS**
- Ollama + Polly
- Zero external API costs
- Requires more compute
- Good for MVP/demo

---

## Deployment Options

### Option 1: Static TwiML (Current)

**Pros:**
- Simple, fast
- No server required
- Works immediately

**Cons:**
- Static menus only
- No dynamic content
- Limited personalization

**Implementation:**
```bash
# Update Twilio number voice_url to static TwiML
curl -X POST "https://api.twilio.com/2010-04-01/Accounts/.../IncomingPhoneNumbers/PN...json" \
  -d "VoiceUrl=https://linier-cymose-lyda.ngrok-free.dev/voice/webhook"
```

### Option 2: Dynamic TwiML Server (Recommended)

**Pros:**
- Dynamic menus
- Database integration
- Rewards API integration
- Call logging

**Cons:**
- Requires running server
- More complex
- Needs monitoring

**Implementation:**
1. Run `twiml-server.js` on port 3000
2. Create new ngrok tunnel for port 3000
3. Update Twilio webhook to point to new tunnel

### Option 3: OpenClaw Plugin (Best)

**Pros:**
- Native integration
- AI-powered responses
- Context preservation
- Session management

**Cons:**
- Requires plugin development
- More complex setup

**Implementation:**
1. Create custom plugin for QuickChek
2. Add TwiML generation functions
3. Integrate with OpenClaw agent

---

## Call Analytics & Metrics

### Trackable Metrics

1. **Call Volume**
   - Total calls per day/hour
   - Peak times
   - Call duration distribution

2. **Menu Performance**
   - Most selected options
   - Drop-off points
   - Completion rates

3. **Customer Satisfaction**
   - Call completion rate
   - Repeat callers
   - Time to resolution

4. **Business Impact**
   - Estimated orders placed
   - Rewards inquiries
   - Store hours/location requests

### Twilio Console Analytics

Access call logs at:
```
https://www.twilio.com/console/voice/calls
```

**Sample API Call:**
```bash
curl -X GET "https://api.twilio.com/2010-04-01/Accounts/AC.../Calls.json" \
  -u "AC...:authToken" | jq '.calls[] | {from: .from, to: .to, duration: .duration, status: .status}'
```

---

## Security Considerations

### 1. Webhook Signature Validation

Twilio signs all webhook requests. Always validate:

```javascript
const twilio = require('twilio');
const isValid = twilio.validateRequest(authToken, signature, url, params);
```

### 2. DDoS Protection

Use ngrok's paid tier or Cloudflare Tunnel for:
- Rate limiting
- IP whitelisting
- Bot detection

### 3. Data Privacy

- Don't log full credit card numbers
- Mask phone numbers in logs
- GDPR/CCPA compliance for call recordings

### 4. Authentication

- Rotate Twilio auth tokens regularly
- Use environment variables for secrets
- Never commit secrets to git

---

## Cost Estimation

### Twilio Pricing (US Numbers)

| Item | Cost |
|------|------|
| Local number (201) | $1/month |
| Inbound call | $0.0085/min |
| Outbound call | $0.013/min |
| Speech recognition | $0.02/15s |
| Polly TTS | $0.004/1000 chars |

### Estimated Monthly Cost (Per Store)

**Assumptions:**
- 50 calls/day
- 3 min average call
- 30% speech recognition

| Item | Daily | Monthly |
|------|-------|---------|
| Inbound minutes | 150 min | 4,500 min |
| Cost | $1.28/day | $38.40/month |

**Pricing for QuickChek:** $199/month/location (as per proposal)

---

## Next Steps

### Immediate (Demo Ready)
- [x] Static TwiML main menu
- [x] Spanish language support
- [x] Store hours
- [x] Location info
- [x] Rewards lookup (simulated)

### Short-term (1-2 weeks)
- [ ] Dynamic TwiML server
- [ ] Real menu data integration
- [ ] Call logging & analytics
- [ ] Speech recognition (voice input)

### Medium-term (1-2 months)
- [ ] AI-powered conversations
- [ ] Order placement (text confirmation)
- [ ] Multi-location support
- [ ] Rewards API integration

### Long-term (3-6 months)
- [ ] POS integration
- [ ] Real-time inventory
- [ ] Customer history
- [ ] Proactive notifications

---

## Files in This Project

```
~/.openclaw/workspace/projects/quickchek-voice/
├── twiml-server.js          # Dynamic TwiML server (Node.js/Express)
├── package.json             # Dependencies (express, twilio)
├── DEMO_SCRIPT.md           # Demo call script
├── PITCH_DECK.md            # Investor pitch deck
├── PROPOSAL.md              # Pilot proposal
├── ARCHITECTURE.md          # This file
└── (future)
    ├── test-calls.js        # Automated call testing
    ├── menu-data.json       # Real menu data
    └── analytics.js         # Call analytics dashboard
```

---

*Last updated: 2026-03-24*
*Author: Hal (OpenClaw Assistant) for Peter Ross*