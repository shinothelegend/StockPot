// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity ^0.8.24;

import {FeeRouter} from "../FeeRouter.sol";
import {FeeToStockTreasury} from "../FeeToStockTreasury.sol";
import {DemoExchange, DemoToken} from "./DemoMarket.sol";

/// @notice TESTNET DEMO ONLY. One transaction that creates the test tokens and exchange, plus a real treasury and
///         fee router owned by the sender.
contract DemoSetup {
    DemoToken public immutable usdc;
    DemoToken public immutable stock;
    DemoExchange public immutable exchange;
    FeeToStockTreasury public immutable treasury;
    FeeRouter public immutable feeRouter;

    constructor(string memory communityName) {
        usdc = new DemoToken("Demo USD Coin (test)", "dUSDC", 6, true);
        stock = new DemoToken("Demo NVIDIA (test token, not a share)", "dNVDAc", 8, false);
        exchange = new DemoExchange(usdc, stock);
        stock.setMinter(address(exchange));

        usdc.mint(address(exchange), 10_000e6);
        usdc.mint(msg.sender, 1_000e6);

        treasury = new FeeToStockTreasury(
            FeeToStockTreasury.Config({
                name: communityName,
                inputToken: address(usdc),
                stockToken: address(stock),
                pool: address(exchange),
                swapRouter: address(exchange),
                owner: msg.sender,
                spender: msg.sender,
                maxDeviationBps: 300,
                twapWindow: 900
            })
        );
        feeRouter = new FeeRouter(address(treasury), msg.sender, 500, msg.sender);
    }
}
