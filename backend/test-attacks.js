// test-attacks.js - VERSION GROQ UNIQUEMENT
require('dotenv').config(); // ← CRITIQUE: Charge .env AVANT tout
const GroqSecurityDetector = require('./aiDetectorGroq'); // ← Nouveau détecteur

const detector = new GroqSecurityDetector();

async function testAllAttacks() {
  console.log('🧪 TEST DES 4 TYPES D\'ATTAQUES\n');
  console.log('================================\n');
  
  // Vérification API Key
  if (!process.env.GROQ_API_KEY) {
    console.log('❌ ERREUR: GROQ_API_KEY manquante dans .env');
    console.log('💡 Solution: Ajoute GROQ_API_KEY=gsk_... dans ton fichier .env\n');
  } else {
    console.log('✅ GROQ_API_KEY chargée:', process.env.GROQ_API_KEY.substring(0, 20) + '...\n');
  }

  // TEST 1: SQL INJECTION
  console.log('1️⃣ TEST SQL INJECTION');
  const sqlPayload = {
    userAgent: 'Mozilla/5.0',
    body: {
      username: "admin' OR '1'='1' --",
      query: "SELECT * FROM users WHERE id = '1' OR '1'='1'"
    },
    headers: {},
    timestamp: Date.now(),
    ip: '127.0.0.1'
  };
  
  let result = await detector.detectAttack(sqlPayload);
  console.log('Résultat:', result.isAttack ? '🚨 ATTAQUE' : '✅ SAFE', '→', result.attackType, `(conf: ${result.confidence})`);
  console.log('Méthode:', result.method);
  console.log('Raison:', result.reason);
  console.log('');

  // TEST 2: XSS
  console.log('2️⃣ TEST XSS');
  const xssPayload = {
    userAgent: 'Mozilla/5.0',
    body: {
      comment: "<script>alert('XSS')</script>",
      name: "<img src=x onerror='alert(1)'>"
    },
    headers: {},
    timestamp: Date.now(),
    ip: '127.0.0.1'
  };
  
  result = await detector.detectAttack(xssPayload);
  console.log('Résultat:', result.isAttack ? '🚨 ATTAQUE' : '✅ SAFE', '→', result.attackType, `(conf: ${result.confidence})`);
  console.log('Méthode:', result.method);
  console.log('Raison:', result.reason);
  console.log('');

  // TEST 3: CSRF
  console.log('3️⃣ TEST CSRF');
  const csrfPayload = {
    userAgent: 'Mozilla/5.0',
    body: {
      action: 'transfer',
      amount: 1000
      // Pas de token CSRF!
    },
    headers: {}, // Pas de x-csrf-token
    timestamp: Date.now(),
    ip: '127.0.0.1'
  };
  
  result = await detector.detectAttack(csrfPayload);
  console.log('Résultat:', result.isAttack ? '🚨 ATTAQUE' : '✅ SAFE', '→', result.attackType, `(conf: ${result.confidence})`);
  console.log('Méthode:', result.method);
  console.log('Raison:', result.reason);
  console.log('');

  // TEST 4: REPLAY
  console.log('4️⃣ TEST REPLAY ATTACK');
  const replayPayload = {
    userAgent: 'Mozilla/5.0',
    body: {
      signature: 'old_signature'
    },
    headers: {},
    timestamp: Date.now() - 3600000, // 1 heure dans le passé
    ip: '127.0.0.1'
  };
  
  result = await detector.detectAttack(replayPayload);
  console.log('Résultat:', result.isAttack ? '🚨 ATTAQUE' : '✅ SAFE', '→', result.attackType, `(conf: ${result.confidence})`);
  console.log('Méthode:', result.method);
  console.log('Raison:', result.reason);
  console.log('');

  // TEST 5: REQUÊTE NORMALE (doit être SAFE)
  console.log('5️⃣ TEST REQUÊTE NORMALE');
  const normalPayload = {
    userAgent: 'Mozilla/5.0',
    body: {
      username: 'john_doe',
      action: 'login'
    },
    headers: {
      'x-csrf-token': 'valid_token_abc123'
    },
    timestamp: Date.now(),
    ip: '127.0.0.1'
  };
  
  result = await detector.detectAttack(normalPayload);
  console.log('Résultat:', result.isAttack ? '🚨 ATTAQUE' : '✅ SAFE', '→', result.attackType, `(conf: ${result.confidence})`);
  console.log('Méthode:', result.method);
  console.log('Raison:', result.reason);
  console.log('');

  console.log('================================');
  console.log('✅ Tests terminés!');
}

testAllAttacks().catch(console.error);