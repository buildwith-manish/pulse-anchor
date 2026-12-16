import Phaser from 'phaser';
import { tone } from './audio';

type Anchor = { x: number; y: number; amber: boolean; fuse: number; dead: boolean };
const W = 420, H = 760, GRAVITY = 900, REACH = 260;

export class GameScene extends Phaser.Scene {
  private g!: Phaser.GameObjects.Graphics;
  private label!: Phaser.GameObjects.Text;
  private p = new Phaser.Math.Vector2();
  private v = new Phaser.Math.Vector2();
  private anchors: Anchor[] = [];
  private tether?: Anchor;
  private length = 0;
  private charge = 0;
  private top = 0;
  private alive = true;
  private best = 0;
  private started = false;

  constructor() { super('game'); }

  create() {
    this.p.set(W / 2, 520);
    this.v.set(0, -420);
    this.tether = undefined;
    this.alive = true;
    this.started = false;
    this.charge = this.top = 0;
    this.anchors = [{ x: W / 2, y: 370, amber: false, fuse: 0, dead: false }];
    this.g = this.add.graphics();
    this.label = this.add.text(16, 14, '', { fontSize: '18px', color: '#bff' }).setScrollFactor(0);
    this.cameras.main.scrollY = 0;
    this.input.on('pointerdown', () => this.press());
    this.input.on('pointerup', () => this.release());
    this.input.keyboard?.on('keydown-SPACE', (e: KeyboardEvent) => { if (!e.repeat) this.press(); });
    this.input.keyboard?.on('keyup-SPACE', () => this.release());
  }

  private press() {
    if (!this.alive) { this.scene.restart(); return; }
    const near = this.anchors
      .filter(a => !a.dead && Math.hypot(a.x - this.p.x, a.y - this.p.y) < REACH)
      .sort((a, b) => Math.hypot(a.x - this.p.x, a.y - this.p.y) - Math.hypot(b.x - this.p.x, b.y - this.p.y))[0];
    if (!near) return;
    this.started = true;
    this.tether = near;
    this.length = Math.hypot(near.x - this.p.x, near.y - this.p.y);
    this.charge = 0;
    tone(440, 660, 0.09);
  }

  private release() {
    if (!this.tether) return;
    this.tether = undefined;
    this.v.scale(1 + this.charge * 0.6);
    this.v.y -= 180 + this.charge * 240;
    this.v.limit(1100);
    tone(220, 90, 0.18, 0.14);
  }

  update(_time: number, delta: number) {
    const dt = Math.min(delta / 1000, 1 / 30);
    if (this.alive && this.started) this.step(dt);
    this.draw();
  }

  private step(dt: number) {
    this.v.y += GRAVITY * dt;
    this.p.x += this.v.x * dt;
    this.p.y += this.v.y * dt;
    const a = this.tether;
    if (a) {
      this.charge = Math.min(1, this.charge + dt / 0.9);
      const n = new Phaser.Math.Vector2(this.p.x - a.x, this.p.y - a.y);
      const d = n.length();
      if (d > this.length) {
        n.normalize();
        this.p.set(a.x + n.x * this.length, a.y + n.y * this.length);
        const out = this.v.dot(n);
        if (out > 0) this.v.subtract(n.scale(out));
      }
      if (a.amber && (a.fuse += dt) > 1.2) { a.dead = true; this.tether = undefined; tone(160, 40, 0.35, 0.18); }
    }
    if (this.p.x < 10 || this.p.x > W - 10) {
      this.p.x = Phaser.Math.Clamp(this.p.x, 10, W - 10);
      this.v.x *= -0.8;
    }
    let highest = Math.min(...this.anchors.map(n => n.y));
    while (highest > this.p.y - H) {
      highest -= Phaser.Math.Between(120, 170);
      this.anchors.push({ x: Phaser.Math.Between(60, W - 60), y: highest, amber: Math.random() < 0.25, fuse: 0, dead: false });
    }
    const cam = this.cameras.main;
    cam.scrollY = Math.min(cam.scrollY, this.p.y - H * 0.6);
    this.anchors = this.anchors.filter(n => n.y < cam.scrollY + H + 200);
    this.top = Math.max(this.top, Math.round((520 - this.p.y) / 10));
    if (this.p.y > cam.scrollY + H + 30) {
      this.alive = false;
      this.tether = undefined;
      this.best = Math.max(this.best, this.top);
      tone(300, 50, 0.6, 0.15);
    }
  }

  private draw() {
    const g = this.g.clear();
    for (const a of this.anchors) if (!a.dead) g.fillStyle(a.amber ? 0xffb020 : 0x22e0ff).fillCircle(a.x, a.y, 11);
    if (this.tether) g.lineStyle(2 + this.charge * 4, 0x8ff4ff).lineBetween(this.p.x, this.p.y, this.tether.x, this.tether.y);
    g.fillStyle(0xffffff).fillCircle(this.p.x, this.p.y, 9);
    this.label.setText(!this.started ? 'Hold to grapple, release to launch' : this.alive ? `HEIGHT ${this.top}` : `HEIGHT ${this.top}   BEST ${this.best}\nTap to retry`);
  }
}
