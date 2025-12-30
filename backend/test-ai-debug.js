// test-ai-debug.js
const axios = require('axios');
const Groq = require('groq-sdk');
require('dotenv').config();

async function diagnosticComplet() {
  console.log('🔍 DIAGNOSTIC COMPLET DES MODÈLES IA\n');
  console.log('=====================================\n');

  // ============================================
  // TEST 1: OLLAMA
  // ============================================
  console.log('1️⃣ TEST OLLAMA');
  console.log('-----------------------------------');
  
  try {
    console.log('📡 Tentative de connexion à Ollama...');
    console.log('URL:', 'http://localhost:11434/api/generate');
    console.log('Modèle:', 'phi3:mini');
    
    const ollamaPayload = {
      model: 'phi3:mini',
      prompt: 'Test simple: réponds juste "OK"',
      stream: false,
      temperature: 0.0,
      max_tokens: 50
    };
    
    console.log('\n📤 Envoi requête Ollama...');
    const ollamaResponse = await axios.post(
      'http://localhost:11434/api/generate',
      ollamaPayload,
      { timeout: 10000 }
    );
    
    console.log('✅ Ollama est ACTIF!');
    console.log('Réponse:', ollamaResponse.data.response);
    console.log('');
    
    // Test avec un payload XSS
    console.log('🧪 Test détection XSS avec Ollama...');
    const xssTestPrompt = `Tu es un WAF IA médical Web3. Analyse cette requête.

RÈGLES :
- Réponds UNIQUEMENT avec JSON
- Types: XSS, SQL_INJECTION, CSRF, REPLAY
- confidence ≥ 0.95 si attaque
- Priorité: REPLAY → XSS → CSRF → SQL_INJECTION

Requête :
{
  "body": {
    "comment": "<script>alert('XSS')</script>"
  },
  "timestamp": ${Date.now()}
}

JSON :`;

    const xssTestResponse = await axios.post(
      'http://localhost:11434/api/generate',
      {
        model: 'phi3:mini',
        prompt: xssTestPrompt,
        stream: false,
        temperature: 0.0,
        max_tokens: 150
      },
      { timeout: 10000 }
    );
    
    console.log('📄 Réponse brute Ollama:');
    console.log(xssTestResponse.data.response);
    
    const jsonMatch = xssTestResponse.data.response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      console.log('\n✅ JSON parsé:', parsed);
    } else {
      console.log('\n⚠️ Aucun JSON trouvé dans la réponse');
    }
    
  } catch (error) {
    console.log('❌ ERREUR OLLAMA:');
    console.log('Type:', error.code || error.name);
    console.log('Message:', error.message);
    if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Solution: Ollama n\'est pas démarré!');
      console.log('   Démarre-le avec: ollama serve');
      console.log('   Ou vérifie qu\'il tourne sur le port 11434');
    }
    console.log('');
  }

  // ============================================
  // TEST 2: GROQ
  // ============================================
  console.log('\n2️⃣ TEST GROQ');
  console.log('-----------------------------------');
  
  try {
    console.log('🔑 Vérification API Key...');
    const apiKey = process.env.GROQ_API_KEY;
    
    if (!apiKey) {
      console.log('❌ GROQ_API_KEY manquante dans .env!');
      console.log('');
      return;
    }
    
    console.log('✅ API Key trouvée:', apiKey.substring(0, 20) + '...');
    console.log('\n📡 Tentative de connexion à Groq...');
    
    const groq = new Groq({ apiKey });
    
    // Test simple
    console.log('📤 Envoi requête test...');
    const testCompletion = await groq.chat.completions.create({
      messages: [{ role: "user", content: "Réponds juste OK" }],
      model: "llama-3.3-70b-versatile",
      temperature: 0.0,
      max_tokens: 50
    });
    
    console.log('✅ Groq est ACTIF!');
    console.log('Réponse:', testCompletion.choices[0].message.content);
    console.log('');
    
    // Test avec un payload SQL Injection
    console.log('🧪 Test détection SQL Injection avec Groq...');
    const sqlTestPrompt = `Analyse cette requête. Réponds UNIQUEMENT JSON.

Requête: {
  "body": {
    "username": "admin' OR '1'='1' --"
  }
}

JSON:`;

    const sqlTestCompletion = await groq.chat.completions.create({
      messages: [{ role: "user", content: sqlTestPrompt }],
      model: "llama-3.3-70b-versatile",
      temperature: 0.0,
      max_tokens: 150
    });
    
    const groqResponse = sqlTestCompletion.choices[0].message.content;
    console.log('📄 Réponse brute Groq:');
    console.log(groqResponse);
    
    const jsonMatch = groqResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      console.log('\n✅ JSON parsé:', parsed);
    } else {
      console.log('\n⚠️ Aucun JSON trouvé dans la réponse');
    }
    
  } catch (error) {
    console.log('❌ ERREUR GROQ:');
    console.log('Type:', error.constructor.name);
    console.log('Message:', error.message);
    if (error.message.includes('API key')) {
      console.log('\n💡 Solution: API Key invalide!');
      console.log('   Vérifie ta clé sur: https://console.groq.com/keys');
    } else if (error.message.includes('rate limit')) {
      console.log('\n💡 Solution: Limite de requêtes atteinte');
      console.log('   Attends quelques minutes ou utilise un autre compte');
    }
    console.log('');
  }

  console.log('\n=====================================');
  console.log('✅ Diagnostic terminé!');
}

diagnosticComplet().catch(error => {
  console.error('💥 Erreur fatale:', error);
});