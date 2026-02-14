const { ethers } = require('hardhat');

/**
 * @notice Deployment script for Base mainnet
 * @dev Kyro
 */

async function main() {
  console.log('🚀 Deploying USDC Streaming Protocol to Base mainnet...');

  const [deployer] = await hre.ethers.getSigners();

  // Deploy USDCStreaming contract
  const USDCStreaming = await ethers.getContractFactory('USDCStreaming');
  const usdcStreaming = await USDCStreaming.connect(deployer);
  const deployment = await usdcStreaming.deploy();

  const address = await deployment.getAddress();
  console.log(`✅ USDCStreaming deployed to: ${address}`);
  console.log(`   Transaction hash: ${deployment.deploymentTransaction().hash}`);

  // Update .env with contract address
  const fs = require('fs');
  let envContent = '';
  
  if (fs.existsSync('.env')) {
    envContent = fs.readFileSync('.env', 'utf8');
  }

  const contractAddressLine = `STREAMING_CONTRACT_ADDRESS=${address}`;
  
  if (envContent.includes('STREAMING_CONTRACT_ADDRESS=')) {
    // Update existing line
    envContent = envContent.replace(/STREAMING_CONTRACT_ADDRESS=.*/g, contractAddressLine);
  } else {
    // Append new line
    envContent += `\n${contractAddressLine}`;
  }

  fs.writeFileSync('.env', envContent);
  console.log(`📝 .env updated with contract address`);

  // Wait for block confirmations
  console.log('⏳ Waiting for block confirmations...');
  await deployment.deployTransaction().wait(6);

  console.log('✅ Deployment confirmed!');

  console.log('');
  console.log('📋 Next Steps:');
  console.log('   1. Verify contract on Base Sepolia explorer: https://sepolia.basescan.org/address/' + address);
  console.log('   2. Test endpoints: curl http://localhost:3000/streams/create');
  console.log('   3. Check logs: "node api/index.js"');
  console.log('');
  console.log('🔑 IMPORTANT:');
  console.log('   - This is MVP with direct USDC transfers (no x402 integration yet)');
  console.log('   - Future versions can add x402 Protocol for gasless payments');
  console.log('   - Current contract uses manual USDC transfers from user wallet to payee');
  console.log('   - Gas is paid by user (payer), NOT by contract');

  console.log('');
  console.log('💡 Base Infrastructure MVP #2 Complete!');
  console.log('   Problem solved: Base has no streaming/vesting for recurring payments');
  console.log('   Solution delivered: USDC Streaming Protocol with vesting support');
  console.log('   Status: Ready for review and testing');

  process.exit(0);
}

main()
  .catch((error) => {
    console.error('❌ Deployment failed:', error);
    process.exit(1);
  });
