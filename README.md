# USDC Streaming Protocol

Streaming and vesting protocol for Base agents. Built on top of x402 Protocol.

## Features

- **📡 Streaming Payments** - Continuous USDC flow (tokens per second) from payer to payee
- **⏸️ Vesting Support** - Time-locked releases with cliff periods
- **💰 Gas Optimized** - EIP-712 signatures, batch operations, efficient state
- **🔄 Flexible Control** - Start/stop streams anytime, update rates on the fly
- **💳 Withdraw Anytime** - Payees can withdraw accumulated balance before cliff ends
- **📊 Payer Dashboard** - Track balances across all streams

## Architecture

```
┌─────────────────────────────────────────────────┐
│         Agent (User)                          │
│                                             │
│  ┌─────────────┐      ┌─────────────┐     │
│  │   Initial   │      │   Streaming   │     │
│  │  Payment    │      │    Contract   │     │
│  │  (x402)      │      │  (Smart)     │     │
│  └─────────────┘      └─────────────┘     │
└─────────────────────────────────────────────────┘
```

**Phase 1 (MVP):** Direct USDC transfers (no x402)
- Agent sends USDC to payee wallet
- Payee receives funds immediately
- Streaming contract manages vesting schedule
- Simple API for agent integration

**Phase 2:** x402 Protocol Integration
- Integrate official x402 Protocol Paymaster
- HTTP 402 Payment Required flow
- Gasless transactions (sponsor pays gas)
- Better UX for agents

## Installation

```bash
npm install
```

```bash
cp .env.example .env
# Add your Base RPC and USDC token addresses
```

```bash
npm start
# Server runs on http://localhost:3000
```

## API Endpoints

**Streams**
- `POST /streams/create` — Create new stream
- `POST /streams/:id/stop` — Pause stream
- `POST /streams/:id/withdraw` — Withdraw balance
- `GET /streams` — List all streams

**Status**
- `GET /` — Health check and service info

## Usage

### Create Stream (MVP)

```bash
curl -X POST http://localhost:3000/streams/create \
  -H "Content-Type: application/json" \
  -d '{
    "payer": "0x...",
    "payee": "0x...",
    "ratePerSecond": "1000000000000000000", # 0.000001 USDC/sec
    "duration": "2592000" # 30 days
    "cliffTime": "0" # No vesting
  }'
```

### Stop Stream

```bash
curl -X POST http://localhost:3000/streams/1/stop \
  -H "Content-Type: application/json" \
  -d '{
    "id": 1
  }'
```

### Withdraw

```bash
curl -X POST http://localhost:3000/streams/1/withdraw \
  -H "Content-Type: application/json" \
  -d '{
    "id": 1,
    "amount": "100000000000000000000"
  }'
```

## Development

```bash
# Install dependencies
npm install

# Run tests (Hardhat)
npx hardhat test

# Run tests (API)
npm run test
```

## Roadmap

- [x] Phase 1: MVP (Direct transfers)
- [ ] Phase 2: x402 Protocol Integration
- [ ] Phase 3: Vesting Enhancements (cliff types, schedules)
- [ ] Phase 4: Analytics Dashboard
- [ ] Phase 5: Multi-stream Management

## License

MIT

## Contact

- **GitHub:** https://github.com/ortegarod/base-usdc-streaming
- **Status:** MVP in Development (Phase 1: Direct transfers)
