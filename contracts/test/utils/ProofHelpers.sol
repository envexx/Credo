// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {INativeQueryVerifier} from "../../src/interfaces/INativeQueryVerifier.sol";

struct ReceiptLog {
    address address_;
    bytes32[] topics;
    bytes data;
}

function buildMerkleProof(uint64 index, uint256 levels) pure returns (INativeQueryVerifier.MerkleProof memory) {
    INativeQueryVerifier.MerkleProofEntry[] memory siblings = new INativeQueryVerifier.MerkleProofEntry[](levels);
    for (uint256 i; i < levels; ++i) {
        siblings[i] =
            INativeQueryVerifier.MerkleProofEntry({hash: keccak256(abi.encode(i)), isLeft: ((index >> i) & 1) == 1});
    }
    return INativeQueryVerifier.MerkleProof({root: keccak256("root"), siblings: siblings});
}

function buildContinuityProof() pure returns (INativeQueryVerifier.ContinuityProof memory) {
    bytes32[] memory roots = new bytes32[](1);
    roots[0] = keccak256("root0");
    return INativeQueryVerifier.ContinuityProof({lowerEndpointDigest: keccak256("lower"), roots: roots});
}

function buildType2Chunks(uint8 status, address from, address to, ReceiptLog[] memory logs)
    pure
    returns (bytes[] memory chunks)
{
    chunks = new bytes[](3);
    chunks[0] = abi.encode(uint64(7), uint64(50_000), from, false, to, uint256(0), bytes(""));

    AccessListEntryBytes32[] memory accessList = new AccessListEntryBytes32[](0);
    chunks[1] = abi.encode(uint64(11155111), uint128(1), uint128(2), accessList, uint8(0), bytes32(0), bytes32(0));
    chunks[2] = abi.encode(status, uint64(49_000), logs, bytes(""));
}

function buildType2Receipt(uint8 status, address from, address to, ReceiptLog[] memory logs)
    pure
    returns (bytes memory)
{
    return abi.encode(uint8(2), buildType2Chunks(status, from, to, logs));
}

struct AccessListEntryBytes32 {
    address account;
    bytes32[] storageKeys;
}
