// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {VmSafe} from "forge-std/Vm.sol";

import {FeeToStockTreasury} from "../src/FeeToStockTreasury.sol";
import {FeeRouter} from "../src/FeeRouter.sol";
import {ICLFactory} from "../src/interfaces/IAero.sol";

/// @notice Deploys a treasury (and, if ROUTER_BPS > 0, a FeeRouter) and writes web/deployment.json.
/// @dev See .env.example for the variables.
contract Deploy is Script {
    address constant USDC = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address constant CL_FACTORY = 0x9CB220581b91b0C83223012FE69688b92aD07a76;
    address constant CL_ROUTER = 0x9Ee35Bf1bd69a03c6F0393582030fCe8Bb93D418;

    function run() external {
        require(block.chainid == 8453 || block.chainid == 84532, "unexpected chain");

        address stock = vm.envAddress("STOCK_TOKEN");
        address input = vm.envOr("INPUT_TOKEN", USDC);
        int24 spacing = int24(vm.envOr("TICK_SPACING", int256(10)));
        address pool = ICLFactory(CL_FACTORY).getPool(input, stock, spacing);
        require(pool != address(0), "no Aerodrome pool for this pair");

        vm.startBroadcast();
        (, address deployer,) = vm.readCallers();
        address owner = vm.envOr("OWNER", deployer);

        FeeToStockTreasury treasury = new FeeToStockTreasury(
            FeeToStockTreasury.Config({
                name: vm.envString("TREASURY_NAME"),
                inputToken: input,
                stockToken: stock,
                pool: pool,
                swapRouter: CL_ROUTER,
                owner: owner,
                spender: vm.envOr("SPENDER", owner),
                maxDeviationBps: uint16(vm.envOr("MAX_DEVIATION_BPS", uint256(300))),
                twapWindow: uint32(vm.envOr("TWAP_WINDOW", uint256(900)))
            })
        );

        uint256 routerBps = vm.envOr("ROUTER_BPS", uint256(0));
        address router;
        if (routerBps != 0) {
            router = address(
                new FeeRouter(address(treasury), vm.envAddress("ROUTER_DESTINATION"), uint16(routerBps), owner)
            );
        }
        vm.stopBroadcast();

        console2.log("Treasury ", address(treasury));
        console2.log("FeeRouter", router);

        string memory json = string.concat(
            "{\n  \"chainId\": ",
            vm.toString(block.chainid),
            ",\n  \"treasury\": \"",
            vm.toString(address(treasury)),
            "\",\n  \"feeRouter\": ",
            router == address(0) ? "null" : string.concat("\"", vm.toString(router), "\""),
            ",\n  \"startBlock\": ",
            vm.toString(block.number),
            "\n}\n"
        );
        // A dry run (no --broadcast) must not point the dashboard at addresses that do not exist.
        if (vm.isContext(VmSafe.ForgeContext.ScriptBroadcast)) {
            vm.writeFile("../web/deployment.json", json);
        } else {
            console2.log(json);
        }
    }
}
