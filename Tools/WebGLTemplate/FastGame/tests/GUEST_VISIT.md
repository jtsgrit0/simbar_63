# Guest visit checks

Run: node --test Tools/WebGLTemplate/FastGame/tests/guest-rules.test.mjs

The public Pages shell opts in with data-guest-visit. Other hosts need not
opt in. A guest night uses the Pet Sounds venue, the existing renderer and
navigation, and the existing 501 board without sound. It does not run the
management economy or use its storage. Finish ends the visit and lets the
player choose again. Save and leave resumes the same guest, room position,
elapsed scene, bar tab, and order. A live darts match is not persisted, but
playing a dart is remembered by that guest's opponent on future visits.

Browser smoke sequence:
1. Start game, select guest, move to selection page 2, select Amina, and enter.
2. Approach the bartender, order lime soda, wait, and reopen the bar.
3. Approach Soyeon, accept 501, throw one dart, and close the board.
4. Use Slam from Cheer and view the show quietly, then save and leave.
5. Reload and resume; verify the same avatar, wallet, bar order, and location.
6. End the visit and verify the owner lobby, booking, and show launch.
7. Verify the distinct owner progress record is unchanged after steps 1-5.
