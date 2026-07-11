// QuickChek Voice AI - Smart Onboarding with Web Scraping
// Scrapes business websites/Facebook to auto-generate greetings

const { ClientOnboarding } = require('./onboarding');
const https = require('https');
const http = require('http');

class SmartOnboarding {
    constructor() {
        this.baseOnboarding = new ClientOnboarding();
    }

    // Main questionnaire flow
    async runQuestionnaire() {
        const readline = require('readline').createInterface({
            input: process.stdin,
            output: process.stdout
        });

        const ask = (q) => new Promise(resolve => readline.question(q, resolve));

        console.log('\n🏪 QuickChek Voice AI - Business Onboarding\n');
        console.log('='.repeat(60));

        // Basic info
        const businessName = await ask('Business name: ');
        const businessType = await ask('Business type (cstore/florist/church/restaurant/salon/other): ');
        const phoneNumber = await ask('Business phone number: ');

        // Website scraping
        console.log('\n📱 Let me learn about your business...');
        const websiteUrl = await ask('Website URL (or Facebook page): ');
        
        let scrapedData = null;
        if (websiteUrl) {
            console.log('  🔍 Scraping website...');
            scrapedData = await this.scrapeWebsite(websiteUrl);
            
            if (scrapedData.success) {
                console.log('  ✅ Found business info!');
                console.log(`     Tagline: ${scrapedData.tagline || 'N/A'}`);
                console.log(`     Services: ${scrapedData.services?.slice(0, 3).join(', ') || 'N/A'}`);
                console.log(`     Hours: ${scrapedData.hours || 'N/A'}`);
            } else {
                console.log('  ⚠️ Could not scrape website, continuing with manual input...');
            }
        }

        // Confirm or customize
        console.log('\n🎨 Generating your AI greeting...');
        const greetingOptions = this.generateGreetingOptions(businessName, businessType, scrapedData);
        
        console.log('\nChoose a greeting style:');
        greetingOptions.forEach((opt, i) => {
            console.log(`  ${i + 1}. ${opt}`);
        });
        console.log('  4. Write your own');

        const greetingChoice = await ask('\nSelect (1-4): ');
        let finalGreeting;

        if (greetingChoice === '4') {
            finalGreeting = await ask('Enter your custom greeting: ');
        } else {
            finalGreeting = greetingOptions[parseInt(greetingChoice) - 1] || greetingOptions[0];
        }

        // Hours
        let hours = scrapedData?.hours;
        if (!hours) {
            console.log('\n⏰ Business hours:');
            const weekdayHours = await ask('  Weekdays (e.g., "9 AM to 6 PM"): ');
            const weekendHours = await ask('  Weekends: ');
            hours = { weekday: weekdayHours, weekend: weekendHours };
        }

        // Services
        let services = scrapedData?.services;
        if (!services || services.length === 0) {
            console.log('\n🛎️ What services do you offer?');
            const servicesInput = await ask('  (comma separated, e.g., "weddings, funerals, events"): ');
            services = servicesInput.split(',').map(s => s.trim());
        }

        // Language
        const langInput = await ask('\n🌐 Languages (comma separated, e.g., "en,es") [en]: ');
        const languages = langInput ? langInput.split(',').map(l => l.trim()) : ['en'];

        // Special offers
        const specialOffer = await ask('\n🎁 Any special offer to mention? (or press Enter to skip): ');

        readline.close();

        // Build business data
        const businessData = {
            businessName,
            businessType,
            phoneNumber,
            hours,
            services,
            languages,
            greeting: finalGreeting,
            specialOffer: specialOffer || null,
            websiteUrl: websiteUrl || null,
            scrapedData: scrapedData?.success ? scrapedData : null
        };

        // Create business
        console.log('\n🏗️ Creating your AI phone agent...\n');
        return await this.baseOnboarding.onboardBusiness(businessData);
    }

    // Scrape website for business info
    async scrapeWebsite(url) {
        try {
            // Normalize URL
            if (!url.startsWith('http')) {
                url = 'https://' + url;
            }

            const html = await this.fetchHtml(url);
            
            return {
                success: true,
                url: url,
                tagline: this.extractTagline(html),
                description: this.extractDescription(html),
                services: this.extractServices(html),
                hours: this.extractHours(html),
                location: this.extractLocation(html),
                socialLinks: this.extractSocialLinks(html)
            };
        } catch (err) {
            return {
                success: false,
                error: err.message
            };
        }
    }

    // Fetch HTML from URL
    fetchHtml(url) {
        return new Promise((resolve, reject) => {
            const client = url.startsWith('https') ? https : http;
            const req = client.get(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (compatible; BusinessBot/1.0)'
                },
                timeout: 10000
            }, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => resolve(data));
            });

            req.on('error', reject);
            req.on('timeout', () => {
                req.destroy();
                reject(new Error('Request timeout'));
            });
        });
    }

    // Extract tagline from HTML
    extractTagline(html) {
        // Try meta description first
        const metaDesc = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
        if (metaDesc) return metaDesc[1].substring(0, 150);

        // Try og:description
        const ogDesc = html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
        if (ogDesc) return ogDesc[1].substring(0, 150);

        // Try h1
        const h1 = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
        if (h1) return h1[1].trim();

        return null;
    }

    // Extract description
    extractDescription(html) {
        const metaDesc = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
        return metaDesc ? metaDesc[1] : null;
    }

    // Extract services from keywords
    extractServices(html) {
        const text = html.toLowerCase();
        const serviceKeywords = {
            florist: ['flowers', 'arrangements', 'weddings', 'funerals', 'delivery', 'bouquets'],
            church: ['worship', 'prayer', 'services', 'community', 'ministry', 'pastoral'],
            restaurant: ['catering', 'delivery', 'takeout', 'reservations', 'private dining'],
            salon: ['hair', 'nails', 'spa', 'styling', 'color', 'cuts'],
            cstore: ['gas', 'food', 'coffee', 'deli', 'snacks', 'lottery']
        };

        const foundServices = [];
        
        for (const [category, keywords] of Object.entries(serviceKeywords)) {
            for (const keyword of keywords) {
                if (text.includes(keyword) && !foundServices.includes(keyword)) {
                    foundServices.push(keyword);
                }
            }
        }

        return foundServices.slice(0, 5);
    }

    // Extract hours
    extractHours(html) {
        const text = html.replace(/\s+/g, ' ');
        
        // Common patterns
        const patterns = [
            /(\d{1,2}(?::\d{2})?\s*(?:AM|PM|am|pm)?\s*-\s*\d{1,2}(?::\d{2})?\s*(?:AM|PM|am|pm)?)/i,
            /open\s*(?:daily|monday|mon\.?)?\s*(?:through|to)?\s*(?:sunday|sun\.?)\s*(?:\d{1,2}(?::\d{2})?\s*(?:AM|PM)?)/i,
            /hours[^\d]*(\d{1,2}(?::\d{2})?\s*(?:AM|PM)?\s*-\s*\d{1,2}(?::\d{2})?\s*(?:AM|PM)?)/i
        ];

        for (const pattern of patterns) {
            const match = text.match(pattern);
            if (match) return match[1] || match[0];
        }

        return null;
    }

    // Extract location
    extractLocation(html) {
        // Try to find address patterns
        const addressPattern = /(\d+\s+[\w\s]+(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd)[.,]?\s*[\w\s]*(?:\d{5})?)/i;
        const match = html.match(addressPattern);
        return match ? match[1] : null;
    }

    // Extract social links
    extractSocialLinks(html) {
        const links = [];
        const fbMatch = html.match(/facebook\.com\/[^"'\s]+/);
        const igMatch = html.match(/instagram\.com\/[^"'\s]+/);
        
        if (fbMatch) links.push(fbMatch[0]);
        if (igMatch) links.push(igMatch[0]);
        
        return links;
    }

    // Generate greeting options based on scraped data
    generateGreetingOptions(businessName, businessType, scrapedData) {
        const tagline = scrapedData?.tagline || '';
        const services = scrapedData?.services || [];
        
        const options = [];

        // Option 1: Professional
        if (tagline && tagline.length < 100) {
            options.push(`Thank you for calling ${businessName}. ${tagline}. How can we help you today?`);
        } else {
            options.push(`Thank you for calling ${businessName}. We appreciate your call. How can we help you today?`);
        }

        // Option 2: Friendly
        if (services.length > 0) {
            const serviceList = services.slice(0, 3).join(', ');
            options.push(`Hi! You've reached ${businessName}, where we specialize in ${serviceList}. What can we do for you?`);
        } else {
            options.push(`Welcome to ${businessName}! We're glad you called. How can we assist you today?`);
        }

        // Option 3: Direct
        const typeGreeting = this.getTypeSpecificGreeting(businessType);
        options.push(`${typeGreeting.replace('{name}', businessName)}`);

        return options;
    }

    // Get type-specific greeting
    getTypeSpecificGreeting(type) {
        const greetings = {
            florist: "Thank you for calling {name}. We'd love to help make your occasion beautiful.",
            church: "Welcome to {name}. We're here to serve you and our community.",
            restaurant: "Thanks for calling {name}. Hungry? Let's get you fed!",
            salon: "Welcome to {name}. Ready to look amazing today?",
            cstore: "Thanks for calling {name}. We're open 24/7 to serve you.",
            other: "Thank you for calling {name}. How can we help you today?"
        };
        return greetings[type] || greetings.other;
    }

    // Preview the full IVR script
    previewIvrScript(businessData) {
        console.log('\n📞 Your AI Phone Script Preview\n');
        console.log('='.repeat(60));
        console.log(`
[INCOMING CALL]

AI: "${businessData.greeting}"

MENU OPTIONS:
${businessData.services.map((s, i) => `  ${i + 1}. ${s.charAt(0).toUpperCase() + s.slice(1)}`).join('\n')}
  ${businessData.services.length + 1}. Store Hours
  ${businessData.services.length + 2}. Directions
  0. Speak to someone

${businessData.specialOffer ? `
SPECIAL OFFER:
"${businessData.specialOffer}"
` : ''}
        `.trim());
        console.log('='.repeat(60));
    }
}

module.exports = { SmartOnboarding };
