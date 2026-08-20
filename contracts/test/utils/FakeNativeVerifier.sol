// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {INativeQueryVerifier} from "../../src/interfaces/INativeQueryVerifier.sol";

/// @notice Configurable local stand-in for the BlockProver precompile.
contract FakeNativeVerifier is INativeQueryVerifier {
    enum Result {
        True,
        False,
        Revert
    }

    error ForcedRevert();

    Result public result = Result.True;

    function setResult(Result result_) external {
        result = result_;
    }

    function verifyAndEmit(uint64, uint64, bytes calldata, MerkleProof calldata, ContinuityProof calldata)
        external
        view
        returns (bool)
    {
        if (result == Result.Revert) revert ForcedRevert();
        return result == Result.True;
    }

    function calculateTxIndex(MerkleProof calldata merkleProof) external pure returns (uint64 index) {
        for (uint256 i; i < merkleProof.siblings.length; ++i) {
            if (merkleProof.siblings[i].isLeft) index |= uint64(1) << uint64(i);
        }
    }
}
