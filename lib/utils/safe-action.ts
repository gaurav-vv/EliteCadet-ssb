// A server action's promise rejects when the network drops or the server
// can't be reached. Turn that into an ordinary failed result, so every form
// shows its error and keeps the user's input instead of hanging (T061).

export const NETWORK_MESSAGE = "We couldn't reach the server. Check your connection and try again — what you entered is still here.";

export interface NetworkFailure {
  ok: false;
  data?: undefined;
  fieldErrors?: undefined;
  message: string;
  error: { code: "network"; message: string };
}

export async function safeAction<P extends Promise<{ ok: boolean }>>(call: P): Promise<Awaited<P> | NetworkFailure> {
  try {
    return await call;
  } catch {
    return { ok: false, message: NETWORK_MESSAGE, error: { code: "network", message: NETWORK_MESSAGE } };
  }
}
