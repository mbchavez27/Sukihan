import { MAX_NEWS, type GameState, type Tone } from "../state/game-state";

export function addNews(s: GameState, text: string, tone: Tone = "neutral"): void {
  s.news = [{ day: s.day, text, tone }, ...s.news].slice(0, MAX_NEWS);
}
