import type { Face } from "@/config/types";
import * as shaders from "./glass-shaders";

// Draws the opening photograph behind misted glass with water on it, in one
// WebGL 2 canvas. The mist clears once. After that a touch ripples the water,
// and the canvas rests whenever the water is calm.

type Texture = { texture: WebGLTexture };
type Target = Texture & {
  buffer: WebGLFramebuffer;
  width: number;
  height: number;
};
type Program = {
  program: WebGLProgram;
  uniforms: Map<string, { at: WebGLUniformLocation; type: number }>;
};
type Values = Record<string, number | number[] | Texture>;
type Bead = {
  x: number;
  y: number;
  radius: number;
  speed: number;
  length: number;
  wait: number;
  seed: number;
  gone?: boolean;
};
// x, y, radius, height against width, and two numbers that vary its look.
type Disc = [number, number, number, number, number, number];

const programs = {
  wave: [shaders.full, shaders.wave],
  slope: [shaders.full, shaders.slope],
  blur: [shaders.full, shaders.blur],
  bead: [shaders.disc, shaders.bead],
  wipe: [shaders.disc, shaders.wipe],
  misted: [shaders.full, shaders.misted],
  clear: [shaders.full, shaders.clear],
} as const;
type Name = keyof typeof programs;

// The water moves in fixed steps, so it behaves alike at 30 and 120 frames a second.
const stepsPerSecond = 210;
// Seconds of water after the last touch, and the time it then takes to level out.
const ripplesLast = 5,
  levelling = 0.9;
// The longest side and the number of pixels to draw at most.
const largest = 1920,
  most = 2.3e6;

// Some browsers offer WebGL without a graphics chip and draw it on the processor,
// which holds up everything else on the page.
function drawsInSoftware(gl: WebGL2RenderingContext) {
  const details = gl.getExtension("WEBGL_debug_renderer_info");
  const name = gl.getParameter(details?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

export class Glass {
  readonly canvas = document.createElement("canvas");
  // Told when the canvas has something to show, and when the plain photograph
  // can take over again.
  onShow = () => {};
  onRest = () => {};
  // Told once if the device can't keep up, or if the browser took the canvas
  // away, as it may do while a phone shows another app.
  onFail: (taken: boolean) => void = () => {};

  private gl: WebGL2RenderingContext;
  private programs = new Map<Name, Program>();
  private photo: Texture;
  private corners: WebGLBuffer;
  private discs: WebGLBuffer;
  private ratio: number;
  private size = [1, 1];
  private cover = [1, 1];
  private shift = [0, 0];
  private cell = [1, 1];
  private faces: number[][] = [];
  private centres: number[][] = [];

  private waves?: [Target, Target];
  private slopes?: Target;
  private beadMap?: Target;
  private haze?: Target;
  private wiped?: Target;
  private beads: Bead[] = [];
  private wipes: Disc[] = [];
  private hits: number[][] = [];
  private pointers = new Map<number, [number, number]>();

  private misty = false;
  private clearing = false;
  private time = 0;
  private quiet = Infinity;
  private owed = 0;
  private request = 0;
  private last = 0;
  private quality = 1;
  private frames = 0;
  private spent = 0;
  private before = 0;
  private capped = false;
  private ended = false;

  // Resolves once every program is ready, without holding up the page.
  static async create(image: HTMLImageElement, marks?: Face[]) {
    const glass = new Glass(image, marks);
    await glass.compile();
    return glass;
  }

  private constructor(
    image: HTMLImageElement,
    private marks?: Face[],
  ) {
    const gl = this.canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "high-performance",
      // Without a graphics chip the plain photograph is the better choice.
      failIfMajorPerformanceCaveat: true,
    });
    if (
      !gl ||
      drawsInSoftware(gl) ||
      !(
        gl.getExtension("EXT_color_buffer_float") ||
        gl.getExtension("EXT_color_buffer_half_float")
      )
    )
      throw new Error("This device can't draw the glass");
    this.gl = gl;
    this.canvas.addEventListener("webglcontextlost", () => this.fail(true));
    this.ratio = image.naturalWidth / image.naturalHeight;
    this.photo = { texture: this.texture(gl.LINEAR_MIPMAP_LINEAR) };
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    this.discs = gl.createBuffer();
  }

  get resting() {
    return !this.misty && this.quiet >= ripplesLast + levelling;
  }

  // Matches the canvas to the opening. The photograph has its own box and focal
  // point, both taken from the page, so the two always line up.
  fit(
    [width, height]: number[],
    box: { left: number; top: number; width: number; height: number },
    [focusX, focusY]: number[],
  ) {
    if (this.ended || !width || !height) return;
    this.size = [width, height];
    const wide = Math.max(box.width, box.height * this.ratio);
    this.cover = [wide, wide / this.ratio];
    this.shift = [
      box.left + (box.width - this.cover[0]) * focusX,
      box.top + (box.height - this.cover[1]) * focusY,
    ];
    this.faces = (this.marks ?? [])
      .slice(0, 4)
      .map(([x, y, radius]) => [
        this.shift[0] + x * this.cover[0],
        this.shift[1] + y * this.cover[1],
        radius * this.cover[0],
        0,
      ]);
    // Without marks, the mist opens from where faces usually are.
    this.centres = this.faces.length
      ? this.faces
      : [[width / 2, height * 0.38, Math.min(width, height) * 0.22, 0]];
    this.measureCells();
    this.rescale();
    if (!this.waves) this.rehearse();
    if (this.misty) this.prepareHaze();
    if (!this.resting) this.draw();
  }

  // Covers the photograph with mist and beads, and holds still until clear().
  mist() {
    if (this.ended) return;
    const [width, height] = this.size;
    this.misty = true;
    this.clearing = false;
    this.time = 0;
    this.wiped = this.target(width / 2, height / 2);
    // One disc out of sight, for the same reason as in rehearse().
    this.drawDiscs("wipe", this.wiped, [[-99, -99, 1, 1, 0, 0]]);
    this.prepareHaze();
    this.scatter();
    this.draw();
    this.onShow();
  }

  clear() {
    if (this.misty && !this.ended) {
      this.clearing = true;
      this.run();
    }
  }

  // Draws the present frame again, for a canvas that has been out of sight.
  refresh() {
    if (!this.ended && !this.resting) this.draw();
  }

  run() {
    if (this.ended || this.request || this.resting) return;
    if (this.misty && !this.clearing) return;
    this.last = 0;
    this.request = requestAnimationFrame(this.frame);
  }

  pause() {
    cancelAnimationFrame(this.request);
    this.request = 0;
    this.pointers.clear();
  }

  press(id: number, x: number, y: number) {
    if (!this.touchable) return;
    this.pointers.set(id, [x, y]);
    this.disturb([x, y, 11, -1.5]);
    this.brush(x, y);
  }

  move(id: number, x: number, y: number) {
    if (!this.touchable) return;
    const from = this.pointers.get(id);
    const far = from ? Math.hypot(x - from[0], y - from[1]) : Infinity;
    if (far < 3) return;
    this.pointers.set(id, [x, y]);
    // A jump is a new place, not a stroke.
    if (!from || far > 240) return;
    // Close steps leave one smooth wake instead of a row of rings.
    const steps = Math.min(8, Math.ceil(far / 9));
    const depth = -Math.min(0.5, far * 0.018) / Math.sqrt(steps);
    for (let i = 1; i <= steps; i++) {
      const at = from.map((v, axis) => v + ([x, y][axis] - v) * (i / steps));
      this.disturb([at[0], at[1], 13, depth]);
      this.brush(at[0], at[1]);
    }
  }

  lift(id: number) {
    this.pointers.delete(id);
  }

  dispose() {
    this.ended = true;
    this.pause();
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.canvas.remove();
  }

  // Moves everything on by this many seconds.
  step(seconds: number) {
    this.time += seconds;
    if (this.quiet < ripplesLast + levelling) this.moveWater(seconds);
    if (this.misty) this.moveBeads(seconds);
    if (this.resting) this.rest();
    else this.draw();
  }

  private get touchable() {
    return !this.ended && (!this.misty || this.clearing);
  }

  private frame = (now: number) => {
    const gap = this.last ? now - this.last : 16;
    this.last = now;
    this.request = 0;
    this.judge(gap);
    if (this.ended) return;
    this.step(Math.min(gap, 50) / 1000);
    if (!this.resting) this.request = requestAnimationFrame(this.frame);
  };

  // Keeps the movement smooth: fewer pixels first, the plain photograph last.
  private judge(gap: number) {
    // A long gap is a pause, such as another tab in front, not a slow device.
    if (gap > 250) return;
    this.frames++;
    // The first frames after a start or a change say little.
    const counted = this.frames - 3;
    if (counted <= 0) return;
    this.spent += gap;
    // A slow device shows itself within half a second.
    if (counted < 24 && (counted < 6 || this.spent < 450)) return;
    const average = this.spent / counted;
    this.frames = this.spent = 0;
    if (average < 24 || (this.capped && average < 42)) return;
    if (this.before && average > this.before * 0.9 && average < 40) {
      // Fewer pixels changed nothing, so the browser itself is holding the
      // rate down, as phones do to save power. Go back to a sharp picture.
      this.capped = true;
      this.quality = 1;
      this.rescale();
    } else if (this.quality > 0.5) {
      this.before = average;
      this.quality *= 0.7;
      this.rescale();
    } else if (average > 42) this.fail();
  }

  private rest() {
    this.pause();
    this.onRest();
  }

  private fail(taken = false) {
    if (this.ended) return;
    this.ended = true;
    this.pause();
    this.onRest();
    this.onFail(taken);
  }

  private disturb(hit: number[]) {
    this.hits.push(hit);
    // A frantic hand must not queue up more water than can be moved.
    if (this.hits.length > 48) this.hits.shift();
    if (this.quiet >= ripplesLast + levelling) this.wake();
    this.quiet = 0;
    this.run();
  }

  private wake() {
    for (const wave of this.waves ?? []) this.empty(wave);
    this.owed = 0;
    this.quiet = 0;
    this.draw();
    this.onShow();
  }

  // Many graphics drivers finish a program only when it first draws, which can
  // hold up a frame. Draw each one now, while nothing moves.
  private rehearse() {
    const [width, height] = this.size;
    const cell = width > height ? 3.2 : 2.6;
    const [from, to, slopes] = [1, 2, 3].map(() =>
      this.target(width / cell, height / cell, true),
    );
    this.waves = [from, to];
    this.slopes = slopes;
    this.measureCells();
    const { cell: size } = this;
    this.pass("wave", to, {
      heights: from,
      cell: size,
      hits: new Array(24).fill(1),
      hitCount: 0,
    });
    this.pass("slope", slopes, { heights: from, cell: size });
    this.pass("clear", null, { slopes, flow: 0 });
  }

  private measureCells() {
    if (this.waves)
      this.cell = [
        this.size[0] / this.waves[0].width,
        this.size[1] / this.waves[0].height,
      ];
  }

  // While there is mist, a fingertip wipes it and gathers the beads it meets.
  private brush(x: number, y: number) {
    if (!this.misty) return;
    this.wipes.push([x, y, 34, 1, 0, 0], [x, y, 30, 1, 0, 0]);
    for (const bead of this.beads)
      if (Math.hypot(bead.x - x, bead.y - y) < 24) bead.gone = true;
  }

  private moveWater(seconds: number) {
    if (!this.waves) return;
    this.owed += seconds * stepsPerSecond;
    const steps = Math.min(12, Math.floor(this.owed));
    this.owed %= 1;
    for (let i = 0; i < steps; i++) {
      const hits = this.hits.splice(0, 6);
      const from: Target = this.waves[0],
        to: Target = this.waves[1];
      this.pass("wave", to, {
        heights: from,
        cell: this.cell,
        hits: Array.from(
          { length: 6 },
          (_, index) => hits[index] ?? [0, 0, 1, 0],
        ).flat(),
        hitCount: hits.length,
      });
      this.waves = [to, from];
    }
    this.quiet += seconds;
  }

  // Scattered the same way each time, with only fine beads near the faces.
  private scatter() {
    const [width, height] = this.size,
      wide = width > height;
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const count = Math.min(170, (width * height) / (wide ? 9500 : 3700));
    this.beads = [];
    for (let i = 0; i < count * 3 && this.beads.length < count; i++) {
      const x = random() * width,
        y = random() * height,
        radius = (3 + 15 * random() ** 2.6) * (wide ? 1.15 : 0.82);
      if (radius > 3.4 && this.nearness(x, y) < 2.2) continue;
      const crowded = this.beads.some(
        (other) =>
          Math.hypot(other.x - x, other.y - y) < (other.radius + radius) * 1.1,
      );
      if (!crowded)
        this.beads.push({
          x,
          y,
          radius,
          speed: 0,
          wait: 0.2 + random() * 3.2,
          seed: random(),
          length: 1.05 + 0.25 * random(),
        });
    }
  }

  // Distance to the closest face, counted in the size of that face.
  private nearness(x: number, y: number) {
    return Math.min(
      ...this.centres.map(([cx, cy, r]) => Math.hypot(x - cx, y - cy) / r),
    );
  }

  private moveBeads(seconds: number) {
    if (!this.wiped) return;
    const paths = this.wipes.splice(0);
    for (const bead of this.beads) {
      if (bead.gone) continue;
      bead.wait -= seconds * (this.time > 2.6 ? 2.4 : 1);
      if (bead.wait < 0) {
        const fastest =
          (130 + bead.radius * 34) *
          (0.55 + 0.45 * Math.sin(bead.seed * 50 + this.time * 5));
        bead.speed += (fastest - bead.speed) * Math.min(1, seconds * 5);
        bead.y += bead.speed * seconds;
        bead.x +=
          Math.sin(bead.y * 0.035 + bead.seed * 30) *
          bead.speed *
          seconds *
          0.075;
        const stretched = 1.5 + Math.min(0.7, bead.speed / 600);
        bead.length += (stretched - bead.length) * Math.min(1, seconds * 6);
        paths.push([
          bead.x,
          bead.y - bead.radius * 0.5,
          bead.radius * 0.92,
          1.3,
          0,
          0,
        ]);
        // It dries up before it can run over a face.
        const ahead = this.nearness(bead.x, bead.y + bead.radius * 3);
        bead.radius -= seconds * (ahead < 1.4 ? 26 : 0.9);
        for (const other of this.beads)
          if (
            other !== bead &&
            !other.gone &&
            other.radius <= bead.radius &&
            Math.hypot(other.x - bead.x, (other.y - bead.y) * 0.8) <
              bead.radius + other.radius * 0.7
          ) {
            other.gone = true;
            bead.radius = Math.min(
              20,
              Math.cbrt(bead.radius ** 3 + other.radius ** 3 * 0.6),
            );
          }
      } else if (this.time > 1.2)
        bead.radius -= seconds * (bead.radius < 6 ? 1.1 : 0.25);
      if (this.time > 4.6) bead.radius -= seconds * 7;
      if (bead.radius < 1.8 || bead.y > this.size[1] + 40) bead.gone = true;
    }
    this.drawDiscs("wipe", this.wiped, paths);
    this.beads = this.beads.filter((bead) => !bead.gone);
    if ((this.time > 4 && !this.beads.length) || this.time > 8) this.endMist();
  }

  private endMist() {
    this.misty = this.clearing = false;
    this.beads = [];
    for (const target of [this.beadMap, this.haze, this.wiped])
      this.release(target);
    this.beadMap = this.haze = this.wiped = undefined;
  }

  private draw() {
    let flow = 0;
    if (this.waves && this.slopes && this.quiet < ripplesLast + levelling) {
      const left = 1 - Math.max(0, (this.quiet - ripplesLast) / levelling);
      flow = left * left * (3 - 2 * left);
      // Narrow screens hold the picture closer, so the water is gentler there.
      if (this.size[1] > this.size[0]) flow *= 0.62;
      if (!this.faces.length) flow *= 0.45;
      this.pass("slope", this.slopes, {
        heights: this.waves[0],
        cell: this.cell,
      });
    }
    // Every texture a program names must exist, even one it won't look at.
    const slopes = this.slopes ?? this.photo;
    if (!this.misty) return this.pass("clear", null, { slopes, flow });
    if (!this.haze || !this.wiped) return;
    if (this.beadMap) this.empty(this.beadMap);
    else this.beadMap = this.target(this.canvas.width, this.canvas.height);
    this.drawDiscs(
      "bead",
      this.beadMap,
      this.beads.map((bead) => [
        bead.x,
        bead.y,
        bead.radius,
        bead.length,
        bead.speed > 8 ? 1 : 0.25,
        bead.seed,
      ]),
    );
    const part = Math.min(1, (this.time + 0.5) / 4.4),
      eased = this.clearing ? (part * part * (3 - 2 * part)) ** 1.1 : 0;
    const [first, second = first] = this.centres;
    this.pass("misted", null, {
      slopes,
      flow,
      beads: this.beadMap,
      wiped: this.wiped,
      haze: this.haze,
      centres: [first[0], first[1], second[0], second[1]],
      cleared: -260 + (Math.hypot(...this.size) + 420) * eased,
    });
  }

  private prepareHaze() {
    const [width, height] = this.size;
    this.release(this.haze);
    const across = this.target(width / 4, height / 4);
    this.haze = this.target(width / 4, height / 4);
    const reach = Math.max(width, height * 0.6) / 400;
    this.pass("blur", across, {
      source: this.photo,
      direction: [reach, 0],
      fromPhoto: 1,
    });
    this.pass("blur", this.haze, {
      source: across,
      direction: [0, reach],
      fromPhoto: 0,
    });
    this.release(across);
  }

  private rescale() {
    const [width, height] = this.size;
    const density =
      Math.min(
        devicePixelRatio || 1,
        2,
        largest / Math.max(width, height),
        Math.sqrt(most / (width * height)),
      ) * this.quality;
    this.canvas.width = Math.round(width * density);
    this.canvas.height = Math.round(height * density);
    this.release(this.beadMap);
    this.beadMap = undefined;
  }

  // Compiling takes a while on a phone, so let the browser do it on the side.
  private async compile() {
    const { gl } = this;
    const pause = () => new Promise((done) => setTimeout(done, 20));
    const side = gl.getExtension("KHR_parallel_shader_compile");
    const linking = Object.entries(programs).map(([name, sources]) => {
      const program = gl.createProgram();
      const parts = sources.map((source, index) => {
        const shader = gl.createShader(
          index ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER,
        )!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        return shader;
      });
      ["corner", "place", "looks"].forEach((input, index) =>
        gl.bindAttribLocation(program, index, input),
      );
      gl.linkProgram(program);
      return { name: name as Name, program, parts };
    });
    for (const { name, program, parts } of linking) {
      await pause();
      while (
        side &&
        !gl.isContextLost() &&
        !gl.getProgramParameter(program, side.COMPLETION_STATUS_KHR)
      )
        await pause();
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw new Error(
          `${name}: ${parts.map((part) => gl.getShaderInfoLog(part)).join()}`,
        );
      const uniforms: Program["uniforms"] = new Map();
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const { name, type } = gl.getActiveUniform(program, i)!;
        const at = gl.getUniformLocation(program, name);
        if (at) uniforms.set(name.replace("[0]", ""), { at, type });
      }
      this.programs.set(name, { program, uniforms });
    }
  }

  private texture(shrink: number) {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, shrink);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  private target(across: number, down: number, precise = false): Target {
    const { gl } = this;
    const width = Math.max(2, Math.round(across)),
      height = Math.max(2, Math.round(down));
    const texture = this.texture(gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      precise ? gl.RGBA16F : gl.RGBA8,
      width,
      height,
      0,
      gl.RGBA,
      precise ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
      null,
    );
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    const target = { texture, buffer, width, height };
    this.empty(target);
    return target;
  }

  private empty(target: Target) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  private release(target?: Target) {
    if (!target) return;
    this.gl.deleteTexture(target.texture);
    this.gl.deleteFramebuffer(target.buffer);
  }

  private aim(target: Target | null) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.buffer ?? null);
    gl.viewport(
      0,
      0,
      target?.width ?? this.canvas.width,
      target?.height ?? this.canvas.height,
    );
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  // Draws one program over a whole target, or over the canvas without one.
  private pass(name: Name, target: Target | null, values: Values) {
    const { gl } = this;
    const { program, uniforms } = this.programs.get(name)!;
    const all: Values = {
      size: this.size,
      cover: this.cover,
      shift: this.shift,
      photo: this.photo,
      up: target ? 1 : -1,
      marked: this.faces.length,
      // While nobody has marked the faces, ripples catch the light but hardly
      // bend the picture, so they can't pull a face out of shape.
      pull: this.faces.length ? 1 : 0.2,
      faces: this.faces.flat(),
      ...values,
    };
    gl.useProgram(program);
    let unit = 0;
    for (const [key, { at, type }] of uniforms) {
      const value = all[key];
      if (typeof value === "number") {
        if (type === gl.FLOAT) gl.uniform1f(at, value);
        else gl.uniform1i(at, value);
      } else if (Array.isArray(value)) {
        if (!value.length) continue;
        if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, value);
        else gl.uniform4fv(at, value);
      } else if (value) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value.texture);
        gl.uniform1i(at, unit++);
      }
    }
    // Later uploads and new textures go through the first unit.
    gl.activeTexture(gl.TEXTURE0);
    this.aim(target);
    gl.disableVertexAttribArray(1);
    gl.disableVertexAttribArray(2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private drawDiscs(name: "bead" | "wipe", target: Target, discs: Disc[]) {
    if (!discs.length) return;
    const { gl } = this;
    const { program, uniforms } = this.programs.get(name)!;
    gl.useProgram(program);
    gl.uniform2fv(uniforms.get("size")!.at, this.size);
    this.aim(target);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.discs);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array(discs.flat()),
      gl.STREAM_DRAW,
    );
    for (const [input, parts, offset] of [
      [1, 4, 0],
      [2, 2, 16],
    ]) {
      gl.enableVertexAttribArray(input);
      gl.vertexAttribPointer(input, parts, gl.FLOAT, false, 24, offset);
      gl.vertexAttribDivisor(input, 1);
    }
    gl.enable(gl.BLEND);
    if (name === "wipe") gl.blendFunc(gl.ONE, gl.ONE);
    else
      gl.blendFuncSeparate(
        gl.SRC_ALPHA,
        gl.ONE_MINUS_SRC_ALPHA,
        gl.ONE,
        gl.ONE_MINUS_SRC_ALPHA,
      );
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, discs.length);
    gl.disable(gl.BLEND);
  }
}
