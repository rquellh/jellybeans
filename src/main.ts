/** The page's entry: starts the game with real sound and real chance, and saves the built game to play offline. */
import { startApp } from './app.ts';
import { dayNumber } from './daily.ts';
import { playOffline } from './offline.ts';
import { createSound } from './sound.ts';

startApp({
  sound: createSound(Math.random),
  random: Math.random,
  today: () => dayNumber(new Date()),
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  playOffline();
}
