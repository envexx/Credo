// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {EvmV1Decoder} from "@gluwa/usc-contracts/contracts/decoding/EvmV1Decoder.sol";

/// @notice Extracts a checked ERC-20 Transfer from an official EVM V1 receipt.
library EvmReceiptDecoder {
    bytes32 internal constant TRANSFER_TOPIC = keccak256("Transfer(address,address,uint256)");

    error UnsupportedTransactionType();
    error FailedReceipt();
    error MalformedTransfer();
    error TransferNotFound();

    struct Transfer {
        address token;
        address from;
        address to;
        uint256 amount;
    }

    function requireSuccessfulTransfers(bytes memory encodedTransaction)
        internal
        pure
        returns (Transfer[] memory transfers)
    {
        if (!EvmV1Decoder.isValidTransactionType(EvmV1Decoder.getTransactionType(encodedTransaction))) {
            revert UnsupportedTransactionType();
        }

        EvmV1Decoder.ReceiptFields memory receipt = EvmV1Decoder.decodeReceiptFields(encodedTransaction);
        if (receipt.receiptStatus != 1) revert FailedReceipt();

        EvmV1Decoder.LogEntry[] memory logs = EvmV1Decoder.getLogsByEventSignature(receipt, TRANSFER_TOPIC);
        if (logs.length == 0) revert TransferNotFound();

        transfers = new Transfer[](logs.length);
        for (uint256 i; i < logs.length; ++i) {
            EvmV1Decoder.LogEntry memory log = logs[i];
            _requireValidTransfer(log);
            transfers[i] = Transfer({
                token: log.address_,
                from: address(uint160(uint256(log.topics[1]))),
                to: address(uint160(uint256(log.topics[2]))),
                amount: abi.decode(log.data, (uint256))
            });
        }
    }

    function requireSuccessfulTransfer(bytes memory encodedTransaction)
        internal
        pure
        returns (Transfer memory transfer)
    {
        Transfer[] memory transfers = requireSuccessfulTransfers(encodedTransaction);
        return transfers[0];
    }

    function _requireValidTransfer(EvmV1Decoder.LogEntry memory log) private pure {
        if (log.topics.length != 3 || log.data.length != 32) revert MalformedTransfer();
        if (uint256(log.topics[1]) >> 160 != 0 || uint256(log.topics[2]) >> 160 != 0) {
            revert MalformedTransfer();
        }
    }
}
