// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title USDCStreaming
 * @notice Streaming and vesting protocol for Base
 * @dev Kyro
 */

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title USDCStreaming
 * @dev Kyro
 * @custom:security-contact security@ortegarod.com
 */
contract USDCStreaming {
    IERC20 public immutable usdc;
    address public immutable owner;

    /// @notice Emitted when a new stream is created
    event StreamCreated(
        uint256 indexed streamId,
        address indexed payer,
        address indexed payee,
        uint256 ratePerSecond,
        uint256 duration
    );

    /// @notice Emitted when a stream is stopped
    event StreamStopped(
        uint256 indexed streamId,
        address stoppedBy,
        uint256 balance
    );

    /// @notice Emitted when a stream balance is withdrawn
    event StreamWithdrawn(
        uint256 indexed streamId,
        address indexed payee,
        uint256 amount,
        uint256 timestamp
    );

    /// @notice Emitted when a stream rate is updated
    event RateUpdated(
        uint256 indexed streamId,
        uint256 oldRate,
        uint256 newRate,
        address updatedBy
    );

    struct Stream {
        address payer;
        address payee;
        uint256 ratePerSecond; // USDC has 6 decimals, so rate is wei/second
        uint256 balance;
        uint256 startTime;
        uint256 lastUpdate;
        bool isActive;
        bool isVesting; // If true, balance can't be withdrawn before cliff
        uint256 cliffTime; // Unix timestamp for vesting
    }

    mapping(uint256 => Stream) public streams;
    mapping(address => uint256) public payerBalance; // Track total balance per payer
    uint256 public totalStreams;
    uint256 public nextStreamId;

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyPayer(uint256 streamId) {
        require(msg.sender == streams[streamId].payer, "Not payer");
        _;
    }

    /**
     * @notice Create a new stream
     * @param payee Recipient of stream
     * @param ratePerSecond Streaming rate in USDC wei/second
     * @param duration Duration in seconds (0 = perpetual)
     * @param cliffTime Vesting cliff time (0 = no vesting)
     * @dev Vesting: If cliffTime > 0, payee can't withdraw before cliff. Balance can still accumulate.
     */
    function createStream(
        address payee,
        uint256 ratePerSecond,
        uint256 duration,
        uint256 cliffTime
    ) external returns (uint256 streamId) {
        require(payee != address(0), "Invalid payee");
        require(ratePerSecond > 0, "Rate must be positive");
        require(usdc.balanceOf(msg.sender) > 0, "Insufficient USDC balance");

        // Calculate max duration if perpetual (0) or fixed
        uint256 maxDuration = (duration == 0) ? type(uint256).max : duration;

        // Transfer initial deposit (1 minute worth as buffer)
        uint256 initialDeposit = ratePerSecond * 60; // 1 minute buffer
        usdc.transferFrom(msg.sender, address(this), initialDeposit);

        nextStreamId++;
        streamId = nextStreamId;

        // Update payer balance
        payerBalance[msg.sender] += initialDeposit;

        streams[streamId] = Stream({
            payer: msg.sender,
            payee: payee,
            ratePerSecond: ratePerSecond,
            balance: initialDeposit,
            startTime: block.timestamp,
            lastUpdate: block.timestamp,
            isActive: true,
            isVesting: cliffTime > 0,
            cliffTime: cliffTime
        });

        // Approve stream contract to spend USDC
        usdc.approve(address(this), type(uint256).max);

        emit StreamCreated(streamId, msg.sender, payee, ratePerSecond, maxDuration);
    }

    /**
     * @notice Stop an active stream
     * @param streamId ID of stream to stop
     */
    function stopStream(uint256 streamId) external onlyPayer(streamId) {
        Stream storage stream = streams[streamId];

        require(stream.isActive, "Stream not active");
        require(block.timestamp >= stream.startTime, "Stream not started");

        // Calculate accumulated interest since last update
        uint256 elapsed = block.timestamp - stream.lastUpdate;
        uint256 accumulated = elapsed * stream.ratePerSecond;

        // Update balance
        stream.balance += accumulated;
        stream.lastUpdate = block.timestamp;

        stream.isActive = false;

        // Refund remaining balance to payer
        uint256 refund = stream.balance;
        stream.balance = 0;
        payerBalance[stream.payer] -= refund;
        usdc.transfer(stream.payer, refund);

        emit StreamStopped(streamId, msg.sender, stream.balance);
    }

    /**
     * @notice Withdraw available balance from stream
     * @param streamId ID of stream
     * @param amount Amount to withdraw (in USDC wei)
     */
    function withdraw(uint256 streamId, uint256 amount) external {
        Stream storage stream = streams[streamId];

        require(stream.isActive, "Stream not active");
        require(amount > 0, "Amount must be positive");
        require(amount <= stream.balance, "Insufficient balance");

        // Vesting check: Can't withdraw before cliff
        if (stream.isVesting && block.timestamp < stream.cliffTime) {
            revert("Vesting cliff not reached");
        }

        // Calculate interest since last update
        uint256 elapsed = block.timestamp - stream.lastUpdate;
        uint256 interest = elapsed * stream.ratePerSecond;

        // Update balance
        stream.balance -= amount;
        stream.lastUpdate = block.timestamp;

        // Transfer USDC to payee
        usdc.transfer(stream.payee, amount);

        emit StreamWithdrawn(streamId, stream.payee, amount, block.timestamp);
    }

    /**
     * @notice Update streaming rate
     * @param streamId ID of stream
     * @param newRate New rate in USDC wei/second
     */
    function updateRate(uint256 streamId, uint256 newRate) external onlyPayer(streamId) {
        Stream storage stream = streams[streamId];

        require(stream.isActive, "Stream not active");
        require(newRate > 0, "Rate must be positive");

        uint256 oldRate = stream.ratePerSecond;
        uint256 elapsed = block.timestamp - stream.lastUpdate;
        uint256 accumulated = elapsed * stream.ratePerSecond;

        // Update balance with old rate first
        stream.balance += accumulated;
        stream.lastUpdate = block.timestamp;
        stream.ratePerSecond = newRate;

        // Update balance with new rate
        stream.balance += (block.timestamp - stream.lastUpdate) * newRate;

        emit RateUpdated(streamId, oldRate, newRate, msg.sender);
    }

    /**
     * @notice Claim balance (for payee)
     * @param streamId ID of stream
     */
    function claim(uint256 streamId) external {
        Stream storage stream = streams[streamId];

        require(stream.balance > 0, "No balance to claim");
        require(msg.sender == stream.payee, "Not payee");

        // Vesting check
        if (stream.isVesting && block.timestamp < stream.cliffTime) {
            revert("Vesting cliff not reached");
        }

        uint256 amount = stream.balance;
        stream.balance = 0;

        usdc.transfer(msg.sender, amount);

        emit StreamWithdrawn(streamId, msg.sender, amount, block.timestamp);
    }

    /**
     * @notice Fund additional USDC into stream
     * @param streamId ID of stream
     * @param amount Amount to add (in USDC wei)
     */
    function fundStream(uint256 streamId, uint256 amount) external {
        Stream storage stream = streams[streamId];

        require(stream.isActive, "Stream not active");
        require(msg.sender == stream.payer, "Not payer");
        require(amount > 0, "Amount must be positive");

        // Transfer USDC from payer to contract
        usdc.transferFrom(msg.sender, address(this), amount);

        // Update balance
        stream.balance += amount;

        // Update payer balance tracking
        payerBalance[stream.payer] += amount;
    }

    /**
     * @notice Get stream details
     * @param streamId ID of stream
     */
    function getStream(uint256 streamId) external view returns (Stream memory) {
        return streams[streamId];
    }

    /**
     * @notice Get all stream IDs for a payer
     * @param payer Address of payer
     */
    function getStreamIdsByPayer(address payer) external view returns (uint256[] memory) {
        uint256[] memory streamIds;
        uint256 count = 0;

        for (uint256 i = 1; i <= totalStreams; i++) {
            if (streams[i].payer == payer) {
                streamIds[streamIds.length++] = i;
            }
            if (i >= totalStreams) break;
        }

        return streamIds;
    }

    /**
     * @notice Cancel stream and refund remaining balance
     * @param streamId ID of stream
     */
    function cancelStream(uint256 streamId) external onlyPayer(streamId) {
        Stream storage stream = streams[streamId];

        require(stream.payer == msg.sender, "Not payer");

        // Only allow cancel if no withdrawals yet
        require(stream.balance > 0, "No balance to refund");

        // Refund full balance to payer
        uint256 refund = stream.balance;
        stream.balance = 0;

        // Update payer balance tracking
        payerBalance[stream.payer] -= refund;
        usdc.transfer(msg.sender, refund);

        stream.isActive = false;

        emit StreamStopped(streamId, msg.sender, stream.balance);
    }

    /**
     * @notice Get total available balance for a payer
     * @param payer Address of payer
     */
    function getPayerBalance(address payer) external view returns (uint256) {
        return payerBalance[payer];
    }

    /**
     * @notice Get total streams count
     */
    function getTotalStreams() external view returns (uint256) {
        return totalStreams;
    }

    /**
     * @notice Owner can withdraw excess USDC from contract
     */
    function ownerWithdraw(uint256 amount) external onlyOwner {
        usdc.transfer(owner, amount);
    }

    /**
     * @notice Update USDC token address (for deployment)
     */
    function setUsdcToken(address _usdc) external onlyOwner {
        usdc = IERC20(_usdc);
    }

    /**
     * @notice Emergency stop all streams
     */
    function emergencyStopAll() external onlyOwner {
        for (uint256 i = 1; i <= totalStreams; i++) {
            if (streams[i].isActive) {
                streams[i].isActive = false;
                uint256 refund = streams[i].balance;
                streams[i].balance = 0;
                payerBalance[streams[i].payer] -= refund;
                usdc.transfer(streams[i].payer, refund);
                emit StreamStopped(i, msg.sender, streams[i].balance);
            }
            if (i >= totalStreams) break;
        }
    }
}
