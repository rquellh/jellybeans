<p align="center">
  <img src="public/icon.svg" alt="The game's icon: a glass jar of jellybeans with a pink lid." width="128">
</p>
<h1 align="center">How many jellybeans</h1>
<h3 align="center">Pour by eye, and stop when it looks right</h3>
<p align="center">
  A quick guessing game with a jar, a clock and a lot of jellybeans, in your browser, on a phone or a desktop.
  <br />
  <a href="https://jellybeans.ryanquellhorst.com/">Start pouring</a>
  ·
  <a href="#about">About</a>
  ·
  <a href="#the-jars">The jars</a>
  ·
  <a href="#the-count">The count</a>
  ·
  <a href="#at-the-counter">At the counter</a>
  ·
  <a href="#sharing">Sharing</a>
  ·
  <a href="#on-your-home-screen">Install</a>
  ·
  <a href="DEVELOPING.md">Developing</a>
</p>

<p align="center">
  <img src="docs/images/pour.jpg" alt="Glossy jellybeans in red, pink, green, mint, blue, purple and white fall from a pink striped hopper into a tall glass jar. Beside it are the words Pour 137 jellybeans, and a clock with 6 seconds left.">
</p>

## About

You're asked for 137 jellybeans. Hold to pour, and let go when you think that's 137.

Nothing counts along with you, and there's nothing to compare with. There's only the jar filling up, and
the clock running down. Then the beans are counted, one by one at the end, and you find out how good your
eye is.

A game is three jars, and takes about a minute.

## The jars

Each jar asks for more beans than the last, and the beans get smaller. The clock waits for your first bean.

- **The first**: 35 to 70 beans, in 6 seconds.
- **The second**: 120 to 190 beans, in 9 seconds.
- **The third**: 260 to 380 beans, in 13 seconds.

There's a straight glass, a round jar and a tapered vase, in a different order every game. The beans don't
always pour at the same speed either, so counting the seconds won't help much.

## The count

When the time is up, or the jar is full, the count starts by itself. If you poured too few, the missing
beans are drawn in as outlines. If you poured too many, the extra ones turn dark.

Each jar is worth up to 100 points. Being 5% off scores 90, and being off by half scores nothing. A perfect
game is 300.

<p align="center">
  <img src="docs/images/missing.jpg" alt="On a phone: 46 beans counted in a straight glass, with a target of 56. Ten outlines show where the missing beans would be. Score 64." width="32%">
  <img src="docs/images/too-many.jpg" alt="On a phone: 180 beans counted in a tapered vase, with a target of 162. The 18 extra beans on top are dark. Score 78." width="32%">
  <img src="docs/images/total.jpg" alt="On a phone: the total, 235 out of 300, with the target, the beans poured and the score for each jar, and the buttons Share and Play again. Below it are the words Tap to play again." width="32%">
</p>

## At the counter

There isn't much to learn. You can:

- **Pour.** Hold anywhere, or hold the space bar. It starts slowly and speeds up.
- **Add a few.** Tap for one to three beans at a time.
- **Go on.** Tap anywhere for the next jar. Your total comes up after the third, and another tap starts a new game.
- **Share your result.** Tap **Share** on the total.
- **Turn off the sound.** Tap the speaker at the top.

## Sharing

**Share** sends a picture of your three jars, just as you poured them, with a short text and a link to the game.

- **On a phone or tablet**, it opens the usual list of your apps. Pick one to send it the picture and the text.
  Some apps leave the text out, so the picture has the address on it too.
- **On a computer**, it copies both, and the button says **Copied**. Paste it anywhere: some apps take the picture, and
  others take the text.

<p align="center">
  <img src="docs/images/card.jpg" alt="A shared result: 235 out of 300, above three glass jars of jellybeans on a counter. The first has 11 missing, the second 19 too many, and the third 12 missing." width="60%">
</p>

The text has a row for each jar, with up to five beans for how close you were:

```text
How many jellybeans: 235 / 300
🔴🔴🔴⚪⚪ 11 missing
🟢🟢🟢🟢⚪ 19 too many
🟣🟣🟣🟣🟣 12 missing
https://jellybeans.ryanquellhorst.com/
```

If your browser can't share or copy pictures, only the text is sent.

Your best total isn't shared. It is kept in your browser.

## On your home screen

The game can be installed like an app. It then has its own icon, fills the screen, and plays without a connection.
It is called **Jellybeans** there.

- **iPhone or iPad**: open the game in Safari, tap **Share**, then **Add to Home Screen**.
- **Android**: open it in Chrome, then choose **Add to Home screen** or **Install app** in the menu.
- **Computer**: in Chrome or Edge, click the install icon in the address bar.

On an iPhone or iPad the installed game keeps its own best total, so it starts again from nothing.

## What is drawn

Everything you see is drawn by code as you play, and every bean really falls, rolls and settles. Nothing is
recorded either: each rattle, tick and chime is made in your browser.

## Developing

The game is TypeScript, with no libraries. [DEVELOPING.md](DEVELOPING.md) covers running it on your own
machine, the tests, and the settings that change how it feels.

## License

Copyright 2026 Ryan Quellhorst. [All rights reserved](LICENSE).

The font is [Fredoka](https://github.com/hafontia/Fredoka-One), under the
[SIL Open Font License](src/fonts/OFL.txt).
