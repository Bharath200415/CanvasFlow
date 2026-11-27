import { useGrabToolPosition } from "../store/Tools.store";

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 10;

// changes zoom while keeping the canvas point under (screenX, screenY) fixed on screen
export function zoomAt(screenX: number, screenY: number, newZoom: number) {
  const { x, y, zoom } = useGrabToolPosition.getState();
  const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, newZoom));

  // canvas point under the cursor: screen / zoom - offset, solve for the new offset
  useGrabToolPosition.setState({
    zoom: clampedZoom,
    x: x + screenX / clampedZoom - screenX / zoom,
    y: y + screenY / clampedZoom - screenY / zoom,
  });
}

const LINE_HEIGHT_PX = 33;

function toPixelDelta(delta: number, deltaMode: number, pageSize: number): number {
  if (deltaMode == WheelEvent.DOM_DELTA_LINE) return delta * LINE_HEIGHT_PX;
  if (deltaMode == WheelEvent.DOM_DELTA_PAGE) return delta * pageSize;
  return delta;
}

export function zoomFromWheel(e: WheelEvent) {
  if (e.deltaY == 0) return;

  // firefox reports wheel deltas in lines, others in pixels
  const pixelDelta = toPixelDelta(e.deltaY, e.deltaMode, window.innerHeight);
  const clampedAbs = Math.min(100, Math.abs(pixelDelta));
  // boost small trackpad pinch deltas while keeping single mouse wheel notches capped (~17%)
  const zoomDelta = Math.sign(pixelDelta) * Math.min(0.16, Math.pow(clampedAbs, 0.35) * 0.06);

  const { zoom } = useGrabToolPosition.getState();
  zoomAt(e.clientX, e.clientY, zoom * Math.exp(-zoomDelta));
}

export function panFromWheel(e: WheelEvent) {
  let pixelX = toPixelDelta(e.deltaX, e.deltaMode, window.innerWidth);
  let pixelY = toPixelDelta(e.deltaY, e.deltaMode, window.innerHeight);

  // shift + vertical mouse wheel scrolls horizontally when the browser doesn't already swap axes
  if (e.shiftKey && pixelX == 0 && pixelY != 0) {
    pixelX = pixelY;
    pixelY = 0;
  }

  if (pixelX == 0 && pixelY == 0) return;

  const { x, y, zoom } = useGrabToolPosition.getState();
  useGrabToolPosition.setState({
    x: x - pixelX / zoom,
    y: y - pixelY / zoom,
  });
}
