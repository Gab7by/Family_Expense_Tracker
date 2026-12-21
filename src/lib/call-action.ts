import type { ActionResult } from "./types";

export const CONNECTION_LOST = "Couldn't reach the server. Check your connection and try again.";

/**
 * Call a server action from a click handler. When the request itself fails (connection dropped,
 * server unreachable) Next rethrows inside the transition and the page is replaced by the error
 * screen, losing whatever was typed. This turns that into an ordinary error result instead.
 */
export async function callAction<T>(run: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await run();
  } catch (e) {
    console.error(e);
    return { ok: false, error: CONNECTION_LOST };
  }
}
