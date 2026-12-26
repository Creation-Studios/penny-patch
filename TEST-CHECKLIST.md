# Penny Patch: test checklist

Go through every check after every change, however small. Results go in the test report, not here. Never remove or weaken a check to make a test pass. Numbers 42 and 57 are retired.

`73f0c4c` is the version of the preview that Sam tried.

## Sam's rules
- [ ] 1. However you play, a board never holds two coins in one color.
- [ ] 2. However you play, a board never holds two coins in one row or one column.
- [ ] 3. However you play, a board never holds two coins touching by a side or a corner.
- [ ] 4. A board is solved exactly when every saved spot has a coin. One coin short isn't solved, and marks don't matter.

## Boards
- [ ] 5. Every N x N board has N colors, and each color is one connected patch, on all 30 boards.
- [ ] 6. The exhaustive solver finds exactly one answer for each of the 30 boards, and it matches the saved spots.
- [ ] 7. The logic solver finishes all 30 boards using only the five written steps, and its answers match the saved spots.
- [ ] 8. On hand-made boards with no answer, one answer and two answers, the exhaustive solver counts 0, 1 and 2.
- [ ] 9. The logic solver stops without an answer on a board with two answers. It never rules out a square that belongs to an answer, on test boards or any of the 30.
- [ ] 10. There are exactly 30 boards: six 5x5, eight 6x6, eight 7x7 and eight 8x8.
- [ ] 11. Boards are in order of size, then hardest step, then how often it's needed.
- [ ] 12. No two of the 30 boards match, even rotated, mirrored or recolored.
- [ ] 13. The tester's separate checker agrees with checks 5, 6 and 12 on all 30 boards, and its answers match the saved spots.

## Playing
- [ ] 14. With Erase off, tapping a right square goes empty, mark, coin, empty. A wrong square goes empty, mark, then refuses and stays marked. No other square changes.
- [ ] 15. A tap that slides off its square before lifting changes nothing.
- [ ] 16. Ten quick taps on one square count as ten. A right square ends as a mark after three full rounds. A wrong square gives one mark, nine refusals and one lost try.
- [ ] 17. Solving a board shows a message, and Next Board opens the next one. Board 30 has no Next Board and points to the board list.
- [ ] 18. Clear asks first, and its question says you get three tries again. Yes empties only that board and gives three tries. No changes nothing.
- [ ] 19. All 30 boards can be opened on a first visit, and the list shows which are solved.
- [ ] 20. Every screen and panel has a working way forward or back.
- [ ] 21. How to Play opens on the first visit and can be reopened from the list and any board without losing progress. It shows that corner to corner counts as touching, and explains refusals, the three tries, the restart and Erase.
- [ ] 22. A coin tried on a wrong square isn't placed, the mark stays, and it costs a try only the first time. No coin on the board is ever highlighted as a mistake.

## Phone, computer and reading the board
- [ ] 23. With the phone upright, 8x8 and 7x7 squares are at least 38 pixels wide on a 320-pixel screen and at least 44 on screens 375 pixels or wider. With the phone sideways, they are at least 38.
- [ ] 24. At 320x568, 390x664, 390x844, 844x340 and 1920x1080, the whole board, tries, Erase and other buttons fit without scrolling or overlapping, at every board size. The "Out of tries" panel fits too. The board list may scroll down, but not sideways.
- [ ] 25. With all color removed, every patch border has at least 3 to 1 contrast with the squares beside it. An automated test measures the drawn page.
- [ ] 26. Coins and marks have at least 3 to 1 contrast on all eight colors, and differ in shape. An automated test measures the drawn page.
- [ ] 27. Every pair of the eight colors differs by at least 15 on the CIEDE2000 scale. An automated test measures the drawn page.
- [ ] 28. With all color removed, these can still be told apart: a mark with and without the refusal sign, a coin with and without the How to Play mistake highlight, full and used tries, solved and unsolved boards in the list, and Erase on and off. An automated test measures the drawn page.
- [ ] 29. Double-tapping, dragging and pinching on the board never scroll or zoom the page.
- [ ] 30. The whole game, including the list, Erase and the "Out of tries" panel, can be played by touch alone, mouse alone and keyboard alone, with a visible keyboard focus. This includes a 7x7 board.
- [ ] 31. On every screen and panel, text is at least 16 pixels with at least 4.5 to 1 contrast. Buttons are at least 44x44 pixels.
- [ ] 32. Reduced motion follows the device setting, can be switched in the game, and removes the bump and the coin and solved animations. The refusal sign still shows.

## Look, sound and saving
- [ ] 33. Every screen uses Toy World's colors, shapes and lettering.
- [ ] 34. Each of the five actions has its own effect, and there is no music. The mistake effect plays at once, once per refusal, without the coin effect. Start Again plays the clear effect. The sound file is identical to the one in `73f0c4c`.
- [ ] 35. Mute silences everything, volume changes everything, and nothing plays before the first tap.
- [ ] 36. Solved boards, unfinished boards, used tries, tried squares and settings survive closing and reopening.
- [ ] 37. The game writes only to its own save key, and never changes the preview's or another game's saved data.
- [ ] 38. If the browser blocks saving or the saved data is damaged, the game still plays. Damaged tries go back to three.

## Limits and delivery
- [ ] 39. The game makes no requests to other sites and uses no paid service or asset.
- [ ] 40. The name, art, wording, sounds and boards were made for this game. Nothing was copied from Meow Doku or Nintendo, and nothing on the "must be original" list in the lead's second direction appears. If web search is blocked, the reviewer says what they couldn't compare.
- [ ] 41. The name search result, or a note that it still couldn't be done, is on the issue before the final ship line is posted.
- [ ] 43. The game works from a `/penny-patch/` address. After shipping, the public link opens and board 1 can be played without signing in.
- [ ] 44. The game is in its own repo, and the final version has no `preview/` folder, samples or working files.
- [ ] 45. `README.md` covers everything in the standards and matches the game. Its `node` run and test commands work. "Patchwork" appears nowhere in the game, the README or the page description.
- [ ] 46. Every feature has an automated test, checks 5 to 12 run as automated tests on the shipped boards, and all tests pass. Play tests run in Toy World.
- [ ] 47. Nothing from the Ideas or "Leave alone" lists is in the game, unless Sam asked for it. Erase and the three tries are allowed.
- [ ] 48. No file in the other games or the hub was changed.
- [ ] 49. Running the build script again leaves `data/boards.js` unchanged.

## Refusals and layout
- [ ] 50. On all 30 boards, every wrong square refuses a coin and every right square accepts one.
- [ ] 51. A refusal shows at once, with the right number of tries, and is gone after one second. Repeats restart it, only one sign shows at a time, and it never carries over to another board. The third wrong try leads to the panel instead of the usual message.
- [ ] 52. Refusals work the same by touch, mouse, Enter and Space. Focus stays on the square, and holding Enter counts as one tap. After the third wrong try, focus moves to Start Again when the panel opens.
- [ ] 53. The hidden status line gets the full refusal words, tries included, on every refusal, repeats included. It doesn't get the usual message afterward.
- [ ] 54. A solved board reopens solved and silent, ignores taps, and can be played again after Clear. It stays marked as solved.
- [ ] 55. Scenery never moves and never sits behind text. The board is at least 304 pixels wide at 320x568, 374 at 390x664 and 390x844, 324 at 844x340 and 640 at 1920x1080. The board and buttons don't move when the message changes or the board is solved.
- [ ] 56. Toy World's lettering includes every character used in the headings and buttons.

## Tries and Erase
- [ ] 58. Only the first try on each wrong square costs a try. Marking, erasing, removing a coin, sliding off and repeat tries cost nothing.
- [ ] 59. The tries shown, the words on screen and the words read aloud always agree.
- [ ] 60. After the first or second wrong try, used tries survive closing the page straight after the refusal, and switching boards. Check 62 covers the third.
- [ ] 61. The third wrong try shows its refusal for a second while the board ignores taps, then opens "Out of tries". Start Again or Escape leaves that board empty with three tries. Other boards, settings and its solved tick stay. This works by touch, mouse and keyboard.
- [ ] 62. Closing the page during the third refusal or its panel, or leaving with Boards during the refusal, leads to an empty board with three tries.
- [ ] 63. With Erase on, a tap empties a marked or coin square and does nothing to an empty one. It never places anything or costs a try. It stays on until pressed again, and turns off when a board opens, clears or restarts and when the page closes.
- [ ] 64. By touch or mouse, extra taps in the same place on "Yes, clear it" or Start Again, up to 0.9 seconds apart, leave the board empty for the first two seconds. After that, taps there count again. Holding Enter or Space also leaves it empty. A first tap elsewhere counts at once. After opening a board or closing a panel, a tap in the same place counts again after 0.4 seconds.
- [ ] 65. Every button's voice-control name includes the words it shows.
- [ ] 66. Double-tapping every square in order runs out of tries on all 30 boards.
- [ ] 67. Pixel and the Look setting are gone.
- [ ] 68. The game opens on the board list. Continue opens the last board played if it's unfinished, otherwise the lowest-numbered unfinished one, and is hidden when there is none.
- [ ] 69. The heading always names the open board. Opening a board puts focus on its first square, and Boards puts focus on that board's button in the list.
- [ ] 70. In the Toy World style file, nothing from `73f0c4c` was changed or removed, only added to. The lettering file is identical.
- [ ] 71. Start Again ignores presses during the panel's first half second, and a held key never presses it.

## Games button
- [ ] 72. The board list, the board screen and all four pop-ups each have a Games button with a back arrow, named "Back to games" for screen readers. It comes first for Tab and shows its focus.
- [ ] 73. Games opens exactly `https://creation-studios.github.io/` in the same tab, without asking, by touch, mouse, Enter and Space. It works from every screen and pop-up, mid-game, with Erase on, during any refusal, on a solved board and on a first visit. The address is in one place in the code. The game contacts no other site unless Games is pressed.
- [ ] 74. After leaving with Games mid-game, coming back by the address or the browser's Back button finds every board, mark, coin, used try, solved tick and setting as it was, and play goes on. This also holds when the hub is slow or there is no internet.
- [ ] 75. Leaving with Games during the third refusal or from "Out of tries" starts only that board over. Other boards, settings and its solved tick stay.
- [ ] 76. Games is at least 44x44 pixels, is whole and covers nothing on every screen and pop-up, at check 24's sizes and at every width from 320 to 440 pixels with the phone upright. It is at the top left, or at the top left of the controls beside the board with the phone sideways.
- [ ] 77. Quick taps on Games open the hub once. A double tap on Boards, or on the button that closes How to Play or Settings, never leaves the game. A key held down as "Out of tries" opens never leaves it either.
