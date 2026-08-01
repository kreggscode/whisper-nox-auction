// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// Whisper Auction — a confidential sealed-bid auction.
//
// Bidders submit encrypted bids and nobody — not even other bidders — can see
// how much anyone offered while the auction is live. The contract keeps a
// running encrypted maximum inside a TEE, so there is no front-running, no
// bid-influencing and no MEV. After the deadline the auctioneer reveals the
// winning amount to everyone with a verifiable decryption proof, while all
// losing bids stay private forever.

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Nox, ebool, euint256, externalEuint256} from "@iexec-nox/nox-protocol-contracts/contracts/sdk/Nox.sol";

contract WhisperAuction is Ownable {
    euint256 public highestBid;
    uint256 public bidCount;
    uint256 public deadline;
    bool public closed;

    error AuctionClosed();
    error AuctionNotEnded();

    constructor(uint256 _deadline) Ownable(msg.sender) {
        deadline = _deadline;
        highestBid = Nox.toEuint256(0);
        Nox.allowThis(highestBid);
        Nox.allow(highestBid, owner());
    }

    /// @notice Submits an encrypted bid. Anyone can bid until the deadline.
    function bid(externalEuint256 inputHandle, bytes calldata inputProof) external {
        if (closed) revert AuctionClosed();
        if (block.timestamp > deadline) revert AuctionClosed();
        euint256 amount = Nox.fromExternal(inputHandle, inputProof);

        // Keep whichever is larger without ever revealing either value:
        // isHigher is an encrypted boolean, select picks the branch in the TEE.
        ebool isHigher = Nox.gt(amount, highestBid);
        highestBid = Nox.select(isHigher, amount, highestBid);
        bidCount += 1;

        Nox.allowThis(highestBid);
        Nox.allow(highestBid, owner());
    }

    /// @notice Ends the auction and makes the winning bid publicly decryptable.
    /// @dev Reveals the winning *amount* only; losing bids stay encrypted.
    function closeAndReveal() external onlyOwner {
        if (block.timestamp < deadline) revert AuctionNotEnded();
        closed = true;
        Nox.allowPublicDecryption(highestBid);
    }
}
