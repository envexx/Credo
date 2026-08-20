// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {EvmReceiptDecoder} from "../src/libraries/EvmReceiptDecoder.sol";
import {ReceiptLog as ProofReceiptLog, buildType2Chunks, buildType2Receipt} from "./utils/ProofHelpers.sol";

contract EvmReceiptDecoderHarness {
    function requireSuccessfulTransfers(bytes memory encodedTransaction)
        external
        pure
        returns (EvmReceiptDecoder.Transfer[] memory)
    {
        return EvmReceiptDecoder.requireSuccessfulTransfers(encodedTransaction);
    }

    function requireSuccessfulTransfer(bytes memory encodedTransaction)
        external
        pure
        returns (EvmReceiptDecoder.Transfer memory)
    {
        return EvmReceiptDecoder.requireSuccessfulTransfer(encodedTransaction);
    }
}

contract EvmReceiptDecoderTest is Test {
    bytes32 internal constant TRANSFER_TOPIC = keccak256("Transfer(address,address,uint256)");

    address internal token = makeAddr("token");
    address internal secondToken = makeAddr("secondToken");
    address internal payer = makeAddr("payer");
    address internal secondPayer = makeAddr("secondPayer");
    address internal receiver = makeAddr("receiver");
    address internal secondReceiver = makeAddr("secondReceiver");

    EvmReceiptDecoderHarness internal harness;

    function setUp() public {
        harness = new EvmReceiptDecoderHarness();
    }

    function testExtractsTransferFromSuccessfulOfficialTypeTwoReceipt() public view {
        EvmReceiptDecoder.Transfer memory transfer =
            harness.requireSuccessfulTransfer(_officialReceipt(1, _transferLogs()));

        assertEq(transfer.token, token);
        assertEq(transfer.from, payer);
        assertEq(transfer.to, receiver);
        assertEq(transfer.amount, 500e6);
    }

    function testExtractsEveryTransferInReceiptOrder() public view {
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](2);
        logs[0] = _log(token, _transferTopicsFor(payer, receiver), abi.encode(500e6));
        logs[1] = _log(secondToken, _transferTopicsFor(secondPayer, secondReceiver), abi.encode(750e6));

        EvmReceiptDecoder.Transfer[] memory transfers = harness.requireSuccessfulTransfers(_officialReceipt(1, logs));

        assertEq(transfers.length, 2);
        assertEq(transfers[0].token, token);
        assertEq(transfers[0].from, payer);
        assertEq(transfers[0].to, receiver);
        assertEq(transfers[0].amount, 500e6);
        assertEq(transfers[1].token, secondToken);
        assertEq(transfers[1].from, secondPayer);
        assertEq(transfers[1].to, secondReceiver);
        assertEq(transfers[1].amount, 750e6);
    }

    function testRejectsMalformedEncoding() public {
        vm.expectRevert();
        harness.requireSuccessfulTransfer(hex"abcd");
    }

    function testRejectsUnsupportedTransactionType() public {
        bytes[] memory chunks = _officialChunks(1, _transferLogs());

        vm.expectRevert(EvmReceiptDecoder.UnsupportedTransactionType.selector);
        harness.requireSuccessfulTransfer(abi.encode(uint8(5), chunks));
    }

    function testRejectsFailedReceipt() public {
        vm.expectRevert(EvmReceiptDecoder.FailedReceipt.selector);
        harness.requireSuccessfulTransfer(_officialReceipt(0, _transferLogs()));
    }

    function testRejectsTransferWithMalformedTopics() public {
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](1);
        bytes32[] memory topics = new bytes32[](2);
        topics[0] = TRANSFER_TOPIC;
        topics[1] = bytes32(uint256(uint160(payer)));
        logs[0] = _log(token, topics, abi.encode(500e6));

        vm.expectRevert(EvmReceiptDecoder.MalformedTransfer.selector);
        harness.requireSuccessfulTransfer(_officialReceipt(1, logs));
    }

    function testRejectsTransferWithMalformedData() public {
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](1);
        logs[0] = _log(token, _transferTopics(), hex"01");

        vm.expectRevert(EvmReceiptDecoder.MalformedTransfer.selector);
        harness.requireSuccessfulTransfer(_officialReceipt(1, logs));
    }

    function testRejectsNonCanonicalTransferTopicAddress() public {
        ProofReceiptLog[] memory logs = _transferLogs();
        logs[0].topics[2] = bytes32((uint256(1) << 200) | uint256(uint160(receiver)));

        vm.expectRevert(EvmReceiptDecoder.MalformedTransfer.selector);
        harness.requireSuccessfulTransfer(_officialReceipt(1, logs));
    }

    function testRejectsReceiptWithoutTransfer() public {
        ProofReceiptLog[] memory logs = new ProofReceiptLog[](1);
        bytes32[] memory topics = new bytes32[](1);
        topics[0] = keccak256("Approval(address,address,uint256)");
        logs[0] = _log(token, topics, abi.encode(500e6));

        vm.expectRevert(EvmReceiptDecoder.TransferNotFound.selector);
        harness.requireSuccessfulTransfer(_officialReceipt(1, logs));
    }

    function _officialReceipt(uint8 status, ProofReceiptLog[] memory logs) internal view returns (bytes memory) {
        return buildType2Receipt(status, payer, token, logs);
    }

    function _officialChunks(uint8 status, ProofReceiptLog[] memory logs) internal view returns (bytes[] memory) {
        return buildType2Chunks(status, payer, token, logs);
    }

    function _transferLogs() internal view returns (ProofReceiptLog[] memory logs) {
        logs = new ProofReceiptLog[](1);
        logs[0] = _log(token, _transferTopics(), abi.encode(500e6));
    }

    function _transferTopics() internal view returns (bytes32[] memory topics) {
        return _transferTopicsFor(payer, receiver);
    }

    function _transferTopicsFor(address from, address to) internal pure returns (bytes32[] memory topics) {
        topics = new bytes32[](3);
        topics[0] = TRANSFER_TOPIC;
        topics[1] = bytes32(uint256(uint160(from)));
        topics[2] = bytes32(uint256(uint160(to)));
    }

    function _log(address emitter, bytes32[] memory topics, bytes memory data)
        internal
        pure
        returns (ProofReceiptLog memory)
    {
        return ProofReceiptLog({address_: emitter, topics: topics, data: data});
    }
}
