import { wallpaper, type WallpaperId } from './registry';

export function frameInterval(fps: number): number {
  const f = Math.min(60, Math.max(1, Number.isFinite(fps) ? fps : 1));
  return 1000 / f;
}

export type Wallpaper = {
  setId(id: WallpaperId): void;
  setFps(n: number): void;
  pause(): void;
  resume(): void;
  destroy(): void;
  /** Called once when the device can't keep up (achieved fps < min(40, 80% of target) for 3 s). */
  onSlow(cb: () => void): void;
};

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

type Opts = {
  id: WallpaperId;
  fps: number;
  maxDpr?: number;
  /** Freeze time (seconds) — used for stills. */
  time?: number;
  /** Override the wallpaper's own render scale (stills render at 1). */
  scale?: number;
};

export function createWallpaper(canvas: HTMLCanvasElement, o: Opts): Wallpaper {
  let id = o.id;
  let fps = o.fps;
  const maxDpr = o.maxDpr ?? 2;
  let img: HTMLImageElement | null = null;
  let slowCb: (() => void) | null = null;
  let slowReported = false;

  const showFallback = () => {
    canvas.style.display = 'none';
    if (!img) {
      img = document.createElement('img');
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      img.className = canvas.className;
      img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;';
      canvas.insertAdjacentElement('afterend', img);
    }
    img.setAttribute('src', wallpaper(id).fallback);
  };

  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false }) as WebGL2RenderingContext | null;
  if (!gl) {
    showFallback();
    return {
      setId(n) { id = n; showFallback(); },
      setFps(n) { fps = n; },
      pause() {},
      resume() {},
      destroy() { img?.remove(); img = null; },
      onSlow() {},
    };
  }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  type Prog = { p: WebGLProgram; uRes: WebGLUniformLocation | null; uTime: WebGLUniformLocation | null };
  const cache = new Map<WallpaperId, Prog | null>();
  const compile = (wid: WallpaperId): Prog | null => {
    if (cache.has(wid)) return cache.get(wid)!;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn(`[wallpaper:${wid}]`, gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const v = sh(gl.VERTEX_SHADER, VERT);
    const f = sh(gl.FRAGMENT_SHADER, wallpaper(wid).frag);
    let prog: Prog | null = null;
    if (v && f) {
      const p = gl.createProgram()!;
      gl.attachShader(p, v);
      gl.attachShader(p, f);
      gl.bindAttribLocation(p, 0, 'aPos');
      gl.linkProgram(p);
      if (gl.getProgramParameter(p, gl.LINK_STATUS)) {
        prog = { p, uRes: gl.getUniformLocation(p, 'uRes'), uTime: gl.getUniformLocation(p, 'uTime') };
      }
    }
    cache.set(wid, prog);
    return prog;
  };

  let prog = compile(id);
  if (!prog) showFallback();

  const resize = () => {
    const dpr = Math.min(globalThis.devicePixelRatio || 1, maxDpr) * (o.scale ?? wallpaper(id).scale);
    const w = Math.max(1, Math.round((canvas.clientWidth || 1) * dpr));
    const h = Math.max(1, Math.round((canvas.clientHeight || 1) * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  const draw = (now: number) => {
    if (!prog) return;
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(prog.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(prog.uRes, canvas.width, canvas.height);
    gl.uniform1f(prog.uTime, o.time ?? (now / 1000) % 60);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let raf = 0;
  let running = false;
  let last = -Infinity;
  // Slow detection: count frames in a 1 s window; 3 slow windows in a row → slow.
  let winStart = -1;
  let winFrames = 0;
  let slowWindows = 0;

  const tick = (now: number) => {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const iv = frameInterval(fps);
    if (now - last < iv - 2) return;
    last = now;
    draw(now);
    if (winStart < 0) winStart = now;
    winFrames++;
    if (now - winStart >= 1000) {
      const achieved = (winFrames - 1) * 1000 / (now - winStart);
      const target = Math.min(40, (1000 / iv) * 0.8);
      slowWindows = achieved < target ? slowWindows + 1 : 0;
      winStart = now;
      winFrames = 1;
      if (slowWindows >= 3 && !slowReported && slowCb) {
        slowReported = true;
        slowCb();
      }
    }
  };

  const start = () => {
    if (running || !prog) return;
    running = true;
    last = -Infinity;
    winStart = -1;
    winFrames = 0;
    slowWindows = 0;
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  let userPaused = false;
  const onVis = () => (document.hidden ? stop() : !userPaused && start());
  document.addEventListener('visibilitychange', onVis);
  const onLost = (e: Event) => {
    e.preventDefault();
    stop();
    showFallback();
  };
  canvas.addEventListener('webglcontextlost', onLost);

  start();

  return {
    setId(n) {
      id = n;
      prog = compile(n);
      if (!prog) { stop(); showFallback(); return; }
      if (img) { img.remove(); img = null; canvas.style.display = ''; }
      if (!running && !userPaused) start();
      else if (!running) draw(performance.now());
    },
    setFps(n) { fps = n; },
    pause() { userPaused = true; stop(); },
    resume() { userPaused = false; start(); },
    destroy() {
      stop();
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('webglcontextlost', onLost);
      img?.remove();
      img = null;
      for (const p of cache.values()) if (p) gl.deleteProgram(p.p);
      cache.clear();
    },
    onSlow(cb) { slowCb = cb; },
  };
}
