// QuickChek Voice AI - Client Onboarding System
// Creates new business configurations dynamically

const { CallerDatabase } = require('../database/db');
const fs = require('fs').promises;
const path = require('path');

class ClientOnboarding {
    constructor() {
        this.db = new CallerDatabase();
        this.templatesDir = path.join(__dirname, 'templates');
    }

    // Onboard a new business
    async onboardBusiness(businessData) {
        const {
            businessName,
            businessType, // 'cstore', 'florist', 'church', 'restaurant'
            phoneNumber,
            address,
            hours,
            menu, // For restaurants/cstores
            services, // For churches: weddings, funerals, etc.
            languages = ['en'],
            twilioNumber
        } = businessData;

        console.log(`[Onboarding] Starting onboarding for: ${businessName}`);

        // 1. Generate business code
        const businessCode = this.generateBusinessCode(businessName);

        // 2. Create database entry
        const businessId = await this.createBusinessEntry({
            businessCode,
            businessName,
            businessType,
            phoneNumber,
            twilioNumber,
            address,
            hours,
            languages
        });

        // 3. Generate agent configurations
        await this.generateAgentConfigs(businessCode, businessType, languages);

        // 4. Create IVR scripts
        const scripts = await this.generateIVRScripts(businessData);

        // 5. Create Twilio webhook endpoints
        const webhooks = this.generateWebhookConfig(businessCode);

        // 6. Generate business dashboard
        const dashboard = await this.generateDashboard(businessCode, businessData);

        console.log(`[Onboarding] Completed for ${businessName} (ID: ${businessId})`);

        return {
            success: true,
            businessCode,
            businessId,
            webhookUrl: webhooks.incomingUrl,
            dashboardUrl: dashboard.url,
            scripts,
            nextSteps: [
                `Configure Twilio webhook: ${webhooks.incomingUrl}`,
                `Set up phone number: ${twilioNumber || 'Purchase via Twilio'}`,
                `Test IVR: Call the number and verify all options`,
                `Train staff on dashboard: ${dashboard.url}`
            ]
        };
    }

    // Generate business code from name
    generateBusinessCode(name) {
        // Take first letters of each word, lowercase
        const code = name
            .split(/[\s-_]+/)
            .map(w => w[0])
            .join('')
            .toLowerCase()
            .substring(0, 8);
        
        // Add timestamp for uniqueness
        return `${code}${Date.now().toString().slice(-4)}`;
    }

    // Create business in database
    async createBusinessEntry(data) {
        return new Promise((resolve, reject) => {
            const settings = {
                hours: data.hours,
                languages: data.languages,
                features: this.getFeaturesForType(data.businessType),
                greeting: data.greeting,
                specialOffer: data.specialOffer
            };

            this.db.db.run(
                `INSERT INTO businesses (business_code, business_name, business_type, 
                                         phone_number, twilio_number, settings)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [data.businessCode, data.businessName, data.businessType,
                 data.phoneNumber, data.twilioNumber, JSON.stringify(settings)],
                function(err) {
                    if (err) return reject(err);
                    resolve(this.lastID);
                }
            );
        });
    }

    // Get features based on business type
    getFeaturesForType(type) {
        const features = {
            'cstore': ['rewards', 'deli', 'coffee', 'fuel', 'lottery'],
            'florist': ['custom_arrangements', 'delivery', 'funerals', 'weddings', 'events'],
            'church': ['prayer_requests', 'event_booking', 'donations', 'volunteer_coordination'],
            'restaurant': ['reservations', 'takeout', 'delivery', 'menu', 'loyalty']
        };
        return features[type] || ['basic_ivr'];
    }

    // Generate agent configurations
    async generateAgentConfigs(businessCode, businessType, languages) {
        const configs = {};

        for (const lang of languages) {
            const template = this.getAgentTemplate(businessType, lang);
            
            configs[lang] = {
                businessCode,
                businessType,
                language: lang,
                voice: lang === 'es' ? 'Polly.Lupe' : 'Polly.Joanna',
                features: this.getFeaturesForType(businessType),
                script: template
            };

            // Save to file
            const configPath = path.join(
                __dirname, 
                '..', 
                'agents',
                'generated',
                `${businessCode}-${lang}.json`
            );
            
            await fs.mkdir(path.dirname(configPath), { recursive: true });
            await fs.writeFile(configPath, JSON.stringify(configs[lang], null, 2));
        }

        return configs;
    }

    // Get agent template for business type
    getAgentTemplate(type, lang) {
        const templates = {
            'cstore': {
                en: {
                    greeting: "Welcome to {businessName}!",
                    menu: ["Deli", "Rewards", "Hours", "Directions"],
                    special: "We have hot coffee ready now!"
                },
                es: {
                    greeting: "¡Bienvenido a {businessName}!",
                    menu: ["Deli", "Rewards", "Horarios", "Direcciones"],
                    special: "¡Tenemos café caliente listo ahora!"
                }
            },
            'florist': {
                en: {
                    greeting: "Thank you for calling {businessName}. How can we help with your floral needs?",
                    menu: ["Weddings", "Funerals", "Events", "Custom Arrangements", "Delivery"],
                    special: "Mother's Day is coming up - book now!"
                },
                es: {
                    greeting: "Gracias por llamar a {businessName}. ¿Cómo podemos ayudarle con sus necesidades florales?",
                    menu: ["Bodas", "Funerales", "Eventos", "Arreglos Personalizados", "Entrega"],
                    special: "El Día de la Madre se acerca - reserve ahora!"
                }
            },
            'church': {
                en: {
                    greeting: "Welcome to {businessName}. We're here to help.",
                    menu: ["Prayer Requests", "Event Booking", "Service Times", "Pastoral Care"],
                    special: "All are welcome at our services."
                }
            }
        };

        return templates[type]?.[lang] || templates['cstore'][lang];
    }

    // Generate IVR scripts
    async generateIVRScripts(businessData) {
        const scripts = {};

        for (const lang of businessData.languages) {
            const template = this.getAgentTemplate(businessData.businessType, lang);
            
            // Use custom greeting if provided, otherwise use template
            const greeting = businessData.greeting 
                ? businessData.greeting 
                : template.greeting.replace('{businessName}', businessData.businessName);

            scripts[lang] = {
                greeting: greeting,
                mainMenu: template.menu.map((item, i) => ({
                    option: i + 1,
                    text: template.menu[i],
                    action: this.getActionForOption(businessData.businessType, i + 1)
                })),
                specialMessage: businessData.specialOffer || template.special,
                afterHours: this.generateAfterHoursMessage(lang, businessData.businessType),
                voicemail: this.generateVoicemailGreeting(lang, businessData.businessName)
            };
        }

        return scripts;
    }

    // Get action for menu option
    getActionForOption(type, option) {
        const actions = {
            'cstore': {
                1: 'deli_menu',
                2: 'store_hours',
                3: 'rewards_info',
                4: 'directions'
            },
            'florist': {
                1: 'weddings',
                2: 'funerals',
                3: 'events',
                4: 'custom',
                5: 'delivery'
            }
        };
        return actions[type]?.[option] || 'transfer';
    }

    // Generate after-hours message
    generateAfterHoursMessage(lang, type) {
        const messages = {
            en: {
                cstore: "Thank you for calling. Our store is currently closed. Please call back during business hours or visit us at quickchek.com.",
                florist: "Thank you for calling. We've closed for the day but will return your call tomorrow. For emergencies, please text EMERGENCY to this number.",
                church: "Thank you for calling. If this is an emergency pastoral need, please press 9 to leave a message that will be forwarded to our pastor on call."
            },
            es: {
                cstore: "Gracias por llamar. Nuestra tienda está cerrada actualmente. Por favor llame de nuevo durante horario comercial o visítenos en quickchek.com.",
                florist: "Gracias por llamar. Hemos cerrado por el día pero le devolveremos la llamada mañana. Para emergencias, envíe EMERGENCIA por texto a este número.",
                church: "Gracias por llamar. Si esta es una necesidad pastoral de emergencia, presione 9 para dejar un mensaje que será enviado a nuestro pastor de guardia."
            }
        };

        return messages[lang]?.[type] || messages[lang]?.['cstore'];
    }

    // Generate voicemail greeting
    generateVoicemailGreeting(lang, businessName) {
        const greetings = {
            en: `You've reached ${businessName}. Please leave a message after the tone and we'll get back to you as soon as possible.`,
            es: `Ha llamado a ${businessName}. Por favor deje un mensaje después del tono y le devolveremos la llamada lo antes posible.`
        };
        return greetings[lang];
    }

    // Generate webhook configuration
    generateWebhookConfig(businessCode) {
        const baseUrl = process.env.WEBHOOK_BASE_URL || 'https://your-domain.com';
        
        return {
            businessCode,
            incomingUrl: `${baseUrl}/voice/incoming/${businessCode}`,
            statusCallback: `${baseUrl}/voice/status/${businessCode}`,
            recordingCallback: `${baseUrl}/voice/recording/${businessCode}`,
            languages: ['en', 'es']
        };
    }

    // Generate business dashboard
    async generateDashboard(businessCode, businessData) {
        // Simple placeholder - in production this would be a full dashboard
        return {
            url: `/dashboard/${businessCode}`,
            features: [
                'Call logs and transcripts',
                'Caller analytics',
                'Order tracking',
                'Custom greeting editor',
                'Language settings'
            ]
        };
    }

    // List all onboarded businesses
    async listBusinesses() {
        return new Promise((resolve, reject) => {
            this.db.db.all(
                'SELECT * FROM businesses WHERE is_active = 1 ORDER BY created_at DESC',
                [],
                (err, rows) => {
                    if (err) return reject(err);
                    resolve(rows || []);
                }
            );
        });
    }

    // Get business by code
    async getBusiness(businessCode) {
        return new Promise((resolve, reject) => {
            this.db.db.get(
                'SELECT * FROM businesses WHERE business_code = ?',
                [businessCode],
                (err, row) => {
                    if (err) return reject(err);
                    if (row) {
                        row.settings = JSON.parse(row.settings || '{}');
                    }
                    resolve(row);
                }
            );
        });
    }
}

module.exports = { ClientOnboarding };
