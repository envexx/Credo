// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {ProofPaySettlement} from "../src/ProofPaySettlement.sol";
import {EvmReceiptDecoder} from "../src/libraries/EvmReceiptDecoder.sol";
import {FakeNativeVerifier} from "./utils/FakeNativeVerifier.sol";
import {
    ReceiptLog as ProofReceiptLog,
    buildContinuityProof,
    buildMerkleProof,
    buildType2Receipt
} from "./utils/ProofHelpers.sol";

contract ProofPaySettlementFuzzTest is Test {
    uint64 internal constant SOURCE_CHAIN_KEY = 11_155_111;
    bytes32 internal constant PAY_RUN_ID = keccak256("fuzz-pay-run-1");
    bytes32 internal constant SECOND_PAY_RUN_ID = keccak256("fuzz-pay-run-2");

    address internal owner = makeAddr("owner");
    address internal registrar = makeAddr("registrar");
    address internal token = makeAddr("token");
    address internal payer = makeAddr("payer");

    FakeNativeVerifier internal verifier;
    ProofPaySettlement internal settlement;

    function setUp() public {
        verifier = new FakeNativeVerifier();
        settlement = new ProofPaySettlement(owner, registrar, address(verifier), SOURCE_CHAIN_KEY, token);
    }

    function testFuzzExactAmountAndReceiverSettle(uint128 rawAmount, address recipient, uint32 rawTtl) public {
        vm.assume(recipient != address(0));
        uint256 amount = bound(uint256(rawAmount), 1, type(uint128).max);
        uint64 ttl = uint64(bound(uint256(rawTtl), 1, 30 days));
        _register(PAY_RUN_ID, recipient, amount, uint64(block.timestamp + ttl));

        ProofPaySettlement.Proof memory proof = _proof(1, recipient, token, amount, 1, 0);
        settlement.settlePayRun(PAY_RUN_ID, proof);

        (,,, ProofPaySettlement.Status status,, uint256 total) = settlement.payRuns(PAY_RUN_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Settled));
        assertEq(total, amount);
        assertTrue(settlement.replayUsed(_replayKey(1, 0)));
    }

    function testFuzzWrongAmountNeverSettles(uint128 rawAmount, uint64 rawDelta) public {
        uint256 amount = bound(uint256(rawAmount), 1, type(uint128).max);
        uint256 delta = bound(uint256(rawDelta), 1, type(uint64).max);
        address recipient = makeAddr("amount-recipient");
        _register(PAY_RUN_ID, recipient, amount, uint64(block.timestamp + 1 days));

        vm.expectRevert(ProofPaySettlement.WrongAmount.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(1, recipient, token, amount + delta, 1, 0));

        _assertOpenAndUnused(PAY_RUN_ID, _replayKey(1, 0));
    }

    function testFuzzWrongReceiverNeverSettles(address expectedRecipient, address actualRecipient) public {
        vm.assume(expectedRecipient != address(0));
        vm.assume(actualRecipient != address(0));
        vm.assume(actualRecipient != expectedRecipient);
        _register(PAY_RUN_ID, expectedRecipient, 100e6, uint64(block.timestamp + 1 days));

        vm.expectRevert(ProofPaySettlement.WrongReceiver.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(1, actualRecipient, token, 100e6, 1, 0));

        _assertOpenAndUnused(PAY_RUN_ID, _replayKey(1, 0));
    }

    function testFuzzWrongTokenNeverSettles(address wrongToken) public {
        vm.assume(wrongToken != address(0));
        vm.assume(wrongToken != token);
        address recipient = makeAddr("token-recipient");
        _register(PAY_RUN_ID, recipient, 100e6, uint64(block.timestamp + 1 days));

        vm.expectRevert(ProofPaySettlement.WrongToken.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(1, recipient, wrongToken, 100e6, 1, 0));

        _assertOpenAndUnused(PAY_RUN_ID, _replayKey(1, 0));
    }

    function testFuzzExpiryBoundaryNeverSettles(uint32 rawTtl) public {
        uint64 ttl = uint64(bound(uint256(rawTtl), 1, 30 days));
        uint64 expiresAt = uint64(block.timestamp + ttl);
        address recipient = makeAddr("expiry-recipient");
        _register(PAY_RUN_ID, recipient, 100e6, expiresAt);
        vm.warp(expiresAt);

        vm.expectRevert(ProofPaySettlement.Expired.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(1, recipient, token, 100e6, 1, 0));

        _assertOpenAndUnused(PAY_RUN_ID, _replayKey(1, 0));
    }

    function testFuzzMalformedTransferNeverSettles(uint8 rawLength) public {
        uint256 malformedLength = bound(uint256(rawLength), 0, 63);
        if (malformedLength >= 32) ++malformedLength;
        address recipient = makeAddr("malformed-recipient");
        _register(PAY_RUN_ID, recipient, 100e6, uint64(block.timestamp + 1 days));
        ProofReceiptLog memory log = _transferLog(recipient, token, 100e6);
        log.data = new bytes(malformedLength);

        vm.expectRevert(EvmReceiptDecoder.MalformedTransfer.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proofWithLog(1, log, 1, 0));

        _assertOpenAndUnused(PAY_RUN_ID, _replayKey(1, 0));
    }

    function testFuzzFailedReceiptNeverSettles(uint8 receiptStatus) public {
        vm.assume(receiptStatus != 1);
        address recipient = makeAddr("failed-recipient");
        _register(PAY_RUN_ID, recipient, 100e6, uint64(block.timestamp + 1 days));

        vm.expectRevert(EvmReceiptDecoder.FailedReceipt.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(1, recipient, token, 100e6, receiptStatus, 0));

        _assertOpenAndUnused(PAY_RUN_ID, _replayKey(1, 0));
    }

    function testFuzzReplayIdentitySettlesAtMostOnePayRun(uint64 rawHeight, uint8 transactionIndex) public {
        uint64 height = uint64(bound(uint256(rawHeight), 1, type(uint64).max));
        address recipient = makeAddr("replay-recipient");
        _register(PAY_RUN_ID, recipient, 100e6, uint64(block.timestamp + 1 days));
        _register(SECOND_PAY_RUN_ID, recipient, 100e6, uint64(block.timestamp + 1 days));
        ProofPaySettlement.Proof memory proof = _proof(height, recipient, token, 100e6, 1, transactionIndex);
        bytes32 replayKey = _replayKey(height, transactionIndex);

        settlement.settlePayRun(PAY_RUN_ID, proof);
        vm.expectRevert(ProofPaySettlement.DuplicateTransaction.selector);
        settlement.settlePayRun(SECOND_PAY_RUN_ID, proof);

        (,,, ProofPaySettlement.Status firstStatus,,) = settlement.payRuns(PAY_RUN_ID);
        (,,, ProofPaySettlement.Status secondStatus,,) = settlement.payRuns(SECOND_PAY_RUN_ID);
        assertEq(uint256(firstStatus), uint256(ProofPaySettlement.Status.Settled));
        assertEq(uint256(secondStatus), uint256(ProofPaySettlement.Status.Open));
        assertTrue(settlement.replayUsed(replayKey));
    }

    function _register(bytes32 payRunId, address recipient, uint256 amount, uint64 expiresAt) internal {
        address[] memory recipients = new address[](1);
        recipients[0] = recipient;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = amount;
        vm.prank(registrar);
        settlement.registerPayRun(payRunId, token, recipients, amounts, expiresAt);
    }

    function _proof(
        uint64 height,
        address recipient,
        address transferToken,
        uint256 amount,
        uint8 receiptStatus,
        uint8 transactionIndex
    ) internal view returns (ProofPaySettlement.Proof memory) {
        return _proofWithLog(height, _transferLog(recipient, transferToken, amount), receiptStatus, transactionIndex);
    }

    function _proofWithLog(uint64 height, ProofReceiptLog memory log, uint8 receiptStatus, uint8 transactionIndex)
        internal
        view
        returns (ProofPaySettlement.Proof memory)
    {
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](1);
        logs[0] = log;
        return ProofPaySettlement.Proof({
            chainKey: SOURCE_CHAIN_KEY,
            height: height,
            encodedTransaction: buildType2Receipt(receiptStatus, payer, token, logs),
            merkleProof: buildMerkleProof(transactionIndex, 8),
            continuityProof: buildContinuityProof()
        });
    }

    function _transferLog(address recipient, address transferToken, uint256 amount)
        internal
        view
        returns (ProofReceiptLog memory)
    {
        bytes32[] memory topics = new bytes32[](3);
        topics[0] = keccak256("Transfer(address,address,uint256)");
        topics[1] = bytes32(uint256(uint160(payer)));
        topics[2] = bytes32(uint256(uint160(recipient)));
        return ProofReceiptLog({address_: transferToken, topics: topics, data: abi.encode(amount)});
    }

    function _assertOpenAndUnused(bytes32 payRunId, bytes32 replayKey) internal view {
        (,,, ProofPaySettlement.Status status,,) = settlement.payRuns(payRunId);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Open));
        assertFalse(settlement.replayUsed(replayKey));
    }

    function _replayKey(uint64 height, uint8 transactionIndex) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(SOURCE_CHAIN_KEY, height, uint64(transactionIndex)));
    }
}
