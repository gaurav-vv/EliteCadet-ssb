// LiveKit settings (T094). Server-only: the API secret never reaches the
// browser. LIVEKIT_URL is the wss:// address students and mentors connect to.

export interface RoomConfig {
  url: string;
  apiKey: string;
  apiSecret: string;
  /** https:// form of the URL, for server-to-LiveKit API calls. */
  httpUrl: string;
}

export function roomConfig(env: NodeJS.ProcessEnv = process.env): RoomConfig | null {
  const url = env.LIVEKIT_URL?.trim();
  const apiKey = env.LIVEKIT_API_KEY?.trim();
  const apiSecret = env.LIVEKIT_API_SECRET?.trim();
  if (!url || !apiKey || !apiSecret || !/^wss?:\/\//.test(url)) return null;
  return { url, apiKey, apiSecret, httpUrl: url.replace(/^ws/, "http") };
}
