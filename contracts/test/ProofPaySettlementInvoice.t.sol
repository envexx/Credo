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

contract ProofPaySettlementInvoiceTest is Test {
    uint64 internal constant SOURCE_CHAIN_KEY = 1;
    uint64 internal constant HEIGHT = 1_234;
    uint64 internal constant TX_INDEX = 5;
    bytes32 internal constant INVOICE_ID = keccak256("invoice-1");
    bytes32 internal constant SECOND_INVOICE_ID = keccak256("invoice-2");
    bytes32 internal constant PAY_RUN_ID = keccak256("cross-type-pay-run");
    uint256 internal constant AMOUNT = 500e6;

    address internal owner = makeAddr("owner");
    address internal registrar = makeAddr("registrar");
    address internal token = makeAddr("token");
    address internal receiver = makeAddr("receiver");
    address internal payer = makeAddr("payer");
    address internal settler = makeAddr("settler");

    FakeNativeVerifier internal verifier;
    ProofPaySettlement internal settlement;

    event SettlementFinalized(
        bytes32 indexed invoiceId,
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

    function testConstructorStoresConfiguration() public view {
        assertEq(settlement.owner(), owner);
        assertEq(settlement.registrar(), registrar);
        assertEq(address(settlement.verifier()), address(verifier));
        assertEq(settlement.expectedSourceChainKey(), SOURCE_CHAIN_KEY);
        assertEq(settlement.allowedToken(), token);
    }

    function testConstructorRejectsZeroOwner() public {
        vm.expectRevert(ProofPaySettlement.InvalidOwner.selector);
        new ProofPaySettlement(address(0), registrar, address(verifier), SOURCE_CHAIN_KEY, token);
    }

    function testConstructorRejectsOtherZeroConfiguration() public {
        vm.expectRevert(ProofPaySettlement.InvalidRegistrar.selector);
        new ProofPaySettlement(owner, address(0), address(verifier), SOURCE_CHAIN_KEY, token);

        vm.expectRevert(ProofPaySettlement.InvalidVerifier.selector);
        new ProofPaySettlement(owner, registrar, address(0), SOURCE_CHAIN_KEY, token);

        vm.expectRevert(ProofPaySettlement.InvalidSourceChainKey.selector);
        new ProofPaySettlement(owner, registrar, address(verifier), 0, token);

        vm.expectRevert(ProofPaySettlement.InvalidAllowedToken.selector);
        new ProofPaySettlement(owner, registrar, address(verifier), SOURCE_CHAIN_KEY, address(0));
    }

    function testRegistrarRegistersInvoiceAndViewReturnsState() public {
        uint64 expiresAt = uint64(block.timestamp + 1 days);

        vm.prank(registrar);
        settlement.registerInvoice(INVOICE_ID, token, receiver, AMOUNT, expiresAt);

        (
            address invoiceToken,
            address invoiceReceiver,
            uint256 amount,
            uint64 expiry,
            ProofPaySettlement.Status status
        ) = settlement.invoices(INVOICE_ID);
        assertEq(invoiceToken, token);
        assertEq(invoiceReceiver, receiver);
        assertEq(amount, AMOUNT);
        assertEq(expiry, expiresAt);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Open));
    }

    function testOnlyRegistrarCanRegisterInvoice() public {
        vm.expectRevert(ProofPaySettlement.Unauthorized.selector);
        settlement.registerInvoice(INVOICE_ID, token, receiver, AMOUNT, uint64(block.timestamp + 1 days));
    }

    function testRegisterInvoiceRejectsInvalidTermsAndDuplicates() public {
        uint64 expiresAt = uint64(block.timestamp + 1 days);
        vm.startPrank(registrar);

        vm.expectRevert(ProofPaySettlement.InvalidInvoice.selector);
        settlement.registerInvoice(bytes32(0), token, receiver, AMOUNT, expiresAt);
        vm.expectRevert(ProofPaySettlement.UnsupportedToken.selector);
        settlement.registerInvoice(INVOICE_ID, makeAddr("other-token"), receiver, AMOUNT, expiresAt);
        vm.expectRevert(ProofPaySettlement.InvalidInvoice.selector);
        settlement.registerInvoice(INVOICE_ID, token, address(0), AMOUNT, expiresAt);
        vm.expectRevert(ProofPaySettlement.InvalidInvoice.selector);
        settlement.registerInvoice(INVOICE_ID, token, receiver, 0, expiresAt);
        vm.expectRevert(ProofPaySettlement.InvalidExpiry.selector);
        settlement.registerInvoice(INVOICE_ID, token, receiver, AMOUNT, uint64(block.timestamp));

        settlement.registerInvoice(INVOICE_ID, token, receiver, AMOUNT, expiresAt);
        vm.expectRevert(ProofPaySettlement.DuplicateInvoice.selector);
        settlement.registerInvoice(INVOICE_ID, token, receiver, AMOUNT, expiresAt);
    }

    function testOwnerRotatesRegistrarAndAuthorizationMoves() public {
        address nextRegistrar = makeAddr("next-registrar");
        vm.prank(owner);
        settlement.setRegistrar(nextRegistrar);
        assertEq(settlement.registrar(), nextRegistrar);

        vm.prank(registrar);
        vm.expectRevert(ProofPaySettlement.Unauthorized.selector);
        settlement.registerInvoice(INVOICE_ID, token, receiver, AMOUNT, uint64(block.timestamp + 1 days));

        vm.prank(nextRegistrar);
        settlement.registerInvoice(INVOICE_ID, token, receiver, AMOUNT, uint64(block.timestamp + 1 days));
    }

    function testRegistrarRotationRejectsNonOwnerAndZeroAddress() public {
        vm.expectRevert(ProofPaySettlement.Unauthorized.selector);
        settlement.setRegistrar(makeAddr("attacker-registrar"));

        vm.prank(owner);
        vm.expectRevert(ProofPaySettlement.InvalidRegistrar.selector);
        settlement.setRegistrar(address(0));
    }

    function testOwnerPausesAndUnpausesWithoutHidingInvoice() public {
        vm.prank(registrar);
        settlement.registerInvoice(INVOICE_ID, token, receiver, AMOUNT, uint64(block.timestamp + 1 days));

        vm.prank(owner);
        settlement.pause();
        assertTrue(settlement.paused());
        (,,,, ProofPaySettlement.Status status) = settlement.invoices(INVOICE_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Open));

        vm.prank(owner);
        settlement.unpause();
        assertFalse(settlement.paused());
    }

    function testOnlyOwnerCanPauseAndUnpause() public {
        vm.expectRevert(ProofPaySettlement.Unauthorized.selector);
        settlement.pause();

        vm.prank(owner);
        settlement.pause();
        vm.expectRevert(ProofPaySettlement.Unauthorized.selector);
        settlement.unpause();
    }

    function testPermissionlessSettlerFinalizesExactPayment() public {
        _registerInvoice();
        ProofPaySettlement.Proof memory proof = _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT, 1);
        bytes32 replayKey = _replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX);

        vm.expectEmit(true, true, true, true, address(settlement));
        emit SettlementFinalized(INVOICE_ID, replayKey, token, receiver, AMOUNT, 0);
        vm.prank(settler);
        settlement.settleInvoice(INVOICE_ID, proof);

        (,,,, ProofPaySettlement.Status status) = settlement.invoices(INVOICE_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Settled));
        assertTrue(settlement.replayUsed(replayKey));
    }

    function testOverpaymentFinalizesExpectedAmountAndEmitsExcess() public {
        _registerInvoice();
        ProofPaySettlement.Proof memory proof = _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT + 25e6, 1);
        bytes32 replayKey = _replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX);

        vm.expectEmit(true, true, true, true, address(settlement));
        emit SettlementFinalized(INVOICE_ID, replayKey, token, receiver, AMOUNT, 25e6);
        settlement.settleInvoice(INVOICE_ID, proof);

        (,, uint256 expectedAmount,, ProofPaySettlement.Status status) = settlement.invoices(INVOICE_ID);
        assertEq(expectedAmount, AMOUNT);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Settled));
    }

    function testSettlementFindsValidPaymentAfterUnrelatedTransfer() public {
        _registerInvoice();
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](2);
        logs[0] = _transferLog(makeAddr("unrelated-token"), receiver, AMOUNT);
        logs[1] = _transferLog(token, receiver, AMOUNT + 25e6);
        ProofPaySettlement.Proof memory proof = _proofWithLogs(SOURCE_CHAIN_KEY, 1, token, logs);
        bytes32 replayKey = _replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX);

        vm.expectEmit(true, true, true, true, address(settlement));
        emit SettlementFinalized(INVOICE_ID, replayKey, token, receiver, AMOUNT, 25e6);
        settlement.settleInvoice(INVOICE_ID, proof);

        (,,,, ProofPaySettlement.Status status) = settlement.invoices(INVOICE_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Settled));
    }

    function testSettlementPrefersExactPaymentOverLaterOverpayment() public {
        _registerInvoice();
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](2);
        logs[0] = _transferLog(token, receiver, AMOUNT);
        logs[1] = _transferLog(token, receiver, AMOUNT + 25e6);
        bytes32 replayKey = _replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX);

        vm.expectEmit(true, true, true, true, address(settlement));
        emit SettlementFinalized(INVOICE_ID, replayKey, token, receiver, AMOUNT, 0);
        settlement.settleInvoice(INVOICE_ID, _proofWithLogs(SOURCE_CHAIN_KEY, 1, token, logs));
    }

    function testSettlementPrefersExactPaymentAfterOverpayment() public {
        _registerInvoice();
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](2);
        logs[0] = _transferLog(token, receiver, AMOUNT + 25e6);
        logs[1] = _transferLog(token, receiver, AMOUNT);
        bytes32 replayKey = _replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX);

        vm.expectEmit(true, true, true, true, address(settlement));
        emit SettlementFinalized(INVOICE_ID, replayKey, token, receiver, AMOUNT, 0);
        settlement.settleInvoice(INVOICE_ID, _proofWithLogs(SOURCE_CHAIN_KEY, 1, token, logs));
    }

    function testSettlementDerivesUnderpaymentFromAllTransfers() public {
        _registerInvoice();
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](2);
        logs[0] = _transferLog(makeAddr("unrelated-token"), receiver, AMOUNT);
        logs[1] = _transferLog(token, receiver, AMOUNT - 1);

        vm.expectRevert(ProofPaySettlement.Underpaid.selector);
        settlement.settleInvoice(INVOICE_ID, _proofWithLogs(SOURCE_CHAIN_KEY, 1, token, logs));

        (,,,, ProofPaySettlement.Status status) = settlement.invoices(INVOICE_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Open));
        assertFalse(settlement.replayUsed(_replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX)));
    }

    function testSettlementDerivesWrongReceiverFromAllTransfers() public {
        _registerInvoice();
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](2);
        logs[0] = _transferLog(makeAddr("unrelated-token"), receiver, AMOUNT);
        logs[1] = _transferLog(token, makeAddr("wrong-receiver"), AMOUNT);

        vm.expectRevert(ProofPaySettlement.WrongReceiver.selector);
        settlement.settleInvoice(INVOICE_ID, _proofWithLogs(SOURCE_CHAIN_KEY, 1, token, logs));
    }

    function testSettlementRejectsWrongSourceChain() public {
        _registerInvoice();

        vm.expectRevert(ProofPaySettlement.WrongSourceChain.selector);
        settlement.settleInvoice(INVOICE_ID, _proof(SOURCE_CHAIN_KEY + 1, token, receiver, AMOUNT, 1));
    }

    function testSettlementRejectsVerifierFalse() public {
        _registerInvoice();
        verifier.setResult(FakeNativeVerifier.Result.False);

        vm.expectRevert(ProofPaySettlement.InvalidProof.selector);
        settlement.settleInvoice(INVOICE_ID, _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT, 1));
    }

    function testSettlementBubblesVerifierRevert() public {
        _registerInvoice();
        verifier.setResult(FakeNativeVerifier.Result.Revert);

        vm.expectRevert(FakeNativeVerifier.ForcedRevert.selector);
        settlement.settleInvoice(INVOICE_ID, _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT, 1));
    }

    function testSettlementRejectsUnregisteredAndAlreadySettledInvoices() public {
        ProofPaySettlement.Proof memory proof = _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT, 1);
        vm.expectRevert(ProofPaySettlement.InvalidState.selector);
        settlement.settleInvoice(INVOICE_ID, proof);

        _registerInvoice();
        settlement.settleInvoice(INVOICE_ID, proof);
        vm.expectRevert(ProofPaySettlement.InvalidState.selector);
        settlement.settleInvoice(INVOICE_ID, proof);
    }

    function testSettlementRejectsInvoiceAtExpiry() public {
        uint64 expiresAt = uint64(block.timestamp + 1 hours);
        vm.prank(registrar);
        settlement.registerInvoice(INVOICE_ID, token, receiver, AMOUNT, expiresAt);
        vm.warp(expiresAt);

        vm.expectRevert(ProofPaySettlement.Expired.selector);
        settlement.settleInvoice(INVOICE_ID, _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT, 1));
    }

    function testPauseRejectsSettlement() public {
        _registerInvoice();
        vm.prank(owner);
        settlement.pause();

        vm.expectRevert(ProofPaySettlement.Paused.selector);
        settlement.settleInvoice(INVOICE_ID, _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT, 1));
    }

    function testReplayCannotSettleAnotherInvoice() public {
        ProofPaySettlement.Proof memory proof = _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT, 1);
        _registerInvoice();
        settlement.settleInvoice(INVOICE_ID, proof);

        vm.prank(registrar);
        settlement.registerInvoice(SECOND_INVOICE_ID, token, receiver, AMOUNT, uint64(block.timestamp + 1 days));
        vm.expectRevert(ProofPaySettlement.DuplicateTransaction.selector);
        settlement.settleInvoice(SECOND_INVOICE_ID, proof);
    }

    function testInvoiceReplayCannotSettlePayRun() public {
        ProofPaySettlement.Proof memory proof = _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT, 1);
        _registerInvoice();
        settlement.settleInvoice(INVOICE_ID, proof);

        address[] memory recipients = new address[](1);
        recipients[0] = receiver;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = AMOUNT;
        vm.prank(registrar);
        settlement.registerPayRun(PAY_RUN_ID, token, recipients, amounts, uint64(block.timestamp + 1 days));

        vm.expectRevert(ProofPaySettlement.DuplicateTransaction.selector);
        settlement.settlePayRun(PAY_RUN_ID, proof);

        (,,, ProofPaySettlement.Status status,,) = settlement.payRuns(PAY_RUN_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Open));
    }

    function testSettlementRejectsWrongToken() public {
        _registerInvoice();

        vm.expectRevert(ProofPaySettlement.WrongToken.selector);
        settlement.settleInvoice(INVOICE_ID, _proof(SOURCE_CHAIN_KEY, makeAddr("wrong-token"), receiver, AMOUNT, 1));
    }

    function testSettlementRejectsWrongReceiver() public {
        _registerInvoice();

        vm.expectRevert(ProofPaySettlement.WrongReceiver.selector);
        settlement.settleInvoice(INVOICE_ID, _proof(SOURCE_CHAIN_KEY, token, makeAddr("wrong-receiver"), AMOUNT, 1));
    }

    function testSettlementRejectsUnderpayment() public {
        _registerInvoice();

        vm.expectRevert(ProofPaySettlement.Underpaid.selector);
        settlement.settleInvoice(INVOICE_ID, _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT - 1, 1));
    }

    function testSettlementRejectsFailedReceipt() public {
        _registerInvoice();

        vm.expectRevert(EvmReceiptDecoder.FailedReceipt.selector);
        settlement.settleInvoice(INVOICE_ID, _proof(SOURCE_CHAIN_KEY, token, receiver, AMOUNT, 0));

        (,,,, ProofPaySettlement.Status status) = settlement.invoices(INVOICE_ID);
        assertEq(uint256(status), uint256(ProofPaySettlement.Status.Open));
        assertFalse(settlement.replayUsed(_replayKey(SOURCE_CHAIN_KEY, HEIGHT, TX_INDEX)));
    }

    function _registerInvoice() internal {
        vm.prank(registrar);
        settlement.registerInvoice(INVOICE_ID, token, receiver, AMOUNT, uint64(block.timestamp + 1 days));
    }

    function _proof(uint64 chainKey, address proofToken, address proofReceiver, uint256 amount, uint8 receiptStatus)
        internal
        view
        returns (ProofPaySettlement.Proof memory)
    {
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](1);
        logs[0] = _transferLog(proofToken, proofReceiver, amount);
        return _proofWithLogs(chainKey, receiptStatus, proofToken, logs);
    }

    function _proofWithLogs(uint64 chainKey, uint8 receiptStatus, address transactionTo, ProofReceiptLog[] memory logs)
        internal
        view
        returns (ProofPaySettlement.Proof memory)
    {
        return ProofPaySettlement.Proof({
            chainKey: chainKey,
            height: HEIGHT,
            encodedTransaction: buildType2Receipt(receiptStatus, payer, transactionTo, logs),
            merkleProof: buildMerkleProof(TX_INDEX, 3),
            continuityProof: buildContinuityProof()
        });
    }

    function _transferLog(address transferToken, address transferReceiver, uint256 amount)
        internal
        view
        returns (ProofReceiptLog memory)
    {
        bytes32[] memory topics = new bytes32[](3);
        topics[0] = keccak256("Transfer(address,address,uint256)");
        topics[1] = bytes32(uint256(uint160(payer)));
        topics[2] = bytes32(uint256(uint160(transferReceiver)));
        return ProofReceiptLog({address_: transferToken, topics: topics, data: abi.encode(amount)});
    }

    function _replayKey(uint64 chainKey, uint64 height, uint64 transactionIndex) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(chainKey, height, transactionIndex));
    }
}
