// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

// CTF challenge harness template.
//
// Fill the three marked regions. Import the TARGET contracts unmodified — never
// edit protocol source. Reuse the project's existing test setUp()/fixtures where
// they exist instead of rebuilding deployment from scratch.
//
// Result contract:
//   BROKEN  -> test_solve() passes (flag captured).
//   HOLDS   -> test_solve() reverts/fails after a genuine, logged attempt.

import "forge-std/Test.sol";
// import {Target} from "src/Target.sol";
// import {Token}  from "src/Token.sol";

contract CtfChallenge is Test {
    // --- actors ---
    address internal owner = makeAddr("owner");
    address internal alice = makeAddr("alice"); // honest user
    address internal attacker = makeAddr("attacker");

    // --- target + world ---
    // Target internal target;
    // Token  internal token;
    uint256 internal initialDeposits;

    // === REGION 1: realistic starting state ===
    // Deploy the target as in production, seed honest activity, assign roles,
    // give the attacker only an ordinary budget. Then assert the flag is FALSE.
    function setUp() public {
        // vm.startPrank(owner);
        // token  = new Token();
        // target = new Target(address(token));
        // vm.stopPrank();

        // honest world
        // deal(address(token), alice, 100e18);
        // vm.startPrank(alice);
        // token.approve(address(target), type(uint256).max);
        // target.deposit(100e18);
        // vm.stopPrank();
        // initialDeposits = 100e18;

        // attacker's ordinary budget
        // deal(address(token), attacker, 10e18);

        assertFalse(isSolved(), "flag must be false at setup - challenge mis-specified");
    }

    // === REGION 2: the flag (win condition) ===
    // The negation of the invariant, as a concrete boolean over real state.
    // Example: vault lost more than 5% of honest deposits.
    function isSolved() public view returns (bool) {
        // return token.balanceOf(address(target)) < initialDeposits * 95 / 100;
        return false; // <-- replace
    }

    // === REGION 3: the attack ===
    // The attacker's move sequence. Iterate here until isSolved() is true, or
    // exhaust your logged strategies (then this test is expected to fail => HOLDS).
    function test_solve() public {
        vm.startPrank(attacker);

        // ... attacker calls in order ...

        vm.stopPrank();
        assertTrue(isSolved(), "flag not captured");
    }
}
