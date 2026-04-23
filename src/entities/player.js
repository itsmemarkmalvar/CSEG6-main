import { COLORS, KEYS } from "../config/constants.js";
import { clamp } from "../utils/math.js";

class Player {
  constructor({ x, y }) {
    this.x = x;
    this.y = y;
    this.w = 42;
    this.h = 28;
    this.speed = 360;
    this.baseSpeed = 360;
    this.hpMax = 100;
    this.hp = this.hpMax;
    this.lives = 3;
    this.invuln = 0;
    this.shield = 0;

    this.fireCooldown = 0;
    this.fireRate = 7.5; // shots/sec base
    this.rapidFireTimer = 0;
    this.doubleShotTimer = 0;
    this.speedBoostTimer = 0;

    this.afterimages = [];
  }

  reset({ x, y }) {
    this.x = x;
    this.y = y;
    this.hp = this.hpMax;
    this.lives = 3;
    this.invuln = 0;
    this.shield = 0;
    this.fireCooldown = 0;
    this.rapidFireTimer = 0;
    this.doubleShotTimer = 0;
    this.speedBoostTimer = 0;
    this.afterimages = [];
    this.speed = this.baseSpeed;
  }

  bounds() {
    return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
  }

  update(dt, input, gc) {
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.shield > 0) this.shield = Math.max(0, this.shield - dt);

    if (this.rapidFireTimer > 0) this.rapidFireTimer = Math.max(0, this.rapidFireTimer - dt);
    if (this.doubleShotTimer > 0) this.doubleShotTimer = Math.max(0, this.doubleShotTimer - dt);
    if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);

    this.speed = this.baseSpeed * (this.speedBoostTimer > 0 ? 1.18 : 1);

    const left = input.isDown(KEYS.left);
    const right = input.isDown(KEYS.right);
    const up = input.isDown(KEYS.up);
    const down = input.isDown(KEYS.down);

    let vx = 0;
    let vy = 0;
    if (left) vx -= 1;
    if (right) vx += 1;
    if (up) vy -= 1;
    if (down) vy += 1;

    if (vx !== 0 && vy !== 0) {
      const diagonalScale = Math.SQRT1_2;
      vx *= diagonalScale;
      vy *= diagonalScale;
    }

    this.x += vx * this.speed * dt;
    this.y += vy * this.speed * dt;
    this.x = clamp(this.x, this.w / 2 + 12, gc.w - this.w / 2 - 12);
    this.y = clamp(this.y, this.h / 2 + 12, gc.h - this.h / 2 - 12);

    // shooting
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    const rate = this.fireRate * (this.rapidFireTimer > 0 ? 1.55 : 1);
    const cd = 1 / rate;
    if (input.isDown(KEYS.shoot) && this.fireCooldown <= 0 && !gc.skillManager.isHardLocked()) {
      this.fireCooldown = cd;
      gc.spawnPlayerShot();
    }

    // afterimages decay
    for (const a of this.afterimages) a.t -= dt;
    this.afterimages = this.afterimages.filter((a) => a.t > 0);
  }

  draw(ctx) {
    // afterimages
    for (const a of this.afterimages) {
      const t = clamp(a.t / a.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.22 * t;
      ctx.translate(a.x, a.y);
      ctx.fillStyle = "rgba(101,240,255,0.9)";
      ctx.shadowColor = "rgba(101,240,255,0.9)";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(0, -this.h / 2 - 6);
      ctx.lineTo(this.w / 2 + 6, this.h / 2 + 4);
      ctx.lineTo(0, this.h / 2 - 2);
      ctx.lineTo(-this.w / 2 - 6, this.h / 2 + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.x, this.y);

    const c = COLORS.player;
    const hullDark = "rgba(10,12,22,0.55)";
    const outline = "rgba(233,236,255,0.18)";
    const t = performance.now();
    const wob = Math.sin(t * 0.004) * 0.03;
    ctx.rotate(wob);

    ctx.shadowColor = c;
    ctx.shadowBlur = 16;

    // Hull silhouette (ship-like)
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, -this.h / 2 - 7);
    ctx.lineTo(this.w / 2 + 10, this.h / 2 + 6);
    ctx.lineTo(0, this.h / 2 - 2);
    ctx.lineTo(-this.w / 2 - 10, this.h / 2 + 6);
    ctx.closePath();
    ctx.fill();

    // Inner hull paneling
    ctx.shadowBlur = 0;
    ctx.fillStyle = hullDark;
    ctx.beginPath();
    ctx.moveTo(0, -this.h / 2 - 2);
    ctx.lineTo(this.w * 0.26, this.h * 0.24);
    ctx.lineTo(0, this.h / 2 - 6);
    ctx.lineTo(-this.w * 0.26, this.h * 0.24);
    ctx.closePath();
    ctx.fill();

    // Wing strakes
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-this.w * 0.22, this.h * 0.1);
    ctx.lineTo(-this.w * 0.42, this.h * 0.42);
    ctx.moveTo(this.w * 0.22, this.h * 0.1);
    ctx.lineTo(this.w * 0.42, this.h * 0.42);
    ctx.stroke();

    // Cockpit glass
    const glass = ctx.createRadialGradient(0, -this.h * 0.12, 2, 0, -this.h * 0.12, 18);
    glass.addColorStop(0, "rgba(217,255,255,0.95)");
    glass.addColorStop(0.5, "rgba(101,240,255,0.55)");
    glass.addColorStop(1, "rgba(101,240,255,0.05)");
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.ellipse(0, -this.h * 0.1, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Engine nozzles + flame
    const flame = 0.65 + 0.35 * Math.sin(t * 0.02);
    ctx.shadowBlur = 18;
    ctx.shadowColor = COLORS.playerThruster;
    ctx.fillStyle = COLORS.playerThruster;
    const engineY = this.h / 2 + 2;
    for (const ex of [-9, 9]) {
      ctx.beginPath();
      ctx.roundRect(ex - 5, engineY - 4, 10, 8, 4);
      ctx.fill();

      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(ex, engineY + 2);
      ctx.quadraticCurveTo(ex + 6, engineY + 10 + 6 * flame, ex, engineY + 18 + 10 * flame);
      ctx.quadraticCurveTo(ex - 6, engineY + 10 + 6 * flame, ex, engineY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // shield ring
    if (this.shield > 0) {
      const ring = 0.55 + 0.45 * Math.sin(performance.now() * 0.01);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(101,240,255,${0.55 + 0.3 * ring})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(this.w, this.h) * 0.75, 0, Math.PI * 2);
      ctx.stroke();
    }

    // invuln flicker
    if (this.invuln > 0) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(255,79,216,${0.25 + 0.45 * Math.sin(performance.now() * 0.02)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -this.h / 2 - 10);
      ctx.lineTo(this.w / 2 + 14, this.h / 2 + 9);
      ctx.lineTo(0, this.h / 2 - 4);
      ctx.lineTo(-this.w / 2 - 14, this.h / 2 + 9);
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();
  }

  takeHit(dmg, gc) {
    if (this.invuln > 0) return;
    if (this.shield > 0) {
      // shield absorbs one hit strongly
      this.shield = Math.max(0, this.shield - 2.2);
      gc.spawnShieldSpark(this.x, this.y);
      this.invuln = 0.15;
      return;
    }

    this.hp -= dmg;
    this.invuln = 0.75;
    gc.camera.add(7, 0.25);
    gc.spawnExplosion(this.x, this.y, COLORS.playerThruster, 18);
    gc.audio.playSound("playerHit");
    if (this.hp <= 0) {
      this.lives -= 1;
      if (this.lives >= 0) {
        this.hp = this.hpMax;
        this.invuln = 1.2;
        gc.camera.add(12, 0.4);
        gc.spawnExplosion(this.x, this.y, COLORS.player, 30);
        gc.audio.playSound("explosion");
      }
    }
  }
}


export { Player };
