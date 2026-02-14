require("@nomicfoundation/hardhat-toolbox");

/**
 * @notice Hardhat configuration for Base Sepolia
 * @dev Kyro
 */

module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      evmVersion: "paris",
    },
  },
  networks: {
    hardhat: {
      chainId: 84532,
    },
    base: {
      url: "https://sepolia.base.org",
      chainId: 84532,
      accounts: {
        mnemonic: process.env.BASE_SEPOLIA_MNEMONIC || "test test test test test test test test test junk test test test junk",
      },
      gasPrice: "auto",
    },
  },
  etherscan: {
    apiKey: "NOT_USED_FOR_SEPOLIA",
  },
  paths: {
    sources: "./contracts",
    tests: "./tests",
    cache: "./cache",
    artifacts: "./artifacts",
  },
  mocha: {
    timeout: 40000,
    useColors: true,
  },
  namedAccounts: {
    deployer: "deployer",
    payer: "payer",
    payee: "payee",
  },
  gasReporter: {
    enabled: true,
    currency: "USD",
    coinmarketcapApiKey: "NOT_USED",
    showTimeSpent: true,
  },
};
