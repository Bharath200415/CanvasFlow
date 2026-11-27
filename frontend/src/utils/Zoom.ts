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

export function zoomFromWheel(e: WheelEvent) {
  if (e.deltaY == 0) return;

  // firefox reports wheel deltas in lines, others in pixels
  const pixelDelta = e.deltaMode == WheelEvent.DOM_DELTA_LINE ? e.deltaY * 33 : e.deltaY;
  const clampedAbs = Math.min(100, Math.abs(pixelDelta));
  // boost small trackpad pinch deltas while keeping single mouse wheel notches capped (~17%)
  const zoomDelta = Math.sign(pixelDelta) * Math.min(0.16, Math.pow(clampedAbs, 0.35) * 0.06);

  const { zoom } = useGrabToolPosition.getState();
  zoomAt(e.clientX, e.clientY, zoom * Math.exp(-zoomDelta));
}
