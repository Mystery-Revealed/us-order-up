import game from './usOrderUp.js';
export const DEFAULT_GAME_ID = game.id;
export const GAMES = { [game.id]: game };
export function getGame(id) { return GAMES[id] || null; }
