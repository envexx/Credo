// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {INativeQueryVerifier} from "./interfaces/INativeQueryVerifier.sol";
import {EvmReceiptDecoder} from "./libraries/EvmReceiptDecoder.sol";

contract ProofPaySettlement {
    enum Status {
        Unregistered,
        Open,
        Settled
    }

    struct Invoice {
        address token;
        address receiver;
        uint256 amount;
        uint64 expiresAt;
        Status status;
    }

    struct PayRun {
        address token;
        uint64 expiresAt;
        uint8 itemCount;
        Status status;
        bytes32 commitment;
        uint256 total;
    }

    struct PayItem {
        address receiver;
        uint256 amount;
    }

    struct Proof {
        uint64 chainKey;
        uint64 height;
        bytes encodedTransaction;
        INativeQueryVerifier.MerkleProof merkleProof;
        INativeQueryVerifier.ContinuityProof continuityProof;
    }

    error InvalidOwner();
    error InvalidRegistrar();
    error InvalidVerifier();
    error InvalidSourceChainKey();
    error InvalidAllowedToken();
    error Unauthorized();
    error InvalidInvoice();
    error InvalidPayRun();
    error InvalidPayItem();
    error UnsupportedToken();
    error InvalidExpiry();
    error DuplicateInvoice();
    error DuplicatePayRun();
    error WrongSourceChain();
    error InvalidProof();
    error InvalidState();
    error Expired();
    error Paused();
    error DuplicateTransaction();
    error WrongToken();
    error WrongReceiver();
    error Underpaid();
    error WrongAmount();
    error IncompletePayRun();

    address public immutable owner;
    address public registrar;
    INativeQueryVerifier public immutable verifier;
    uint64 public immutable expectedSourceChainKey;
    address public immutable allowedToken;
    bool public paused;
    mapping(bytes32 invoiceId => Invoice invoice) public invoices;
    mapping(bytes32 payRunId => PayRun payRun) public payRuns;
    mapping(bytes32 payRunId => PayItem[] items) private _payRunItems;
    mapping(bytes32 replayKey => bool used) public replayUsed;

    event SettlementFinalized(
        bytes32 indexed obligationId,
        bytes32 indexed replayKey,
        address indexed token,
        address receiver,
        uint256 settledAmount,
        uint256 excessAmount
    );

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    constructor(
        address owner_,
        address registrar_,
        address verifier_,
        uint64 expectedSourceChainKey_,
        address allowedToken_
    ) {
        if (owner_ == address(0)) revert InvalidOwner();
        if (registrar_ == address(0)) revert InvalidRegistrar();
        if (verifier_ == address(0)) revert InvalidVerifier();
        if (expectedSourceChainKey_ == 0) revert InvalidSourceChainKey();
        if (allowedToken_ == address(0)) revert InvalidAllowedToken();
        owner = owner_;
        registrar = registrar_;
        verifier = INativeQueryVerifier(verifier_);
        expectedSourceChainKey = expectedSourceChainKey_;
        allowedToken = allowedToken_;
    }

    function setRegistrar(address registrar_) external onlyOwner {
        if (registrar_ == address(0)) revert InvalidRegistrar();
        registrar = registrar_;
    }

    function pause() external onlyOwner {
        paused = true;
    }

    function unpause() external onlyOwner {
        paused = false;
    }

    function registerInvoice(bytes32 invoiceId, address token, address receiver, uint256 amount, uint64 expiresAt)
        external
    {
        if (msg.sender != registrar) revert Unauthorized();
        if (invoiceId == bytes32(0) || receiver == address(0) || amount == 0) revert InvalidInvoice();
        if (token != allowedToken) revert UnsupportedToken();
        if (expiresAt <= block.timestamp) revert InvalidExpiry();
        if (invoices[invoiceId].status != Status.Unregistered) revert DuplicateInvoice();
        invoices[invoiceId] = Invoice(token, receiver, amount, expiresAt, Status.Open);
    }

    function registerPayRun(
        bytes32 payRunId,
        address token,
        address[] calldata recipients,
        uint256[] calldata amounts,
        uint64 expiresAt
    ) external {
        if (msg.sender != registrar) revert Unauthorized();
        if (payRunId == bytes32(0) || recipients.length == 0 || recipients.length != amounts.length) {
            revert InvalidPayRun();
        }
        if (recipients.length > 50) revert InvalidPayRun();
        if (token != allowedToken) revert UnsupportedToken();
        if (expiresAt <= block.timestamp) revert InvalidExpiry();
        if (payRuns[payRunId].status != Status.Unregistered) revert DuplicatePayRun();

        uint256 total;
        for (uint256 i; i < recipients.length; ++i) {
            if (recipients[i] == address(0) || amounts[i] == 0) revert InvalidPayItem();
            total += amounts[i];
            _payRunItems[payRunId].push(PayItem(recipients[i], amounts[i]));
        }
        payRuns[payRunId] = PayRun({
            token: token,
            expiresAt: expiresAt,
            itemCount: uint8(recipients.length),
            status: Status.Open,
            commitment: keccak256(abi.encode(token, recipients, amounts)),
            total: total
        });
    }

    function payRunItem(bytes32 payRunId, uint256 index) external view returns (address receiver, uint256 amount) {
        PayItem storage item = _payRunItems[payRunId][index];
        return (item.receiver, item.amount);
    }

    function settleInvoice(bytes32 invoiceId, Proof calldata proof) external {
        if (paused) revert Paused();
        Invoice storage invoice = invoices[invoiceId];
        if (invoice.status != Status.Open) revert InvalidState();
        if (block.timestamp >= invoice.expiresAt) revert Expired();
        (bytes32 replayKey, EvmReceiptDecoder.Transfer[] memory transfers) = _verifyProof(proof);
        EvmReceiptDecoder.Transfer memory transfer;
        bool sufficient;
        bool tokenMatch;
        bool receiverMatch;
        for (uint256 i; i < transfers.length; ++i) {
            EvmReceiptDecoder.Transfer memory candidate = transfers[i];
            if (candidate.token != invoice.token) continue;
            tokenMatch = true;
            if (candidate.to != invoice.receiver) continue;
            receiverMatch = true;
            if (candidate.amount == invoice.amount) {
                transfer = candidate;
                sufficient = true;
                break;
            }
            if (candidate.amount > invoice.amount && !sufficient) {
                transfer = candidate;
                sufficient = true;
            }
        }
        if (!sufficient) {
            if (receiverMatch) revert Underpaid();
            if (tokenMatch) revert WrongReceiver();
            revert WrongToken();
        }

        replayUsed[replayKey] = true;
        invoice.status = Status.Settled;
        emit SettlementFinalized(
            invoiceId, replayKey, transfer.token, transfer.to, invoice.amount, transfer.amount - invoice.amount
        );
    }

    function settlePayRun(bytes32 payRunId, Proof calldata proof) external {
        PayRun storage payRun = payRuns[payRunId];
        if (payRun.status != Status.Open) revert InvalidState();
        if (block.timestamp >= payRun.expiresAt) revert Expired();
        if (paused) revert Paused();

        (bytes32 replayKey, EvmReceiptDecoder.Transfer[] memory transfers) = _verifyProof(proof);
        PayItem[] storage items = _payRunItems[payRunId];
        if (transfers.length != items.length) revert IncompletePayRun();
        for (uint256 i; i < items.length; ++i) {
            if (transfers[i].token != payRun.token) revert WrongToken();
            if (transfers[i].to != items[i].receiver) revert WrongReceiver();
            if (transfers[i].amount != items[i].amount) revert WrongAmount();
        }

        replayUsed[replayKey] = true;
        payRun.status = Status.Settled;
        emit SettlementFinalized(payRunId, replayKey, payRun.token, address(0), payRun.total, 0);
    }

    function _verifyProof(Proof calldata proof)
        private
        returns (bytes32 replayKey, EvmReceiptDecoder.Transfer[] memory transfers)
    {
        if (proof.chainKey != expectedSourceChainKey) revert WrongSourceChain();
        if (!verifier.verifyAndEmit(
                proof.chainKey, proof.height, proof.encodedTransaction, proof.merkleProof, proof.continuityProof
            )) revert InvalidProof();
        uint64 transactionIndex = verifier.calculateTxIndex(proof.merkleProof);
        replayKey = keccak256(abi.encodePacked(proof.chainKey, proof.height, transactionIndex));
        if (replayUsed[replayKey]) revert DuplicateTransaction();
        transfers = EvmReceiptDecoder.requireSuccessfulTransfers(proof.encodedTransaction);
    }
}
