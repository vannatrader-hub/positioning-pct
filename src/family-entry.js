/**
 * Family wall surface. The gauge and the longer close read render only when
 * the page sets data-family-entry. Public pages leave it off, and their bundles
 * never carry the private entry name.
 */
export function isFamilySurface(doc = globalThis.document) {
  return Boolean(doc?.body?.dataset?.familyEntry);
}
