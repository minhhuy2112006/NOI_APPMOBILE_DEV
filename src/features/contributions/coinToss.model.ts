/** Quỹ đạo của hoạt cảnh ném xu, tính theo thời gian 0 → 1 trong khung vẽ gốc. */
export const STAGE = { width: 256, height: 196 };
export const RELEASE = 0.24;
export const LAND = 0.5;
export const shoulder = { x: 42, y: 110 };
/** Từ vai tới tâm đồng xu đang cầm. */
export const reach = 47;

const PIG_SCALE = 0.26;
/** Ảnh heo gốc 760 × 640; pivot là khoảng cách từ tâm ảnh xuống bàn chân, để khi nhún chân vẫn chạm đất. */
export const pig = { scale: PIG_SCALE, left: 86, top: 34, width: 760 * PIG_SCALE, height: 640 * PIG_SCALE, pivot: (581 - 320) * PIG_SCALE };
/** Tâm đồng xu khi đã lọt hẳn qua khe (khe ở điểm 391, 124 trên ảnh gốc). */
export const slot = { x: pig.left + 391 * PIG_SCALE, y: pig.top + 124 * PIG_SCALE + 16 };

const REST = 18;
// Hạ tay lấy đà, hất lên, buông xu, rồi về tư thế chờ.
const arm: [time: number, angle: number][] = [
  [0, REST], [0.06, REST], [0.15, 82], [0.17, 82], [RELEASE, -44], [0.3, -62], [0.44, -50], [0.84, -50], [0.92, REST], [1, REST],
];

export function armTrack() {
  return { time: arm.map(([time]) => time), angle: arm.map(([, angle]) => angle) };
}

function armAngle(time: number) {
  const next = Math.max(1, arm.findIndex(([value]) => value >= time));
  const [fromTime, from] = arm[next - 1];
  const [toTime, to] = arm[next];
  return from + (to - from) * (time - fromTime) / (toTime - fromTime);
}

export function handAt(time: number) {
  const radians = armAngle(time) * Math.PI / 180;
  return { x: shoulder.x + reach * Math.cos(radians), y: shoulder.y + reach * Math.sin(radians) };
}

/** Xu đi theo bàn tay đến lúc buông, bay vòng cung xoay hai vòng vào khe, rồi trở lại tay cho lần ném sau. */
export function coinTrack() {
  const points: { time: number; x: number; y: number; spin: number }[] = [];
  for (let step = 0; step <= 16; step += 1) {
    const time = RELEASE * step / 16;
    points.push({ time, ...handAt(time), spin: 1 });
  }
  const start = handAt(RELEASE);
  for (let step = 1; step <= 20; step += 1) {
    const u = step / 20;
    points.push({
      time: RELEASE + (LAND - RELEASE) * u,
      x: start.x + (slot.x - start.x) * Math.min(1, u / 0.9),
      y: (1 - u) ** 2 * start.y + 2 * u * (1 - u) * -40 + u ** 2 * slot.y,
      spin: Math.cos(u * 4 * Math.PI),
    });
  }
  // Lúc này xu đang ẩn nên có thể đưa thẳng về tay.
  const rest = handAt(0);
  points.push({ time: 0.88, ...slot, spin: 1 }, { time: 0.89, ...handAt(0.89), spin: 1 }, { time: 0.92, ...rest, spin: 1 }, { time: 1, ...rest, spin: 1 });
  return { time: points.map((p) => p.time), x: points.map((p) => p.x), y: points.map((p) => p.y), spin: points.map((p) => p.spin) };
}
