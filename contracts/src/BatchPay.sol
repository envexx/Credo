// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20Minimal} from "./interfaces/IERC20Minimal.sol";

contract BatchPay {
    error InvalidBatch();
    error InvalidItem();
    error TransferFailed();
    error UnsupportedToken();
    error InvalidAllowedToken();

    address public immutable allowedToken;

    event PayRunExecuted(
        bytes32 indexed payRunId, address indexed payer, address indexed token, uint256 recipientCount, uint256 total
    );

    constructor(address allowedToken_) {
        if (allowedToken_ == address(0)) revert InvalidAllowedToken();
        allowedToken = allowedToken_;
    }

    function pay(bytes32 payRunId, address token, address[] calldata recipients, uint256[] calldata amounts) external {
        if (token != allowedToken) revert UnsupportedToken();
        if (recipients.length == 0 || recipients.length != amounts.length || recipients.length > 50) {
            revert InvalidBatch();
        }

        uint256 total;
        for (uint256 i; i < recipients.length; ++i) {
            if (recipients[i] == address(0) || amounts[i] == 0) revert InvalidItem();
            total += amounts[i];
            if (!IERC20Minimal(token).transferFrom(msg.sender, recipients[i], amounts[i])) revert TransferFailed();
        }

        emit PayRunExecuted(payRunId, msg.sender, token, recipients.length, total);
    }
}
