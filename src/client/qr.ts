import { renderSVG } from 'uqr';

/** Light modules around the code. The QR standard asks for 4; scanners need at least 2. */
export const QR_QUIET_MODULES = 4;

/**
 * An SVG QR code for `text`: dark modules (the page background colour) on white, because phone scanners expect
 * dark on light even on a dark page. Same text, same SVG.
 */
export function qrSvg(text: string): string {
  return renderSVG(text, { border: QR_QUIET_MODULES, pixelSize: 10, whiteColor: '#ffffff', blackColor: '#05070c' });
}
