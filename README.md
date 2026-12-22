<p align="center">
  <img src="public/icon.svg" alt="The game's icon: a glass jar of jellybeans with a pink lid." width="128">
</p>
<h1 align="center">Jellybeans</h1>
<h3 align="center">Pour by eye, and stop when it looks right</h3>
<p align="center">
  A quick guessing game with a jar, a clock and a lot of jellybeans, in your browser, on a phone or a desktop.
  <br />
  <a href="https://jellybeans.ryanquellhorst.com/">Start pouring</a>
  ·
  <a href="#about">About</a>
  ·
  <a href="#daily-and-practice">Daily and practice</a>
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
  <img src="docs/images/pour.jpg" alt="Glossy jellybeans in red, pink, green, mint, blue, purple and white fall from a pink striped hopper into a straight glass jar. Beside it are the words Pour 136 jellybeans, and a clock with 5.8 seconds left.">
</p>

## About

You're asked for 136 jellybeans. Hold to pour, and let go when you think that's 136.

Nothing counts along with you, and there's nothing to compare with. There's only the jar filling up, and
the clock running down. Then the beans are counted, one by one at the end, and you find out how good your
eye is.

A game is three jars, and takes about a minute.

## Daily and practice

- **Daily**: the same three jars for everyone, new every day at your own midnight. You get one try at each. Your total
  stays until the next day, and the game counts how many days in a row you've played.
- **Practice**: three random jars, as many times as you like. You can warm up here before the daily.

Switch between them at the top. If you leave the daily partway through, it waits at the jar you were on.

## The jars

Each jar asks for more beans than the last, and the beans get smaller. The clock waits for your first bean.

- **The first**: 35 to 70 beans, in 6 seconds.
- **The second**: 120 to 190 beans, in 9 seconds.
- **The third**: 260 to 380 beans, in 13 seconds.

There's a straight glass, a round jar and a tapered vase, in a different order each time. The beans don't
always pour at the same speed either, so counting the seconds won't help much.

## The count

When the time is up, or the jar is full, the count starts by itself. If you poured too few, the missing
beans are drawn in as outlines. If you poured too many, the extra ones turn dark.

Each jar is worth up to 100 points. Being 5% off scores 90, and being off by half scores nothing. A perfect
game is 300.

<p align="center">
  <img src="docs/images/missing.jpg" alt="On a phone: 33 beans counted in a round jar, with a target of 42. Nine outlines show where the missing beans would be. Score 57." width="32%">
  <img src="docs/images/too-many.jpg" alt="On a phone: 146 beans counted in a straight glass, with a target of 136. The 10 extra beans on top are dark. Score 85." width="32%">
  <img src="docs/images/total.jpg" alt="On a phone: the total for daily 1, 229 out of 300, with the target, the beans poured and the score for each jar, and the buttons Share and Practice. Below it are the words Tap to practice." width="32%">
</p>

## At the counter

There isn't much to learn. You can:

- **Pour.** Hold anywhere, or hold the space bar. It starts slowly and speeds up.
- **Add a few.** Tap for one to three beans at a time.
- **Go on.** Tap anywhere for the next jar. Your total comes up after the third, and another tap starts
  a game of practice.
- **Share your result.** Tap **Share** on the total.
- **See your statistics.** Tap the bar chart at the top for your best and average totals, and how often you've played.
  The daily and practice are counted apart.
- **Turn off the sound.** Tap the speaker at the top.

## Sharing

**Share** sends a short text with a link to the game. The text has a row for each jar, with up to five beans for how
close you were:

```text
Jellybeans #1: 229 / 300
🔴🔴🔴⚪⚪ 9 missing
🟢🟢🟢🟢⚪ 10 too many
🟣🟣🟣🟣⚪ 21 missing
https://jellybeans.ryanquellhorst.com/
```

The daily sends only the text, with the day's number. A picture of your jars would show your friends how full to pour
theirs.

After a game of practice, a picture of your three jars goes with it, just as you poured them:

<p align="center">
  <img src="docs/images/card.jpg" alt="A shared result: 235 out of 300, above three glass jars of jellybeans on a counter. The first has 11 missing, the second 19 too many, and the third 12 missing." width="60%">
</p>

- **On a phone or tablet**, **Share** opens the usual list of your apps. Some apps leave the text out, so
  the picture has the address on it too.
- **On a computer**, it copies your result, and the button says **Copied**. Paste it anywhere: some apps take the picture, and
  others take the text.

If your browser can't share or copy pictures, only the text is sent.

Your statistics aren't shared. They are kept in your browser.

## On your home screen

The game can be installed like an app. It then has its own icon, fills the screen, and plays without a connection.
It is called **Jellybeans** there.

- **iPhone or iPad**: open the game in Safari, tap **Share**, then **Add to Home Screen**.
- **Android**: open it in Chrome, then choose **Add to Home screen** or **Install app** in the menu.
- **Computer**: in Chrome or Edge, click the install icon in the address bar.

On an iPhone or iPad the installed game keeps its own daily and statistics, so they start again from nothing.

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
