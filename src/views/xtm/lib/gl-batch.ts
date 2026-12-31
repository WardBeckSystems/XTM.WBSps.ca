/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A small WebGL2 renderer for the canvas faces: it fills batches of triangles in canvas pixels, one colour each.
 *
 * Why: the user asked for it (user, 2026-12-13: "I would like to offload some of the website rendering to the gpu").
 * A 2D canvas face that draws thousands of dots, lines or faces in each frame records each one on the page's main
 * thread, and the GPU (Graphics Processing Unit) process then draws each path again. This renderer sends one buffer for each frame, and the GPU
 * draws all of it. A separate file, because every canvas face can use it. Used by: SUB MODULE - Visualizers.WBSps.ca/web/sphere.ts.
 *
 * Each batch is drawn as a 2D canvas draws one path: a pixel that two shapes of the batch cover is painted only one
 * time (the stencil test). So overlapping dots do not get brighter than on the 2D canvas. The context has MSAA,
 * so the edges are smooth as on the 2D canvas. The context is made with `premultipliedAlpha`, and it is cleared to
 * transparent, so the canvas's CSS (Cascading Style Sheets) background (the face) shows through as before.
 *
 * Use: `GlBatch.on(canvas)` gives null when WebGL2 is not available, or only in software (SwiftShader, llvmpipe): a
 * software WebGL draws on the CPU (Central Processing Unit), slower than the 2D canvas (measured 2026-12-13: Chrome with --disable-gpu, the data
 * tab 25 → 73 milliseconds of CPU for each frame). The caller then draws with its 2D code. A canvas has one kind of context for
 * its life: decide once, before the first `getContext`.
 */

/** The vertex shader: canvas pixels (0,0 top left) to clip space. */
const VERTEX_SHADER_SOURCE = `#version 300 es
in vec2 p;
uniform vec2 size;
void main() { gl_Position = vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0); }`;
/** The fragment shader: one premultiplied colour for the batch. */
const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision mediump float;
uniform vec4 col;
out vec4 o;
void main() { o = col; }`;

/** The colours already parsed, by CSS text. Why: a face gives the same few colours in each frame. */
const colours = new Map<string, [number, number, number, number]>();
/** A 1 × 1 2D context that turns any CSS colour into '#rrggbb' or 'rgba(…)'. Why: the faces give theme colours as CSS text. */
let probe: CanvasRenderingContext2D | null = null;

/**
 * Gives a CSS colour as [red, green, blue, alpha], each 0 … 1 (not premultiplied).
 *
 * Why: the theme colours (--viz-*) come as CSS text: names, hexadecimal, `rgb()` or `rgba()`. The 2D context reads them all.
 */
export function cssRgba(css: string): [number, number, number, number] {
  const hit = colours.get(css);
  if (hit) return hit;
  probe ??= document.createElement('canvas').getContext('2d');
  let out: [number, number, number, number] = [1, 1, 1, 1];
  if (probe) {
    probe.fillStyle = '#000';
    probe.fillStyle = css;
    const filled = String(probe.fillStyle);
    if (filled[0] === '#') out = [parseInt(filled.slice(1, 3), 16) / 255, parseInt(filled.slice(3, 5), 16) / 255, parseInt(filled.slice(5, 7), 16) / 255, 1];
    else {
      const channels = filled.match(/[\d.]+/g)?.map(Number) ?? [];
      out = [(channels[0] ?? 255) / 255, (channels[1] ?? 255) / 255, (channels[2] ?? 255) / 255, channels[3] ?? 1];
    }
  }
  if (colours.size > 256) colours.clear();
  colours.set(css, out);
  return out;
}

/**
 * A growable list of triangle corners (left, top in canvas pixels).
 *
 * Why: a face fills it in each frame without new arrays; the renderer sends it to the GPU in one call.
 */
export class Triangles {
  /** The corners, left then top. */
  a = new Float32Array(4096);
  /** The number of floats used. */
  n = 0;

  /** Empties the list (keeps the memory). Why: a face uses one list for each batch in each frame. */
  clear(): this { this.n = 0; return this; }

  /** Makes room for `floatsNeeded` more floats. Why: the list grows to the largest frame and then stays. */
  private room(floatsNeeded: number): void {
    if (this.n + floatsNeeded <= this.a.length) return;
    let capacity = this.a.length * 2;
    while (capacity < this.n + floatsNeeded) capacity *= 2;
    const grown = new Float32Array(capacity);
    grown.set(this.a.subarray(0, this.n));
    this.a = grown;
  }

  /** Adds one triangle. */
  tri(firstLeft: number, firstTop: number, secondLeft: number, secondTop: number, thirdLeft: number, thirdTop: number): void {
    this.room(6);
    const vertices = this.a; let writeIndex = this.n;
    vertices[writeIndex++] = firstLeft; vertices[writeIndex++] = firstTop; vertices[writeIndex++] = secondLeft; vertices[writeIndex++] = secondTop; vertices[writeIndex++] = thirdLeft; vertices[writeIndex++] = thirdTop;
    this.n = writeIndex;
  }

  /** Adds a four-corner shape (corners in order round it) as two triangles. Why: the FACES of a sphere are such shapes. */
  quad(firstLeft: number, firstTop: number, secondLeft: number, secondTop: number, thirdLeft: number, thirdTop: number, fourthLeft: number, fourthTop: number): void {
    this.tri(firstLeft, firstTop, secondLeft, secondTop, thirdLeft, thirdTop);
    this.tri(firstLeft, firstTop, thirdLeft, thirdTop, fourthLeft, fourthTop);
  }

  /** Adds an upright square, size `side`, centred on (`centreLeft`, `centreTop`). Why: the same as the 2D context's `rect()` for a dot. */
  square(centreLeft: number, centreTop: number, side: number): void {
    const halfSide = side / 2;
    this.quad(centreLeft - halfSide, centreTop - halfSide, centreLeft + halfSide, centreTop - halfSide, centreLeft + halfSide, centreTop + halfSide, centreLeft - halfSide, centreTop + halfSide);
  }

  /** Adds a line from (`startLeft`, `startTop`) to (`endLeft`, `endTop`), `width` pixels wide, with butt ends. Why: the same as the 2D context's stroke() of one segment. */
  line(startLeft: number, startTop: number, endLeft: number, endTop: number, width: number): void {
    const deltaLeft = endLeft - startLeft, deltaTop = endTop - startTop, length = Math.hypot(deltaLeft, deltaTop);
    if (length < 1e-6) return;
    const normalLeft = (-deltaTop / length) * width / 2, normalTop = (deltaLeft / length) * width / 2;
    this.quad(startLeft + normalLeft, startTop + normalTop, endLeft + normalLeft, endTop + normalTop, endLeft - normalLeft, endTop - normalTop, startLeft - normalLeft, startTop - normalTop);
  }

  /** Adds a filled circle, radius `radius`, as a fan. Why: a round body behind a face (the body of the sphere). */
  filledCircle(centreLeft: number, centreTop: number, radius: number): this {
    const segmentCount = Math.max(24, Math.min(180, Math.round(radius / 2)));
    for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex++) {
      const a0 = (segmentIndex / segmentCount) * 2 * Math.PI, a1 = ((segmentIndex + 1) / segmentCount) * 2 * Math.PI;
      this.tri(centreLeft, centreTop, centreLeft + radius * Math.cos(a0), centreTop + radius * Math.sin(a0), centreLeft + radius * Math.cos(a1), centreTop + radius * Math.sin(a1));
    }
    return this;
  }

  /** Adds a circle line, radius `radius`, `width` pixels wide (centred on the radius). Why: the 2D context's arc() + stroke(). */
  ring(centreLeft: number, centreTop: number, radius: number, width: number): this {
    const segmentCount = Math.max(24, Math.min(180, Math.round(radius / 2))), innerRadius = radius - width / 2, outerRadius = radius + width / 2;
    for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex++) {
      const startAngle = (segmentIndex / segmentCount) * 2 * Math.PI, endAngle = ((segmentIndex + 1) / segmentCount) * 2 * Math.PI;
      const startCosine = Math.cos(startAngle), startSine = Math.sin(startAngle), endCosine = Math.cos(endAngle), endSine = Math.sin(endAngle);
      this.quad(centreLeft + innerRadius * startCosine, centreTop + innerRadius * startSine, centreLeft + outerRadius * startCosine, centreTop + outerRadius * startSine, centreLeft + outerRadius * endCosine, centreTop + outerRadius * endSine, centreLeft + innerRadius * endCosine, centreTop + innerRadius * endSine);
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
      const debugRendererExtension = gl.getExtension('WEBGL_debug_renderer_info');
      const name = String(debugRendererExtension ? gl.getParameter(debugRendererExtension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      hardware = !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { hardware = false; }
  return hardware;
}

/** The wait of an `{ asynchronous: true }` GlBatch before its first question to the GPU process (see GlBatch.pending). */
const ASYNCHRONOUS_FIRST_ASK_MILLISECONDS = 600;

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
   * Called with true when the context is lost and with false when it is back (after `initialise`).
   * Why: a face can draw with a 2D canvas of its own meanwhile, so it does not stop (GPU audit 3.5, XTM (Ward-Beck XTM console)#114).
   */
  onLost: ((lost: boolean) => void) | null = null;
  /**
   * The program while the GPU still makes the context and links it (`{ asynchronous: true }`, KHR_parallel_shader_compile), and
   * the time before which it is not asked. Why: a new context's first answer from the GPU process waits for the
   * context to be made: measured 2026-12-13 (GTX 1060, ANGLE GL (Graphics Library)), about 200 milliseconds of the main thread at launch, in the
   * link status read (or in the first COMPLETION_STATUS_KHR read, the next frame). Asked `ASYNCHRONOUS_FIRST_ASK_MILLISECONDS` later, the
   * first read took 3 milliseconds. XTM.WBSps.ca#113.
   */
  private pending: WebGLProgram | null = null;
  private askAfter = 0;

  private constructor(readonly canvas: HTMLCanvasElement, private gl: WebGL2RenderingContext, private asynchronous = false) {
    canvas.addEventListener('webglcontextlost', (lostEvent) => { lostEvent.preventDefault(); this.lost = true; this.onLost?.(true); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); this.onLost?.(false); });
    this.init();
  }

  /**
   * Gives the renderer of a canvas, or null when WebGL2 is not available, only in software, or `?gl=0` is in the address.
   *
   * Why: the face then keeps its 2D drawing. `?gl=0` lets a test compare the two on one machine.
   * `{ asynchronous: true }`: the context is made and the program linked in the background; begin() gives false for the first
   * `ASYNCHRONOUS_FIRST_ASK_MILLISECONDS` and until the link is done, and the face draws in 2D meanwhile. A failed link then leaves begin()
   * false for good.
   */
  static on(canvas: HTMLCanvasElement, options: { asynchronous?: boolean } = {}): GlBatch | null {
    try {
      if (new URLSearchParams(location.search).get('gl') === '0' || !hardwareGl()) return null;
      const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, stencil: true, depth: false, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
      if (!gl) return null;
      const batch = new GlBatch(canvas, gl, !!options.asynchronous);
      return batch.prog || batch.pending ? batch : null;
    } catch { return null; }
  }

  /** Makes the program and the buffer. Why: at the start and after a lost context comes back. */
  private init(): void {
    const gl = this.gl;
    const compile = (type: number, source: string) => { const shader = gl.createShader(type)!; gl.shaderSource(shader, source); gl.compileShader(shader); return shader; };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE));
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    this.prog = null;
    if (this.asynchronous && gl.getExtension('KHR_parallel_shader_compile')) {
      this.pending = program;
      this.askAfter = performance.now() + ASYNCHRONOUS_FIRST_ASK_MILLISECONDS;
      gl.flush(); // Sends the work now, so that the GPU process makes the context while the face draws in 2D.
      return;
    }
    this.use(program);
  }

  /** Takes a linked program into use: its uniforms, the buffer and the vertex array. Why: `initialise`, or `begin` once an asynchronous link is done. */
  private use(program: WebGLProgram): void {
    const gl = this.gl;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { this.prog = null; return; }
    this.prog = program;
    this.uSize = gl.getUniformLocation(program, 'size');
    this.uCol = gl.getUniformLocation(program, 'col');
    this.buf = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.id = 0;
  }

  /**
   * Starts a frame: sizes the drawing buffer to `width` × `height` device pixels and clears it to transparent.
   *
   * Why: the canvas's CSS background is the face; the frame draws over it, as the 2D face did after clearRect.
   * Gives false when nothing can be drawn (no size, or the context is lost).
   */
  begin(width: number, height: number): boolean {
    if (this.pending && !this.lost) {
      // COMPLETION_STATUS_KHR (0x91B1) does not wait for the link, but a first read waits for the context (see pending).
      if (performance.now() < this.askAfter || !this.gl.getProgramParameter(this.pending, 0x91B1)) return false;
      const program = this.pending;
      this.pending = null;
      this.use(program);
    }
    if (this.lost || !this.prog || !width || !height) return false;
    const { gl, canvas } = this;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(this.uSize, width, height);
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
  fill(triangles: Triangles, css: string, alpha = 1): void {
    if (!triangles.n || alpha <= 0 || this.lost || !this.prog) return;
    const gl = this.gl;
    const [red, green, blue, colourAlpha] = cssRgba(css);
    const alphaValue = Math.max(0, Math.min(1, colourAlpha * alpha));
    if (++this.id > 255) { gl.clear(gl.STENCIL_BUFFER_BIT); this.id = 1; }
    // Draw where this batch did not draw yet, and mark those pixels with the batch's number.
    gl.stencilFunc(gl.NOTEQUAL, this.id, 0xff);
    gl.uniform4f(this.uCol, red * alphaValue, green * alphaValue, blue * alphaValue, alphaValue);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, triangles.a.subarray(0, triangles.n), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, triangles.n / 2);
  }
}
