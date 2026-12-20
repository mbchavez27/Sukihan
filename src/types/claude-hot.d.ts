/** Optional hot-reload bridge provided by the claude.ai artifact host. Absent everywhere else. */
interface ClaudeHot {
  snapshot(get: () => unknown): void;
  ready(start: (data: unknown) => void): void;
  readonly data?: unknown;
}
interface Window {
  claude?: { hot?: ClaudeHot };
}
