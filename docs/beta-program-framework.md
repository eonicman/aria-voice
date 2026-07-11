# Aria Beta Program Framework

**Created:** 2026-07-01  
**Status:** Draft  
**Target Launch:** TBD (when Aria is "fleshed out")

---

## Vision

Aria is a multilingual AI voice receptionist for small businesses — born on the night shift at QC (QuickChek). Peter couldn't answer every call while working overnight, and that's the problem Aria solves. Now it's growing outward: same problem, different businesses, different languages. Someone to answer the phone when you can't.

Before public launch, we test with 5 real businesses representing diverse industries, regions, and languages.

## Beta Testers

| # | Name | Business | Location | Language Value |
|---|------|----------|----------|----------------|
| 1 | Dr. Austen | Dentist | Manhattan (595 Madison Ave) | English; multilingual patients |
| 2 | Frank Standt | Handyman | Tennessee | German; rural service calls |
| 3 | Adam Scheller | Travel Agent / Pilot | TBD | Polish; international clientele |
| 4 | Mario Castro | Electrician (Mario Castro Electric) | Queens, NYC | Spanish; urban emergency triage |
| 5 | Karen Santry | Fashion Art Bank | TBD | Creative/retail clientele |
| 6 | Diana Wege | Connector / Referrer | Manhattan | English; network hub |

### Origin Story
Aria started as an offshoot of QC — the QuickChek night shift. The problem: Peter working overnight, missing calls, customers asking "are you open?" in multiple languages. That core need — **someone to answer the phone when you can't** — is universal across every business in this beta group. Aria wasn't built in a lab. She was built on the night shift.

### Why This Group Works
- **5 industries:** dental, trades (handyman + electrician), travel, creative/retail
- **3 regions:** Manhattan, Queens, Tennessee
- **4 languages in beta:** English, Spanish, German, Polish (of 15 supported)
- **15 languages ready to scale:** the QC project already handles this
- **5 use cases:** appointment booking, emergency triage, service scheduling, travel inquiries, unreachable-hours coverage
- **Trusted relationships:** All personal connections to Peter → honest, direct feedback

---

## "Ready" Criteria — What Aria Needs Before Beta

### Must-Have (Launch Blockers)
- [ ] **Multilingual voice** — 15 languages supported (QC already has this), testing English + Spanish + German + Polish in beta
- [ ] **Call handling** — answer, route, take messages, transfer urgent calls
- [ ] **Appointment booking** — integrate with business calendars
- [ ] **FAQ handling** — configurable business knowledge base per client
- [ ] **Emergency triage** — distinguish urgent from non-urgent (critical for Mario & Frank)
- [ ] **Business hours awareness** — after-hours voicemail, pilot-mode for Adam
- [ ] **Twilio integration** — phone numbers provisioned per business
- [ ] **Dashboard** — simple web interface for each business owner to review calls, messages, appointments

### Nice-to-Have (Beta Can Start Without)
- [ ] SMS follow-up after calls
- [ ] Call recording/transcript review
- [ ] Analytics dashboard (call volume, language mix, resolution rate)
- [ ] Custom voice personality per business
- [ ] Integration with existing booking systems (Calendly, etc.)

---

## Onboarding Process

### Phase 1: Setup (Per Business, ~1 hour)
1. **Intake call** — learn the business: hours, services, pricing, common questions, emergency criteria
2. **Knowledge base config** — FAQ, service descriptions, pricing
3. **Phone number** — provision Twilio number or forward existing line
4. **Calendar integration** — connect booking system or set up basic calendar
5. **Language config** — enable relevant languages for their clientele
6. **Test calls** — Peter and the business owner both make test calls to verify

### Phase 2: Shadow Mode (Week 1)
- Aria answers calls alongside existing process
- Business owner reviews transcripts, flags issues
- Peter monitors for missed intents, wrong language switches, awkward responses

### Phase 3: Live Mode (Weeks 2-4)
- Aria handles calls independently
- Voicemail/escalation for edge cases
- Weekly check-in call with each tester
- Bug/feedback log maintained per tester

---

## Feedback Framework

### Weekly Check-in (15 min per tester)
- What went well?
- What went wrong?
- Any calls Aria couldn't handle?
- Language accuracy — any awkward translations?
- Customer reactions — did callers notice it was AI?

### Structured Feedback Form (End of Beta)
- Overall satisfaction (1-10)
- Call handling accuracy
- Language quality per language
- Would you pay for this? At what price point?
- What's missing?
- Favorite feature?
- Biggest frustration?

### Metrics to Track
- **Call resolution rate** — % of calls handled without human escalation
- **Language accuracy** — caller comprehension by language
- **Response time** — average pick-up and answer latency
- **Emergency triage accuracy** — did Aria correctly identify urgent vs. routine?
- **Customer satisfaction** — did callers complete their intent?
- **Business owner satisfaction** — weekly NPS

---

## Pricing Exploration (Informal, During Beta)

Current BrandSmith model: $37 → lowering to $19.99

For Aria, learn from beta:
- **Per-call pricing?** (Good for low-volume businesses like Mario)
- **Monthly subscription?** (Predictable for Dr. Austen)
- **Tiered by features?** (Basic answering vs. full booking + multilingual)
- **What would you pay?** — ask every tester, get real numbers

---

## Podcast Content Angle

This beta program IS Built by Bots content:
- Episode: "We Gave Our AI Receptionist to 5 Real Businesses"
- Each tester = a story arc
- Multilingual angle = differentiator no other AI receptionist can claim
- Real calls, real feedback, real results
- "Built by Bots. Back to work."

---

## Next Steps

1. [ ] Define "fleshed out" milestone — what does Aria need to do before beta can start?
2. [ ] Confirm all 5 testers are interested and available
3. [ ] Build intake questionnaire for each business
4. [ ] Set up Twilio numbers for each business
5. [ ] Create multilingual knowledge base templates
6. [ ] Schedule beta kickoff (target: TBD)
7. [ ] Document everything for podcast content