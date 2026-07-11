// QuickChek Voice AI - Agent Router
// Routes calls to language-specific agents with caller context

const { CallerDatabase } = require('./database/db');
const VoiceResponse = require('twilio').twiml.VoiceResponse;

class AgentRouter {
    constructor() {
        this.db = new CallerDatabase();
        this.agents = {
            'en': require('./agents/en/agent'),
            'es': require('./agents/es/agent')
        };
    }

    // Main entry point for incoming calls
    async handleIncomingCall(req, res) {
        const { From: callerPhone, CallSid } = req.body;
        
        console.log(`[Router] Incoming call from ${callerPhone}, SID: ${CallSid}`);

        // Get or create caller record
        const caller = await this.db.getOrCreateCaller(callerPhone, 'qc');
        console.log(`[Router] Caller ${caller.isNew ? 'NEW' : 'RETURNING'} (ID: ${caller.id}, Calls: ${caller.total_calls})`);

        // Get caller history
        const history = await this.db.getCallerHistory(caller.id, 3);
        const frequentOrders = await this.db.getFrequentOrders(caller.id);

        // Build caller context
        const callerContext = {
            callerId: caller.id,
            phoneLast4: caller.phone_last4,
            isNewCaller: caller.isNew,
            totalCalls: caller.total_calls,
            language: caller.language,
            preferences: JSON.parse(caller.preferences || '{}'),
            rewardsNumber: caller.rewards_number,
            rewardsPoints: caller.rewards_points,
            lastCallAt: caller.last_call_at,
            frequentOrders: frequentOrders,
            recentCalls: history.map(h => ({
                intent: h.intent,
                items: JSON.parse(h.items_ordered || '[]'),
                date: h.started_at,
                outcome: h.outcome
            }))
        };

        // Store context for this call (in-memory for now, could use Redis)
        global.callContext = global.callContext || {};
        global.callContext[CallSid] = callerContext;

        // Generate TwiML for language selection
        const twiml = new VoiceResponse();
        
        // If returning caller with known language, skip selection
        if (!caller.isNew && caller.language && caller.language !== 'en') {
            console.log(`[Router] Returning caller, language: ${caller.language}`);
            return this.routeToAgent(twiml, caller.language, callerContext, res);
        }

        // Language selection menu
        const gather = twiml.gather({
            numDigits: 1,
            action: '/voice/handle-language',
            method: 'POST',
            timeout: 5
        });

        // Play welcome in both languages
        gather.say({
            voice: 'Polly.Joanna',
            language: 'en-US'
        }, `Welcome to QuickChek. For Spanish, press 2. For Deli and Hot Food, press 1. For Store Hours, press 3. For QuickChek Rewards, press 4. For Location and Directions, press 5. To speak to someone, press 0.`);

        // If no input, default to English
        twiml.redirect('/voice/handle-language?Digits=1');

        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Handle language selection
    async handleLanguageSelection(req, res) {
        const { Digits, CallSid } = req.body;
        const digit = Digits || '1';
        
        // Get stored context
        const callerContext = global.callContext?.[CallSid] || {};
        
        let language = 'en';
        let agentId = 'agent-qc-en';

        // Map digits: 1=English, 2=Spanish, others=English
        if (digit === '2') {
            language = 'es';
            agentId = 'agent-qc-es';
        }

        console.log(`[Router] Language selected: ${language}, Agent: ${agentId}`);

        // Update caller language preference
        if (callerContext.callerId) {
            this.db.db.run(
                'UPDATE callers SET language = ? WHERE id = ?',
                [language, callerContext.callerId]
            );
        }

        const twiml = new VoiceResponse();
        return this.routeToAgent(twiml, language, callerContext, res);
    }

    // Route to specific agent
    routeToAgent(twiml, language, callerContext, res) {
        const agent = this.agents[language];
        
        if (!agent) {
            console.error(`[Router] Agent not found for language: ${language}`);
            twiml.say('Sorry, that language is not available. Transferring to an operator.');
            twiml.dial('+12015550100'); // Fallback to human
            res.type('text/xml');
            res.send(twiml.toString());
            return;
        }

        // Pass to language-specific agent
        return agent.handleCall(twiml, callerContext, res);
    }

    // Handle agent response (after caller speaks)
    async handleAgentResponse(req, res) {
        const { CallSid, SpeechResult, Digits } = req.body;
        const callerContext = global.callContext?.[CallSid];
        
        if (!callerContext) {
            console.error(`[Router] No context found for call ${CallSid}`);
            // Re-initialize
            return this.handleIncomingCall(req, res);
        }

        const agent = this.agents[callerContext.language] || this.agents['en'];
        return agent.handleResponse(req, res, callerContext);
    }

    // Log call completion
    async endCall(req, res) {
        const { CallSid, CallDuration } = req.body;
        const callerContext = global.callContext?.[CallSid];

        if (callerContext) {
            await this.db.logCall({
                callerId: callerContext.callerId,
                businessId: 1, // QuickChek
                callSid: CallSid,
                agentId: `agent-qc-${callerContext.language}`,
                intent: callerContext.currentIntent,
                itemsOrdered: callerContext.itemsOrdered,
                outcome: 'completed',
                transcript: callerContext.transcript
            });

            // Clean up
            delete global.callContext[CallSid];
        }

        res.sendStatus(200);
    }
}

module.exports = { AgentRouter };
