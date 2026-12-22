import { lamp } from "@/lib/theme/lamp";
import { CARD_SELECTOR, type World } from "@/lib/theme/world-transition";

export interface AtmosphereRefs {
  canvas: HTMLCanvasElement;
  beam: HTMLElement;
  spot: HTMLElement;
  dim: HTMLElement;
  goboFar: HTMLElement;
  goboNear: HTMLElement;
}

interface Petal { x: number; y: number; vx: number; vy: number; rot: number; spin: number; phase: number; size: number; color: string }
interface Mote { x: number; y: number; vx: number; vy: number; phase: number; size: number }
interface Firefly { x: number; y: number; vx: number; vy: number; phase: number; size: number; heading: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; ttl: number; size: number; gravity: number; rot: number; color: string }
interface Star { x: number; y: number; vx: number; vy: number; life: number; ttl: number }
interface Tilt { rx: number; ry: number; vrx: number; vry: number; tx: number; ty: number }

const TAU = Math.PI * 2;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const PETAL_COLORS = ["#b8a3ff", "#d9ccff", "#9a7dff", "#f0d9b0"];

function sprite(rgb: string, size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (g) {
    const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    r.addColorStop(0, `rgba(${rgb},1)`);
    r.addColorStop(0.1, `rgba(${rgb},.75)`);
    r.addColorStop(0.32, `rgba(${rgb},.16)`);
    r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

/** Satu loop untuk semua yang hidup di latar: partikel, senter, bayangan, dan kemiringan kartu. */
export function startAtmosphere({ canvas, beam, spot, dim, goboFar, goboNear }: AtmosphereRefs) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  let W = 0, H = 0;
  const resize = () => {
    const dpr = 1;
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cord = document.querySelector("[data-zv-cord]")?.getBoundingClientRect();
    document.documentElement.style.setProperty("--lamp-x", `${cord ? cord.left + cord.width / 2 : W * 0.82}px`);
  };
  resize();
  const measure = requestAnimationFrame(resize);

  const dense = W >= 768;
  const glowNight = sprite("201,184,255", 64);
  const glowWarm = sprite("255,233,190", 64);
  const dust = sprite("126,92,236", 32);

  const spawnPetal = (anywhere: boolean): Petal => ({
    x: anywhere ? rand(0, W) : rand(W * 0.2, W + 120),
    y: anywhere ? rand(0, H) : rand(-90, -20),
    vx: rand(-34, -12),
    vy: rand(20, 46),
    rot: rand(0, TAU),
    spin: rand(-1.5, 1.5),
    phase: rand(0, TAU),
    size: rand(7, 15),
    color: PETAL_COLORS[Math.floor(rand(0, PETAL_COLORS.length))],
  });
  const petals = Array.from({ length: dense ? 9 : 5 }, () => spawnPetal(true));
  const motes: Mote[] = Array.from({ length: dense ? 42 : 18 }, () => ({ x: rand(0, W), y: rand(0, H), vx: rand(-8, 8), vy: rand(-8, 4), phase: rand(0, TAU), size: rand(5, 11) }));
  const flies: Firefly[] = Array.from({ length: dense ? 22 : 12 }, () => ({ x: rand(0, W), y: rand(0, H), vx: 0, vy: 0, phase: rand(0, TAU), size: rand(14, 28), heading: rand(0, TAU) }));
  const sparks: Spark[] = [];
  let star: Star | null = null;
  let nextStar = performance.now() + rand(4000, 9000);

  let mx = -9999, my = -9999, sx = 0, sy = 0, parX = 0, parY = 0;
  let wind = 0, nextGust = performance.now() + rand(3000, 7000), gust = 0;
  let lastScroll = window.scrollY, age = 0, wasDark = false;
  const tilts = new Map<HTMLElement, Tilt>();
  let hovered: HTMLElement | null = null;

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mx = e.clientX;
    my = e.clientY;
    spot.classList.add("on");
    dim.classList.add("on");
    const target = e.target instanceof Element ? e.target : null;
    const card = target?.closest<HTMLElement>(CARD_SELECTOR);
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    }
    const el = target?.closest<HTMLElement>(".world-tilt") ?? null;
    if (hovered && hovered !== el) {
      const old = tilts.get(hovered);
      if (old) old.tx = old.ty = 0;
    }
    hovered = el;
    if (el) {
      const r = el.getBoundingClientRect();
      const max = Math.min(4.5, Math.max(1.1, (3.6 * 420) / r.height));
      let t = tilts.get(el);
      if (!t) {
        t = { rx: 0, ry: 0, vrx: 0, vry: 0, tx: 0, ty: 0 };
        tilts.set(el, t);
        el.dataset.tilting = "";
      }
      t.tx = -((e.clientY - r.top) / r.height - 0.5) * 2 * max;
      t.ty = ((e.clientX - r.left) / r.width - 0.5) * 2 * max;
    }
  };
  const onLeave = () => {
    mx = my = -9999;
    spot.classList.remove("on");
    dim.classList.remove("on");
    if (hovered) {
      const t = tilts.get(hovered);
      if (t) t.tx = t.ty = 0;
      hovered = null;
    }
  };
  const onWorld = (e: Event) => {
    const { x, y, world } = (e as CustomEvent<{ x: number; y: number; world: World }>).detail;
    const fajar = world === "light";
    for (let i = 0; i < (fajar ? 44 : 30); i++) {
      const a = rand(0, TAU);
      const v = fajar ? rand(180, 620) : rand(40, 260);
      sparks.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * (fajar ? 1 : 0.5),
        life: 0,
        ttl: rand(0.9, 1.9),
        size: rand(3, 8),
        gravity: fajar ? 60 : 180,
        rot: rand(0, TAU),
        color: fajar ? PETAL_COLORS[i % 4] : "#e3d9ff",
      });
    }
    wind -= 40;
  };

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("zavora:world", onWorld);

  const avoid = (p: { x: number; y: number; vx: number; vy: number }, radius: number, force: number, dt: number) => {
    const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
    if (d < radius && d > 1) {
      const k = (1 - d / radius) * force * dt;
      p.vx += (dx / d) * k;
      p.vy += (dy / d) * k;
    }
  };

  let raf = 0, last = performance.now();
  // Kalau perangkat kewalahan, partikel dikurangi dan lapisan ini digambar setengah kali.
  let slowFrames = 0, lite = false, skip = false;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (lite && (skip = !skip)) return;
    const raw = now - last;
    const dt = Math.min(0.05, raw / 1000);
    last = now;
    if (!lite) {
      slowFrames = raw > 30 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames > 60) {
        lite = true;
        motes.length = Math.ceil(motes.length / 3);
        flies.length = Math.ceil(flies.length / 3);
        petals.length = Math.ceil(petals.length / 2);
      }
    }
    const t = now / 1000;
    const dark = document.documentElement.dataset.theme === "dark";
    if (dark !== wasDark) {
      wasDark = dark;
      age = 0;
    }
    age = Math.min(1.6, age + dt);
    const presence = Math.min(1, age / 1.2);

    // angin: hembusan sesekali, ditambah dorongan dari scroll
    const scrolled = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    if (now > nextGust) {
      gust = rand(-90, -40);
      nextGust = now + rand(5000, 11000);
    }
    gust *= 1 - dt * 0.7;
    wind += (gust + Math.sin(t * 0.4) * 10 - scrolled * 3 - wind) * Math.min(1, dt * 1.6);

    // senter dan bayangan: bergerak dengan sedikit bobot
    if (mx > -9000) {
      sx += (mx - sx) * Math.min(1, dt * 9);
      sy += (my - sy) * Math.min(1, dt * 9);
      spot.style.transform = dim.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0)`;
    }
    const tx = mx > -9000 ? (mx / W - 0.5) * -26 : 0;
    const ty = (mx > -9000 ? (my / H - 0.5) * -18 : 0) - window.scrollY * 0.03;
    parX += (tx - parX) * Math.min(1, dt * 2.4);
    parY += (ty - parY) * Math.min(1, dt * 2.4);
    if (dark) {
      beam.style.transform = `rotate(${(-lamp.sway * 0.55).toFixed(2)}deg) scaleY(${(1 + lamp.pull * 0.0015).toFixed(3)})`;
    } else {
      goboFar.style.transform = `translate3d(${(parX * 0.6 + wind * 0.05).toFixed(1)}px,${(parY * 0.6).toFixed(1)}px,0)`;
      goboNear.style.transform = `translate3d(${(parX * 1.5 + wind * 0.16).toFixed(1)}px,${(parY * 1.5).toFixed(1)}px,0) rotate(${(Math.sin(t * 0.6) * 0.7 + wind * 0.012).toFixed(2)}deg)`;
    }

    // kartu: pegas kecil menuju sudut kursor
    tilts.forEach((s, el) => {
      s.vrx += (-120 * (s.rx - s.tx) - 16 * s.vrx) * dt;
      s.vry += (-120 * (s.ry - s.ty) - 16 * s.vry) * dt;
      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      if (!el.isConnected || (s.tx === 0 && s.ty === 0 && Math.abs(s.rx) + Math.abs(s.ry) + Math.abs(s.vrx) + Math.abs(s.vry) < 0.02)) {
        tilts.delete(el);
        delete el.dataset.tilting;
        el.style.removeProperty("--rx");
        el.style.removeProperty("--ry");
        return;
      }
      el.style.setProperty("--rx", `${s.rx.toFixed(2)}deg`);
      el.style.setProperty("--ry", `${s.ry.toFixed(2)}deg`);
    });

    ctx.clearRect(0, 0, W, H);
    // tema Trend membawa cuacanya sendiri (features/trends/dunia/mesin.ts); di sini tinggal senter dan kemiringan kartu
    if (document.documentElement.dataset.trend) return;

    if (dark) {
      ctx.globalCompositeOperation = "lighter";
      for (const f of flies) {
        f.heading += Math.sin(t * 0.7 + f.phase) * dt * 2.4;
        const cruise = 18;
        f.vx += (Math.cos(f.heading) * cruise - f.vx) * dt * 1.4;
        f.vy += (Math.sin(f.heading) * cruise - f.vy) * dt * 1.4;
        const dx = mx - f.x, dy = my - f.y, d = Math.hypot(dx, dy);
        if (d < 300 && d > 34) {
          // tertarik ke senter, lalu mengitarinya
          f.vx += (dx / d) * 34 * dt - (dy / d) * 42 * dt;
          f.vy += (dy / d) * 34 * dt + (dx / d) * 42 * dt;
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.x < -40) f.x = W + 40; else if (f.x > W + 40) f.x = -40;
        if (f.y < -40) f.y = H + 40; else if (f.y > H + 40) f.y = -40;
        const blink = Math.pow(0.5 + 0.5 * Math.sin(t * 1.5 + f.phase), 2.4);
        ctx.globalAlpha = (0.12 + blink * 0.75) * presence;
        const s = f.size * (0.7 + blink * 0.5);
        ctx.drawImage(glowNight, f.x - s / 2, f.y - s / 2, s, s);
      }
      if (!star && now > nextStar) {
        const left = Math.random() < 0.5;
        star = { x: left ? rand(0, W * 0.4) : rand(W * 0.6, W), y: rand(10, H * 0.32), vx: (left ? 1 : -1) * rand(620, 900), vy: rand(150, 280), life: 0, ttl: rand(0.55, 0.85) };
        nextStar = now + rand(7000, 15000);
      }
      if (star) {
        star.life += dt;
        star.x += star.vx * dt;
        star.y += star.vy * dt;
        const fade = Math.sin(Math.PI * Math.min(1, star.life / star.ttl));
        const tail = 0.17;
        const grad = ctx.createLinearGradient(star.x, star.y, star.x - star.vx * tail, star.y - star.vy * tail);
        grad.addColorStop(0, `rgba(240,234,255,${fade})`);
        grad.addColorStop(1, "rgba(201,184,255,0)");
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(star.x, star.y);
        ctx.lineTo(star.x - star.vx * tail, star.y - star.vy * tail);
        ctx.stroke();
        if (star.life > star.ttl) star = null;
      }
    } else {
      ctx.globalCompositeOperation = "source-over";
      for (const m of motes) {
        m.vx += (wind * 0.25 - m.vx) * dt * 0.8;
        m.vy += (Math.sin(t * 0.5 + m.phase) * 9 - 3 - m.vy) * dt * 0.8;
        avoid(m, 110, 210, dt);
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x < -20) m.x = W + 20; else if (m.x > W + 20) m.x = -20;
        if (m.y < -20) m.y = H + 20; else if (m.y > H + 20) m.y = -20;
        ctx.globalAlpha = (0.14 + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.9 + m.phase))) * presence;
        ctx.drawImage(dust, m.x - m.size / 2, m.y - m.size / 2, m.size, m.size);
      }
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        const swing = Math.sin(t * 1.1 + p.phase);
        p.vx += (wind + swing * 34 - 14 - p.vx) * dt * 1.5;
        p.vy += (30 + Math.cos(t * 1.4 + p.phase) * 14 - p.vy) * dt * 1.5;
        avoid(p, 130, 520, dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += (p.spin + swing * 0.8) * dt;
        if (p.y > H + 40 || p.x < -60 || p.x > W + 160) {
          petals[i] = spawnPetal(false);
          continue;
        }
        const flip = Math.cos(t * 1.8 + p.phase);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = (0.42 + 0.26 * Math.abs(flip)) * presence;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, Math.max(1, p.size * 0.47 * Math.abs(flip)), 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dt;
      if (s.life > s.ttl) {
        sparks.splice(i, 1);
        continue;
      }
      s.vx *= 1 - dt * 1.6;
      s.vy = s.vy * (1 - dt * 1.6) + s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += dt * 3;
      const a = 1 - s.life / s.ttl;
      if (dark) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = a;
        const g = s.size * 4;
        ctx.drawImage(glowWarm, s.x - g / 2, s.y - g / 2, g, g);
      } else {
        ctx.globalCompositeOperation = "source-over";
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, s.size, s.size * 0.47, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    cancelAnimationFrame(measure);
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("zavora:world", onWorld);
    tilts.forEach((_, el) => {
      delete el.dataset.tilting;
      el.style.removeProperty("--rx");
      el.style.removeProperty("--ry");
    });
  };
}
