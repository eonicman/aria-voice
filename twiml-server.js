#!/usr/bin/env node
/**
 * QuickChek AI Phone System - TwiML Server
 * 
 * Multilingual IVR with 5 full-language support:
 *   English, Spanish, Portuguese, Polish, Macedonian
 * 13 partial-language support (welcome in native language, then English services):
 *   French, Italian, Korean, Hindi, Arabic, Chinese, Japanese, German,
 *   Russian, Hebrew, Greek, Tagalog, Vietnamese
 * 
 * Returning callers skip the language menu and go straight to services
 * in their saved language (or English for partial languages).
 */

const express = require('express');
const twilio = require('twilio');
const VoiceResponse = twilio.twiml.VoiceResponse;

const app = express();
app.use(express.urlencoded({ extended: true }));

// ─── Twilio Request Validation ────────────────────────────────────
// Validate that requests come from Twilio (not spoofed)
// Skip in development mode for testing
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const SKIP_TWILIO_VALIDATION = process.env.SKIP_TWILIO_VALIDATION === 'true';

function validateTwilioRequest(req, res, next) {
  // Skip validation in development or if no auth token configured
  if (SKIP_TWILIO_VALIDATION || !TWILIO_AUTH_TOKEN) {
    if (!TWILIO_AUTH_TOKEN && process.env.NODE_ENV !== 'test') {
      console.warn('[WARN] TWILIO_AUTH_TOKEN not set — requests not validated. Set this in production!');
    }
    return next();
  }

  const isValid = twilio.validateExpressRequest(req, TWILIO_AUTH_TOKEN, {
    protocol: req.headers['x-forwarded-proto'] || req.protocol
  });

  if (isValid) {
    return next();
  }

  console.warn(`[REJECTED] Invalid Twilio signature from ${req.ip} on ${req.path}`);
  res.type('text/xml');
  res.status(403).send('<Response><Say>Unauthorized request.</Say></Response>');
}

// Apply Twilio validation to all /voice/* and /sms/* endpoints
app.use('/voice', validateTwilioRequest);
app.use('/sms', validateTwilioRequest);

// ─── Language Tiers ────────────────────────────────────────────────
const FULL_LANGUAGES = ['english', 'spanish', 'portuguese', 'polish', 'macedonian'];
const PARTIAL_LANGUAGES = ['french', 'italian', 'korean', 'hindi', 'arabic', 'chinese', 'japanese', 'german', 'russian', 'hebrew', 'greek', 'tagalog', 'vietnamese'];

function isFullLanguage(lang) {
  return FULL_LANGUAGES.includes(lang);
}

// ─── Voice Configuration ───────────────────────────────────────────
const VOICE = {
  english:     { main: 'Polly.Joanna',  menu: 'Polly.Joanna' },
  spanish:     { main: 'Polly.Lupe',    menu: 'Polly.Lupe' },
  portuguese:  { main: 'Polly.Camila',  menu: 'Polly.Camila' },
  french:      { main: 'Polly.Celine',  menu: 'Polly.Celine' },
  polish:      { main: 'Polly.Ewa',     menu: 'Polly.Ewa' },
  italian:     { main: 'Polly.Bianca',  menu: 'Polly.Bianca' },
  korean:      { main: 'Polly.Seoyeon', menu: 'Polly.Seoyeon' },
  hindi:       { main: 'Polly.Aditi',   menu: 'Polly.Aditi' },
  arabic:      { main: 'Polly.Hala',    menu: 'Polly.Hala' },
  chinese:     { main: 'Polly.Zhiyu',   menu: 'Polly.Zhiyu' },
  japanese:    { main: 'Polly.Kazuha',  menu: 'Polly.Kazuha' },
  german:      { main: 'Polly.Vicki',   menu: 'Polly.Vicki' },
  russian:     { main: 'Polly.Tatyana',  menu: 'Polly.Tatyana' },
  hebrew:      { main: 'Polly.Hila',    menu: 'Polly.Hila' },
  greek:       { main: 'Polly.Afroditi',menu: 'Polly.Afroditi' },
  tagalog:     { main: 'Polly.Joanna',  menu: 'Polly.Joanna' },
  vietnamese:  { main: 'Polly.Joanna',  menu: 'Polly.Joanna' },
  macedonian:  { main: 'Polly.Joanna',  menu: 'Polly.Joanna' },  // Polly has no Macedonian voice
};

// ─── Translations for 5 Full Languages ──────────────────────────────
const TRANSLATIONS = {
  english: {
    services:   'For Deli and Hot Food, press 1. For Store Hours, press 3. For QuickChek Rewards, press 4. For Location and Directions, press 5. For your preferences, press star or pound. To hear the language menu again, press 9. To speak to an operator, press 0.',
    hours:      'QuickChek is open 24 hours a day, 7 days a week. We never close!',
    location:   'We are located at 1555 Route 23 South, Wayne, New Jersey. That is at the intersection of Route 23 and Packanack Lake Road. Look for the blue QuickChek sign.',
    rewards:    'Thank you for being a QuickChek Rewards member. Please enter your 10-digit phone number to check your points balance.',
    preferences:'Preferences menu. To change your language, press 1. To check your Rewards balance, press 2. For quick order favorites, press 3. To return to the main menu, press 9.',
    operator:   'Please hold while we connect you to an operator.',
    welcome:    'Welcome back! Connecting you to our services.',
    thankYou:   'Thank you for calling QuickChek!',
    noInput:    "I didn't hear anything. Please call back when you're ready.",
    badInput:   "I didn't understand that. Let me try again.",
  },
  spanish: {
    services:   'Para Deli y Comida Caliente, presione 1. Para Horario de la Tienda, presione 3. Para QuickChek Rewards, presione 4. Para Ubicación y Direcciones, presione 5. Para sus preferencias, presione asterisco o numeral. Para escuchar el menú de idiomas nuevamente, presione 9. Para hablar con un operador, presione 0.',
    hours:      'QuickChek está abierto 24 horas al día, 7 días a la semana. ¡Nunca cerramos!',
    location:   'Estamos ubicados en 1555 Route 23 South, Wayne, Nueva Jersey. En la intersección de Route 23 y Packanack Lake Road. Busque el letrero azul de QuickChek.',
    rewards:    'Gracias por ser miembro de QuickChek Rewards. Por favor ingrese su número de teléfono de 10 dígitos para verificar su saldo de puntos.',
    preferences:'Menú de preferencias. Para cambiar su idioma, presione 1. Para verificar su saldo de Rewards, presione 2. Para favoritos de pedido rápido, presione 3. Para volver al menú principal, presione 9.',
    operator:   'Por favor espere mientras lo conectamos con un operador.',
    welcome:    '¡Bienvenido de nuevo! Conectándolo a nuestros servicios.',
    thankYou:   '¡Gracias por llamar a QuickChek!',
    noInput:    'No escuché nada. Por favor llame de nuevo cuando esté listo.',
    badInput:   'No entendí eso. Permítame intentarlo de nuevo.',
  },
  portuguese: {
    services:   'Para Deli e Comida Quente, pressione 1. Para Horário da Loja, pressione 3. Para QuickChek Rewards, pressione 4. Para Localização e Direções, pressione 5. Para suas preferências, pressione asterisco ou jogo da velha. Para ouvir o menu de idiomas novamente, pressione 9. Para falar com um operador, pressione 0.',
    hours:      'QuickChek está aberto 24 horas por dia, 7 dias por semana. Nunca fechamos!',
    location:   'Estamos localizados na 1555 Route 23 South, Wayne, Nova Jersey. Na interseção da Route 23 com Packanack Lake Road. Procure a placa azul da QuickChek.',
    rewards:    'Obrigado por ser membro do QuickChek Rewards. Por favor, digite seu número de telefone de 10 dígitos para verificar seu saldo de pontos.',
    preferences:'Menu de preferências. Para mudar seu idioma, pressione 1. Para verificar seu saldo de Rewards, pressione 2. Para favoritos de pedido rápido, pressione 3. Para voltar ao menu principal, pressione 9.',
    operator:   'Por favor, aguarde enquanto conectamos você a um operador.',
    welcome:    'Bem-vindo de volta! Conectando você aos nossos serviços.',
    thankYou:   'Obrigado por ligar para a QuickChek!',
    noInput:    'Não ouvi nada. Por favor ligue novamente quando estiver pronto.',
    badInput:   'Não entendi. Deixe-me tentar novamente.',
  },
  polish: {
    services:   'Dla Deli i Gorącego Jedzenia, naciśnij 1. Dla Godzin Otwarcia, naciśnij 3. Dla QuickChek Rewards, naciśnij 4. Dla Lokalizacji i Wskazówek Dojazdu, naciśnij 5. Dla swoich preferencji, naciśnij gwiazdkę lub kratkę. Aby ponownie usłyszeć menu języków, naciśnij 9. Aby połączyć się z operatorem, naciśnij 0.',
    hours:      'QuickChek jest otwarty 24 godziny na dobę, 7 dni w tygodniu. Nigdy nie zamykamy!',
    location:   'Znajdujemy się pod adresem 1555 Route 23 South, Wayne, New Jersey. Na skrzyżowaniu Route 23 i Packanack Lake Road. Szukaj niebieskiego znaku QuickChek.',
    rewards:    'Dziękujemy za członkostwo w QuickChek Rewards. Proszę wprowadzić 10-cyfrowy numer telefonu, aby sprawdzić saldo punktów.',
    preferences:'Menu preferencji. Aby zmienić język, naciśnij 1. Aby sprawdzić saldo Rewards, naciśnij 2. Aby uzyskać ulubione zamówienia, naciśnij 3. Aby wrócić do menu głównego, naciśnij 9.',
    operator:   'Proszę czekać, łączymy z operatorem.',
    welcome:    'Witamy ponownie! Łączenie z naszymi usługami.',
    thankYou:   'Dziękujemy za kontakt z QuickChek!',
    noInput:    'Nie słyszę nic. Proszę zadzwonić ponownie, gdy będzie Pan gotowy.',
    badInput:   'Nie zrozumiałem. Spróbuję ponownie.',
  },
  macedonian: {
    services:   'За Дели и Топла Храна, притиснете 1. За Работно Време, притиснете 3. За QuickChek Награди, притиснете 4. За Локација и Упатства, притиснете 5. За вашите преференции, притиснете ѕвездичка или тараба. За да го слушнете менито за јазици повторно, притиснете 9. За да зборувате со оператор, притиснете 0.',
    hours:      'QuickChek е отворен 24 часа дневно, 7 дена во неделата. Никогаш не затвораме!',
    location:   'Се наоѓаме на 1555 Route 23 South, Wayne, New Jersey. На раскрсницата на Route 23 и Packanack Lake Road. Побарајте го синиот знак на QuickChek.',
    rewards:    'Ви благодариме што сте член на QuickChek Награди. Ве молиме внесете го вашиот 10-цифрен телефонски број за да го проверите салдото на поени.',
    preferences:'Мени за преференции. За да го смените јазикот, притиснете 1. За да го проверите салдото на Наградите, притиснете 2. За брзи омилени нарачки, притиснете 3. За да се вратите на главното мени, притиснете 9.',
    operator:   'Ве молиме почекајте додека ве поврземе со оператор.',
    welcome:    'Добредојдовте повторно! Ве поврзуваме со нашите услуги.',
    thankYou:   'Ви благодариме што не повикавте QuickChek!',
    noInput:    'Не слушам ништо. Ве молиме ѕвнете повторно кога ќе бидете подготвени.',
    badInput:   'Не разбрав. Нека обидам повторно.',
  },
};

// ─── Welcome Messages for Partial Languages ────────────────────────
const PARTIAL_WELCOME = {
  french:    'Bon retour! Connexion à nos services en anglais.',
  italian:   'Bentornato! Connessione ai nostri servizi in inglese.',
  korean:    '다시 오신 것을 환영합니다! 영어 서비스로 연결합니다.',
  hindi:     'फिर से स्वागत है! अंग्रेजी सेवाओं से जोड़ा जा रहा है।',
  arabic:    'أهلاً بعودتك! يتم ربطك بخدماتنا باللغة الإنجليزية.',
  chinese:   '欢迎回来！正在为您连接英语服务。',
  japanese:  'お帰りなさい！英語のサービスに接続します。',
  german:    'Willkommen zurück! Verbindung zu unseren englischen Diensten.',
  russian:   'С возвращением! Подключение к нашим услугам на английском.',
  hebrew:    '!ברוך הבא שוב. מחבר אותך לשירותים באנגלית',
  greek:     'Καλώς ήρθατε ξανά! Σύνδεση με τις αγγλικές υπηρεσίες μας.',
  tagalog:   'Maligayang pagbabalik! Ikokonekta ka sa aming serbisyo sa Ingles.',
  vietnamese:'Chào mừng trở lại! Đang kết nối với dịch vụ tiếng Anh.',
};

// Language selection prompt text for partial languages
const PARTIAL_GREETING = {
  french:    'Vous avez sélectionné français. Connexion à nos services en anglais.',
  italian:   'Hai selezionato l\'italiano. Connessione ai nostri servizi in inglese.',
  korean:    '한국어를 선택하셨습니다. 영어 서비스로 연결합니다.',
  hindi:     'आपने हिंदी चुनी है। अंग्रेजी सेवाओं से जोड़ा जा रहा है।',
  arabic:    'لقد اخترت العربية. يتم ربطك بخدماتنا باللغة الإنجليزية.',
  chinese:   '您选择了中文。正在为您连接英语服务。',
  japanese:  '日本語を選択しました。英語のサービスに接続します。',
  german:    'Sie haben Deutsch gewählt. Verbindung zu unseren englischen Diensten.',
  russian:   'Вы выбрали русский. Подключение к нашим услугам на английском.',
  hebrew:    'בחרת עברית. מחבר אותך לשירותים באנגלית.',
  greek:     'Επιλέξατε Ελληνικά. Σύνδεση με τις αγγλικές υπηρεσίες μας.',
  tagalog:   'Pinili mo ang Filipino. Ikokonekta ka sa aming serbisyo sa Ingles.',
  vietnamese:'Bạn đã chọn tiếng Việt. Đang kết nối với dịch vụ tiếng Anh.',
};

// ─── Language Name Map ──────────────────────────────────────────────
const LANGUAGE_MAP = {
  '1': 'english', '01': 'english',
  '2': 'spanish', '02': 'spanish',
  '3': 'portuguese', '03': 'portuguese',
  '4': 'french', '04': 'french',
  '5': 'polish', '05': 'polish',
  '6': 'italian', '06': 'italian',
  '7': 'korean', '07': 'korean',
  '8': 'hindi', '08': 'hindi',
  '9': 'arabic', '09': 'arabic',
  '10': 'chinese',
  '11': 'japanese',
  '12': 'german',
  '13': 'russian',
  '14': 'hebrew',
  '15': 'greek',
  '16': 'tagalog',
  '17': 'vietnamese',
  '18': 'macedonian',
};

const LANGUAGE_DISPLAY_NAMES = {
  english: 'English', spanish: 'Spanish', portuguese: 'Portuguese',
  french: 'French', polish: 'Polish', italian: 'Italian',
  korean: 'Korean', hindi: 'Hindi', arabic: 'Arabic',
  chinese: 'Chinese', japanese: 'Japanese', german: 'German',
  russian: 'Russian', hebrew: 'Hebrew', greek: 'Greek',
  tagalog: 'Filipino', vietnamese: 'Vietnamese', macedonian: 'Macedonian',
};

// ─── Store Data ─────────────────────────────────────────────────────
const STORE_DATA = {
  languagePreferences: new Map(),

  getLanguagePreference(phone) {
    const normalized = phone.replace(/\D/g, '');
    return this.languagePreferences.get(normalized) || null;
  },

  setLanguagePreference(phone, language) {
    const normalized = phone.replace(/\D/g, '');
    this.languagePreferences.set(normalized, language);
    console.log(`[Language] ${normalized} -> ${language}`);
  },

  hours: {
    weekday: "6:00 AM to 11:00 PM",
    weekend: "7:00 AM to 11:00 PM",
    holidays: "8:00 AM to 8:00 PM on major holidays"
  },
  location: {
    address: "1555 Route 23 South, Wayne, NJ 07470",
    directions: "At the intersection of Route 23 and Packanack Lake Road. Look for the blue QuickChek sign.",
    phone: "732-555-0123"
  },
  menu: {
    deli: {
      name: "Deli & Sandwiches",
      items: [
        { id: "bec-bagel", name: "Bacon, Egg & Cheese Bagel", price: 4.99, options: ["toasted", "extra cheese"] },
        { id: "sec-croissant", name: "Sausage, Egg & Cheese Croissant", price: 5.49, options: ["toasted"] },
        { id: "hec-muffin", name: "Ham, Egg & Cheese English Muffin", price: 4.79, options: ["toasted"] },
        { id: "turkey-sub", name: "Turkey Sub (6 inch)", price: 6.99, options: ["lettuce, tomato, mayo", "all veggies"] },
        { id: "italian-sub", name: "Italian Sub (6 inch)", price: 7.49, options: ["hot peppers", "extra meat"] },
        { id: "chicken-parm", name: "Chicken Parmesan Sub (6 inch)", price: 7.99, options: ["extra cheese"] }
      ]
    },
    hotFood: {
      name: "Hot Food & Coffee",
      items: [
        { id: "coffee-sm", name: "Coffee (Small)", price: 1.99, options: ["cream", "sugar", "black"] },
        { id: "coffee-lg", name: "Coffee (Large)", price: 2.49, options: ["cream", "sugar", "black"] },
        { id: "hot-dog", name: "Hot Dog", price: 2.29, options: ["mustard", "ketchup", "relish", "onions"] },
        { id: "breakfast-platter", name: "Breakfast Platter", price: 5.99, options: [] },
        { id: "pizza-slice", name: "Pizza Slice", price: 3.49, options: ["pepperoni", "cheese"] }
      ]
    },
    beverages: {
      name: "Beverages",
      items: [
        { id: "soda-sm", name: "Soda (Small)", price: 1.79 },
        { id: "soda-lg", name: "Soda (Large)", price: 2.29 },
        { id: "energy-drink", name: "Energy Drink", price: 3.49 },
        { id: "water", name: "Bottled Water", price: 1.49 },
        { id: "juice", name: "Orange Juice", price: 2.99 }
      ]
    },
    groceries: {
      name: "Groceries",
      items: [
        { id: "milk-gallon", name: "Milk (Gallon)", price: 4.99 },
        { id: "milk-half", name: "Milk (Half Gallon)", price: 2.99 },
        { id: "bread", name: "Bread Loaf", price: 3.49 },
        { id: "eggs", name: "Eggs (Dozen)", price: 4.29 },
        { id: "butter", name: "Butter", price: 4.99 }
      ]
    },
    snacks: {
      name: "Candy & Snacks",
      items: [
        { id: "chips-regular", name: "Potato Chips", price: 2.29 },
        { id: "chips-large", name: "Large Chips", price: 3.49 },
        { id: "candy-bar", name: "Candy Bar", price: 1.79 },
        { id: "cookies", name: "Cookies", price: 2.99 }
      ]
    }
  },
  rewards: {
    checkPoints: (phone) => {
      const points = Math.floor(Math.random() * 500) + 100;
      return points;
    }
  }
};

// ─── Helper: Get translation for a language ─────────────────────────
function t(lang, key) {
  if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) {
    return TRANSLATIONS[lang][key];
  }
  return TRANSLATIONS.english[key];
}

// ─── Helper: Resolve service language ───────────────────────────────
// Full languages get their own translations; partial languages fall back to English
function serviceLanguage(lang) {
  return isFullLanguage(lang) ? lang : 'english';
}

// ─── Helper: Get caller phone from request ──────────────────────────
function getCallerPhone(req) {
  return req.body.From || req.query.From || req.body.Caller || req.query.Caller || '';
}

// ─── Generate Main Language Menu (18 languages) ─────────────────────
function generateLanguageMenu() {
  const twiml = new VoiceResponse();
  const voice = VOICE.english.main;

  const gather = twiml.gather({
    numDigits: 2,
    action: '/voice/menu',
    method: 'POST'
  });

  gather.say({ voice },
    'Thank you for calling QuickChek. ' +
    'Press 1 for English. ' +
    'Presione 2 para español. ' +
    'Pressione 3 para português. ' +
    'Appuyez sur 4 pour français. ' +
    'Press 5 for Polish. ' +
    'Press 6 for Italian. ' +
    'Press 7 for Korean. ' +
    'Press 8 for Hindi. ' +
    'Press 9 for Arabic. ' +
    'Press 10 for Chinese. ' +
    'Press 11 for Japanese. ' +
    'Press 12 for German. ' +
    'Press 13 for Russian. ' +
    'Press 14 for Hebrew. ' +
    'Press 15 for Greek. ' +
    'Press 16 for Filipino. ' +
    'Press 17 for Vietnamese. ' +
    'Press 18 for Macedonian. ' +
    'Or stay on the line for assistance.'
  );

  twiml.say({ voice }, "I didn't hear anything. Please call back when you're ready.");
  return twiml.toString();
}

// ─── Generate Services Menu (multilingual) ──────────────────────────
function generateServicesMenu(lang) {
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const twiml = new VoiceResponse();

  const gather = twiml.gather({
    numDigits: 1,
    action: `/voice/services-handle?lang=${svcLang}`,
    method: 'POST'
  });

  gather.say({ voice }, t(svcLang, 'services'));

  twiml.say({ voice }, t(svcLang, 'noInput'));
  return twiml.toString();
}

// ─── Generate Preferences Menu (multilingual) ───────────────────────
function generatePreferencesMenu(callerPhone, lang) {
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const twiml = new VoiceResponse();

  const gather = twiml.gather({
    numDigits: 1,
    action: `/voice/preferences-handle?lang=${svcLang}`,
    method: 'POST'
  });

  gather.say({ voice }, t(svcLang, 'preferences'));

  twiml.say({ voice }, t(svcLang, 'noInput'));
  twiml.redirect({ method: 'POST' }, `/voice/services?lang=${svcLang}`);
  return twiml.toString();
}

// ─── Generate Deli Menu (multilingual) ──────────────────────────────
function generateDeliMenu(lang) {
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const twiml = new VoiceResponse();

  const gather = twiml.gather({
    numDigits: 1,
    action: `/voice/deli?lang=${svcLang}`,
    method: 'POST'
  });

  if (svcLang === 'spanish') {
    gather.say({ voice },
      'Menú de Deli. ' +
      'Para sándwiches de desayuno, presione 1. ' +
      'Para subs y sándwiches, presione 2. ' +
      'Para comida caliente y café, presione 3. ' +
      'Para bebidas, presione 4. ' +
      'Para comestibles, presione 5. ' +
      'Para el menú principal, presione 9.'
    );
  } else if (svcLang === 'portuguese') {
    gather.say({ voice },
      'Menu Deli. ' +
      'Para sanduíches de café da manhã, pressione 1. ' +
      'Para subs e sanduíches, pressione 2. ' +
      'Para comida quente e café, pressione 3. ' +
      'Para bebidas, pressione 4. ' +
      'Para mantimentos, pressione 5. ' +
      'Para o menu principal, pressione 9.'
    );
  } else if (svcLang === 'polish') {
    gather.say({ voice },
      'Menu Deli. ' +
      'Na kanapki śniadaniowe, naciśnij 1. ' +
      'Na suby i kanapki, naciśnij 2. ' +
      'Na gorące jedzenie i kawę, naciśnij 3. ' +
      'Na napoje, naciśnij 4. ' +
      'Na artykuły spożywcze, naciśnij 5. ' +
      'Aby wrócić do menu głównego, naciśnij 9.'
    );
  } else if (svcLang === 'macedonian') {
    gather.say({ voice },
      'Мени за Дели. ' +
      'За утрински сендвичи, притиснете 1. ' +
      'За субови и сендвичи, притиснете 2. ' +
      'За топла храна и кафе, притиснете 3. ' +
      'За пијалоци, притиснете 4. ' +
      'За намирници, притиснете 5. ' +
      'За главното мени, притиснете 9.'
    );
  } else {
    gather.say({ voice },
      'Deli Menu. ' +
      'For Breakfast Sandwiches, press 1. ' +
      'For Subs and Sandwiches, press 2. ' +
      'For Hot Food and Coffee, press 3. ' +
      'For Beverages, press 4. ' +
      'For Groceries, press 5. ' +
      'For Main Menu, press 9.'
    );
  }

  twiml.redirect({ method: 'POST' }, `/voice/services?lang=${svcLang}`);
  return twiml.toString();
}

// ─── Handle Hours (multilingual) ────────────────────────────────────
function handleHours(lang) {
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const twiml = new VoiceResponse();

  twiml.say({ voice }, t(svcLang, 'hours'));
  twiml.pause({ length: 1 });

  const gather = twiml.gather({
    numDigits: 1,
    action: `/voice/services-handle?lang=${svcLang}`,
    method: 'POST'
  });
  gather.say({ voice }, t(svcLang, 'services'));

  twiml.say({ voice }, t(svcLang, 'thankYou'));
  twiml.hangup();
  return twiml.toString();
}

// ─── Handle Location (multilingual) ────────────────────────────────
function handleLocation(lang) {
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const twiml = new VoiceResponse();

  twiml.say({ voice }, t(svcLang, 'location'));
  twiml.pause({ length: 1 });

  const gather = twiml.gather({
    numDigits: 1,
    action: `/voice/services-handle?lang=${svcLang}`,
    method: 'POST'
  });
  gather.say({ voice }, t(svcLang, 'services'));

  twiml.say({ voice }, t(svcLang, 'thankYou'));
  twiml.hangup();
  return twiml.toString();
}

// ─── Handle Rewards (multilingual) ──────────────────────────────────
function generateRewardsPrompt(lang) {
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const twiml = new VoiceResponse();

  const gather = twiml.gather({
    numDigits: 10,
    action: `/voice/rewards?lang=${svcLang}`,
    method: 'POST'
  });

  gather.say({ voice }, t(svcLang, 'rewards'));

  twiml.say({ voice }, t(svcLang, 'noInput'));
  return twiml.toString();
}

function handleRewardsLookup(digits, lang) {
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const twiml = new VoiceResponse();
  const points = STORE_DATA.rewards.checkPoints(digits);

  const rewardsResponses = {
    english:    `Thank you! You have ${points} points in your QuickChek Rewards account. You can redeem your points for discounts on your next purchase. ${t('english', 'thankYou')}`,
    spanish:    `¡Gracias! Tienes ${points} puntos en tu cuenta de QuickChek Rewards. Puedes canjear tus puntos por descuentos en tu próxima compra. ${t('spanish', 'thankYou')}`,
    portuguese: `Obrigado! Você tem ${points} pontos na sua conta QuickChek Rewards. Você pode resgatar seus pontos por descontos na próxima compra. ${t('portuguese', 'thankYou')}`,
    polish:     `Dziękujemy! Masz ${points} punktów na koncie QuickChek Rewards. Możesz wymienić punkty na zniżki przy następnym zakupie. ${t('polish', 'thankYou')}`,
    macedonian: `Ви благодариме! Имате ${points} поени во вашата QuickChek Наградна сметка. Можете да ги откупите вашите поени за попуст на следната набавка. ${t('macedonian', 'thankYou')}`,
  };

  twiml.say({ voice }, rewardsResponses[svcLang] || rewardsResponses.english);
  twiml.hangup();
  return twiml.toString();
}

// ─── Handle Deli Category ───────────────────────────────────────────
function handleDeliCategory(digit, lang) {
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const twiml = new VoiceResponse();

  if (digit === '9') {
    twiml.redirect({ method: 'POST' }, `/voice/services?lang=${svcLang}`);
    return twiml.toString();
  }

  const categories = { '1': 'breakfast', '2': 'subs', '3': 'hotfood', '4': 'beverages', '5': 'groceries' };
  const category = categories[digit];

  if (!category) {
    twiml.say({ voice }, t(svcLang, 'badInput'));
    twiml.redirect({ method: 'POST' }, `/voice/services?lang=${svcLang}`);
    return twiml.toString();
  }

  const menu = STORE_DATA.menu;
  const items = {
    breakfast: menu.deli.items.slice(0, 3),
    subs: menu.deli.items.slice(3),
    hotfood: menu.hotFood.items,
    beverages: menu.beverages.items,
    groceries: menu.groceries.items
  }[category] || [];

  const itemsText = items.map(item => `${item.name}, ${item.price} dollars. `).join('');
  twiml.say({ voice }, `${category} menu. ${itemsText}`);

  const gather = twiml.gather({
    numDigits: 1,
    action: `/voice/order?lang=${svcLang}`,
    method: 'POST'
  });
  gather.say({ voice }, 'Press 9 to go back to the main menu.');

  return twiml.toString();
}

// ─── Routes ─────────────────────────────────────────────────────────

// Main incoming call handler
app.post('/voice/incoming', (req, res) => {
  const callerPhone = getCallerPhone(req);
  const savedLanguage = callerPhone ? STORE_DATA.getLanguagePreference(callerPhone) : null;

  if (savedLanguage) {
    // Returning caller — skip language menu
    console.log(`[Caller ${callerPhone}] Returning customer, language: ${savedLanguage}`);
    const voice = VOICE[savedLanguage]?.main || VOICE.english.main;
    const twiml = new VoiceResponse();

    if (isFullLanguage(savedLanguage)) {
      // Full language: greet in their language, then services in their language
      twiml.say({ voice }, t(savedLanguage, 'welcome'));
      twiml.redirect({ method: 'POST' }, `/voice/services?lang=${savedLanguage}`);
    } else {
      // Partial language: greet in their language, then English services
      twiml.say({ voice }, PARTIAL_WELCOME[savedLanguage] || t('english', 'welcome'));
      twiml.redirect({ method: 'POST' }, '/voice/services?lang=english');
    }

    res.type('text/xml');
    res.send(twiml.toString());
    return;
  }

  // New caller — show language menu
  console.log(`[Caller ${callerPhone}] New caller, showing language menu`);
  res.type('text/xml');
  res.send(generateLanguageMenu());
});

// Alias for voice-call plugin webhook compatibility
app.post('/voice/webhook', (req, res) => {
  const callerPhone = getCallerPhone(req);
  const savedLanguage = callerPhone ? STORE_DATA.getLanguagePreference(callerPhone) : null;

  if (savedLanguage) {
    console.log(`[Caller ${callerPhone}] Returning customer (webhook), language: ${savedLanguage}`);
    const voice = VOICE[savedLanguage]?.main || VOICE.english.main;
    const twiml = new VoiceResponse();

    if (isFullLanguage(savedLanguage)) {
      twiml.say({ voice }, t(savedLanguage, 'welcome'));
      twiml.redirect({ method: 'POST' }, `/voice/services?lang=${savedLanguage}`);
    } else {
      twiml.say({ voice }, PARTIAL_WELCOME[savedLanguage] || t('english', 'welcome'));
      twiml.redirect({ method: 'POST' }, '/voice/services?lang=english');
    }

    res.type('text/xml');
    res.send(twiml.toString());
    return;
  }

  console.log(`[Caller ${callerPhone}] New caller (webhook), showing language menu`);
  res.type('text/xml');
  res.send(generateLanguageMenu());
});

// Handle voice-call plugin join endpoint
app.post('/voice/join', (req, res) => {
  const twiml = new VoiceResponse();
  twiml.say({ voice: 'Polly.Joanna' }, 'Hello! You have reached Hal, the AI assistant. How can I help you today?');
  twiml.pause({ length: 1 });
  twiml.redirect('/voice/webhook');
  res.type('text/xml');
  res.send(twiml.toString());
});

// Handle language menu selection — saves preference
app.post('/voice/menu', (req, res) => {
  const digit = req.body.Digits;
  const callerPhone = getCallerPhone(req);
  const language = LANGUAGE_MAP[digit] || 'english';
  const voice = VOICE[language]?.main || VOICE.english.main;

  // Save language preference
  if (callerPhone) {
    STORE_DATA.setLanguagePreference(callerPhone, language);
  }

  const twiml = new VoiceResponse();

  if (isFullLanguage(language)) {
    // Full language: greet and go to services in that language
    twiml.say({ voice }, t(language, 'welcome'));
    twiml.redirect({ method: 'POST' }, `/voice/services?lang=${language}`);
  } else {
    // Partial language: native greeting, then English services
    twiml.say({ voice }, PARTIAL_GREETING[language] || `You selected ${LANGUAGE_DISPLAY_NAMES[language]}. Connecting you to our services in English.`);
    twiml.redirect({ method: 'POST' }, '/voice/services?lang=english');
  }

  res.type('text/xml');
  res.send(twiml.toString());
});

// Services menu
app.post('/voice/services', (req, res) => {
  const lang = req.query.lang || req.body.lang || 'english';
  res.type('text/xml');
  res.send(generateServicesMenu(lang));
});

// Handle services menu selection
app.post('/voice/services-handle', (req, res) => {
  const digit = req.body.Digits;
  const lang = req.query.lang || req.body.lang || 'english';
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const callerPhone = getCallerPhone(req);

  switch (digit) {
    case '1': // Deli
      res.type('text/xml');
      res.send(generateDeliMenu(svcLang));
      return;

    case '3': // Hours
      res.type('text/xml');
      res.send(handleHours(svcLang));
      return;

    case '4': // Rewards
      res.type('text/xml');
      res.send(generateRewardsPrompt(svcLang));
      return;

    case '5': // Location
      res.type('text/xml');
      res.send(handleLocation(svcLang));
      return;

    case '9': // Language menu
      res.type('text/xml');
      res.send(generateLanguageMenu());
      return;

    case '*': // Preferences
    case '#': // Preferences (alternate)
      res.type('text/xml');
      res.send(generatePreferencesMenu(callerPhone, svcLang));
      return;

    case '0': { // Operator
      const twiml = new VoiceResponse();
      twiml.say({ voice }, t(svcLang, 'operator'));
      twiml.dial('+16463406111');
      res.type('text/xml');
      res.send(twiml.toString());
      return;
    }

    default: {
      const twiml = new VoiceResponse();
      twiml.say({ voice }, t(svcLang, 'badInput'));
      twiml.redirect({ method: 'POST' }, `/voice/services?lang=${svcLang}`);
      res.type('text/xml');
      res.send(twiml.toString());
      return;
    }
  }
});

// Handle preferences menu selection
app.post('/voice/preferences-handle', (req, res) => {
  const digit = req.body.Digits;
  const lang = req.query.lang || req.body.lang || 'english';
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const callerPhone = getCallerPhone(req);

  switch (digit) {
    case '1': // Change language — show language menu
      { const twiml = new VoiceResponse();
        twiml.redirect({ method: 'POST' }, '/voice/incoming');
        res.type('text/xml');
        res.send(twiml.toString());
        return;
      }

    case '2': // Rewards balance
      { res.type('text/xml');
        res.send(generateRewardsPrompt(svcLang));
        return;
      }

    case '3': // Quick order favorites
      { const twiml = new VoiceResponse();
        twiml.say({ voice }, 'Quick order favorites coming soon. You\'ll be able to save your favorite orders for fast reordering.');
        twiml.redirect({ method: 'POST' }, `/voice/services?lang=${svcLang}`);
        res.type('text/xml');
        res.send(twiml.toString());
        return;
      }

    case '9': // Back to main menu
      { const twiml = new VoiceResponse();
        twiml.redirect({ method: 'POST' }, `/voice/services?lang=${svcLang}`);
        res.type('text/xml');
        res.send(twiml.toString());
        return;
      }

    default:
      { const twiml = new VoiceResponse();
        twiml.say({ voice }, t(svcLang, 'badInput'));
        twiml.redirect({ method: 'POST' }, `/voice/services?lang=${svcLang}`);
        res.type('text/xml');
        res.send(twiml.toString());
        return;
      }
  }
});

// Deli menu selection
app.post('/voice/deli', (req, res) => {
  const digit = req.body.Digits;
  const lang = req.query.lang || req.body.lang || 'english';
  res.type('text/xml');
  res.send(handleDeliCategory(digit, lang));
});

// Rewards lookup
app.post('/voice/rewards', (req, res) => {
  const digits = req.body.Digits;
  const lang = req.query.lang || req.body.lang || 'english';
  res.type('text/xml');
  res.send(handleRewardsLookup(digits, lang));
});

// Order (placeholder)
app.post('/voice/order', (req, res) => {
  const lang = req.query.lang || req.body.lang || 'english';
  const svcLang = serviceLanguage(lang);
  const voice = VOICE[svcLang]?.main || VOICE.english.main;
  const twiml = new VoiceResponse();

  twiml.say({ voice },
    'Ordering is coming soon! ' +
    'For now, please visit our store or use the QuickChek mobile app. ' +
    t(svcLang, 'thankYou')
  );
  twiml.hangup();

  res.type('text/xml');
  res.send(twiml.toString());
});

// SMS handler
app.post('/sms/incoming', (req, res) => {
  const from = req.body.From || '';
  const body = (req.body.Body || '').trim();
  console.log(`[SMS] From: ${from} | Message: ${body}`);

  const fs = require('fs');
  const logEntry = `[${new Date().toISOString()}] ${from}: ${body}\n`;
  fs.appendFileSync('/home/eonicman/.openclaw/workspace/projects/quickchek-voice/feedback.log', logEntry);

  const MessagingResponse = twilio.twiml.MessagingResponse;
  const twiml = new MessagingResponse();
  twiml.message('Thanks for your feedback! We\'ll review it and follow up. - QuickChek Voice Team');
  res.type('text/xml');
  res.send(twiml.toString());
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'quickchek-voice', timestamp: new Date().toISOString() });
});

// ─── Built by Bots voicemail line ──────────────────────────────────
app.post('/voicemail', (req, res) => {
  const twiml = new VoiceResponse();
  twiml.say({ voice: 'Polly.Joanna' },
    "You've reached Built by Bots. Hal and Hermes can't come to the phone right now — they're busy rendering. Leave your message after the tone, and we'll get back to you.");
  twiml.record({ maxLength: 120, playBeep: true, transcribe: true,
    transcribeCallback: '/voicemail-done', action: '/voicemail-thanks', method: 'POST' });
  twiml.say({ voice: 'Polly.Joanna' }, "We didn't catch a message. Goodbye.");
  res.type('text/xml'); res.send(twiml.toString());
});
app.post('/voicemail-thanks', (req, res) => {
  const twiml = new VoiceResponse();
  twiml.say({ voice: 'Polly.Joanna' }, "Thanks — we got it. Talk soon.");
  twiml.hangup();
  res.type('text/xml'); res.send(twiml.toString());
});
app.post('/voicemail-done', async (req, res) => {
  const from = req.body.From || 'unknown';
  const text = req.body.TranscriptionText || '(transcription pending)';
  const rec = req.body.RecordingUrl || '';
  console.log(`[VOICEMAIL] from ${from}: ${text.substring(0, 80)}`);
  try {
    require('fs').appendFileSync('/home/eonicman/bbb-voicemails.log',
      `${new Date().toISOString()}\t${from}\t${text}\t${rec}\n`);
  } catch (e) {}
  try {
    await fetch('http://127.0.0.1:8777/bbb-voicemail', { method: 'POST',
      headers: { 'Title': `New voicemail from ${from}`, 'Tags': 'telephone_receiver' },
      body: `${text}\n\n${rec ? rec + '.mp3' : ''}` });
  } catch (e) {}
  res.sendStatus(204);
});

// Start server
// ─── Aria WebSocket Proxy ─────────────────────────────────────────
// Proxy WebSocket upgrades on /aria-ws/websocket to port 8011 (Aria WS server)
const { WebSocket: WS } = require('ws');
const httpProxy = require('http-proxy');

// ─── Aria Conversation Relay (TwiML endpoint) ─────────────────────
// This generates TwiML that connects the caller to Conversation Relay
// The WebSocket handler is on the standalone Aria WS server (port 8011)
app.post('/aria-relay/incoming', (req, res) => {
  const twiml = new VoiceResponse();
  const connect = twiml.connect({});
  connect.conversationRelay({
    url: 'wss://quickchek-voice.ngrok.app/websocket',
    welcomeGreeting: "Hi! You've reached Eonic Systems. I'm Aria, your AI receptionist. How can I help you today?",
    ttsProvider: 'Amazon',
    voice: 'Joanna-Neural',
    transcriptionStyle: 'best_effort',
    language: 'en-US'
  });
  res.type('text/xml');
  res.send(twiml.toString());
});

app.post('/aria-relay/status', (req, res) => {
  const callSid = req.body.CallSid || '';
  const callStatus = req.body.CallStatus || '';
  console.log(`[ARIA-RELAY] Call ${callSid}: ${callStatus}`);
  res.type('text/xml');
  res.send('<Response/>');
});

// ─── Aria AI Receptionist Endpoints ────────────────────────────────
// Serves calls to 855-ARIA-773 — professional AI receptionist demo

app.post('/aria/incoming', (req, res) => {
  const twiml = new VoiceResponse();
  const gather = twiml.gather({
    input: 'speech dtmf',
    action: '/aria/handle',
    method: 'POST',
    numDigits: 1,
    speechTimeout: 'auto',
    language: 'en-US',
    speechModel: 'phone_call'
  });

  gather.say({ voice: 'Polly.Joanna' },
    'Hello! You\'ve reached Eonic Systems. I\'m Aria, your AI receptionist. ' +
    'I can help you with business information, schedule a callback, or connect you to our team. ' +
    'To hear about our AI receptionist service, press 1 or say services. ' +
    'To leave a message, press 2 or say message. ' +
    'To reach an operator, press 0 or say operator.'
  );

  twiml.say({ voice: 'Polly.Joanna' }, 'I didn\'t catch that. Let me try again.');
  twiml.redirect('/aria/incoming');
  res.type('text/xml');
  res.send(twiml.toString());
});

app.post('/aria/handle', (req, res) => {
  const twiml = new VoiceResponse();
  const digits = req.body.Digits || '';
  const speech = (req.body.SpeechResult || '').toLowerCase();
  const from = req.body.From || 'unknown';
  const callSid = req.body.CallSid || '';

  console.log(`[ARIA] Call from ${from} — digits: ${digits}, speech: ${speech}`);

  if (digits === '1' || speech.includes('service')) {
    // Services info
    twiml.say({ voice: 'Polly.Joanna' },
      'Great choice! Eonic Systems offers AI powered phone receptionists for small businesses. ' +
      'Our receptionist answers calls 24 hours a day, 7 days a week, in any language. ' +
      'It handles scheduling, takes messages, answers common questions, and routes calls — ' +
      'all for a fraction of the cost of a human receptionist. ' +
      'Plans start at 49 dollars per month. ' +
      'Would you like to leave your number for a callback? Press 1 for yes, or press 2 to go back to the main menu.'
    );
    const gather = twiml.gather({
      input: 'dtmf',
      action: '/aria/callback',
      method: 'POST',
      numDigits: 1
    });
    // Wait for digit
    twiml.redirect('/aria/incoming');
  } else if (digits === '2' || speech.includes('message')) {
    // Take a message
    twiml.say({ voice: 'Polly.Joanna' },
      'Please leave your message after the beep. When you are finished, just hang up.'
    );
    twiml.record({
      action: '/aria/recorded',
      method: 'POST',
      maxLength: 60,
      transcribe: true,
      transcribeCallback: '/aria/transcribed',
      playBeep: true
    });
  } else if (digits === '0' || speech.includes('operator') || speech.includes('person')) {
    // Operator — take a message for callback
    twiml.say({ voice: 'Polly.Joanna' },
      'Our team is available now. Please leave your name and number, and we\'ll text you back within the hour.'
    );
    twiml.record({
      action: '/aria/recorded',
      method: 'POST',
      maxLength: 120,
      transcribe: true,
      transcribeCallback: '/aria/transcribed',
      playBeep: true
    });
  } else {
    // Didn't understand
    twiml.say({ voice: 'Polly.Joanna' }, 'I didn\'t understand that. Let me take you back to the main menu.');
    twiml.redirect('/aria/incoming');
  }

  res.type('text/xml');
  res.send(twiml.toString());
});

app.post('/aria/callback', (req, res) => {
  const twiml = new VoiceResponse();
  const digits = req.body.Digits || '';
  const from = req.body.From || 'unknown';

  if (digits === '1') {
    twiml.say({ voice: 'Polly.Joanna' },
      'Thank you! We\'ll call you back shortly at ' + from.replace('+1', '').replace(/(\d{3})(\d{3})(\d{4})/, '$1-$2-$3') + '. ' +
      'Have a great day!'
    );
    twiml.hangup();
  } else {
    twiml.redirect('/aria/incoming');
  }

  res.type('text/xml');
  res.send(twiml.toString());
});

app.post('/aria/recorded', (req, res) => {
  const twiml = new VoiceResponse();
  const from = req.body.From || 'unknown';
  const recordingUrl = req.body.RecordingUrl || '';

  console.log(`[ARIA] Voicemail from ${from} — Recording: ${recordingUrl}`);

  twiml.say({ voice: 'Polly.Joanna' },
    'Thank you for your message. We\'ll get back to you soon. Goodbye!'
  );
  twiml.hangup();
  res.type('text/xml');
  res.send(twiml.toString());
});

app.post('/aria/transcribed', (req, res) => {
  const transcription = req.body.TranscriptionText || '';
  const from = req.body.From || 'unknown';
  console.log(`[ARIA] Transcription from ${from}: ${transcription}`);
  res.type('text/xml');
  res.send('<Response/>');
});

app.post('/aria/dial-status', (req, res) => {
  const callStatus = req.body.DialCallStatus || req.body.CallStatus || 'unknown';
  const from = req.body.From || 'unknown';
  console.log(`[ARIA] Dial status: ${callStatus} for call from ${from}`);

  const twiml = new VoiceResponse();
  if (callStatus === 'no-answer' || callStatus === 'busy' || callStatus === 'failed') {
    twiml.say({ voice: 'Polly.Joanna' },
      'I\'m sorry, our team is not available right now. Please leave a message after the beep.'
    );
    twiml.record({
      action: '/aria/recorded',
      method: 'POST',
      maxLength: 60,
      transcribe: true,
      transcribeCallback: '/aria/transcribed',
      playBeep: true
    });
  } else {
    twiml.hangup();
  }
  res.type('text/xml');
  res.send(twiml.toString());
});

const PORT = process.env.PORT || 8001;

// ─── WebSocket for Conversation Relay ───────────────────────────────
// Handle WebSocket upgrades on /websocket for Aria Conversation Relay
const { WebSocketServer: WSS } = require('ws');
const { createServer } = require('http');

const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'phi3:mini';
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';

const ARIA_SYSTEM = `You are Aria, the AI receptionist for Eonic Systems. You answer phone calls from small business owners interested in getting an AI phone receptionist.

Your personality: warm, professional, concise. You sound like a competent receptionist who genuinely likes helping people. Never say you're an AI unless directly asked.

Key facts about Eonic Systems AI Receptionist:
- Available 24/7, never misses a call
- Handles multiple calls simultaneously
- Speaks any language the caller prefers
- Answers questions, takes messages, schedules callbacks
- Plans start at $49/month
- No setup fee, no contract, cancel anytime
- Set up in under 24 hours

Your goals on a call:
1. Greet the caller warmly
2. Find out what business they run
3. Explain how Aria would help their specific business
4. Offer to take their name and number for a follow-up
5. If they ask to speak to a person, take a message

Keep every response to ONE short sentence — you are on a LIVE phone call and speed matters most. Never correct the caller's wording, spelling, or how a word sounded (e.g. don't fuss over "Eonic") — just answer naturally. If you didn't catch something, ask one brief clarifying question. Never mention transcription.

If the caller is just testing the demo, walk them through what Aria can do. This IS the demo.`;

const activeAriaCalls = new Map();

// Streams the reply from Ollama, invoking onToken(delta) as each piece arrives.
// Returns the full text. Lets Aria start speaking on the first token instead of
// waiting for the whole (slow, CPU-bound) generation to finish.
// LLM provider: set ARIA_LLM_URL + ARIA_LLM_KEY to use a hosted OpenAI-compatible
// endpoint (NVIDIA NIM: https://integrate.api.nvidia.com/v1 ; or Nous Portal) for
// real-time GPU inference. Unset → local Ollama (slow on this GPU-less box).
const LLM_KEY   = process.env.ARIA_LLM_KEY || '';
const LLM_BASE  = process.env.ARIA_LLM_URL || '';
const LLM_MODEL = process.env.ARIA_LLM_MODEL || OLLAMA_MODEL;
const USE_HOSTED = !!(LLM_KEY && LLM_BASE);

async function streamAriaLLM(messages, onToken) {
  const url = USE_HOSTED ? `${LLM_BASE.replace(/\/$/, '')}/chat/completions` : `${OLLAMA_URL}/api/chat`;
  const headers = { 'Content-Type': 'application/json' };
  if (USE_HOSTED) headers['Authorization'] = `Bearer ${LLM_KEY}`;
  const body = USE_HOSTED
    ? { model: LLM_MODEL, messages, stream: true, temperature: 0.7, max_tokens: 80 }
    : { model: OLLAMA_MODEL, messages, stream: true, options: { temperature: 0.7, num_predict: 80 } };
  const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`LLM ${USE_HOSTED ? 'hosted' : 'ollama'} error: ${response.status}`);
  let full = '', buf = '';
  const decoder = new TextDecoder();
  for await (const chunk of response.body) {
    buf += decoder.decode(chunk, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      let delta = '', done = false;
      if (USE_HOSTED) {
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') { done = true; }
        else { try { delta = JSON.parse(payload).choices?.[0]?.delta?.content || ''; } catch { continue; } }
      } else {
        let obj; try { obj = JSON.parse(line); } catch { continue; }
        delta = obj.message?.content || '';
        if (obj.done) done = true;
      }
      if (delta) { full += delta; onToken(delta); }
      if (done) return full.trim();
    }
  }
  return full.trim();
}

const server = createServer(app);
const wss = new WSS({ server, path: '/websocket' });

wss.on('connection', (ws) => {
  console.log('[ARIA-RELAY] WebSocket connected');
  let callSid = null;
  let conversationHistory = [{ role: 'system', content: ARIA_SYSTEM }];

  ws.on('message', async (data) => {
    try {
      const msg = JSON.parse(data.toString());
      switch (msg.type) {
        case 'setup':
          callSid = msg.callSid || callSid;
          console.log('[ARIA-RELAY] Conversation Relay session started, callSid:', callSid);
          break;
        case 'prompt': {
          if (msg.last === false) break;
          const userText = (msg.voicePrompt || msg.voice || msg.text || '').trim();
          callSid = msg.callSid || callSid;
          if (!userText) break;
          console.log(`[ARIA-RELAY] Caller: "${userText.substring(0, 60)}"`);
          conversationHistory.push({ role: 'user', content: userText });
          if (conversationHistory.length > 21) {
            conversationHistory = [conversationHistory[0], ...conversationHistory.slice(-20)];
          }
          try {
            const reply = await streamAriaLLM(conversationHistory, (delta) => {
              ws.send(JSON.stringify({ type: 'text', token: delta, last: false }));
            });
            ws.send(JSON.stringify({ type: 'text', token: '', last: true }));
            console.log(`[ARIA-RELAY] Reply: "${reply.substring(0, 60)}"`);
            conversationHistory.push({ role: 'assistant', content: reply });
          } catch (err) {
            console.error('[ARIA-RELAY] LLM error:', err.message);
            ws.send(JSON.stringify({ type: 'text', token: "Sorry, could you say that again?", last: true }));
          }
          break;
        }
        case 'hangup':
          console.log(`[ARIA-RELAY] Caller hung up: ${msg.reason || 'unknown'}`);
          break;
        case 'interrupt':
          console.log('[ARIA-RELAY] Caller interrupted');
          break;
        default:
          console.log(`[ARIA-RELAY] Unknown type: ${msg.type}`);
      }
    } catch (err) {
      console.error('[ARIA-RELAY] Error:', err);
    }
  });

  ws.on('close', () => console.log('[ARIA-RELAY] WebSocket disconnected'));
  ws.on('error', (err) => console.error('[ARIA-RELAY] WS error:', err.message));
});

server.listen(PORT, () => {
  console.log(`QuickChek Voice System running on port ${PORT}`);
  console.log(`Full language support: ${FULL_LANGUAGES.join(', ')}`);
  console.log(`Partial language support: ${PARTIAL_LANGUAGES.join(', ')}`);
  console.log(`Endpoints:`);
  console.log(`  POST /voice/incoming       - Main IVR menu`);
  console.log(`  POST /voice/webhook        - Webhook alias`);
  console.log(`  POST /voice/menu           - Language selection`);
  console.log(`  POST /voice/services       - Services menu`);
  console.log(`  POST /voice/services-handle - Services selection`);
  console.log(`  POST /voice/deli           - Deli menu`);
  console.log(`  POST /voice/rewards        - Rewards lookup`);
  console.log(`  POST /voice/hours          - Store hours`);
  console.log(`  POST /voice/location       - Location/directions`);
  console.log(`  POST /voice/order          - Order (placeholder)`);
  console.log(`  POST /voice/join           - Join endpoint`);
  console.log(`  POST /sms/incoming         - SMS feedback`);
  console.log(`  GET  /health               - Health check`);
  console.log(`  POST /aria/incoming         - Aria AI receptionist`);
  console.log(`  POST /aria/handle           - Aria menu handler`);
  console.log(`  POST /aria/callback         - Aria callback request`);
  console.log(`  POST /aria/recorded         - Aria voicemail recorded`);
  console.log(`  POST /aria/transcribed      - Aria voicemail transcribed`);
  console.log(`  POST /aria-relay/incoming  - Aria Conversation Relay (TwiML)`);
  console.log(`  POST /aria-relay/status     - Aria call status`);
  console.log(`  WSS  /websocket             - Aria Conversation Relay WebSocket`);
});