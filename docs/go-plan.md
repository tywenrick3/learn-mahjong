# Go

The next game. 9x9 first; the code should take any board size so 13x13 and 19x19 can follow.

## The coach
- KataGo, in the browser, in a worker, as wildbg is for backgammon. It gives good moves, the expected score, and who owns each point.
- Web KaTrain (MIT) already runs KataGo's C++ as WebAssembly: 1.7 MB engine, 3.8 MB small network (g170-b6c96, CC0). A 5.6 MB network (g170e-b10c128) is the next step up.
- KataGo's own 9x9 network is far stronger and under a permissive licence, but its architecture (b18c384nbt) is about 49 MB in the general version. Too big to send to phones by default.

## Find out first
- How fast is it on a laptop and a phone, and can it run without the cross-origin isolation headers that threads need?
- Is the small network good enough on 9x9, including life and death?
- Can the computer be made to lose gently to a beginner? KataGo's human network imitates ranks, but players report it is less reliable for weak ones.

## Then
1. Rules: capture, no suicide, ko, passing, counting, with tests.
2. Board and play against the computer, in the Still Lake look.
3. Coach: a nudge first, the answer only when asked.
4. Learn and History, like the other games.
5. A friend's table, then a review.
