// scripts/deploy.js
const hre = require("hardhat");

async function main() {
  console.log("\n🚀 DÉPLOIEMENT DU CONTRAT MedicalAuth\n");
  console.log("=" .repeat(50));

  // Récupérer le compte déployeur
  const [deployer] = await hre.ethers.getSigners();
  console.log("\n👤 Déployeur:", deployer.address);
  
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("💰 Solde:", hre.ethers.formatEther(balance), "ETH");

  // Déployer le contrat
  console.log("\n📦 Compilation et déploiement en cours...");
  const MedicalAuth = await hre.ethers.getContractFactory("MedicalAuth");
  const contract = await MedicalAuth.deploy();
  
  await contract.waitForDeployment();
  const address = await contract.getAddress();

  console.log("\n✅ Contrat déployé avec succès !");
  console.log("=" .repeat(50));
  console.log("\n📍 Adresse du contrat:", address);
  
  // Afficher les infos réseau
  const network = await hre.ethers.provider.getNetwork();
  console.log("🌐 Réseau:", network.name);
  console.log("🔗 Chain ID:", network.chainId.toString());

  // Instructions pour le .env
  console.log("\n📝 Mets à jour ton fichier .env avec:");
  console.log("-".repeat(50));
  console.log(`CONTRACT_ADDRESS=${address}`);
  
  if (network.name === 'localhost' || network.chainId === 31337n) {
    console.log("LOCAL_RPC_URL=http://127.0.0.1:8545");
    console.log("NETWORK=local");
  } else if (network.chainId === 11155111n) {
    console.log("NETWORK=sepolia");
  }
  
  console.log("-".repeat(50));

  // Tester le contrat
  console.log("\n🧪 Test rapide du contrat...");
  
  // Test 1: Enregistrer un DID
  const testDID = `did:ethr:${network.name}:${deployer.address}`;
  const tx1 = await contract.registerDID(testDID);
  await tx1.wait();
  console.log("✅ DID enregistré:", testDID);

  // Test 2: Récupérer le DID
  const retrievedDID = await contract.getDID(deployer.address);
  console.log("✅ DID récupéré:", retrievedDID);

  // Test 3: Logger un accès (attaque XSS)
  const tx2 = await contract.logAccess(
    testDID,
    true, // isAttack
    "XSS",
    "127.0.0.1"
  );
  await tx2.wait();
  console.log("✅ Accès loggé (attaque XSS simulée)");

  // Test 4: Récupérer les stats
  const stats = await contract.getAttackStats();
  console.log("\n📊 Stats d'attaques:");
  console.log(`   - SQL Injection: ${stats[0].toString()}`);
  console.log(`   - XSS: ${stats[1].toString()}`);
  console.log(`   - CSRF: ${stats[2].toString()}`);
  console.log(`   - Replay: ${stats[3].toString()}`);

  // Instructions finales
  console.log("\n🎉 Déploiement terminé avec succès !");
  console.log("=" .repeat(50));
  
  if (network.name === 'localhost' || network.chainId === 31337n) {
    console.log("\n💡 Prochaines étapes:");
    console.log("   1. Mets à jour CONTRACT_ADDRESS dans .env");
    console.log("   2. Lance: NETWORK=local node server.js");
    console.log("   3. Teste: NETWORK=local node test-attacks.js");
  } else if (network.chainId === 11155111n) {
    console.log("\n💡 Prochaines étapes:");
    console.log("   1. Mets à jour CONTRACT_ADDRESS dans .env");
    console.log("   2. Vérifie sur Etherscan:");
    console.log(`      https://sepolia.etherscan.io/address/${address}`);
    console.log("   3. Lance: NETWORK=sepolia node server.js");
  }
  
  console.log("\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ ERREUR lors du déploiement:");
    console.error(error);
    process.exit(1);
  });