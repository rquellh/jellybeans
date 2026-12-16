/** The page's entry: starts the game with real sound and real chance. */
import { startApp } from './app.ts';
import { createSound } from './sound.ts';

startApp({ sound: createSound(Math.random), random: Math.random });
