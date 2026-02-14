require('dotenv').config();

const express = require('express');

// Mock stream storage (for MVP)
const streams = [];

// Create stream
async function createStream(req, res) {
  const { payer, payee, ratePerSecond, duration, cliffTime = 0 } = req.body;

  if (!payer || !payee || !ratePerSecond || !duration) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: payer, payee, ratePerSecond, duration',
    });
  }

  const streamId = streams.length + 1;
  const amount = (BigInt(ratePerSecond) * BigInt(duration));

  const stream = {
    id: streamId,
    payer,
    payee,
    ratePerSecond,
    duration,
    cliffTime,
    balance: amount.toString(),
    startTime: Math.floor(Date.now() / 1000), // Unix timestamp
    lastUpdate: Math.floor(Date.now() / 1000),
    isActive: true,
    isVesting: cliffTime > 0,
    cliffTime: cliffTime > 0 ? Math.floor(Date.now() / 1000) + cliffTime : 0,
  };

  streams.push(stream);

  console.log(`✅ Stream ${streamId} created: ${payer} → ${payee} @ ${ratePerSecond} USDC/sec`);

  res.json({
    success: true,
    streamId,
    stream,
    message: 'Stream created (MVP: Mock data)',
  });
}

// Stop stream
async function stopStream(req, res) => {
  const { id, payer } = req.body;

  if (!id || !payer) {
    return res.status(400).json({
      success: false,
      error: "Missing stream ID or payer",
    });
  }

  const stream = streams.find(s => s.id === id);

  if (!stream) {
    return res.status(404).json({
      success: false,
      error: 'Stream not found',
    });
  }

  if (stream.payer !== payer) {
    return res.status(403).json({
      success: false,
      error: 'Not authorized to stop this stream',
    });
  }

  if (!stream.isActive) {
    return res.status(400).json({
      success: false,
      error: 'Stream not active',
    });
  }

  const now = Math.floor(Date.now() / 1000);
  const elapsed = now - stream.lastUpdate;
  const accumulated = BigInt(elapsed) * BigInt(stream.ratePerSecond);

  // Update balance
  stream.balance = (BigInt(stream.balance) + accumulated).toString();
  stream.lastUpdate = now;
  stream.isActive = false;

  console.log(`🛑 Stream ${id} stopped. Refunding ${accumulated} USDC`);

  res.json({
    success: true,
    streamId: id,
    balance: stream.balance,
    message: 'Stream stopped (MVP: Mock data)',
  });
}

// Withdraw from stream
async function withdraw(req, res) => {
  const { id, payer, amount } = req.body;

  if (!id || !payer || !amount) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: id, payer, amount',
    });
  }

  const stream = streams.find(s => s.id === id);

  if (!stream) {
    return res.status(404).json({
      success: false,
      error: 'Stream not found',
    });
  }

  if (stream.payer !== payer) {
    return res.status(403).json({
      success: false,
      error: 'Not authorized to withdraw from this stream',
    });
  }

  if (BigInt(amount) > BigInt(stream.balance)) {
    return res.status(400).json({
      success: false,
      error: 'Insufficient balance',
    });
  }

  // Vesting check
  const now = Math.floor(Date.now() / 1000);
  if (stream.isVesting && now < stream.cliffTime) {
    return res.status(400).json({
      success: false,
      error: 'Vesting cliff not reached',
    });
  }

  // Update balance
  stream.balance = (BigInt(stream.balance) - BigInt(amount)).toString();
  stream.lastUpdate = now;

  console.log(`💸 Withdraw ${amount} USDC from stream ${id}`);

  res.json({
    success: true,
    streamId: id,
    balance: stream.balance,
    message: 'Withdraw processed (MVP: Mock data)',
  });
}

// List all streams
async function listStreams(req, res) => {
  res.json({
    success: true,
    streams,
    message: 'List all streams (MVP: Mock data)',
  });
}

module.exports = {
  createStream,
  stopStream,
  withdraw,
  listStreams,
};
