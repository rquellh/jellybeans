# How many jellybeans

A quick guessing game: pour the number of jellybeans you're asked for, judging only by eye.

Open `index.html` in a browser to play. There is nothing to install or build.

## How to play

- Each game has three jars, with bigger numbers each time.
- Hold anywhere (or hold Space) to pour. Tap for just a few beans.
- The clock starts with your first bean: 8, 11, then 16 seconds.
- Press **Count them** when you're happy. The count starts by itself if time runs out or the jar is full.
- Each jar scores up to 100. Being 5% off scores 90, and being off by half scores 0.

## Changing the feel

It is all one file, `index.html`. The settings to tune are in the "tuning" section at the top of the script:

| Setting | What it does |
| --- | --- |
| `TIME` | Seconds allowed for each jar |
| `RANGES` | Lowest and highest target for each jar |
| `FLOW` | Beans per second at full pour, varied by up to 20% each round |
| `RAMP` | Seconds of holding before the pour reaches full speed |

## Status

An early prototype, made to find out whether the pour and the count are fun.
