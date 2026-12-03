# makefun-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/24521060-bit/makefun-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/24521060-bit/makefun-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**WORDLOOM** — a word game where every word's last letter starts the next word.
Weave words from a 5×5 letter board: click or drag adjacent letters (or type them)
to spell a word of 3+ letters, then chain on from its last letter — CAT → TIGER →
RAIN → NEST… Longer words score more (length² × 10), gold tiles double a word,
quick chains earn bonuses, and rare anchors (Q, X, Z) are free. 90 seconds a round,
3 board shuffles, and the board refills itself as you clear tiles. Fully offline,
no accounts, no network — just letters. Original idea, art, sounds and words.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

## Word list

The in-game dictionary (`game/words.js`, 5,639 words, 3–8 letters) is derived from
[first20hours/google-10000-english](https://github.com/first20hours/google-10000-english)
(MIT), filtered to a–z words of 3–8 letters. The list is only used to check player
words; some proper names, brands and abbreviations from the source list remain in it.

Play with mouse (click or drag tiles, then Submit) or keyboard (type letters,
Enter submits, Backspace un-picks, Esc clears). Screenshots: `shots.json` lists
the four states (`?shot=start|play|end&seed=N`) used for the entry pictures.

---

<sub>Entered on [make.fun](https://make.fun/?ref=jbjn470a&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
