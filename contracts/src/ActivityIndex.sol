// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Remembers which blocks contain events of this contract, so a client can rebuild the full history with
///         `getLogs` over just those blocks. Events remain the only record of what happened; this is a table of
///         contents, not a second ledger. Base produces blocks fast enough that scanning every block since
///         deployment is impractical on public RPCs.
abstract contract ActivityIndex {
    uint64[] private _blocks;

    /// @notice Number of distinct blocks in which this contract emitted an event.
    function activityCount() public view returns (uint256) {
        return _blocks.length;
    }

    /// @notice A page of activity block numbers, oldest first.
    /// @param start Index of the first entry to return.
    /// @param count Maximum number of entries to return.
    function activityBlocks(uint256 start, uint256 count) external view returns (uint64[] memory page) {
        uint256 length = _blocks.length;
        if (start >= length) return new uint64[](0);
        uint256 end = count > length - start ? length : start + count;
        page = new uint64[](end - start);
        for (uint256 i = start; i < end; ++i) {
            page[i - start] = _blocks[i];
        }
    }

    function _recordActivity() internal {
        uint256 length = _blocks.length;
        if (length == 0 || _blocks[length - 1] != block.number) _blocks.push(uint64(block.number));
    }
}
