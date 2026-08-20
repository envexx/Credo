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
    error UnsupportedToken();
    error InvalidExpiry();
    error DuplicateInvoice();
    error WrongSourceChain();
    error InvalidProof();
    error InvalidState();
    error Expired();
    error Paused();
    error DuplicateTransaction();
    error WrongToken();
    error WrongReceiver();
    error Underpaid();

    address public immutable owner;
    address public registrar;
    INativeQueryVerifier public immutable verifier;
    uint64 public immutable expectedSourceChainKey;
    address public immutable allowedToken;
    bool public paused;
    mapping(bytes32 invoiceId => Invoice invoice) public invoices;
    mapping(bytes32 replayKey => bool used) public replayUsed;

    event SettlementFinalized(
        bytes32 indexed invoiceId,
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

    function settleInvoice(bytes32 invoiceId, Proof calldata proof) external {
        if (paused) revert Paused();
        Invoice storage invoice = invoices[invoiceId];
        if (invoice.status != Status.Open) revert InvalidState();
        if (block.timestamp >= invoice.expiresAt) revert Expired();
        if (proof.chainKey != expectedSourceChainKey) revert WrongSourceChain();
        if (!verifier.verifyAndEmit(
                proof.chainKey, proof.height, proof.encodedTransaction, proof.merkleProof, proof.continuityProof
            )) revert InvalidProof();
        uint64 transactionIndex = verifier.calculateTxIndex(proof.merkleProof);
        bytes32 replayKey = keccak256(abi.encodePacked(proof.chainKey, proof.height, transactionIndex));
        if (replayUsed[replayKey]) revert DuplicateTransaction();
        EvmReceiptDecoder.Transfer[] memory transfers =
            EvmReceiptDecoder.requireSuccessfulTransfers(proof.encodedTransaction);
        EvmReceiptDecoder.Transfer memory transfer = transfers[0];
        for (uint256 i = 1; i < transfers.length; ++i) {
            EvmReceiptDecoder.Transfer memory candidate = transfers[i];
            if (
                candidate.token == invoice.token && candidate.to == invoice.receiver
                    && candidate.amount >= invoice.amount
            ) {
                transfer = candidate;
                break;
            }
        }
        if (transfer.token != invoice.token) revert WrongToken();
        if (transfer.to != invoice.receiver) revert WrongReceiver();
        if (transfer.amount < invoice.amount) revert Underpaid();

        replayUsed[replayKey] = true;
        invoice.status = Status.Settled;
        emit SettlementFinalized(
            invoiceId, replayKey, transfer.token, transfer.to, invoice.amount, transfer.amount - invoice.amount
        );
    }
}
