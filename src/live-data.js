/**
 * Options Flow, Spotlight, scorecard, portfolio and analyzer-marks data are
 * not deployed on Live. Pages that read them check this first, show a calm
 * empty state, and never request a file that is not there.
 */
export const LIVE_FLOW_DATA = false;

export const EMPTY_NOTE = "Nothing is published here right now.";

export function emptyNote(className = "hint") {
  const node = document.createElement("p");
  node.className = className;
  node.textContent = EMPTY_NOTE;
  return node;
}
