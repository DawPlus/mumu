export const gaitNames = ['기어가기', '빠르게 기어가기', '이족보행', '빠른 걸음', '달리기', '소닉 질주'];
export function motion(speed: number, distance: number) {
  const intensity = Math.max(0, Math.min(1, (speed - 420) / 180));
  return { gait: speed >= 540 ? 5 : 4, upright: 1, lean: .16 + intensity * .16,
    phase: distance / 32, intensity: .65 + intensity * .35 };
}
import type { Game } from './game';

export function jumpPose(g: Game) {
  const vertical = g.grounded ? 0 : Math.tanh(g.vy / 420);
  const elapsed = g.time - g.landedAt;
  const landing = g.grounded && elapsed < .18 ? Math.sin(Math.PI * elapsed / .18) * (1 - elapsed / .18) : 0;
  const stretch = vertical * .10 - landing * .22;
  const progress = (g.time - g.flipAt) / .32;
  const flip = !g.grounded && progress < 1
    ? 2 * Math.PI * progress * progress * (3 - 2 * progress) : 0;
  return { vertical, stretch, flip, lean: -.15 * vertical };
}
