// QuickChek Voice AI - Spanish Agent (agent-qc-es)
// Handles Spanish-speaking callers with personalized context

const VoiceResponse = require('twilio').twiml.VoiceResponse;

class SpanishAgent {
    constructor() {
        this.voice = 'Polly.Lupe';
        this.language = 'es-US';
    }

    // Main call handler
    async handleCall(twiml, callerContext, res) {
        console.log(`[Agent-ES] Handling call for caller ${callerContext.callerId}`);

        // Personalize greeting
        const greeting = this.buildGreeting(callerContext);
        
        // Present main menu
        const menu = this.buildMenu(callerContext);

        const gather = twiml.gather({
            numDigits: 1,
            action: '/voice/handle-menu-es',
            method: 'POST',
            timeout: 5
        });

        gather.say({
            voice: this.voice,
            language: this.language
        }, greeting + ' ' + menu);

        // If no input, repeat menu
        twiml.redirect('/voice/handle-menu-es?Digits=0');

        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Build personalized greeting in Spanish
    buildGreeting(context) {
        if (context.isNewCaller) {
            return "¡Bienvenido a QuickChek!";
        }

        // Returning caller
        let greeting = "¡Bienvenido de nuevo a QuickChek!";

        // Mention frequent orders
        if (context.frequentOrders && context.frequentOrders.length > 0) {
            const items = context.frequentOrders.slice(0, 2).join(' o ');
            greeting += ` Veo que usualmente ordena ${items}.`;
        }

        // Mention rewards
        if (context.rewardsNumber) {
            greeting += ` Tiene ${context.rewardsPoints} puntos de recompensa.`;
        }

        return greeting;
    }

    // Build menu options in Spanish
    buildMenu(context) {
        const options = [
            "Para el menú de Deli y Comida Caliente, presione 1",
            "Para los Horarios de la Tienda, presione 2",
            "Para QuickChek Rewards, presione 3",
            "Para Direcciones, presione 4",
            "Para hablar con alguien, presione 0"
        ];

        // If returning caller, offer "order your usual"
        if (context.frequentOrders && context.frequentOrders.length > 0) {
            options.unshift(`Para ordenar su ${context.frequentOrders[0]} de siempre, presione 9`);
        }

        return options.join('. ') + '.';
    }

    // Handle menu selection
    async handleMenuSelection(req, res) {
        const { Digits, CallSid } = req.body;
        const context = global.callContext?.[CallSid];
        
        if (!context) {
            console.error('[Agent-ES] No context for menu selection');
            return this.handleError(res);
        }

        const twiml = new VoiceResponse();
        const digit = Digits || '0';

        console.log(`[Agent-ES] Menu selection: ${digit}`);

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
            action: '/voice/handle-deli-es',
            method: 'POST',
            timeout: 5
        });

        gather.say({
            voice: this.voice,
            language: this.language
        }, `Deli y Comida Caliente. Para sándwiches, presione 1. Para desayuno todo el día, presione 2. Para café y bebidas, presione 3. Para comida caliente como pizza y alitas, presione 4. Para volver atrás, presione 0.`);

        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Handle Store Hours
    handleHours(twiml, context, res) {
        twiml.say({
            voice: this.voice,
            language: this.language
        }, `Esta ubicación de QuickChek está abierta las 24 horas del día, los 7 días de la semana. El Deli está abierto de 5 de la mañana a 11 de la noche todos los días.`);

        twiml.redirect('/voice/handle-menu-es');
        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Handle Rewards
    handleRewards(twiml, context, res) {
        if (context.rewardsNumber) {
            twiml.say({
                voice: this.voice,
                language: this.language
            }, `Su cuenta de QuickChek Rewards muestra ${context.rewardsPoints} puntos. Necesita ${Math.max(0, 50 - context.rewardsPoints)} puntos más para su próxima recompensa.`);
        } else {
            twiml.say({
                voice: this.voice,
                language: this.language
            }, `QuickChek Rewards le permite ganar puntos en cada compra. Puede registrarse en la tienda o en quickchek.com diagonal rewards.`);
        }

        twiml.redirect('/voice/handle-menu-es');
        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Handle Directions
    handleDirections(twiml, context, res) {
        twiml.say({
            voice: this.voice,
            language: this.language
        }, `Este QuickChek está ubicado en 123 Main Street en Wayne, New Jersey. Estamos en la esquina de Main y Route 23, cerca de la estación de tren.`);

        twiml.redirect('/voice/handle-menu-es');
        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Handle "order your usual"
    handleUsualOrder(twiml, context, res) {
        if (!context.frequentOrders || context.frequentOrders.length === 0) {
            twiml.say({
                voice: this.voice,
                language: this.language
            }, `No veo órdenes anteriores todavía. Permítame transferirle con alguien que pueda ayudarle.`);
            return this.transferToOperator(twiml, context, res);
        }

        const usualItem = context.frequentOrders[0];
        context.itemsOrdered = [usualItem];

        const gather = twiml.gather({
            numDigits: 1,
            action: '/voice/confirm-order-es',
            method: 'POST',
            timeout: 5
        });

        gather.say({
            voice: this.voice,
            language: this.language
        }, `Usted usualmente ordena ${usualItem}. Para confirmar esta orden para recoger en 15 minutos, presione 1. Para cambiar su orden, presione 2. Para volver al menú, presione 0.`);

        res.type('text/xml');
        res.send(twiml.toString());
    }

    // Transfer to operator
    transferToOperator(twiml, context, res) {
        twiml.say({
            voice: this.voice,
            language: this.language
        }, `Por favor espere mientras lo conecto con alguien.`);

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
        }, `Lo siento, estoy teniendo problemas para entender. Permítame conectarlo con alguien que pueda ayudar.`);
        twiml.dial('+12015550100');
        res.type('text/xml');
        res.send(twiml.toString());
    }
}

// Export singleton
module.exports = new SpanishAgent();
