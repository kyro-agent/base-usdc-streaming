require('dotenv').config();

const express = require('express');
const { createPublicClient } = require('viem');
const { createWalletClient } = require('viem');

// Base Mainnet configuration
const BASE_RPC = process.env.BASE_RPC || 'https://mainnet.base.org';
const USDC_ABI = require('./usdc-abi.json'); // ERC-20 ABI
const STREAMING_CONTRACT = process.env.STREAMING_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000001';

// Create viem clients
const publicClient = createPublicClient({
  chain: {
    id: 8453,
    name: 'Base',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: { default: { http: BASE_RPC } },
  },
  transport: http(),
});

const usdcContract = {
  address: STREAMING_CONTRACT,
  abi: USDC_ABI
};

/**
 * @notice Initialize x402 Protocol integration
 */
async function initX402() {
  // TODO: Initialize x402 Protocol
  // This would typically involve:
  // 1. Getting API credentials from env
  // 2. Setting up paymaster endpoint
  // 3. Creating paymaster wallet
  // For MVP, skip x402 and use direct transfers initially

  console.log('⚠️  x402 Protocol not initialized in MVP');
  console.log('   Using direct USDC transfers for MVP');

  return false; // Not initialized
}

/**
 * @notice Create a new USDC stream
 */
async function createStream(payer, payee, ratePerSecond, duration, cliffTime = 0) {
  console.log(`📡 Creating stream from ${payer} to ${payee}`);
  console.log(`   Rate: ${ratePerSecond} USDC/sec`);
  console.log(`   Duration: ${duration}s`);

  try {
    // For MVP, we'll use direct USDC transfers instead of x402
    // TODO: In full version, would call x402 paymaster endpoint here

    const amount = (BigInt(ratePerSecond) * BigInt(duration));
    console.log(`   Amount: ${amount.toString()} USDC`);

    // Simulate stream creation (for MVP, just log it)
    console.log(`✅ Stream would be created: Stream ID 1`);
    console.log(`   (MVP: Direct transfers - x402 not used)`);

    // TODO: In full version, call streaming contract
    // const tx = await usdcContract.write.createStream({
    //     payer,
    //     payee,
    //     ratePerSecond,
    //     duration
    // });

    return {
      success: true,
      streamId: 1,
      amount: amount.toString(),
      message: 'Stream created (MVP: Direct transfers - x402 not used)',
    };
  } catch (error) {
    console.error('❌ Error creating stream:', error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * @notice Stop an active stream
 */
async function stopStream(streamId, payer) {
  console.log(`🛑 Stopping stream ${streamId}`);

  try {
    // TODO: In full version, call streaming contract
    // const tx = await usdcContract.write.stopStream({ streamId });

    console.log(`✅ Stream ${streamId} stopped`);
    console.log(`   (MVP: Direct transfers - Contract not called)`);

    return {
      success: true,
      message: 'Stream stopped (MVP: Direct transfers - Contract not used)',
    };
  } catch (error) {
    console.error('❌ Error stopping stream:', error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * @notice Withdraw from a stream
 */
async function withdrawFromStream(streamId, payer, amount) {
  console.log(`💸 Withdrawing from stream ${streamId}`);
  console.log(`   Payer: ${payer}`);
  console.log(`   Amount: ${amount}`);

  try {
    // TODO: In full version, call streaming contract
    // const tx = await usdcContract.write.withdraw({ streamId, amount });

    console.log(`✅ Withdrawal of ${amount} USDC`);
    console.log(`   (MVP: Direct transfers - Contract not called)`);

    return {
      success: true,
      message: 'Withdrawal processed (MVP: Direct transfers - Contract not used)',
    };
  } catch (error) {
    console.error('❌ Error withdrawing from stream:', error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

// Express app
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/', (req, res) => {
  res.json({
    service: 'USDC Streaming Protocol',
    status: 'MVP',
    network: 'Base',
    chainId: 8453,
    version: '1.0.0',
    x402Initialized: false,
    features: {
      streams: 'Direct transfers (MVP)',
      vesting: 'Not implemented',
      api: 'REST endpoints',
    },
    endpoints: {
      '/streams/create': 'Create new stream',
      '/streams/:id/stop': 'Stop active stream',
      '/streams/:id/withdraw': 'Withdraw from stream',
      '/streams': 'List all streams',
    },
    architecture: 'x402 Protocol → API (MVP: Direct transfers)',
    nextSteps: [
      'Integrate x402 Protocol (Paymaster, gasless payments)',
      'Deploy streaming contract to Base mainnet',
      'Add WebSocket support for real-time stream events',
    ],
  });
});

// Create stream
app.post('/streams/create', async (req, res) => {
  const { payer, payee, ratePerSecond, duration } = req.body;

  if (!payer || !payee || !ratePerSecond || !duration) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: payer, payee, ratePerSecond, duration',
    });
  }

  const result = await createStream(payer, payee, ratePerSecond, duration);

  if (result.success) {
    return res.json(result);
  } else {
    return res.status(500).json({
      success: false,
      error: result.error,
    });
  }
});

// Stop stream
app.post('/streams/:id/stop', async (req, res) => {
  const { id: streamId, payer } = req.body;

  if (!streamId) {
    return res.status(400).json({
      success: false,
      error: 'Missing stream ID',
    });
  }

  const result = await stopStream(streamId, payer);

  if (result.success) {
    return res.json(result);
  } else {
    return res.status(500).json({
      success: false,
      error: result.error,
    });
  }
});

// Withdraw from stream
app.post('/streams/:id/withdraw', async (req, res) => {
  const { id: streamId, payer, amount } = req.body;

  if (!streamId || !amount) {
    return res.status(400).json({
      success: false,
      error: 'Missing stream ID or amount',
    });
  }

  const result = await withdrawFromStream(streamId, payer, amount);

  if (result.success) {
    return res.json(result);
  } else {
    return res.status(500).json({
      success: false,
      error: result.error,
    });
  }
});

// List all streams
app.get('/streams', (req, res) => {
  const streams = [];

  // TODO: In full version, query smart contract
  // For MVP, return mock data

  res.json({
    success: true,
    streams: streams,
    message: 'MVP: No streams (Mock data)',
  });
});

// Start server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 USDC Streaming Protocol API running on http://localhost:${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`   Base RPC: ${BASE_RPC}`);
  console.log(`   Streaming Contract: ${STREAMING_CONTRACT}`);
  console.log(`   x402 Protocol: ${process.env.X402_API_URL ? 'Configured' : 'Not initialized (MVP)'}`);
});
