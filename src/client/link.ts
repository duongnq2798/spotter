/**
 * The address a Spotter opens on their phone. `publicOrigin` (set by the dev command to this computer's LAN address)
 * wins over the page's own origin, because a page opened at localhost would otherwise hand phones a localhost link.
 */
export function spotterLink(pageOrigin: string, publicOrigin: string | undefined, room: string): string {
  return `${publicOrigin || pageOrigin}/spotter.html?room=${room}`;
}
