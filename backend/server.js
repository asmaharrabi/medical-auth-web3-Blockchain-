// server.js - VERSION COMPLÈTE
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { ethers } = require('ethers');
const GroqSecurityDetector = require('./aiDetectorGroq');

const app = express();
app.use(cors());
app.use(express.json());

// ====================================
// CONFIGURATION RÉSEAU (local ou Sepolia)
// ====================================
const NETWORK = process.env.NETWORK || 'local';

const RPC_URL = NETWORK === 'local' 
  ? process.env.LOCAL_RPC_URL 
  : process.env.ALCHEMY_RPC_URL;

console.log(`\n🌐 Réseau: ${NETWORK === 'local' ? '🏠 Hardhat Local' : '🌍 Sepolia Testnet'}`);
console.log(`📍 RPC URL: ${RPC_URL}`);

const provider = new ethers.JsonRpcProvider(RPC_URL);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

console.log(`🔑 Wallet: ${wallet.address}`);

// Vérifier le solde au démarrage
provider.getBalance(wallet.address).then(balance => {
  console.log(`💰 Solde: ${ethers.formatEther(balance)} ETH\n`);
});

// ABI du contrat
const contractABI = [
  "function registerDID(string memory _did) public",
  "function logAccess(string memory _did, bool _isAttack, string memory _attackType, string memory _ipAddress) public",
  "function getDID(address _user) public view returns (string memory)",
  "function getAttackStats() public view returns (uint256, uint256, uint256, uint256)",
  "event DIDRegistered(address indexed user, string did, uint256 timestamp)",
  "event AccessLogged(address indexed user, bool isAttack, string attackType, uint256 timestamp)"
];

const contract = new ethers.Contract(
  process.env.CONTRACT_ADDRESS,
  contractABI,
  wallet
);

console.log(`📝 Contract: ${process.env.CONTRACT_ADDRESS}\n`);

// Détecteur IA Groq
const detector = new GroqSecurityDetector();

// Génération de DID
function generateDID(address) {
  const network = NETWORK === 'local' ? 'localhost' : 'sepolia';
  return `did:ethr:${network}:${address}`;
}

// ====================================
// ROUTES API
// ====================================

// Route: Vérifier signature MetaMask
app.post('/api/verify-signature', async (req, res) => {
  try {
    const { address, signature, message } = req.body;
    const recoveredAddress = ethers.verifyMessage(message, signature);
    
    if (recoveredAddress.toLowerCase() !== address.toLowerCase()) {
      return res.status(401).json({ error: 'Signature invalide' });
    }
    
    const did = generateDID(address);
    const tx = await contract.registerDID(did);
    await tx.wait();
    
    res.json({ success: true, did, address, txHash: tx.hash });
  } catch (error) {
    console.error('Erreur verification:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route: Authentification + détection IA
app.post('/api/authenticate', async (req, res) => {
  try {
    const { address, did } = req.body;
    const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

    const requestData = {
      userAgent: req.headers['user-agent'],
      body: req.body,
      headers: req.headers,
      timestamp: Date.now()
    };

    // Détection IA avec Groq
    const attackAnalysis = await detector.detectAttack(requestData);

    // Log blockchain
    const tx = await contract.logAccess(
      did || 'unknown',
      attackAnalysis.isAttack,
      attackAnalysis.attackType,
      ip
    );
    await tx.wait();

    // Si attaque détectée, bloquer
    if (attackAnalysis.isAttack) {
      return res.status(403).json({
        success: false,
        attackType: attackAnalysis.attackType,
        reason: attackAnalysis.reason,
        confidence: attackAnalysis.confidence,
        method: attackAnalysis.method,
        txHash: tx.hash
      });
    }

    // Authentification réussie
    res.json({
      success: true,
      did: did || generateDID(address),
      txHash: tx.hash,
      analysis: attackAnalysis
    });

  } catch (error) {
    console.error('Erreur auth:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route: Test d'attaque (pour démonstration frontend)
app.post('/api/test-attack', async (req, res) => {
  try {
    const { address, did, attackType } = req.body;
    const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

    console.log(`\n🧪 Test d'attaque: ${attackType}`);

    // Créer des payloads de test selon le type d'attaque
    let testPayload;
    
    switch (attackType) {
      case 'SQL_INJECTION':
        testPayload = {
          userAgent: req.headers['user-agent'],
          body: {
            username: "admin' OR '1'='1' --",
            query: "SELECT * FROM users WHERE id = '1' OR '1'='1'",
            address,
            did
          },
          headers: req.headers,
          timestamp: Date.now()
        };
        break;

      case 'XSS':
        testPayload = {
          userAgent: req.headers['user-agent'],
          body: {
            comment: "<script>alert('XSS Attack')</script>",
            name: "<img src=x onerror='alert(1)'>",
            address,
            did
          },
          headers: req.headers,
          timestamp: Date.now()
        };
        break;

      case 'CSRF':
        testPayload = {
          userAgent: req.headers['user-agent'],
          body: {
            action: 'transfer',
            amount: 1000,
            transfer: true,
            address,
            did
          },
          headers: {}, // Pas de CSRF token
          timestamp: Date.now()
        };
        break;

      case 'REPLAY':
        testPayload = {
          userAgent: req.headers['user-agent'],
          body: {
            signature: 'old_signature_reused',
            address,
            did
          },
          headers: req.headers,
          timestamp: Date.now() - 3600000 // 1 heure dans le passé
        };
        break;

      default:
        return res.status(400).json({ error: 'Type d\'attaque invalide' });
    }

    // Détection avec l'IA
    const attackAnalysis = await detector.detectAttack(testPayload);

    console.log(`📊 Résultat: ${attackAnalysis.isAttack ? '🚨 ATTAQUE' : '✅ SAFE'}`);
    console.log(`   Type: ${attackAnalysis.attackType}`);
    console.log(`   Confiance: ${attackAnalysis.confidence}`);

    // Logger sur la blockchain
    const tx = await contract.logAccess(
      did,
      attackAnalysis.isAttack,
      attackAnalysis.attackType,
      ip
    );
    await tx.wait();

    // Calculer la sévérité
    let severity = 'LOW';
    if (attackAnalysis.confidence >= 0.95) severity = 'CRITICAL';
    else if (attackAnalysis.confidence >= 0.8) severity = 'HIGH';
    else if (attackAnalysis.confidence >= 0.6) severity = 'MEDIUM';

    res.json({
      detected: attackAnalysis.isAttack,
      attackType: attackAnalysis.attackType,
      confidence: attackAnalysis.confidence,
      reason: attackAnalysis.reason,
      method: attackAnalysis.method,
      severity: severity,
      txHash: tx.hash
    });

  } catch (error) {
    console.error('Erreur test-attack:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route: Stats d'attaques
app.get('/api/attack-stats', async (req, res) => {
  try {
    const stats = await contract.getAttackStats();
    res.json({
      SQL_INJECTION: stats[0].toString(),
      XSS: stats[1].toString(),
      CSRF: stats[2].toString(),
      REPLAY: stats[3].toString()
    });
  } catch (error) {
    console.error('Erreur stats:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route: Santé
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'Backend is running!',
    network: NETWORK,
    detector: 'Groq AI (llama-3.3-70b-versatile)',
    version: '2.0',
    contract: process.env.CONTRACT_ADDRESS
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Backend démarré sur le port ${PORT}`);
  console.log(`🌐 Réseau: ${NETWORK}`);
  console.log(`📝 Contract: ${process.env.CONTRACT_ADDRESS}`);
  console.log(`🤖 Détecteur IA: Groq (llama-3.3-70b-versatile)`);
  console.log(`🔒 WAF 100% IA activé\n`);
});