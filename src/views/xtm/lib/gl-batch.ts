/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A small WebGL2 renderer for the canvas faces: it fills batches of triangles in canvas pixels, one colour each.
 *
 * Why: the user asked for it (user, 2026-12-13: "I would like to offload some of the website rendering to the gpu").
 * A 2D canvas face that draws thousands of dots, lines or faces in each frame records each one on the page's main
 * thread, and the GPU process then draws each path again. This renderer sends one buffer for each frame, and the GPU
 * draws all of it. A separate file, because every canvas face can use it. Used by: Visualizers.WBSps.ca/web/sphere.ts.
 *
 * Each batch is drawn as a 2D canvas draws one path: a pixel that two shapes of the batch cover is painted only one
 * time (the stencil test). So overlapping dots do not get brighter than on the 2D canvas. The context has MSAA,
 * so the edges are smooth as on the 2D canvas. The context is made with `premultipliedAlpha`, and it is cleared to
 * transparent, so the canvas's CSS background (the face) shows through as before.
 *
 * Use: `GlBatch.on(canvas)` gives null when WebGL2 is not available, or only in software (SwiftShader, llvmpipe): a
 * software WebGL draws on the CPU, slower than the 2D canvas (measured 2026-12-13: Chrome with --disable-gpu, the data
 * tab 25 → 73 ms of CPU for each frame). The caller then draws with its 2D code. A canvas has one kind of context for
 * its life: decide once, before the first `getContext`.
 */

/** The vertex shader: canvas pixels (0,0 top left) to clip space. */
const VS = `#version 300 es
in vec2 p;
uniform vec2 size;
void main() { gl_Position = vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0); }`;
/** The fragment shader: one premultiplied colour for the batch. */
const FS = `#version 300 es
precision mediump float;
uniform vec4 col;
out vec4 o;
void main() { o = col; }`;

/** The colours already parsed, by CSS text. Why: a face gives the same few colours in each frame. */
const colours = new Map<string, [number, number, number, number]>();
/** A 1 × 1 2D context that turns any CSS colour into '#rrggbb' or 'rgba(…)'. Why: the faces give theme colours as CSS text. */
let probe: CanvasRenderingContext2D | null = null;

/**
 * Gives a CSS colour as [r, g, b, a], each 0 … 1 (not premultiplied).
 *
 * Why: the theme colours (--viz-*) come as CSS text: names, hex, rgb() or rgba(). The 2D context reads them all.
 */
export function cssRgba(css: string): [number, number, number, number] {
  const hit = colours.get(css);
  if (hit) return hit;
  probe ??= document.createElement('canvas').getContext('2d');
  let out: [number, number, number, number] = [1, 1, 1, 1];
  if (probe) {
    probe.fillStyle = '#000';
    probe.fillStyle = css;
    const s = String(probe.fillStyle);
    if (s[0] === '#') out = [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255, 1];
    else {
      const n = s.match(/[\d.]+/g)?.map(Number) ?? [];
      out = [(n[0] ?? 255) / 255, (n[1] ?? 255) / 255, (n[2] ?? 255) / 255, n[3] ?? 1];
    }
  }
  if (colours.size > 256) colours.clear();
  colours.set(css, out);
  return out;
}

/**
 * A growable list of triangle corners (x, y in canvas px).
 *
 * Why: a face fills it in each frame without new arrays; the renderer sends it to the GPU in one call.
 */
export class Tris {
  /** The corners, x then y. */
  a = new Float32Array(4096);
  /** The number of floats used. */
  n = 0;

  /** Empties the list (keeps the memory). Why: a face uses one list for each batch in each frame. */
  clear(): this { this.n = 0; return this; }

  /** Makes room for k more floats. Why: the list grows to the largest frame and then stays. */
  private room(k: number): void {
    if (this.n + k <= this.a.length) return;
    let len = this.a.length * 2;
    while (len < this.n + k) len *= 2;
    const b = new Float32Array(len);
    b.set(this.a.subarray(0, this.n));
    this.a = b;
  }

  /** Adds one triangle. */
  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): void {
    this.room(6);
    const a = this.a; let n = this.n;
    a[n++] = x0; a[n++] = y0; a[n++] = x1; a[n++] = y1; a[n++] = x2; a[n++] = y2;
    this.n = n;
  }

  /** Adds a four-corner shape (corners in order round it) as two triangles. Why: the FACES of a sphere are such shapes. */
  quad(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void {
    this.tri(x0, y0, x1, y1, x2, y2);
    this.tri(x0, y0, x2, y2, x3, y3);
  }

  /** Adds an upright square, size s, centred on (x, y). Why: the same as the 2D context's rect() for a dot. */
  square(x: number, y: number, s: number): void {
    const h = s / 2;
    this.quad(x - h, y - h, x + h, y - h, x + h, y + h, x - h, y + h);
  }

  /** Adds a line from (x0, y0) to (x1, y1), w px wide, with butt ends. Why: the same as the 2D context's stroke() of one segment. */
  line(x0: number, y0: number, x1: number, y1: number, w: number): void {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 1e-6) return;
    const nx = (-dy / len) * w / 2, ny = (dx / len) * w / 2;
    this.quad(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny);
  }

  /** Adds a filled circle, radius r, as a fan. Why: a disc behind a face (the body of the sphere). */
  disc(cx: number, cy: number, r: number): this {
    const k = Math.max(24, Math.min(180, Math.round(r / 2)));
    for (let i = 0; i < k; i++) {
      const a0 = (i / k) * 2 * Math.PI, a1 = ((i + 1) / k) * 2 * Math.PI;
      this.tri(cx, cy, cx + r * Math.cos(a0), cy + r * Math.sin(a0), cx + r * Math.cos(a1), cy + r * Math.sin(a1));
    }
    return this;
  }

  /** Adds a circle line, radius r, w px wide (centred on the radius). Why: the 2D context's arc() + stroke(). */
  ring(cx: number, cy: number, r: number, w: number): this {
    const k = Math.max(24, Math.min(180, Math.round(r / 2))), ri = r - w / 2, ro = r + w / 2;
    for (let i = 0; i < k; i++) {
      const a0 = (i / k) * 2 * Math.PI, a1 = ((i + 1) / k) * 2 * Math.PI;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      this.quad(cx + ri * c0, cy + ri * s0, cx + ro * c0, cy + ro * s0, cx + ro * c1, cy + ro * s1, cx + ri * c1, cy + ri * s1);
    }
    return this;
  }
}

/** The answer of hardwareGl, found one time for the page. */
let hardware: boolean | undefined;

/**
 * Gives true when this browser has WebGL2 on a GPU: it makes a context on a scratch canvas, reads the name of its
 * renderer, and lets it go.
 *
 * Why: Chrome gives a SwiftShader (software) WebGL2 when the GPU is off, also with `failIfMajorPerformanceCaveat`.
 * The test is on a scratch canvas, so that the face's own canvas can still have a 2D context.
 */
export function hardwareGl(): boolean {
  if (hardware !== undefined) return hardware;
  hardware = false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (gl) {
      const x = gl.getExtension('WEBGL_debug_renderer_info');
      const name = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      hardware = !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { hardware = false; }
  return hardware;
}

/** The wait of an `{ async: true }` GlBatch before its first question to the GPU process (see GlBatch.pending). */
const ASYNC_FIRST_ASK_MS = 600;

/** The WebGL2 renderer of one canvas. */
export class GlBatch {
  private prog: WebGLProgram | null = null;
  private buf: WebGLBuffer | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private uSize: WebGLUniformLocation | null = null;
  private uCol: WebGLUniformLocation | null = null;
  /** The stencil value of the next batch (1 … 255). Why: each batch paints a pixel one time (see the file comment). */
  private id = 0;
  /** True while the context is lost. Why: the GPU process can restart; nothing is drawn until the context comes back. */
  lost = false;
  /**
   * Called with true when the context is lost and with false when it is back (after init).
   * Why: a face can draw with a 2D canvas of its own meanwhile, so it does not stop (GPU audit 3.5, XTM#114).
   */
  onLost: ((lost: boolean) => void) | null = null;
  /**
   * The program while the GPU still makes the context and links it (`{ async: true }`, KHR_parallel_shader_compile), and
   * the time before which it is not asked. Why: a new context's first answer from the GPU process waits for the
   * context to be made: measured 2026-12-13 (GTX 1060, ANGLE GL), approx. 200 ms of the main thread at launch, in the
   * link status read (or in the first COMPLETION_STATUS_KHR read, the next frame). Asked ASYNC_FIRST_ASK_MS later, the
   * first read took 3 ms. XTM.WBSps.ca#113.
   */
  private pending: WebGLProgram | null = null;
  private askAfter = 0;

  private constructor(readonly cv: HTMLCanvasElement, private gl: WebGL2RenderingContext, private async = false) {
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(true); });
    cv.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); this.onLost?.(false); });
    this.init();
  }

  /**
   * Gives the renderer of a canvas, or null when WebGL2 is not available, only in software, or `?gl=0` is in the address.
   *
   * Why: the face then keeps its 2D drawing. `?gl=0` lets a test compare the two on one machine.
   * `{ async: true }`: the context is made and the program linked in the background; begin() gives false for the first
   * ASYNC_FIRST_ASK_MS and until the link is done, and the face draws in 2D meanwhile. A failed link then leaves begin()
   * false for good.
   */
  static on(cv: HTMLCanvasElement, opts: { async?: boolean } = {}): GlBatch | null {
    try {
      if (new URLSearchParams(location.search).get('gl') === '0' || !hardwareGl()) return null;
      const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, stencil: true, depth: false, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
      if (!gl) return null;
      const r = new GlBatch(cv, gl, !!opts.async);
      return r.prog || r.pending ? r : null;
    } catch { return null; }
  }

  /** Makes the program and the buffer. Why: at the start and after a lost context comes back. */
  private init(): void {
    const gl = this.gl;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    this.prog = null;
    if (this.async && gl.getExtension('KHR_parallel_shader_compile')) {
      this.pending = p;
      this.askAfter = performance.now() + ASYNC_FIRST_ASK_MS;
      gl.flush(); // Sends the work now, so that the GPU process makes the context while the face draws in 2D.
      return;
    }
    this.use(p);
  }

  /** Takes a linked program into use: its uniforms, the buffer and the vertex array. Why: init, or begin once an async link is done. */
  private use(p: WebGLProgram): void {
    const gl = this.gl;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { this.prog = null; return; }
    this.prog = p;
    this.uSize = gl.getUniformLocation(p, 'size');
    this.uCol = gl.getUniformLocation(p, 'col');
    this.buf = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.id = 0;
  }

  /**
   * Starts a frame: sizes the drawing buffer to w × h device px and clears it to transparent.
   *
   * Why: the canvas's CSS background is the face; the frame draws over it, as the 2D face did after clearRect.
   * Gives false when nothing can be drawn (no size, or the context is lost).
   */
  begin(w: number, h: number): boolean {
    if (this.pending && !this.lost) {
      // COMPLETION_STATUS_KHR (0x91B1) does not wait for the link, but a first read waits for the context (see pending).
      if (performance.now() < this.askAfter || !this.gl.getProgramParameter(this.pending, 0x91B1)) return false;
      const p = this.pending;
      this.pending = null;
      this.use(p);
    }
    if (this.lost || !this.prog || !w || !h) return false;
    const gl = this.gl, cv = this.cv;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(this.uSize, w, h);
    gl.enable(gl.BLEND);
    // Premultiplied source over: the same as the 2D context's 'source-over'.
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.clearColor(0, 0, 0, 0);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    this.id = 0;
    return true;
  }

  /**
   * Fills one batch with one CSS colour at an alpha (0 … 1), as one 2D path is filled: each pixel one time.
   *
   * Why: the faces draw by colour and level steps; each step is one path on the 2D canvas and one batch here.
   */
  fill(t: Tris, css: string, alpha = 1): void {
    if (!t.n || alpha <= 0 || this.lost || !this.prog) return;
    const gl = this.gl;
    const [r, g, b, a0] = cssRgba(css);
    const a = Math.max(0, Math.min(1, a0 * alpha));
    if (++this.id > 255) { gl.clear(gl.STENCIL_BUFFER_BIT); this.id = 1; }
    // Draw where this batch did not draw yet, and mark those pixels with the batch's number.
    gl.stencilFunc(gl.NOTEQUAL, this.id, 0xff);
    gl.uniform4f(this.uCol, r * a, g * a, b * a, a);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, t.a.subarray(0, t.n), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, t.n / 2);
  }
}
