import { useGrabToolPosition } from "../store/Tools.store";

export type globalMouseEvent = {
  clientX: number;
  clientY: number;
  x: number;
  y: number;
  ogX: number;
  ogY?: number;
};

export function getGlobalMouseEvent(e: MouseEvent): globalMouseEvent {
  const { x: grabshiftX, y: grabshiftY, zoom } = useGrabToolPosition.getState();
  return {
    clientX: e.clientX / zoom - grabshiftX,
    clientY: e.clientY / zoom - grabshiftY,
    x: e.x / zoom - grabshiftX,
    y: e.y / zoom - grabshiftY,
    ogX: e.x,
    ogY: e.y,
  };
}

// places a text editing textarea over a canvas position, matching pan + zoom + rotation
export function positionTextEditor(
  element: HTMLElement,
  canvasX: number,
  canvasY: number,
  angle: number = 0,
  halfWidth: number = 0,
  halfHeight: number = 0,
) {
  const { x: grabshiftX, y: grabshiftY, zoom } = useGrabToolPosition.getState();
  element.style.left = `${(canvasX + grabshiftX) * zoom}px`;
  element.style.top = `${(canvasY + grabshiftY) * zoom}px`;
  element.style.transformOrigin = "0 0";
  element.style.transform =
    angle !== 0
      ? `scale(${zoom}) translate(${halfWidth}px, ${halfHeight}px) rotate(${angle}rad) translate(${-halfWidth}px, ${-halfHeight}px)`
      : `scale(${zoom})`;
}
