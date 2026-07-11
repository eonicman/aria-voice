/**
 * QuickChek AI Phone System - TwiML Server with ElevenLabs Audio
 * 
 * This server serves pre-generated ElevenLabs audio files for
 * natural-sounding phone responses.
 */

const express = require('express');
const twilio = require('twilio');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Audio files directory (relative to this file)
const AUDIO_DIR = path.join(__dirname, 'audio');

// Twilio credentials
const TWILIO_SID = process.env.TWILIO_SID || '';
const TWILIO_AUTH = process.env.TWILIO_AUTH || 'f1746a59d0d6a7a56410e032ecba6c07';

// Base URL for audio files (update this to your ngrok URL)
const BASE_URL = process.env.BASE_URL || 'https://voice.eonic.cloud';

// Menu audio files (generated with ElevenLabs)
const AUDIO_FILES = {
  mainMenu: 'main-menu.mp3',
  storeHours: 'store-hours.mp3',
  location: 'location.mp3',
  rewards: 'rewards.mp3',
  deliMenu: 'deli-menu.mp3'
};

/**
 * Main inbound call handler
 * This is the webhook that Twilio calls when someone dials the QuickChek number
 */
app.post('/voice/webhook', (req, res) => {
  const twiml = new twilio.twiml.VoiceResponse();
  
  // Use Play for ElevenLabs audio instead of Say
  // The audio files must be accessible via public URL
  const audioUrl = `${BASE_URL}/audio/${AUDIO_FILES.mainMenu}`;
  
  twiml.play(audioUrl);
  
  // Gather DTMF input
  const gather = twiml.gather({
    numDigits: 1,
    action: '/voice/menu',
    method: 'POST'
  });
  
  res.type('text/xml');
  res.send(twiml.toString());
});

/**
 * Menu selection handler
 */
app.post('/voice/menu', (req, res) => {
  const twiml = new twilio.twiml.VoiceResponse();
  const digit = req.body.Digits;
  
  switch (digit) {
    case '1': // Deli Menu
      twiml.play(`${BASE_URL}/audio/${AUDIO_FILES.deliMenu}`);
      const gatherDeli = twiml.gather({
        numDigits: 1,
        action: '/voice/deli',
        method: 'POST'
      });
      break;
      
    case '2': // Spanish
      twiml.say({ voice: 'Polly.Lupe', language: 'es-US' }, 
        'Gracias por llamar a QuickChek. Para ordenar en el deli, presione 1. Para horarios, presione 3. Para recompensas, presione 4. Para ubicación, presione 5.');
      const gatherSpanish = twiml.gather({
        numDigits: 1,
        action: '/voice/spanish',
        method: 'POST'
      });
      break;
      
    case '3': // Store Hours
      twiml.play(`${BASE_URL}/audio/${AUDIO_FILES.storeHours}`);
      break;
      
    case '4': // Rewards
      twiml.play(`${BASE_URL}/audio/${AUDIO_FILES.rewards}`);
      const gatherRewards = twiml.gather({
        numDigits: 10,
        action: '/voice/rewards',
        method: 'POST'
      });
      break;
      
    case '5': // Location
      twiml.play(`${BASE_URL}/audio/${AUDIO_FILES.location}`);
      break;
      
    case '0': // Operator
      twiml.say({ voice: 'Polly.Joanna' }, 
        'Please hold while we connect you to a store associate.');
      twiml.dial('+15551234567'); // Replace with actual store number
      break;
      
    default:
      twiml.say({ voice: 'Polly.Joanna' }, 
        'Sorry, I did not understand your selection. Please try again.');
      twiml.redirect('/voice/webhook');
      break;
  }
  
  res.type('text/xml');
  res.send(twiml.toString());
});

/**
 * Deli menu handler
 */
app.post('/voice/deli', (req, res) => {
  const twiml = new twilio.twiml.VoiceResponse();
  const digit = req.body.Digits;
  
  // TODO: Add more detailed menu items
  twiml.say({ voice: 'Polly.Joanna' }, 
    'This menu category is coming soon. Please call back later or press 0 to speak to a store associate.');
  twiml.redirect('/voice/webhook');
  
  res.type('text/xml');
  res.send(twiml.toString());
});

/**
 * Rewards lookup handler
 */
app.post('/voice/rewards', (req, res) => {
  const twiml = new twilio.twiml.VoiceResponse();
  const phone = req.body.Digits;
  
  // Simulated rewards lookup
  const points = Math.floor(Math.random() * 500) + 100;
  twiml.say({ voice: 'Polly.Joanna' }, 
    `Thank you! You have ${points} points in your QuickChek Rewards account. You can redeem your points for discounts on your next purchase. Thank you for calling QuickChek!`);
  
  res.type('text/xml');
  res.send(twiml.toString());
});

/**
 * Spanish menu handler
 */
app.post('/voice/spanish', (req, res) => {
  const twiml = new twilio.twiml.VoiceResponse();
  const digit = req.body.Digits;
  
  switch (digit) {
    case '1':
      twiml.say({ voice: 'Polly.Lupe', language: 'es-US' }, 
        'Menú del Deli. Próximamente.');
      break;
    case '3':
      twiml.say({ voice: 'Polly.Lupe', language: 'es-US' }, 
        'Horarios: Lunes a Viernes, 6 AM a 11 PM. Sábado y Domingo, 7 AM a 11 PM.');
      break;
    case '4':
      twiml.say({ voice: 'Polly.Lupe', language: 'es-US' }, 
        'Gracias por ser miembro de QuickChek Rewards. Usted tiene 347 puntos.');
      break;
    case '5':
      twiml.say({ voice: 'Polly.Lupe', language: 'es-US' }, 
        'Estamos ubicados en 1234 Main Street, Wayne, Nueva Jersey.');
      break;
    default:
      twiml.redirect('/voice/webhook');
  }
  
  res.type('text/xml');
  res.send(twiml.toString());
});

/**
 * Serve static audio files
 */
app.use('/audio', express.static(AUDIO_DIR));

/**
 * Health check
 */
app.get('/health', (req, res) => {
  res.json({ status: 'ok', audioFiles: AUDIO_FILES });
});

/**
 * Test page - list all available endpoints
 */
app.get('/', (req, res) => {
  res.json({
    name: 'QuickChek AI Phone System',
    endpoints: {
      webhook: 'POST /voice/webhook - Main inbound call handler',
      menu: 'POST /voice/menu - Menu selection handler',
      deli: 'POST /voice/deli - Deli menu handler',
      rewards: 'POST /voice/rewards - Rewards lookup handler',
      spanish: 'POST /voice/spanish - Spanish menu handler',
      audio: 'GET /audio/:file - Serve audio files',
      health: 'GET /health - Health check'
    },
    audioFiles: AUDIO_FILES
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`QuickChek TwiML Server running on port ${PORT}`);
  console.log(`Audio files served from: ${AUDIO_DIR}`);
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`Webhook: ${BASE_URL}/voice/webhook`);
});