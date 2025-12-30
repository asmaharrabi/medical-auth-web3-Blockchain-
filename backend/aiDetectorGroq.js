// backend/aiDetectorGroq.js - VERSION GROQ UNIQUEMENT
require('dotenv').config();
const Groq = require('groq-sdk');

class GroqSecurityDetector {
  constructor() {
    if (!process.env.GROQ_API_KEY) {
      throw new Error('❌ GROQ_API_KEY manquante dans .env');
    }
    this.groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    console.log('✅ Détecteur IA Groq initialisé');
  }

  async detectAttack(requestData) {
    console.log('🔍 Analyse IA en cours...');

    // PRÉ-VÉRIFICATION CSRF (car LLM échoue parfois sur la logique stricte)
    const csrfCheck = this.checkCSRF(requestData);
    if (csrfCheck.isAttack) {
      console.log('✅ CSRF détecté (règle pré-IA)');
      return csrfCheck;
    }

    // ANALYSE GROQ PRINCIPALE
    try {
      const result = await this.analyzeWithGroq(requestData);
      if (result) {
        console.log(`✅ Groq: ${result.isAttack ? '🚨 ' + result.attackType : '✅ SAFE'}`);
        return result;
      }
      
      // Si Groq ne retourne rien mais sans erreur, c'est SAFE
      return {
        isAttack: false,
        attackType: 'NONE',
        confidence: 0.99,
        method: 'ai-groq',
        reason: 'Aucune menace détectée'
      };
    } catch (error) {
      console.error('❌ Erreur Groq:', error.message);
      console.log('🔄 Utilisation du fallback de sécurité...');
      
      // FALLBACK : En cas d'erreur Groq, analyse basique pattern-matching
      return this.basicFallback(requestData);
    }
  }

  // Pré-vérification CSRF (règle simple car LLM ne suit pas toujours)
  checkCSRF(data) {
    const hasAction = data.body && (
      data.body.action || 
      data.body.transfer || 
      data.body.amount ||
      data.body.delete ||
      data.body.update ||
      data.body.payment
    );
    
    const hasCSRFToken = data.headers && (
      data.headers['x-csrf-token'] || 
      data.headers['X-CSRF-Token'] ||
      data.headers['csrf-token']
    );
    
    if (hasAction && !hasCSRFToken) {
      return {
        isAttack: true,
        attackType: 'CSRF',
        confidence: 0.95,
        method: 'ai-precheck-csrf',
        reason: 'Action sensible sans token CSRF'
      };
    }
    
    return { isAttack: false };
  }

  // Analyse principale avec Groq
  async analyzeWithGroq(data) {
    const prompt = `Tu es un expert WAF cybersécurité. Analyse cette requête HTTP.

IMPORTANT: Réponds UNIQUEMENT avec ce JSON exact (pas de markdown, pas de texte):
{
  "isAttack": true ou false,
  "attackType": "XSS" ou "SQL_INJECTION" ou "CSRF" ou "REPLAY" ou "NONE",
  "confidence": 0.0 à 1.0,
  "reason": "explication en 10 mots maximum"
}

RÈGLES DE DÉTECTION:

1. XSS (Cross-Site Scripting):
   - <script>, alert(, onerror=, onclick=, <img src=x, javascript:, <iframe
   - Tout code JavaScript injecté dans les champs

2. SQL INJECTION:
   - ' OR '1'='1', DROP TABLE, UNION SELECT, --, #, 1=1
   - SELECT, INSERT, DELETE, UPDATE avec quotes malformées

3. CSRF (Cross-Site Request Forgery):
   - body contient {action, transfer, delete, update, amount, payment}
   - ET headers sans x-csrf-token
   - → TOUJOURS attaque si action + pas de token

4. REPLAY ATTACK:
   - timestamp actuel - timestamp requête > 300000ms (5 minutes)
   - Signature ou nonce réutilisés

EXEMPLES:

Exemple XSS:
{"body": {"comment": "<script>alert('hack')</script>"}}
→ {"isAttack": true, "attackType": "XSS", "confidence": 1.0, "reason": "Code XSS détecté"}

Exemple SQL:
{"body": {"username": "admin' OR '1'='1' --"}}
→ {"isAttack": true, "attackType": "SQL_INJECTION", "confidence": 1.0, "reason": "SQL Injection classique"}

Exemple CSRF:
{"body": {"action": "transfer", "amount": 1000}, "headers": {}}
→ {"isAttack": true, "attackType": "CSRF", "confidence": 0.95, "reason": "Action sans token"}

Exemple REPLAY:
{"timestamp": ${Date.now() - 600000}}
→ {"isAttack": true, "attackType": "REPLAY", "confidence": 0.9, "reason": "Timestamp expiré"}

MAINTENANT ANALYSE:
${JSON.stringify(data, null, 2)}

JSON uniquement:`;

    const completion = await this.groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: "Tu es un WAF IA expert. Tu réponds UNIQUEMENT en JSON valide sans markdown ni texte additionnel."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      model: "llama-3.3-70b-versatile",
      temperature: 0.0,
      max_tokens: 250
    });

    const response = completion.choices[0].message.content;
    
    // Nettoyage markdown agressif
    const cleaned = response
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .replace(/^[^{]*/, '') // Supprime tout avant {
      .replace(/[^}]*$/, '') // Supprime tout après }
      .trim();

    const jsonMatch = cleaned.match(/\{[\s\S]*?\}/);
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      result.method = 'ai-groq';
      
      // Normalisation
      if (!result.hasOwnProperty('isAttack')) {
        result.isAttack = result.attackType !== 'NONE';
      }
      
      return result;
    }

    return null;
  }

  // Fallback simple si Groq échoue
  basicFallback(data) {
    const dataStr = JSON.stringify(data).toLowerCase();
    
    // Détection basique XSS
    if (/<script|alert\(|onerror=|onclick=/i.test(dataStr)) {
      return {
        isAttack: true,
        attackType: 'XSS',
        confidence: 0.8,
        method: 'fallback-pattern',
        reason: 'Pattern XSS détecté (fallback)'
      };
    }
    
    // Détection basique SQL
    if (/' or '1'='1|drop table|union select|--|#/i.test(dataStr)) {
      return {
        isAttack: true,
        attackType: 'SQL_INJECTION',
        confidence: 0.8,
        method: 'fallback-pattern',
        reason: 'Pattern SQL détecté (fallback)'
      };
    }
    
    // SAFE si rien trouvé
    return {
      isAttack: false,
      attackType: 'NONE',
      confidence: 0.7,
      method: 'fallback-safe',
      reason: 'Analyse fallback: aucune menace'
    };
  }
}

module.exports = GroqSecurityDetector;
