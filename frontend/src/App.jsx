import React, { useState, useEffect } from 'react';

const BACKEND_URL = 'http://localhost:5000';

function App() {
  const [account, setAccount] = useState('');
  const [did, setDid] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [stats, setStats] = useState(null);

  // Vérifier si MetaMask est installé
  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', handleAccountsChanged);
    }
    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
      }
    };
  }, []);

  const handleAccountsChanged = (accounts) => {
    if (accounts.length === 0) {
      setAccount('');
      setIsConnected(false);
      setDid('');
      setMessage('');
      setStats(null);
    } else {
      setAccount(accounts[0]);
    }
  };

  // Connexion MetaMask
  const connectMetaMask = async () => {
    if (!window.ethereum) {
      setMessage('❌ MetaMask non installé! Installe-le depuis metamask.io');
      return;
    }

    try {
      setLoading(true);
      setMessage('🔄 Connexion à MetaMask...');

      // Demander la connexion
      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts'
      });

      const address = accounts[0];
      setAccount(address);

      // Message à signer
      const signMessage = `Authentification médicale sécurisée\nAdresse: ${address}\nTimestamp: ${Date.now()}`;

      // Demander la signature
      setMessage('✍️ Signe le message dans MetaMask...');
      const signature = await window.ethereum.request({
        method: 'personal_sign',
        params: [signMessage, address]
      });

      // Envoyer au backend pour vérification et génération DID
      setMessage('🔐 Vérification et génération DID...');
      const response = await fetch(`${BACKEND_URL}/api/verify-signature`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address,
          signature,
          message: signMessage
        })
      });

      const data = await response.json();

      if (data.success) {
        setDid(data.did);
        setIsConnected(true);
        setMessage(`✅ Connecté! DID: ${data.did.substring(0, 30)}...`);
        
        // Authentifier
        await authenticate(address, data.did);
      } else {
        setMessage('❌ Erreur: ' + data.error);
      }

    } catch (error) {
      console.error('Erreur:', error);
      setMessage('❌ Erreur: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Authentification avec détection d'attaque
  const authenticate = async (address, userDid) => {
    try {
      setMessage('🔍 Analyse de sécurité en cours...');

      const response = await fetch(`${BACKEND_URL}/api/authenticate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address,
          did: userDid
        })
      });

      const data = await response.json();

      if (data.success) {
        setMessage(`✅ Authentification réussie! Confiance: ${(data.analysis.confidence * 100).toFixed(0)}%`);
        loadStats();
      } else {
        setMessage(`⚠️ Attaque détectée: ${data.attackType} - ${data.reason}`);
        loadStats();
      }

    } catch (error) {
      console.error('Erreur auth:', error);
      setMessage('❌ Erreur authentification: ' + error.message);
    }
  };

  // Charger les statistiques
  const loadStats = async () => {
    try {
      console.log('📊 Chargement des stats...');
      const response = await fetch(`${BACKEND_URL}/api/attack-stats`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('✅ Stats reçues:', data);
      
      setStats(data);
    } catch (error) {
      console.error('❌ Erreur stats:', error);
      setStats({
        SQL_INJECTION: '0',
        XSS: '0',
        CSRF: '0',
        REPLAY: '0'
      });
    }
  };

  // Déconnexion
  const disconnect = () => {
    setAccount('');
    setDid('');
    setIsConnected(false);
    setMessage('');
    setStats(null);
  };

  // Test d'attaque (pour démonstration)
  const testAttack = async (attackType) => {
    try {
      setMessage(`🧪 Test d'attaque ${attackType} en cours...`);
      setLoading(true);
      
      const response = await fetch(`${BACKEND_URL}/api/test-attack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: account,
          did: did,
          attackType: attackType
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      
      if (data.detected) {
        setMessage(
          `🚨 ${attackType} DÉTECTÉ!\n` +
          `🎯 Confiance: ${(data.confidence * 100).toFixed(1)}%\n` +
          `⚠️ Sévérité: ${data.severity}\n` +
          `🔍 Méthode: ${data.method}\n` +
          `📝 Raison: ${data.reason}\n` +
          `🔗 TX: ${data.txHash.substring(0, 10)}...`
        );
      } else {
        setMessage(
          `✅ ${attackType} NON DÉTECTÉ\n` +
          `(Confiance SAFE: ${(data.confidence * 100).toFixed(1)}%)`
        );
      }
      
      setTimeout(() => loadStats(), 1000);
      
    } catch (error) {
      console.error('Erreur test:', error);
      setMessage(`❌ Erreur test: ${error.message}\n\n💡 Vérifie que le backend est démarré (node server.js)`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      color: 'white',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      <h1 style={{
        fontSize: '2.5rem',
        marginBottom: '10px',
        textShadow: '2px 2px 4px rgba(0,0,0,0.3)'
      }}>
        🏥 Authentification Médicale Web3
      </h1>
      <p style={{
        fontSize: '1.2rem',
        opacity: 0.9,
        marginBottom: '30px'
      }}>
        Sécurisé par Blockchain & IA
      </p>

      {!isConnected ? (
        <div style={{ margin: '40px 0' }}>
          <button 
            onClick={connectMetaMask}
            disabled={loading}
            style={{
              background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
              color: 'white',
              border: 'none',
              padding: '15px 40px',
              fontSize: '1.2rem',
              borderRadius: '50px',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontWeight: 'bold',
              boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
              opacity: loading ? 0.6 : 1,
              transition: 'all 0.3s ease'
            }}
          >
            {loading ? '⏳ Chargement...' : '🦊 Se connecter avec MetaMask'}
          </button>
        </div>
      ) : (
        <div style={{
          width: '100%',
          maxWidth: '800px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px'
        }}>
          {/* Carte profil */}
          <div style={{
            background: 'rgba(255,255,255,0.15)',
            backdropFilter: 'blur(10px)',
            borderRadius: '20px',
            padding: '25px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
            border: '1px solid rgba(255,255,255,0.2)'
          }}>
            <h3 style={{ marginBottom: '15px', fontSize: '1.5rem' }}>👤 Profil Connecté</h3>
            <p style={{ margin: '10px 0', wordBreak: 'break-all', lineHeight: 1.6 }}>
              <strong>Adresse:</strong> {account.substring(0, 6)}...{account.substring(38)}
            </p>
            <p style={{ margin: '10px 0', wordBreak: 'break-all', lineHeight: 1.6 }}>
              <strong>DID:</strong> {did.substring(0, 35)}...
            </p>
            <button 
              onClick={disconnect}
              style={{
                marginTop: '15px',
                background: 'rgba(255,100,100,0.8)',
                color: 'white',
                border: 'none',
                padding: '10px 25px',
                borderRadius: '25px',
                cursor: 'pointer',
                fontWeight: 'bold',
                transition: 'all 0.3s ease'
              }}
            >
              Déconnexion
            </button>
          </div>

          {/* Tests de sécurité */}
          <div style={{
            background: 'rgba(255,255,255,0.15)',
            backdropFilter: 'blur(10px)',
            borderRadius: '20px',
            padding: '25px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
            border: '1px solid rgba(255,255,255,0.2)'
          }}>
            <h3 style={{ marginBottom: '15px', fontSize: '1.5rem' }}>🧪 Tests de Sécurité</h3>
            <p style={{ marginBottom: '15px', opacity: 0.9 }}>
              Teste les 4 types de protections IA :
            </p>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '10px'
            }}>
              <button 
                onClick={() => testAttack('SQL_INJECTION')}
                disabled={loading}
                style={{
                  padding: '12px 20px',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontWeight: 'bold',
                  color: 'white',
                  background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                  opacity: loading ? 0.6 : 1,
                  transition: 'all 0.3s ease'
                }}
              >
                SQL Injection
              </button>
              <button 
                onClick={() => testAttack('XSS')}
                disabled={loading}
                style={{
                  padding: '12px 20px',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontWeight: 'bold',
                  color: 'white',
                  background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                  opacity: loading ? 0.6 : 1,
                  transition: 'all 0.3s ease'
                }}
              >
                XSS Attack
              </button>
              <button 
                onClick={() => testAttack('CSRF')}
                disabled={loading}
                style={{
                  padding: '12px 20px',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontWeight: 'bold',
                  color: 'white',
                  background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
                  opacity: loading ? 0.6 : 1,
                  transition: 'all 0.3s ease'
                }}
              >
                CSRF Attack
              </button>
              <button 
                onClick={() => testAttack('REPLAY')}
                disabled={loading}
                style={{
                  padding: '12px 20px',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontWeight: 'bold',
                  color: 'white',
                  background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
                  opacity: loading ? 0.6 : 1,
                  transition: 'all 0.3s ease'
                }}
              >
                Replay Attack
              </button>
            </div>
          </div>

          {/* Statistiques */}
          {stats && (
            <div style={{
              background: 'rgba(255,255,255,0.15)',
              backdropFilter: 'blur(10px)',
              borderRadius: '20px',
              padding: '25px',
              boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
              border: '1px solid rgba(255,255,255,0.2)'
            }}>
              <h3 style={{ marginBottom: '15px', fontSize: '1.5rem' }}>
                📊 Statistiques d'Attaques (Blockchain)
              </h3>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '15px'
              }}>
                <div style={{
                  background: 'rgba(255,255,255,0.1)',
                  padding: '15px',
                  borderRadius: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '5px'
                }}>
                  <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>SQL Injection:</span>
                  <span style={{ fontSize: '2rem', fontWeight: 'bold' }}>{stats.SQL_INJECTION}</span>
                </div>
                <div style={{
                  background: 'rgba(255,255,255,0.1)',
                  padding: '15px',
                  borderRadius: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '5px'
                }}>
                  <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>XSS:</span>
                  <span style={{ fontSize: '2rem', fontWeight: 'bold' }}>{stats.XSS}</span>
                </div>
                <div style={{
                  background: 'rgba(255,255,255,0.1)',
                  padding: '15px',
                  borderRadius: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '5px'
                }}>
                  <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>CSRF:</span>
                  <span style={{ fontSize: '2rem', fontWeight: 'bold' }}>{stats.CSRF}</span>
                </div>
                <div style={{
                  background: 'rgba(255,255,255,0.1)',
                  padding: '15px',
                  borderRadius: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '5px'
                }}>
                  <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>Replay:</span>
                  <span style={{ fontSize: '2rem', fontWeight: 'bold' }}>{stats.REPLAY}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Messages */}
      {message && (
        <div style={{
          marginTop: '20px',
          padding: '15px 25px',
          background: 'rgba(255,255,255,0.2)',
          borderRadius: '10px',
          maxWidth: '600px',
          textAlign: 'center',
          whiteSpace: 'pre-line'
        }}>
          {message}
        </div>
      )}

      {/* Tech stack */}
      <div style={{
        marginTop: '30px',
        opacity: 0.7,
        fontSize: '0.9rem'
      }}>
        <p>🔗 Ethereum (Hardhat/Sepolia) | 🤖 Groq LLM | 🦊 MetaMask | 🆔 DID</p>
      </div>
    </div>
  );
}

export default App;