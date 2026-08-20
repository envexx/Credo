// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {BatchPay} from "../src/BatchPay.sol";
import {MockERC20} from "./utils/MockERC20.sol";

contract BatchPayTest is Test {
    bytes32 internal constant PAY_RUN_ID = keccak256("pay-run-1");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");

    BatchPay internal batchPay;
    MockERC20 internal token;
    MockERC20 internal otherToken;

    event PayRunExecuted(
        bytes32 indexed payRunId, address indexed payer, address indexed token, uint256 recipientCount, uint256 total
    );

    function setUp() public {
        token = new MockERC20();
        otherToken = new MockERC20();
        batchPay = new BatchPay(address(token));
    }

    function testConstructorRejectsZeroAllowedToken() public {
        vm.expectRevert(bytes4(keccak256("InvalidAllowedToken()")));
        new BatchPay(address(0));
    }

    function testPayTransfersEveryItemAndEmitsSummary() public {
        (address[] memory recipients, uint256[] memory amounts) = _twoPayments();
        token.mint(address(this), 300e6);
        token.approve(address(batchPay), 300e6);

        vm.expectEmit(true, true, true, true, address(batchPay));
        emit PayRunExecuted(PAY_RUN_ID, address(this), address(token), 2, 300e6);
        batchPay.pay(PAY_RUN_ID, address(token), recipients, amounts);

        assertEq(token.balanceOf(alice), 100e6);
        assertEq(token.balanceOf(bob), 200e6);
    }

    function testPayRevertsEntireBatchWhenOneTransferFails() public {
        (address[] memory recipients, uint256[] memory amounts) = _twoPayments();
        token.mint(address(this), 299e6);
        token.approve(address(batchPay), 299e6);

        vm.expectRevert(BatchPay.TransferFailed.selector);
        batchPay.pay(PAY_RUN_ID, address(token), recipients, amounts);

        assertEq(token.balanceOf(alice), 0);
        assertEq(token.balanceOf(bob), 0);
    }

    function testPayRejectsWrongToken() public {
        (address[] memory recipients, uint256[] memory amounts) = _twoPayments();

        vm.expectRevert(BatchPay.UnsupportedToken.selector);
        batchPay.pay(PAY_RUN_ID, address(otherToken), recipients, amounts);
    }

    function testPayRejectsEmptyBatch() public {
        address[] memory recipients = new address[](0);
        uint256[] memory amounts = new uint256[](0);

        vm.expectRevert(BatchPay.InvalidBatch.selector);
        batchPay.pay(PAY_RUN_ID, address(token), recipients, amounts);
    }

    function testPayRejectsMismatchedBatch() public {
        address[] memory recipients = new address[](1);
        recipients[0] = alice;
        uint256[] memory amounts = new uint256[](0);

        vm.expectRevert(BatchPay.InvalidBatch.selector);
        batchPay.pay(PAY_RUN_ID, address(token), recipients, amounts);
    }

    function testPayRejectsZeroAmount() public {
        address[] memory recipients = new address[](1);
        recipients[0] = alice;
        uint256[] memory amounts = new uint256[](1);

        vm.expectRevert(BatchPay.InvalidItem.selector);
        batchPay.pay(PAY_RUN_ID, address(token), recipients, amounts);
    }

    function testPayRejectsZeroRecipient() public {
        address[] memory recipients = new address[](1);
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 1;

        vm.expectRevert(BatchPay.InvalidItem.selector);
        batchPay.pay(PAY_RUN_ID, address(token), recipients, amounts);
    }

    function testPayRejectsMoreThanFiftyRecipients() public {
        address[] memory recipients = new address[](51);
        uint256[] memory amounts = new uint256[](51);
        for (uint256 i; i < recipients.length; ++i) {
            recipients[i] = alice;
            amounts[i] = 1;
        }

        vm.expectRevert(BatchPay.InvalidBatch.selector);
        batchPay.pay(PAY_RUN_ID, address(token), recipients, amounts);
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
