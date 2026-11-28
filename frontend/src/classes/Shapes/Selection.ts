import type { Shape, ShapeType, shapeId } from "./Shape";

import { isSamePoint } from "./Point";
import type { Point } from "./Point";
import type { shapeUpdateEvent } from "../../types/shapeUpdateEvents";
import { useGrabToolPosition } from "../../store/Tools.store";
import {
  applyRotationToCtx,
  getRotatedAABB,
  unrotatePoint,
} from "../../utils/Rotation";

export class Selection implements Shape {
  readonly shapeType: ShapeType = "selection";
  readonly shapeId: shapeId;
  angle: number = 0;

  setAngle(_angle: number) {}

  private _selectionArea: [Point, Point];
  private _selectedShapes: Shape[] = [];
  private _drawSelectionArea: boolean = false;

  // screen pixels, divided by zoom so selection chrome stays the same size at any zoom
  private get _enclosingRectanglePadding() {
    return 5 / useGrabToolPosition.getState().zoom;
  }
  private get _rotationHandleOffset() {
    return 20 / useGrabToolPosition.getState().zoom;
  }
  private get _rotationHandleRadius() {
    return 4.5 / useGrabToolPosition.getState().zoom;
  }
  private get _rotationHandleHitRadius() {
    return 8 / useGrabToolPosition.getState().zoom;
  }
  private _shapeResizeThreshold = 5;

  get selectionArea(): [Point, Point] {
    return [{ ...this._selectionArea[0] }, { ...this._selectionArea[1] }];
  }

  setSelectionArea(points: [Point, Point]) {
    this._selectionArea = [{ ...points[0] }, { ...points[1] }];
  }

  get selectedShapes(): Shape[] {
    return this._selectedShapes.map((s) => s.clone());
  }

  setSelectedShapes(shapes: Shape[]) {
    this._selectedShapes = shapes;
  }

  get drawSelectionArea() {
    return this._drawSelectionArea;
  }

  setDrawSelectionArea(bool: boolean) {
    this._drawSelectionArea = bool;
  }

  get enclosingRectanglePadding() {
    return this._enclosingRectanglePadding;
  }

  get shapeResizeThreshold() {
    return this._shapeResizeThreshold;
  }

  clone() {
    return new Selection(
      [
        structuredClone(this._selectionArea[0]),
        structuredClone(this._selectionArea[1]),
      ],
      this._selectedShapes.map((shape) => shape.clone()),
    );
  }

  constructor(
    selectionArea: [Point, Point],
    selectedShapes: Shape[],
    shapeId: string = crypto.randomUUID(),
  ) {
    this.shapeId = shapeId;
    this._selectedShapes = selectedShapes;
    this._selectionArea = selectionArea;
  }

  #drawControlPoints(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    brandColor: string,
    bgColor: string,
  ) {
    const zoom = useGrabToolPosition.getState().zoom;
    let toinside = 4 / zoom;
    let length = 8 / zoom;

    let sq1x = sx - length + toinside;
    let sq1y = sy - length + toinside;

    let sq2x = ex - toinside;
    let sq2y = sy - length + toinside;

    let sq3x = sx - length + toinside;
    let sq3y = ey - toinside;

    let sq4x = ex - toinside;
    let sq4y = ey - toinside;

    ctx.beginPath();
    ctx.roundRect(sq1x, sq1y, length, length, 2 / zoom);
    ctx.roundRect(sq2x, sq2y, length, length, 2 / zoom);
    ctx.roundRect(sq3x, sq3y, length, length, 2 / zoom);
    ctx.roundRect(sq4x, sq4y, length, length, 2 / zoom);

    ctx.fill();

    // top-centered rotation dot handle
    const rotX = (sx + ex) / 2;
    const rotY = sy - this._rotationHandleOffset;
    ctx.save();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(rotX, rotY, this._rotationHandleRadius, 0, Math.PI * 2);
    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.fill();
    }
    ctx.strokeStyle = brandColor;
    ctx.lineWidth = 1.5 / zoom;
    ctx.stroke();
    ctx.restore();
  }

  #getSelectionAngle(): number {
    return this._selectedShapes.length === 1
      ? this._selectedShapes[0].angle
      : 0;
  }

  #toSelectionSpace(x: number, y: number): Point {
    if (
      this._selectedShapes.length === 1 &&
      this._selectedShapes[0].angle !== 0
    ) {
      const [sx, sy, ex, ey] = this.getEnclosingRectangle();
      return unrotatePoint(
        x,
        y,
        (sx + ex) / 2,
        (sy + ey) / 2,
        this._selectedShapes[0].angle,
      );
    }
    return { x, y };
  }

  draw(ctx: CanvasRenderingContext2D) {
    const { x: offsetX, y: offsetY, zoom } = useGrabToolPosition.getState();
    ctx.save();
    ctx.transform(1, 0, 0, 1, offsetX, offsetY);

    let [sx, sy, ex, ey] = this.getEnclosingRectangle();

    {
      const rootStyle = getComputedStyle(document.documentElement);
      let brandColor = rootStyle.getPropertyValue("--color-brand").trim();
      let bgColor = rootStyle.getPropertyValue("--color-bg").trim();
      ctx.strokeStyle = brandColor;
      ctx.fillStyle = brandColor;

      ctx.lineWidth = 1 / zoom;

      if (this._drawSelectionArea) {
        ctx.save();

        {
          ctx.beginPath();

          ctx.rect(
            this._selectionArea[0].x,
            this._selectionArea[0].y,
            this._selectionArea[1].x - this._selectionArea[0].x,
            this._selectionArea[1].y - this._selectionArea[0].y,
          );

          ctx.stroke();
          ctx.globalAlpha = 0.1;
          ctx.fill();
        }
        ctx.restore();
      }

      if (this._selectedShapes.length > 0) {
        {
          ctx.save();

          applyRotationToCtx(ctx, [sx, sy, ex, ey], this.#getSelectionAngle());

          if (this._selectedShapes.length > 1)
            ctx.setLineDash([2 / zoom, 4 / zoom]);

          sx -= this._enclosingRectanglePadding;
          sy -= this._enclosingRectanglePadding;
          ex += this._enclosingRectanglePadding;
          ey += this._enclosingRectanglePadding;

          ctx.beginPath();
          ctx.rect(sx, sy, ex - sx, ey - sy);
          ctx.stroke();

          this.#drawControlPoints(
            ctx,
            sx,
            sy,
            ex,
            ey,
            brandColor,
            bgColor,
          );

          ctx.restore();
        }

        if (this._selectedShapes.length > 1) {
          this._selectedShapes.forEach((shape) => {
            let [sx, sy, ex, ey] = shape.getEnclosingRectangle();
            ctx.save();
            applyRotationToCtx(ctx, [sx, sy, ex, ey], shape.angle);

            sx -= this._enclosingRectanglePadding;
            sy -= this._enclosingRectanglePadding;
            ex += this._enclosingRectanglePadding;
            ey += this._enclosingRectanglePadding;

            ctx.beginPath();
            ctx.rect(sx, sy, ex - sx, ey - sy);
            ctx.stroke();
            ctx.restore();
          });
        }
      }
    }

    ctx.restore();
  }

  getEnclosingRectangle(): [number, number, number, number] {
    if (this._selectedShapes.length === 1) {
      return this._selectedShapes[0].getEnclosingRectangle();
    }

    let x1 = 1e18;
    let x2 = -1e18;
    let y1 = 1e18;
    let y2 = -1e18;

    for (let shape of this._selectedShapes) {
      let [sx, sy, ex, ey] = getRotatedAABB(
        shape.getEnclosingRectangle(),
        shape.angle,
      );
      x1 = Math.min(x1, sx);
      x2 = Math.max(x2, ex);
      y1 = Math.min(y1, sy);
      y2 = Math.max(y2, ey);
    }

    return [x1, y1, x2, y2];
  }

  containsPoint(x: number, y: number) {
    if (this._selectedShapes.length === 0) return false;
    const p = this.#toSelectionSpace(x, y);
    let [sx, sy, ex, ey] = this.getEnclosingRectangle();
    return p.x >= sx && p.x <= ex && p.y >= sy && p.y <= ey;
  }

  isRotationHandle(x: number, y: number): boolean {
    if (this._selectedShapes.length === 0) return false;
    const p = this.#toSelectionSpace(x, y);
    const [sx, sy, ex] = this.getEnclosingRectangle();
    const rotX = (sx + ex) / 2;
    const rotY =
      sy - this._enclosingRectanglePadding - this._rotationHandleOffset;
    return Math.hypot(p.x - rotX, p.y - rotY) <= this._rotationHandleHitRadius;
  }

  isControlPoint(): boolean {
    return false;
  }

  isTopLeftCorner(x: number, y: number) {
    const p = this.#toSelectionSpace(x, y);
    let [sx, sy] = this.getEnclosingRectangle();
    sx -= this._enclosingRectanglePadding;
    sy -= this._enclosingRectanglePadding;

    let curPoint: Point = { x: sx, y: sy };
    let tocheck: Point = { x: p.x, y: p.y };

    return isSamePoint(curPoint, tocheck);
  }

  isTopRightCorner(x: number, y: number) {
    const p = this.#toSelectionSpace(x, y);
    let [, sy, ex] = this.getEnclosingRectangle();
    ex += this._enclosingRectanglePadding;
    sy -= this._enclosingRectanglePadding;

    let curPoint: Point = { x: ex, y: sy };
    let tocheck: Point = { x: p.x, y: p.y };

    return isSamePoint(curPoint, tocheck);
  }

  isBottomLeftCorner(x: number, y: number) {
    const p = this.#toSelectionSpace(x, y);
    let [sx, , , ey] = this.getEnclosingRectangle();
    sx -= this._enclosingRectanglePadding;
    ey += this._enclosingRectanglePadding;

    let curPoint: Point = { x: sx, y: ey };
    let tocheck: Point = { x: p.x, y: p.y };

    return isSamePoint(curPoint, tocheck);
  }

  isBottomRightCorner(x: number, y: number) {
    const p = this.#toSelectionSpace(x, y);
    let [, , ex, ey] = this.getEnclosingRectangle();
    ex += this._enclosingRectanglePadding;
    ey += this._enclosingRectanglePadding;

    let curPoint: Point = { x: ex, y: ey };
    let tocheck: Point = { x: p.x, y: p.y };

    return isSamePoint(curPoint, tocheck);
  }

  isTopBoundary(x: number, y: number) {
    const p = this.#toSelectionSpace(x, y);
    let [sx, sy, ex] = this.getEnclosingRectangle();
    return p.x >= sx && p.x <= ex && Math.abs(p.y - sy) <= 4 / useGrabToolPosition.getState().zoom;
  }

  isBottomBoundary(x: number, y: number) {
    const p = this.#toSelectionSpace(x, y);
    let [sx, , ex, ey] = this.getEnclosingRectangle();
    return p.x >= sx && p.x <= ex && Math.abs(p.y - ey) <= 4 / useGrabToolPosition.getState().zoom;
  }

  isLeftBoundary(x: number, y: number) {
    const p = this.#toSelectionSpace(x, y);
    let [sx, sy, , ey] = this.getEnclosingRectangle();
    return p.y >= sy && p.y <= ey && Math.abs(p.x - sx) <= 4 / useGrabToolPosition.getState().zoom;
  }

  isRightBoundary(x: number, y: number) {
    const p = this.#toSelectionSpace(x, y);
    let [, sy, ex, ey] = this.getEnclosingRectangle();
    return p.y >= sy && p.y <= ey && Math.abs(p.x - ex) <= 4 / useGrabToolPosition.getState().zoom;
  }

  moveEnclosingRectangle() {}
  updateEnclosingRectangle() {}

  liesInside(point1: Point, point2: Point) {
    let [sx, sy, ex, ey] = this.getEnclosingRectangle();
    let minx = Math.min(point1.x, point2.x);
    let miny = Math.min(point1.y, point2.y);
    let maxx = Math.max(point1.x, point2.x);
    let maxy = Math.max(point1.y, point2.y);

    return sx >= minx && ex <= maxx && sy >= miny && ey <= maxy;
  }

  propertySetters = {
    selectionArea: this.setSelectionArea.bind(this),
    selectedShapes: this.setSelectedShapes.bind(this),
    drawSelectionArea: this.setDrawSelectionArea.bind(this),
  };

  applyUpdateEvent(shapeUpdateEvent: shapeUpdateEvent) {
    //
    switch (shapeUpdateEvent.eventType) {
      case "updateProperty":
        {
          Object.entries(shapeUpdateEvent.payload).forEach(([key, val]) => {
            let typedProp = key as keyof typeof this.propertySetters;
            let typedFn = this.propertySetters[typedProp] as (val: any) => void;
            typedFn?.(val);
          });
        }
        break;

      default:
        break;
    }
  }

  serialize(): any {
    const [p1, p2] = this._selectionArea;
    return {
      shapeType: "selection",
      shapeId: this.shapeId,

      selectionArea: [
        { x: p1.x, y: p1.y },
        { x: p2.x, y: p2.y },
      ],
      selectedShapes: this._selectedShapes.map((shape) => shape.serialize()),
      drawSelectionArea: this._drawSelectionArea,
    };
  }

  static deserialize(serializedShape: any): Shape {
    const { shapeId, selectionArea, selectedShapes, drawSelectionArea } =
      serializedShape;

    let newShape = new Selection(selectionArea, selectedShapes, shapeId);
    newShape._drawSelectionArea = drawSelectionArea;

    return newShape;
  }
}
