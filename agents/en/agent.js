// QuickChek Voice AI - English Agent (agent-qc-en)
// Handles English-speaking callers with personalized context

const VoiceResponse = require('twilio').twiml.VoiceResponse;

class EnglishAgent {
    constructor() {
        this.voice = 'Polly.Joanna';
        this.language = 'en-US';
    }

    // Main call handler
    async handleCall(twiml, callerContext, res) {
        console.log(`[Agent-EN] Handling call for caller ${callerContext.callerId}`);

        // Personalize greeting
        const greeting = this.buildGreeting(callerContext);
        
        // Present main menu
        const menu = this.buildMenu(callerContext);

        const gather = twiml.gather({
            numDigits: 1,
            action: '/voice/handle-menu-en',
            method: 'POST',
            timeout: 5
        });

        gather.say({
            voice: this.voice,
            language: this.language
        }, greeting + ' ' + menu);

        // If no input, repeat menu
        twiml.redirect('/voice/handle-menu-en?Digits=0');

        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Build personalized greeting
    buildGreeting(context) {
        if (context.isNewCaller) {
            return "Welcome to QuickChek!";
        }

        // Returning caller
        let greeting = "Welcome back to QuickChek!";

        // Mention frequent orders
        if (context.frequentOrders && context.frequentOrders.length > 0) {
            const items = context.frequentOrders.slice(0, 2).join(' or ');
            greeting += ` We see you usually order ${items}.`;
        }

        // Mention rewards
        if (context.rewardsNumber) {
            greeting += ` You have ${context.rewardsPoints} rewards points.`;
        }

        return greeting;
    }

    // Build menu options
    buildMenu(context) {
        const options = [
            "For our Deli and Hot Food menu, press 1",
            "For Store Hours, press 2",
            "For QuickChek Rewards, press 3",
            "For Directions, press 4",
            "To speak with someone, press 0"
        ];

        // If returning caller, offer "order your usual"
        if (context.frequentOrders && context.frequentOrders.length > 0) {
            options.unshift(`To order your usual ${context.frequentOrders[0]}, press 9`);
        }

        return options.join('. ') + '.';
    }

    // Handle menu selection
    async handleMenuSelection(req, res) {
        const { Digits, CallSid } = req.body;
        const context = global.callContext?.[CallSid];
        
        if (!context) {
            console.error('[Agent-EN] No context for menu selection');
            return this.handleError(res);
        }

        const twiml = new VoiceResponse();
        const digit = Digits || '0';

        console.log(`[Agent-EN] Menu selection: ${digit}`);

        context.currentIntent = this.mapDigitToIntent(digit);

        switch (digit) {
            case '1':
                return this.handleDeli(twiml, context, res);
            case '2':
                return this.handleHours(twiml, context, res);
            case '3':
                return this.handleRewards(twiml, context, res);
            case '4':
                return this.handleDirections(twiml, context, res);
            case '9':
                return this.handleUsualOrder(twiml, context, res);
            case '0':
            default:
                return this.transferToOperator(twiml, context, res);
        }
    }

    // Handle Deli menu
    handleDeli(twiml, context, res) {
        const gather = twiml.gather({
            numDigits: 1,
            action: '/voice/handle-deli-en',
            method: 'POST',
            timeout: 5
        });

        gather.say({
            voice: this.voice,
            language: this.language
        }, `Deli and Hot Food. For sandwiches, press 1. For breakfast all day, press 2. For coffee and drinks, press 3. For hot food like pizza and wings, press 4. To go back, press 0.`);

        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Handle Store Hours
    handleHours(twiml, context, res) {
        twiml.say({
            voice: this.voice,
            language: this.language
        }, `This QuickChek location is open 24 hours a day, 7 days a week. The Deli is open from 5 AM to 11 PM daily.`);

        twiml.redirect('/voice/handle-menu-en');
        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Handle Rewards
    handleRewards(twiml, context, res) {
        if (context.rewardsNumber) {
            twiml.say({
                voice: this.voice,
                language: this.language
            }, `Your QuickChek Rewards account shows ${context.rewardsPoints} points. You need ${Math.max(0, 50 - context.rewardsPoints)} more points for your next reward.`);
        } else {
            twiml.say({
                voice: this.voice,
                language: this.language
            }, `QuickChek Rewards lets you earn points on every purchase. You can sign up in store or at quickchek.com slash rewards.`);
        }

        twiml.redirect('/voice/handle-menu-en');
        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Handle Directions
    handleDirections(twiml, context, res) {
        twiml.say({
            voice: this.voice,
            language: this.language
        }, `This QuickChek is located at 123 Main Street in Wayne, New Jersey. We're at the corner of Main and Route 23, near the train station.`);

        twiml.redirect('/voice/handle-menu-en');
        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Handle "order your usual"
    handleUsualOrder(twiml, context, res) {
        if (!context.frequentOrders || context.frequentOrders.length === 0) {
            twiml.say({
                voice: this.voice,
                language: this.language
            }, `I don't see any previous orders yet. Let me transfer you to someone who can help.`);
            return this.transferToOperator(twiml, context, res);
        }

        const usualItem = context.frequentOrders[0];
        context.itemsOrdered = [usualItem];

        const gather = twiml.gather({
            numDigits: 1,
            action: '/voice/confirm-order-en',
            method: 'POST',
            timeout: 5
        });

        gather.say({
            voice: this.voice,
            language: this.language
        }, `You usually order ${usualItem}. To confirm this order for pickup in 15 minutes, press 1. To change your order, press 2. To go back to the menu, press 0.`);

        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Transfer to operator
    transferToOperator(twiml, context, res) {
        twiml.say({
            voice: this.voice,
            language: this.language
        }, `Please hold while I connect you to someone.`);

        twiml.dial('+12015550100'); // Replace with actual store number

        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Map digit to intent
    mapDigitToIntent(digit) {
        const map = {
            '1': 'deli_menu',
            '2': 'store_hours',
            '3': 'rewards',
            '4': 'directions',
            '9': 'order_usual',
            '0': 'transfer_operator'
        };
        return map[digit] || 'unknown';
    }

    // Error handler
    handleError(res) {
        const twiml = new VoiceResponse();
        twiml.say({
            voice: this.voice,
            language: this.language
        }, `I'm sorry, I'm having trouble understanding. Let me connect you to someone who can help.`);
        twiml.dial('+12015550100');
        res.type('text/xml');
        res.send(twiml.toString());
    }
}

// Export singleton
module.exports = new EnglishAgent();
