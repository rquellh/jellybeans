/** The page's entry: starts the game with real sound and real chance, and saves the built game to play offline. */
import { startApp } from './app.ts';
import { playOffline } from './offline.ts';
import { createSound } from './sound.ts';

startApp({ sound: createSound(Math.random), random: Math.random });

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  playOffline();
}
