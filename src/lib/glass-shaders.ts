// The drawing programs behind glass.ts. Positions are in page pixels, measured
// from the top left of the opening, with y pointing down.

const common = `#version 300 es
precision highp float;
precision highp int;
in vec2 p;
out vec4 color;
uniform vec2 size, cover, shift;
uniform sampler2D photo;
uniform vec4 faces[4];
uniform int marked;

vec2 onPhoto(vec2 q) { return clamp((q - shift) / cover, 0.001, 0.999); }
vec3 picture(vec2 q) { return texture(photo, onPhoto(q)).rgb; }

// 1 on a marked face, fading to 0 a little way outside it.
float onFace(vec2 q) {
  float most = 0.0;
  for (int i = 0; i < marked; i++)
    most = max(most, 1.0 - smoothstep(0.95, 1.8, distance(q, faces[i].xy) / faces[i].z));
  return most;
}

float hash(vec2 q) {
  q = fract(q * vec2(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}
float noise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}
float cloud(vec2 q) {
  return noise(q) * 0.5 + noise(q * 2.03 + 7.1) * 0.27
    + noise(q * 4.1 + 3.7) * 0.15 + noise(q * 8.3 + 1.9) * 0.08;
}
`;

// Covers the whole target. The screen is drawn upside down compared with a texture.
export const full = `#version 300 es
in vec2 corner;
out vec2 p;
uniform vec2 size;
uniform float up;
void main() {
  p = (corner * 0.5 + 0.5) * size;
  gl_Position = vec4(corner.x, corner.y * up, 0, 1);
}`;

// Water as a grid of heights that obeys the wave equation. x is the height and
// y its speed. The edges soak up part of each wave, as a shore does.
export const wave =
  common +
  `
uniform sampler2D heights;
uniform vec2 cell;
uniform vec4 hits[6];
uniform int hitCount;
void main() {
  vec2 u = p / size, e = cell / size, now = texture(heights, u).xy;
  float around =
    (texture(heights, u + vec2(e.x, 0)).x + texture(heights, u - vec2(e.x, 0)).x
      + texture(heights, u + vec2(0, e.y)).x + texture(heights, u - vec2(0, e.y)).x) * 0.2
    + (texture(heights, u + e).x + texture(heights, u - e).x
      + texture(heights, u + vec2(e.x, -e.y)).x + texture(heights, u + vec2(-e.x, e.y)).x) * 0.05;
  now.y = (now.y + (around - now.x) * 1.05) * 0.9945;
  now.x = (now.x + now.y) * 0.9992;
  for (int i = 0; i < hitCount; i++) {
    vec2 d = p - hits[i].xy;
    now.x += hits[i].w * exp(-dot(d, d) / (hits[i].z * hits[i].z));
  }
  vec2 border = min(p, size - p) / (cell * 14.0);
  color = vec4(now * mix(0.9, 1.0, smoothstep(0.0, 1.0, min(border.x, border.y))), 0, 1);
}`;

// The slope of the water in x and y, and how tightly it curves.
export const slope =
  common +
  `
uniform sampler2D heights;
uniform vec2 cell;
void main() {
  vec2 u = p / size, e = cell / size;
  float here = texture(heights, u).x,
    left = texture(heights, u - vec2(e.x, 0)).x, right = texture(heights, u + vec2(e.x, 0)).x,
    above = texture(heights, u - vec2(0, e.y)).x, below = texture(heights, u + vec2(0, e.y)).x;
  color = vec4(
    (right - left) / (2.0 * cell.x), (below - above) / (2.0 * cell.y),
    (left + right + above + below - 4.0 * here) / (cell.x * cell.x), here);
}`;

// A wide blur in one direction, for the view through mist.
export const blur =
  common +
  `
uniform sampler2D source;
uniform vec2 direction;
uniform bool fromPhoto;
void main() {
  vec3 sum = vec3(0);
  float total = 0.0;
  for (int i = -12; i <= 12; i++) {
    float weight = exp(-float(i * i) / 50.0);
    vec2 q = p + direction * float(i);
    sum += (fromPhoto ? textureLod(photo, onPhoto(q), 2.5).rgb : texture(source, q / size).rgb) * weight;
    total += weight;
  }
  color = vec4(sum / total, 1);
}`;

// Beads of water, and the paths they and a fingertip wipe, drawn as small discs.
export const disc = `#version 300 es
in vec2 corner;
in vec4 place;
in vec2 looks;
out vec2 q;
out vec2 look;
uniform vec2 size;
void main() {
  q = corner * 1.15;
  look = looks;
  vec2 at = place.xy + q * vec2(place.z, place.z * place.w);
  gl_Position = vec4(at / size * 2.0 - 1.0, 0, 1);
}`;
export const bead = `#version 300 es
precision highp float;
in vec2 q;
in vec2 look;
out vec4 color;
void main() {
  // A running bead is narrow at the top, and no two are quite round.
  vec2 u = q;
  u.x *= 1.0 + 0.42 * look.x * smoothstep(0.2, -1.0, u.y);
  u += 0.07 * vec2(sin(u.y * 3.0 + look.y * 40.0), sin(u.x * 3.4 + look.y * 70.0));
  float r = length(u);
  if (r > 1.0) discard;
  color = vec4(u * 0.5 + 0.5, sqrt(1.0 - r * r), smoothstep(1.0, 0.86, r));
}`;
export const wipe = `#version 300 es
precision highp float;
in vec2 q;
in vec2 look;
out vec4 color;
void main() {
  float r = length(q);
  if (r > 1.0) discard;
  color = vec4(smoothstep(1.0, 0.1, r) * 0.3);
}`;

const water = `
uniform sampler2D slopes;
uniform float flow, pull;

// Smooth interpolation, so the grid never shows in the reflections.
vec4 surface(vec2 q) {
  vec2 n = vec2(textureSize(slopes, 0)), x = q / size * n - 0.5, f = fract(x);
  x -= f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0, w3 = f3 / 6.0;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (x - 0.5 + w1 / g0) / n, b = (x + 1.5 + w3 / g1) / n;
  return (texture(slopes, a) * g0.x + texture(slopes, vec2(b.x, a.y)) * g1.x) * g0.y
    + (texture(slopes, vec2(a.x, b.y)) * g0.x + texture(slopes, b) * g1.x) * g1.y;
}

// Ripples almost vanish over a face, so it is never pulled out of shape.
vec4 ripple(vec2 q) {
  return flow > 0.0 ? surface(q) * mix(1.0, 0.07, onFace(q)) * flow * 13.0 : vec4(0);
}
vec2 bend(vec4 s) {
  vec2 by = -s.xy * 34.0 * pull;
  return by * min(1.0, 16.0 / max(length(by), 0.001));
}
vec3 through(vec2 q, vec2 by) {
  if (dot(by, by) < 0.0004) return picture(q);
  return vec3(picture(q + by * 0.965).r, picture(q + by).g, picture(q + by * 1.035).b);
}
vec3 lit(vec3 c, vec4 s) {
  if (flow <= 0.0) return c;
  c *= 1.0 + clamp(-s.z * 13.0, -0.3, 0.62) * mix(1.0, 0.45, smoothstep(0.15, 0.7, max(c.r, c.g)));
  c *= 1.0 - clamp(dot(s.xy, vec2(0.45, -0.72)) * 0.9, 0.0, 0.34);
  vec3 normal = normalize(vec3(-s.xy * 2.6, 1.0));
  vec3 half_ = normalize(normalize(vec3(0.42, -0.62, 0.66)) + vec3(0, 0, 1));
  float glint = pow(max(dot(normal, half_), 0.0), 90.0) * 0.95;
  float sky = clamp(dot(s.xy, vec2(-0.45, 0.72)) * 1.5, 0.0, 0.42) * 0.42;
  return c + vec3(1.0, 0.955, 0.85) * (glint + sky) * min(1.0, dot(s.xy, s.xy) * 4000.0);
}
`;

// The photograph under clear water.
export const clear =
  common +
  water +
  `
void main() {
  vec4 s = ripple(p);
  color = vec4(lit(through(p, bend(s)), s), 1);
}`;

// The same water with mist and beads over it. Once they are gone it draws what
// the program above draws, so moving from one to the other cannot be seen.
export const misted =
  common +
  water +
  `
uniform sampler2D beads, wiped, haze;
uniform vec4 centres;
uniform float cleared;

// Tiny beads that cover the mist. xy is the place inside a bead, z its strength.
vec3 dew(vec2 q, float cell, float seed) {
  float turn = seed * 0.7 + 0.4;
  mat2 turned = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
  q = turned * q;
  vec2 i = floor(q / cell), f = fract(q / cell) - 0.5;
  float h = hash(i + seed), r = 0.1 + 0.3 * fract(h * 7.3) * fract(h * 7.3);
  vec2 centre = (vec2(hash(i + seed + 3.1), hash(i + seed + 8.7)) - 0.5) * (1.0 - 2.0 * r);
  vec2 d = (f - centre) / r;
  float l = length(d);
  return l < 1.0 ? vec3(d * turned, smoothstep(1.0, 0.75, l) * step(0.5, h)) : vec3(0);
}

void main() {
  vec4 s = ripple(p);
  vec2 by = bend(s), u = (p + by) / size;

  // The mist opens outwards from the faces, along a soft uneven edge.
  float away = min(distance(p, centres.xy), distance(p, centres.zw));
  float edge = away - cleared;
  // Only the edge itself needs the costly part.
  if (edge > -280.0 && edge < 280.0)
    edge += (cloud(p * 0.009) - 0.5) * 260.0 + (cloud(p * 0.05) - 0.5) * 40.0;
  float mist = smoothstep(-120.0, 60.0, edge)
    * (1.0 - smoothstep(0.08, 0.6, texture(wiped, u).r));

  vec3 c = through(p, by), fog = texture(haze, u).rgb;
  fog = mix(fog * 0.86, vec3(dot(fog, vec3(0.33))) * vec3(1.02, 1.0, 0.94), 0.16)
    + vec3(0.115, 0.11, 0.095);
  c = mix(c, fog, mist * 0.97);

  if (mist > 0.35) {
    vec3 d = dew(p, 7.0, 1.0), larger = dew(p + 3.0, 13.0, 5.0);
    if (larger.z > 0.0) d = larger;
    d.z *= 1.0 - smoothstep(0.55, 0.95, onFace(p));
    vec3 inside = textureLod(photo, onPhoto(p - d.xy * 26.0), 2.0).rgb * (0.94 + 0.2 * d.y)
      + pow(max(0.0, 1.0 - length(d.xy - vec2(-0.35, -0.42)) * 1.7), 2.0) * 0.5;
    c = mix(c, inside, d.z * smoothstep(0.35, 0.9, mist) * 0.72);
  }
  // Ripples stay faint under mist, and strengthen where it has gone.
  c = lit(c, s * (1.0 - 0.65 * mist));

  // Each bead is a small lens that shows the picture upside down.
  vec4 b = texture(beads, p / size), below = texture(beads, (p - vec2(0, 5)) / size);
  c *= 1.0 - 0.26 * below.a * (1.0 - b.a);
  if (b.a > 0.01) {
    vec2 n = b.xy * 2.0 - 1.0;
    float r = length(n);
    vec3 g = picture(p - n * (46.0 + 64.0 * r * r));
    g *= 1.06 - 0.5 * smoothstep(0.45, 1.0, r) * smoothstep(0.55, -0.8, n.y)
      - 0.16 * smoothstep(0.8, 1.0, r);
    g += vec3(1.0, 0.97, 0.88) * (0.24 * smoothstep(0.4, 0.95, r) * smoothstep(0.1, 1.0, n.y)
      + 0.95 * smoothstep(0.24, 0.06, length(n - vec2(-0.36, -0.44))));
    c = mix(c, g, b.a);
  }
  color = vec4(c, 1);
}`;
