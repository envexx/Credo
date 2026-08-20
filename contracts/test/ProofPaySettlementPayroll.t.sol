// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {Vm} from "forge-std/Vm.sol";
import {ProofPaySettlement} from "../src/ProofPaySettlement.sol";
import {EvmReceiptDecoder} from "../src/libraries/EvmReceiptDecoder.sol";
import {FakeNativeVerifier} from "./utils/FakeNativeVerifier.sol";
import {
    ReceiptLog as ProofReceiptLog,
    buildContinuityProof,
    buildMerkleProof,
    buildType2Receipt
} from "./utils/ProofHelpers.sol";

contract ProofPaySettlementPayrollTest is Test {
    uint64 internal constant SOURCE_CHAIN_KEY = 1;
    uint64 internal constant HEIGHT = 1_234;
    uint64 internal constant TX_INDEX = 5;
    bytes32 internal constant PAY_RUN_ID = keccak256("pay-run-1");
    bytes32 internal constant SECOND_PAY_RUN_ID = keccak256("pay-run-2");

    address internal owner = makeAddr("owner");
    address internal registrar = makeAddr("registrar");
    address internal token = makeAddr("token");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal payer = makeAddr("payer");
    address internal settler = makeAddr("settler");

    FakeNativeVerifier internal verifier;
    ProofPaySettlement internal settlement;

    event SettlementFinalized(
        bytes32 indexed obligationId,
        bytes32 indexed replayKey,
        address indexed token,
        address receiver,
        uint256 settledAmount,
        uint256 excessAmount
    );

    function setUp() public {
        verifier = new FakeNativeVerifier();
        settlement = new ProofPaySettlement(owner, registrar, address(verifier), SOURCE_CHAIN_KEY, token);
    }

    function testRegistrarRegistersPayRunAndExposesCommitmentAndItems() public {
        (address[] memory recipients, uint256[] memory amounts) = _twoPayments();
        uint64 expiresAt = uint64(block.timestamp + 1 days);

        vm.prank(registrar);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, expiresAt);

        (
            address payRunToken,
            uint64 expiry,
            uint8 itemCount,
            ProofPaySettlement.Status status,
            bytes32 commitment,
            uint256 total
        ) = settlement.payRuns(PAY_RUN_ID);
        assertEq(payRunToken, token);
        assertEq(expiry, expiresAt);
        assertEq(itemCount, 2);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Open));
        assertEq(commitment, keccak256(abi.encode(token, recipients, amounts)));
        assertEq(total, 300e6);

        (address firstRecipient, uint256 firstAmount) = settlement.payRunItem(PAY_RUN_ID, 0);
        (address secondRecipient, uint256 secondAmount) = settlement.payRunItem(PAY_RUN_ID, 1);
        assertEq(firstRecipient, alice);
        assertEq(firstAmount, 100e6);
        assertEq(secondRecipient, bob);
        assertEq(secondAmount, 200e6);
    }

    function testOnlyRegistrarCanRegisterPayRun() public {
        (address[] memory recipients, uint256[] memory amounts) = _twoPayments();

        vm.expectRevert(ProofPaySettlement.Unauthorized.selector);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, uint64(block.timestamp + 1 days));
    }

    function testRegisterPayRunRejectsInvalidBatchTerms() public {
        (address[] memory recipients, uint256[] memory amounts) = _twoPayments();
        uint64 expiresAt = uint64(block.timestamp + 1 days);
        vm.startPrank(registrar);

        vm.expectRevert(ProofPaySettlement.InvalidPayRun.selector);
        settlement.registerPayRun(bytes32(0), token, recipients, amounts, expiresAt);

        vm.expectRevert(ProofPaySettlement.UnsupportedToken.selector);
        settlement.registerPayRun(PAY_RUN_ID, makeAddr("wrong-token"), recipients, amounts, expiresAt);

        vm.expectRevert(ProofPaySettlement.InvalidExpiry.selector);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, uint64(block.timestamp));

        address[] memory emptyRecipients = new address[](0);
        uint256[] memory emptyAmounts = new uint256[](0);
        vm.expectRevert(ProofPaySettlement.InvalidPayRun.selector);
        settlement.registerPayRun(PAY_RUN_ID, token, emptyRecipients, emptyAmounts, expiresAt);

        uint256[] memory mismatchedAmounts = new uint256[](1);
        mismatchedAmounts[0] = 1;
        vm.expectRevert(ProofPaySettlement.InvalidPayRun.selector);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, mismatchedAmounts, expiresAt);

        address[] memory tooManyRecipients = new address[](51);
        uint256[] memory tooManyAmounts = new uint256[](51);
        for (uint256 i; i < tooManyRecipients.length; ++i) {
            tooManyRecipients[i] = alice;
            tooManyAmounts[i] = 1;
        }
        vm.expectRevert(ProofPaySettlement.InvalidPayRun.selector);
        settlement.registerPayRun(PAY_RUN_ID, token, tooManyRecipients, tooManyAmounts, expiresAt);

        recipients[0] = address(0);
        vm.expectRevert(ProofPaySettlement.InvalidPayItem.selector);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, expiresAt);

        recipients[0] = alice;
        amounts[0] = 0;
        vm.expectRevert(ProofPaySettlement.InvalidPayItem.selector);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, expiresAt);
    }

    function testRegisterPayRunRejectsDuplicateAndStillWorksWhilePaused() public {
        (address[] memory recipients, uint256[] memory amounts) = _twoPayments();
        uint64 expiresAt = uint64(block.timestamp + 1 days);
        vm.prank(owner);
        settlement.pause();

        vm.prank(registrar);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, expiresAt);

        vm.prank(registrar);
        vm.expectRevert(ProofPaySettlement.DuplicatePayRun.selector);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, expiresAt);
    }

    function testRegisterPayRunAcceptsFiftyItems() public {
        address[] memory recipients = new address[](50);
        uint256[] memory amounts = new uint256[](50);
        for (uint256 i; i < recipients.length; ++i) {
            recipients[i] = alice;
            amounts[i] = 1;
        }

        vm.prank(registrar);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, uint64(block.timestamp + 1 days));

        (,, uint8 itemCount,,, uint256 total) = settlement.payRuns(PAY_RUN_ID);
        assertEq(itemCount, 50);
        assertEq(total, 50);
    }

    function testSettlementFinalizesFiftyItemPayRun() public {
        address[] memory recipients = new address[](50);
        uint256[] memory amounts = new uint256[](50);
        uint256 total;
        for (uint256 i; i < recipients.length; ++i) {
            recipients[i] = alice;
            amounts[i] = i + 1;
            total += i + 1;
        }
        vm.prank(registrar);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, uint64(block.timestamp + 1 days));
        ProofPaySettlement.Proof memory proof = _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts);

        vm.expectEmit(true, true, true, true, address(settlement));
        emit SettlementFinalized(
            PAY_RUN_ID, _replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX), token, address(0), total, 0
        );
        settlement.settlePayRun(PAY_RUN_ID, proof);

        (,,, ProofPaySettlement.Status status,, uint256 settledTotal) = settlement.payRuns(PAY_RUN_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Settled));
        assertEq(settledTotal, total);
        emit log_named_uint("50-item encoded receipt bytes", proof.encodedTransaction.length);
    }

    function testPermissionlessSettlerFinalizesExactPayRunAndEmitsBatchSentinel() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();
        ProofPaySettlement.Proof memory proof = _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts);
        bytes32 replayKey = _replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX);

        vm.expectEmit(true, true, true, true, address(settlement));
        emit SettlementFinalized(PAY_RUN_ID, replayKey, token, address(0), 300e6, 0);
        vm.recordLogs();
        vm.prank(settler);
        settlement.settlePayRun(PAY_RUN_ID, proof);

        Vm.Log[] memory emittedLogs = vm.getRecordedLogs();
        assertEq(emittedLogs.length, 1);
        (,,, ProofPaySettlement.Status status,,) = settlement.payRuns(PAY_RUN_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Settled));
        assertTrue(settlement.replayUsed(replayKey));
    }

    function testSettlementRejectsMissingTransferAtomically() public {
        _registerPayRun();
        address[] memory recipients = new address[](1);
        recipients[0] = alice;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 100e6;

        vm.expectRevert(ProofPaySettlement.IncompletePayRun.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsExtraDuplicateTransferAtomically() public {
        _registerPayRun();
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](3);
        logs[0] = _transferLog(token, alice, 100e6);
        logs[1] = _transferLog(token, bob, 200e6);
        logs[2] = _transferLog(token, bob, 200e6);

        vm.expectRevert(ProofPaySettlement.IncompletePayRun.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proofWithLogs(SOURCE_CHAIN_KEY, 1, logs));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsWrongTokenAtomically() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();

        vm.expectRevert(ProofPaySettlement.WrongToken.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY, 1, makeAddr("wrong-token"), recipients, amounts));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsWrongReceiverAtomically() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();
        recipients[1] = makeAddr("wrong-receiver");

        vm.expectRevert(ProofPaySettlement.WrongReceiver.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsWrongAmountAtomically() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();
        amounts[1] += 1;

        vm.expectRevert(ProofPaySettlement.WrongAmount.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsWrongTransferOrderAtomically() public {
        _registerPayRun();
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](2);
        logs[0] = _transferLog(token, bob, 200e6);
        logs[1] = _transferLog(token, alice, 100e6);

        vm.expectRevert(ProofPaySettlement.WrongReceiver.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proofWithLogs(SOURCE_CHAIN_KEY, 1, logs));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsFailedReceiptAtomically() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();

        vm.expectRevert(EvmReceiptDecoder.FailedReceipt.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY, 0, token, recipients, amounts));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsMalformedTransferAtomically() public {
        _registerPayRun();
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](2);
        logs[0] = _transferLog(token, alice, 100e6);
        logs[1] = _transferLog(token, bob, 200e6);
        logs[1].data = hex"01";

        vm.expectRevert(EvmReceiptDecoder.MalformedTransfer.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proofWithLogs(SOURCE_CHAIN_KEY, 1, logs));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsReceiptWithoutTransfersAtomically() public {
        _registerPayRun();
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](1);
        bytes32[] memory topics = new bytes32[](1);
        topics[0] = keccak256("Approval(address,address,uint256)");
        logs[0] = ProofReceiptLog({address_: token, topics: topics, data: abi.encode(300e6)});

        vm.expectRevert(EvmReceiptDecoder.TransferNotFound.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proofWithLogs(SOURCE_CHAIN_KEY, 1, logs));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsExpiredPayRunBeforeProofChecks() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();
        (, uint64 expiresAt,,,,) = settlement.payRuns(PAY_RUN_ID);
        vm.warp(expiresAt);
        verifier.setResult(FakeNativeVerifier.Result.Revert);

        vm.expectRevert(ProofPaySettlement.Expired.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsInvalidStateBeforeProofChecks() public {
        (address[] memory recipients, uint256[] memory amounts) = _twoPayments();
        verifier.setResult(FakeNativeVerifier.Result.Revert);

        vm.expectRevert(ProofPaySettlement.InvalidState.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts));

        (,,, ProofPaySettlement.Status status,,) = settlement.payRuns(PAY_RUN_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Unregistered));
        assertFalse(settlement.replayUsed(_replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX)));
    }

    function testSettledPayRunCannotSettleAgainOrReopen() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();
        ProofPaySettlement.Proof memory proof = _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts);
        settlement.settlePayRun(PAY_RUN_ID, proof);

        vm.expectRevert(ProofPaySettlement.InvalidState.selector);
        settlement.settlePayRun(PAY_RUN_ID, proof);

        (,,, ProofPaySettlement.Status status,,) = settlement.payRuns(PAY_RUN_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Settled));
        assertTrue(settlement.replayUsed(_replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX)));
    }

    function testSettlementRejectsReplayAcrossPayRunsWithoutChangingSecondPayRun() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();
        ProofPaySettlement.Proof memory proof = _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts);
        settlement.settlePayRun(PAY_RUN_ID, proof);

        vm.prank(registrar);
        settlement.registerPayRun(SECOND_PAY_RUN_ID, token, recipients, amounts, uint64(block.timestamp + 1 days));
        vm.expectRevert(ProofPaySettlement.DuplicateTransaction.selector);
        settlement.settlePayRun(SECOND_PAY_RUN_ID, proof);

        (,,, ProofPaySettlement.Status status,,) = settlement.payRuns(SECOND_PAY_RUN_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Open));
        assertTrue(settlement.replayUsed(_replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX)));
    }

    function testPauseRejectsNewSettlementWithoutHidingPayRun() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();
        vm.prank(owner);
        settlement.pause();

        vm.expectRevert(ProofPaySettlement.Paused.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
        (address firstRecipient, uint256 firstAmount) = settlement.payRunItem(PAY_RUN_ID, 0);
        assertEq(firstRecipient, alice);
        assertEq(firstAmount, 100e6);
    }

    function testSettlementRejectsWrongSourceChainAtomically() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();

        vm.expectRevert(ProofPaySettlement.WrongSourceChain.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY + 1, 1, token, recipients, amounts));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementRejectsVerifierFalseAtomically() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();
        verifier.setResult(FakeNativeVerifier.Result.False);

        vm.expectRevert(ProofPaySettlement.InvalidProof.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function testSettlementBubblesVerifierRevertAtomically() public {
        (address[] memory recipients, uint256[] memory amounts) = _registerPayRun();
        verifier.setResult(FakeNativeVerifier.Result.Revert);

        vm.expectRevert(FakeNativeVerifier.ForcedRevert.selector);
        settlement.settlePayRun(PAY_RUN_ID, _proof(SOURCE_CHAIN_KEY, 1, token, recipients, amounts));

        _assertOpenAndReplayUnused(PAY_RUN_ID);
    }

    function _registerPayRun() internal returns (address[] memory recipients, uint256[] memory amounts) {
        (recipients, amounts) = _twoPayments();
        vm.prank(registrar);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, uint64(block.timestamp + 1 days));
    }

    function _assertOpenAndReplayUnused(bytes32 payRunId) internal view {
        (,,, ProofPaySettlement.Status status,,) = settlement.payRuns(payRunId);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Open));
        assertFalse(settlement.replayUsed(_replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX)));
    }

    function _proof(
        uint64 chainKey,
        uint8 receiptStatus,
        address transferToken,
        address[] memory recipients,
        uint256[] memory amounts
    ) internal view returns (ProofPaySettlement.Proof memory) {
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](recipients.length);
        for (uint256 i; i < recipients.length; ++i) {
            logs[i] = _transferLog(transferToken, recipients[i], amounts[i]);
        }
        return _proofWithLogs(chainKey, receiptStatus, logs);
    }

    function _proofWithLogs(uint64 chainKey, uint8 receiptStatus, ProofReceiptLog[] memory logs)
        internal
        view
        returns (ProofPaySettlement.Proof memory)
    {
        return ProofPaySettlement.Proof({
            chainKey: chainKey,
            height: HEIGHT,
            encodedTransaction: buildType2Receipt(receiptStatus, payer, token, logs),
            merkleProof: buildMerkleProof(TX_INDEX, 3),
            continuityProof: buildContinuityProof()
        });
    }

    function _transferLog(address transferToken, address recipient, uint256 amount)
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

    function _replayKey(uint64 chainKey, uint64 height, uint64 transactionIndex) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(chainKey, height, transactionIndex));
    }

    function _twoPayments() internal view returns (address[] memory recipients, uint256[] memory amounts) {
        recipients = new address[](2);
        recipients[0] = alice;
        recipients[1] = bob;
        amounts = new uint256[](2);
        amounts[0] = 100e6;
        amounts[1] = 200e6;
    }
}
