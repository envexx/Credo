// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {ProofPaySettlement} from "../src/ProofPaySettlement.sol";
import {FakeNativeVerifier} from "./utils/FakeNativeVerifier.sol";
import {
    ReceiptLog as ProofReceiptLog,
    buildContinuityProof,
    buildMerkleProof,
    buildType2Receipt
} from "./utils/ProofHelpers.sol";

contract PayrollSettlementHandler is Test {
    uint64 internal constant SOURCE_CHAIN_KEY = 11_155_111;

    ProofPaySettlement internal immutable settlement;
    FakeNativeVerifier internal immutable verifier;
    address internal immutable token;
    address internal immutable recipient;
    address internal immutable payer;

    uint64 internal nextHeight;
    uint256 internal nextPayRun;
    mapping(bytes32 replayKey => uint256 count) public successfulSettlementsForReplay;
    bytes32[] internal settledPayRunIds;

    uint256 public maxSuccessfulSettlementsForReplay;
    uint256 public approvedSuccessfulPaths;
    uint256 public rejectedPaths;
    uint256 public replayRejectedPaths;
    uint256 public reopenRejectedPaths;
    uint256 public invalidSettlements;

    constructor(ProofPaySettlement settlement_, FakeNativeVerifier verifier_, address token_) {
        settlement = settlement_;
        verifier = verifier_;
        token = token_;
        recipient = makeAddr("invariant-recipient");
        payer = makeAddr("invariant-payer");
    }

    function settleApproved(uint128 rawAmount) external {
        uint256 amount = bound(uint256(rawAmount), 1, type(uint128).max);
        (uint64 height, uint8 transactionIndex, bytes32 replayKey) = _nextReplay();
        bytes32 payRunId = _register(amount);
        settlement.settlePayRun(payRunId, _proof(height, transactionIndex, amount, 1, false));
        _recordSuccess(payRunId, replayKey, true);
    }

    function attemptReplay(uint128 rawAmount) external {
        uint256 amount = bound(uint256(rawAmount), 1, type(uint128).max);
        (uint64 height, uint8 transactionIndex, bytes32 replayKey) = _nextReplay();
        bytes32 firstPayRunId = _register(amount);
        bytes32 secondPayRunId = _register(amount);
        ProofPaySettlement.Proof memory proof = _proof(height, transactionIndex, amount, 1, false);

        settlement.settlePayRun(firstPayRunId, proof);
        _recordSuccess(firstPayRunId, replayKey, true);
        try settlement.settlePayRun(secondPayRunId, proof) {
            _recordSuccess(secondPayRunId, replayKey, true);
        } catch {
            ++rejectedPaths;
            ++replayRejectedPaths;
        }
    }

    function attemptRejected(uint8 rawMode, uint128 rawAmount) external {
        uint8 mode = uint8(bound(uint256(rawMode), 0, 2));
        uint256 amount = bound(uint256(rawAmount), 1, type(uint128).max);
        (uint64 height, uint8 transactionIndex, bytes32 replayKey) = _nextReplay();
        bytes32 payRunId = _register(amount);
        verifier.setResult(mode == 0 ? FakeNativeVerifier.Result.False : FakeNativeVerifier.Result.True);
        ProofPaySettlement.Proof memory proof = _proof(height, transactionIndex, amount, mode == 1 ? 0 : 1, mode == 2);

        try settlement.settlePayRun(payRunId, proof) {
            _recordSuccess(payRunId, replayKey, false);
        } catch {
            ++rejectedPaths;
        }
        verifier.setResult(FakeNativeVerifier.Result.True);
    }

    function attemptReopen(uint256 rawIndex, uint128 rawAmount) external {
        uint256 amount = bound(uint256(rawAmount), 1, type(uint128).max);
        bytes32 payRunId = settledPayRunIds[bound(rawIndex, 0, settledPayRunIds.length - 1)];
        address[] memory recipients = new address[](1);
        recipients[0] = recipient;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = amount;

        try settlement.registerPayRun(payRunId, token, recipients, amounts, uint64(block.timestamp + 30 days)) {}
        catch {
            ++rejectedPaths;
            ++reopenRejectedPaths;
        }
    }

    function settledPayRunCount() external view returns (uint256) {
        return settledPayRunIds.length;
    }

    function settledPayRunAt(uint256 index) external view returns (bytes32) {
        return settledPayRunIds[index];
    }

    function _register(uint256 amount) internal returns (bytes32 payRunId) {
        payRunId = keccak256(abi.encodePacked("invariant-pay-run", ++nextPayRun));
        address[] memory recipients = new address[](1);
        recipients[0] = recipient;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = amount;
        settlement.registerPayRun(payRunId, token, recipients, amounts, uint64(block.timestamp + 30 days));
    }

    function _proof(uint64 height, uint8 transactionIndex, uint256 amount, uint8 receiptStatus, bool malformed)
        internal
        view
        returns (ProofPaySettlement.Proof memory)
    {
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](1);
        bytes32[] memory topics = new bytes32[](3);
        topics[0] = keccak256("Transfer(address,address,uint256)");
        topics[1] = bytes32(uint256(uint160(payer)));
        topics[2] = bytes32(uint256(uint160(recipient)));
        bytes memory data = abi.encode(amount);
        if (malformed) data = hex"01";
        logs[0] = ProofReceiptLog({address_: token, topics: topics, data: data});
        return ProofPaySettlement.Proof({
            chainKey: SOURCE_CHAIN_KEY,
            height: height,
            encodedTransaction: buildType2Receipt(receiptStatus, payer, token, logs),
            merkleProof: buildMerkleProof(transactionIndex, 8),
            continuityProof: buildContinuityProof()
        });
    }

    function _nextReplay() internal returns (uint64 height, uint8 transactionIndex, bytes32 replayKey) {
        height = ++nextHeight;
        transactionIndex = uint8(height);
        replayKey = keccak256(abi.encodePacked(SOURCE_CHAIN_KEY, height, uint64(transactionIndex)));
    }

    function _recordSuccess(bytes32 payRunId, bytes32 replayKey, bool approvedAndSuccessful) internal {
        uint256 count = ++successfulSettlementsForReplay[replayKey];
        if (count > maxSuccessfulSettlementsForReplay) maxSuccessfulSettlementsForReplay = count;
        settledPayRunIds.push(payRunId);
        if (approvedAndSuccessful) ++approvedSuccessfulPaths;
        else ++invalidSettlements;
    }
}

contract ProofPaySettlementInvariantTest is StdInvariant, Test {
    uint64 internal constant SOURCE_CHAIN_KEY = 11_155_111;

    ProofPaySettlement internal settlement;
    FakeNativeVerifier internal verifier;
    PayrollSettlementHandler internal handler;

    function setUp() public {
        address token = makeAddr("token");
        verifier = new FakeNativeVerifier();
        settlement = new ProofPaySettlement(address(this), address(this), address(verifier), SOURCE_CHAIN_KEY, token);
        handler = new PayrollSettlementHandler(settlement, verifier, token);
        settlement.setRegistrar(address(handler));

        handler.settleApproved(1);
        handler.attemptReplay(2);
        handler.attemptRejected(0, 3);
        handler.attemptRejected(1, 4);
        handler.attemptRejected(2, 5);
        handler.attemptReopen(0, 6);
        targetContract(address(handler));
    }

    function invariantOneReplaySettlesAtMostOnce() public view {
        assertLe(handler.maxSuccessfulSettlementsForReplay(), 1);
    }

    function invariantSettledPayRunNeverReopens() public view {
        uint256 count = handler.settledPayRunCount();
        for (uint256 i; i < count; ++i) {
            (,,, ProofPaySettlement.Status status,,) = settlement.payRuns(handler.settledPayRunAt(i));
            assertEq(uint256(status), uint256(ProofPaySettlement.Status.Settled));
        }
    }

    function invariantOnlyVerifierApprovedSuccessfulReceiptsSettle() public view {
        assertEq(handler.invalidSettlements(), 0);
    }

    function invariantHandlerExercisesSuccessfulAndRejectedPaths() public view {
        assertGt(handler.approvedSuccessfulPaths(), 0);
        assertGt(handler.rejectedPaths(), 0);
        assertGt(handler.replayRejectedPaths(), 0);
        assertGt(handler.reopenRejectedPaths(), 0);
    }
}
