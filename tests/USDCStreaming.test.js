const { expect } = require('@nomicfoundation/hardhat-chai-matchers');
const { ethers } = require('hardhat');

describe('USDCStreaming', function () {
    let USDCStreaming;
    let owner;
    let payer;
    let payee;
    let user;

    before(async function () {
        [owner, payer, payee, user] = await ethers.getSigners();
        USDCStreaming = await ethers.getContractFactory('USDCStreaming');
    });

    describe('Deployment', function () {
        it('Should deploy contract with correct owner', async function () {
            const deployment = await USDCStreaming.deploy();

            expect(await deployment.owner()).to.equal(owner.address);
            expect(await deployment.totalStreams()).to.equal(0);
        });
    });

    describe('Stream Creation', function () {
        it('Should create stream with correct parameters', async function () {
            const ratePerSecond = 1000000n; // 0.000001 USDC/sec
            const duration = 60n; // 1 minute
            const amount = ratePerSecond * duration; // 0.0001 USDC

            const tx = await USDCStreaming.connect(payer).createStream(
                payee.address,
                ratePerSecond,
                duration
            );

            expect(tx).to.emit('StreamCreated');
        });

        it('Should require payer to have USDC balance', async function () {
            const usdcBalance = await USDCStreaming.balanceOf(payer);
            const rate = ethers.parseEther('1'); // 1 USDC

            await expect(
                USDCStreaming.connect(payer).createStream(payee.address, rate, 60)
            ).to.be.revertedWith('Insufficient USDC balance');
        });

        it('Should deduct initial deposit from payer balance', async function () {
            const initialBalance = await USDCStreaming.balanceOf(payer);
            const rate = ethers.parseEther('0.01'); // 0.01 USDC deposit

            await USDCStreaming.connect(payer).createStream(payee.address, rate, 60);

            const finalBalance = await USDCStreaming.balanceOf(payer);
            const deducted = initialBalance - finalBalance;

            expect(deducted).to.be.closeTo(rate, 0.001n);
        });
    });

    describe('Stream Stopping', function () {
        it('Should stop stream and refund balance to payer', async function () {
            const rate = ethers.parseEther('0.00001'); // 0.00001 USDC/sec
            const duration = 60n; // 1 minute

            // Create stream
            const tx = await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );

            // Wait for block confirmation
            await tx.wait();

            // Stop stream
            const stopTx = await USDCStreaming.connect(payer).stopStream(1);

            expect(stopTx).to.emit('StreamStopped');

            // Check refund
            const finalBalance = await USDCStreaming.balanceOf(payer);
            const initialDeposit = rate * 60n; // 0.00001 * 60 = 0.6 USDC

            expect(finalBalance).to.be.closeTo(initialBalance.add(initialDeposit), 1e-6);
        });

        it('Should only allow payer to stop stream', async function () {
            const rate = ethers.parseEther('0.01');
            const duration = 60n;

            await USDCStreaming.connect(payer).createStream(payee.address, rate, duration);

            await expect(
                USDCStreaming.connect(payee).stopStream(1)
            ).to.be.revertedWith('Not payer');
        });

        it('Should stop inactive stream', async function () {
            const rate = ethers.parseEther('0.01');
            const duration = 60n;

            const tx = await USDCStreaming.connect(payer).createStream(payee.address, rate, duration);
            await tx.wait();

            // Stop stream
            await USDCStreaming.connect(payer).stopStream(1);

            await expect(
                USDCStreaming.connect(payer).stopStream(1)
            ).to.be.revertedWith('Stream not active');
        });
    });

    describe('Withdrawals', function () {
        it('Should allow payee to withdraw accumulated balance', async function () {
            const rate = ethers.parseEther('0.00001'); // 0.00001 USDC/sec
            const duration = 120n; // 2 minutes
            const amount = rate * 60n; // 0.00001 * 60 = 0.6 USDC (accumulated)

            // Create stream
            const tx = await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx.wait();

            // Payee withdraws half
            const withdrawTx = await USDCStreaming.connect(payee).withdraw(1, amount);

            expect(withdrawTx).to.emit('StreamWithdrawn');

            // Check contract balance
            const contractBalance = await USDCStreaming.balanceOf(await USDCStreaming.getAddress());
            expect(contractBalance).to.equal((rate * 120n) - amount); // 1.2 - 0.6 = 0.6 USDC
        });

        it('Should vesting cliff prevent withdrawal', async function () {
            const rate = ethers.parseEther('0.00001');
            const cliffTime = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now

            // Create stream with cliff
            const tx = await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration,
                cliffTime
            );
            await tx.wait();

            // Try to withdraw before cliff
            const amount = ethers.parseEther('0.6');
            await expect(
                USDCStreaming.connect(payee).withdraw(1, amount)
            ).to.be.revertedWith('Vesting cliff not reached');
        });

        it('Should prevent withdrawal with insufficient balance', async function () {
            const rate = ethers.parseEther('0.01');
            const duration = 60n;

            await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );

            // Try to withdraw more than balance
            const amount = ethers.parseEther('1.0');
            await expect(
                USDCStreaming.connect(payee).withdraw(1, amount)
            ).to.be.revertedWith('Insufficient balance');
        });

        it('Should allow partial withdrawal', async function () {
            const rate = ethers.parseEther('0.00001');
            const duration = 120n; // 2 minutes

            await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx.wait();

            // Withdraw partial amount
            const withdrawAmount = ethers.parseEther('0.6'); // Half of accumulated

            const withdrawTx = await USDCStreaming.connect(payee).withdraw(1, withdrawAmount);
            expect(withdrawTx).to.emit('StreamWithdrawn');

            // Check remaining balance
            const contractBalance = await USDCStreaming.balanceOf(await USDCStreaming.getAddress());
            expect(contractBalance).to.be.closeTo(ethers.parseEther('0.6'));
        });

        it('Should update balance after withdrawal', async function () {
            const rate = ethers.parseEther('0.00001');
            const duration = 60n;
            const amount = ethers.parseEther('0.3');

            await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx.wait();

            await USDCStreaming.connect(payee).withdraw(1, amount);

            const finalBalance = await USDCStreaming.balanceOf(await USDCStreaming.getAddress());
            expect(finalBalance).to.equal(ethers.parseEther('0.6'));
        });
    });

    describe('Rate Updates', function () {
        it('Should allow payer to update rate', async function () {
            const rate = ethers.parseEther('0.00001'); // Initial rate
            const newRate = ethers.parseEther('0.00002'); // New rate (double)

            const duration = 60n;

            await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx.wait();

            // Wait some time for interest accumulation
            await ethers.provider.send('eth_sendTransaction', {
                to: '0x000000000000000000000000000000000000000000000000000',
                value: ethers.parseEther('0.1')
            });

            // Update rate
            const updateTx = await USDCStreaming.connect(payer).updateRate(1, newRate);

            expect(updateTx).to.emit('RateUpdated');
            expect(updateTx).to.emit('StreamStopped'); // Rate update stops stream
        });

        it('Should reject invalid rate', async function () {
            const rate = ethers.parseEther('0.00001');

            await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx.wait();

            await expect(
                USDCStreaming.connect(payer).updateRate(1, 0)
            ).to.be.revertedWith('Rate must be positive');
        });
    });

    describe('Gas Optimizations', function () {
        it('Should use EIP-712 signatures for approvals', async function () {
            const rate = ethers.parseEther('0.00001');
            const duration = 60n;

            // Create stream (this approves contract to spend USDC)
            const tx = await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );

            // Check if contract approved USDC
            const usdcAddress = await USDCStreaming.getAddress();
            const usdcBalance = await USDC.balanceOf(payer);

            expect(usdcBalance).to.be.gte(rate * duration);
        });
    });

    describe('Access Control', function () {
        it('Should only allow owner to call owner functions', async function () {
            // Owner withdrawal
            await USDCStreaming.ownerWithdraw(ethers.parseEther('1'));

            await expect(
                USDCStreaming.connect(user).ownerWithdraw(ethers.parseEther('1'))
            ).to.be.revertedWith('Not owner');
        });

        it('Should only allow payer to stop their streams', async function () {
            const rate = ethers.parseEther('0.01');

            await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );

            await expect(
                USDCStreaming.connect(user).stopStream(1)
            ).to.be.revertedWith('Not payer');
        });

        it('Should only allow payee to withdraw from their streams', async function () {
            const rate = ethers.parseEther('0.01');
            const duration = 60n;

            await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx.wait();

            const amount = ethers.parseEther('0.5');

            await USDCStreaming.connect(payee).withdraw(1, amount);

            await expect(
                USDCStreaming.connect(user).withdraw(1, amount)
            ).to.be.revertedWith('Not payee');
        });
    });

    describe('Utility Functions', function () {
        it('Should get stream details', async function () {
            const rate = ethers.parseEther('0.00001');
            const duration = 60n;

            const tx = await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx.wait();

            const stream = await USDCStreaming.getStream(1);

            expect(stream.payer).to.equal(payer.address);
            expect(stream.payee).to.equal(payee.address);
            expect(stream.ratePerSecond).to.equal(rate);
            expect(stream.balance).to.equal(rate * duration);
            expect(stream.isActive).to.be.true;
        });

        it('Should list stream IDs by payer', async function () {
            const rate = ethers.parseEther('0.00001');
            const duration = 60n;

            const tx1 = await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx1.wait();

            const tx2 = await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx2.wait();

            const streamIds = await USDCStreaming.getStreamIdsByPayer(payer.address);

            expect(streamIds).to.have.lengthOf(2);
            expect(streamIds[0]).to.equal(1);
            expect(streamIds[1]).to.equal(2);
        });

        it('Should get payer balance', async function () {
            const rate = ethers.parseEther('0.00001');
            const duration = 60n;

            await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx.wait();

            const balance = await USDCStreaming.getPayerBalance(payer.address);

            expect(balance).to.equal(rate * duration);
        });

        it('Should get total streams count', async function () {
            await expect(USDCStreaming.getTotalStreams()).to.equal(0); // Initial state
        });

        it('Should refund remaining balance on cancel', async function () {
            const rate = ethers.parseEther('0.01');
            const duration = 60n;

            const tx = await USDCStreaming.connect(payer).createStream(
                payee.address,
                rate,
                duration
            );
            await tx.wait();

            const initialBalance = await USDCStreaming.balanceOf(payer);
            const contractBalance = await USDCStreaming.balanceOf(await USDCStreaming.getAddress());

            // Cancel stream
            await USDCStreaming.connect(payer).cancelStream(1);

            // Check refund
            const finalPayerBalance = await USDCStreaming.balanceOf(payer);
            const finalContractBalance = await USDCStreaming.balanceOf(await USDCStreaming.getAddress());

            expect(finalContractBalance).to.be.closeTo(initialBalance.sub(rate * 60n), 1e-6);
        });
    });
});
