# QuickChek Voice AI - Multi-Agent System Architecture

## Overview

The new multi-agent system supports:
- **Language-specific agents** (English, Spanish, expandable)
- **Caller memory** with order history and preferences
- **Multi-business support** via client onboarding
- **Personalized greetings** for returning callers

## Architecture

```
Incoming Call → Twilio → Agent Router → Language Agent → TwiML Response
                    ↓
              Caller Database (SQLite)
                    ↓
           Order History & Preferences
```

## Components

### 1. Agent Router (`agent-router.js`)
- Entry point for all calls
- Detects language preference (or asks)
- Loads caller context from database
- Routes to appropriate language agent

### 2. Language Agents
- **English Agent** (`agents/en/agent.js`): Uses Polly.Joanna voice
- **Spanish Agent** (`agents/es/agent.js`): Uses Polly.Lupe voice
- Each agent handles:
  - Personalized greetings
  - Business-specific menus
  - Order history mentions
  - Rewards status

### 3. Caller Database (`database/`)
- SQLite database with tables:
  - `businesses`: Multi-tenant support
  - `callers`: Customer profiles
  - `calls`: Call history
  - `orders`: Order tracking

### 4. Client Onboarding (`clients/onboarding.js`)
- Dynamically creates new business configurations
- Generates IVR scripts per language
- Creates Twilio webhook endpoints
- Supports business types:
  - Convenience stores (`cstore`)
  - Florists (`florist`)
  - Churches (`church`)
  - Restaurants (`restaurant`)

## Features

### Caller Memory
```javascript
// Automatically loaded for returning callers
{
  isNewCaller: false,
  totalCalls: 23,
  frequentOrders: ["turkey club", "coffee"],
  rewardsPoints: 145,
  language: "en",
  preferences: { no_mayo: true }
}
```

### Personalized Greetings
- **New callers**: "Welcome to QuickChek!"
- **Returning callers**: "Welcome back! We see you usually order turkey club."
- **Rewards members**: "You have 145 points."

### Multi-Language Support
- Language detected from previous calls
- Option 2 in menu switches to Spanish
- Separate agent per language

## API Endpoints

### Call Handling
- `POST /voice/incoming` - Main entry point
- `POST /voice/handle-language` - Language selection
- `POST /voice/handle-menu-en` - English agent menu
- `POST /voice/handle-menu-es` - Spanish agent menu
- `POST /voice/status` - Call status callbacks

### Onboarding
- `POST /api/onboard` - Onboard new business
- `GET /api/businesses` - List all businesses
- `GET /api/businesses/:code` - Get business details

### Legacy
- `POST /voice/webhook` - Original webhook (compatibility)
- `POST /voice/menu` - Legacy menu handler

## Database Schema

### Businesses Table
```sql
CREATE TABLE businesses (
    id INTEGER PRIMARY KEY,
    business_code TEXT UNIQUE,  -- 'qc', 'florist123'
    business_name TEXT,
    business_type TEXT,          -- 'cstore', 'florist'
    phone_number TEXT,
    twilio_number TEXT,
    settings JSON,               -- { hours, languages, features }
    is_active BOOLEAN
);
```

### Callers Table
```sql
CREATE TABLE callers (
    id INTEGER PRIMARY KEY,
    phone_hash TEXT,             -- SHA256 hash
    business_id INTEGER,
    language TEXT DEFAULT 'en',
    total_calls INTEGER DEFAULT 0,
    preferences JSON,            -- { favorite_items, dietary_restrictions }
    rewards_number TEXT,
    rewards_points INTEGER DEFAULT 0
);
```

### Calls Table
```sql
CREATE TABLE calls (
    id INTEGER PRIMARY KEY,
    caller_id INTEGER,
    business_id INTEGER,
    call_sid TEXT,               -- Twilio call SID
    agent_id TEXT,               -- 'agent-qc-en'
    intent TEXT,                 -- 'order', 'hours', etc.
    items_ordered JSON,
    outcome TEXT,                -- 'completed', 'transferred'
    transcript TEXT
);
```

## Onboarding New Clients

### Via CLI
```bash
node onboard-client.js
# Interactive prompts for business details
```

### Via API
```bash
curl -X POST http://localhost:3000/api/onboard \
  -H "Content-Type: application/json" \
  -d '{
    "businessName": "Wayne Florist",
    "businessType": "florist",
    "phoneNumber": "+12015550123",
    "hours": { "weekday": "9 AM to 6 PM", "weekend": "10 AM to 4 PM" },
    "languages": ["en", "es"]
  }'
```

## Business Types

### Convenience Store (`cstore`)
Features: rewards, deli, coffee, fuel, lottery
Menu: Sandwiches, breakfast, hot food, beverages

### Florist (`florist`)
Features: custom_arrangements, delivery, funerals, weddings
Menu: Wedding packages, funeral arrangements, events

### Church (`church`)
Features: prayer_requests, event_booking, donations
Menu: Weddings, funerals, volunteer coordination

### Restaurant (`restaurant`)
Features: reservations, takeout, delivery, loyalty
Menu: Full menu, specials, wine list

## Next Steps

### Immediate
1. Test multi-agent system
2. Verify database is working
3. Try onboarding a new business

### Future Enhancements
1. **NLP Integration**: Replace DTMF menus with speech recognition
2. **SMS Confirmations**: Send order confirmations via text
3. **Live Dashboard**: Real-time call monitoring
4. **Analytics**: Call volume, popular items, peak hours
5. **Staff Notifications**: Alert staff when order placed
6. **Integration APIs**: Connect to QuickChek POS, florist software

## Testing

### Test Call Flow
1. Call (201) 754-5213
2. Hear personalized greeting (if returning caller)
3. Press 1 for deli / 2 for Spanish
4. Navigate menus
5. Order gets logged in database

### Test Onboarding
```bash
node onboard-client.js
# Follow prompts to create a florist business
# Verify webhook URL works
# Test with Twilio test number
```

## Files

```
quickchek-voice/
├── server-v2.js              # New multi-agent server
├── agent-router.js          # Routes calls to agents
├── database/
│   ├── schema.sql           # Database schema
│   └── db.js                # Database module
├── agents/
│   ├── en/
│   │   └── agent.js         # English agent
│   └── es/
│       └── agent.js         # Spanish agent
├── clients/
│   └── onboarding.js        # Client onboarding
└── onboard-client.js        # CLI onboarding tool
```
