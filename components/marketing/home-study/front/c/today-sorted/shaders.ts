import { BEAT, CATCH, FADE, GOES, LAST, MASS, RUN } from './sand'
import { COARSE, STEP } from './ways'

const f = (number: number) => number.toFixed(5)

/**
 * Where a grain is, worked out from its own numbers and the time alone. The ways are those of the still picture (still.ts);
 * what the past does there at one moment, it does here at every moment, and its folds turn over slowly. Some measures differ
 * a little, tuned by eye: grains that go on moving show a straight rim and a crowded place sooner than ones that lie still.
 */
export const VERTEX = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

layout(location = 0) in vec4 fixedly; // its group, when its way begins, how long it lasts, how lit it is
layout(location = 1) in vec2 ends;    // how early it comes in and goes out, as parts of its group
layout(location = 2) in uint seed;
layout(location = 3) in vec4 run;     // how far on its way it would be at a time, how far behind that it is, and how fast it catches up
layout(location = 4) in vec3 turn;    // from what to what it comes up or goes out, and when

uniform sampler2D about, places, folds, form, lattice;
uniform float time, dots, edge, unit, grain, high, gate;
uniform int strands;
uniform vec2 paper;
uniform float light[${MASS + 1}];
uniform vec3 won, lost;

flat out vec4 colour;
flat out vec3 spot;

float soft(float at) { at = clamp(at, 0.0, 1.0); return at * at * (3.0 - 2.0 * at); }
float lag(float far, float top, float since) {
  if (far == 0.0) return 0.0;
  float past = since * since / (since + 0.12), knee = min(far, top / ${f(CATCH)}), calm = past - (far - knee) / top;
  return calm < 0.0 ? far - top * past : knee * exp(-${f(CATCH)} * calm);
}

float lat(ivec2 at) { return texelFetch(lattice, at & 255, 0).r; }
float noise(float x, float y) {
  vec2 low = floor(vec2(x, y)), part = vec2(x, y) - low;
  part = part * part * (3.0 - 2.0 * part);
  ivec2 at = ivec2(low);
  return mix(mix(lat(at.yx), lat(at.yx + ivec2(1, 0)), part.y), mix(lat(at.yx + ivec2(0, 1)), lat(at.yx + ivec2(1, 1)), part.y), part.x);
}

/** Four numbers from 0 to 1 at a time, others for every time the grain goes its way. */
vec4 roll(uint cycle, uint turn) {
  uvec4 v = uvec4(seed + cycle * 0x9e3779b1u, turn, 77u, 5u) * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return vec4(v >> 8u) / 16777216.0;
}
vec2 bells(vec2 flats) { return clamp(sqrt(-2.0 * log(1.0 - flats.x)) * vec2(cos(6.2831853 * flats.y), sin(6.2831853 * flats.y)), -2.1, 2.1); }
float under(float top, float give, float y) { return y > top + 9.0 * give ? y : top + give * log(1.0 + exp((y - top) / give)); }

/** How much of a stream is still there at a place. */
float remains(float s, vec3 way) {
  float come = clamp((way.y - s) / (way.y + way.x), 0.0, 1.0);
  return pow(1.0 - come, 1.7) * (1.0 + 2.0 * way.z * come) * mix(1.0, ${f(LAST / RUN)}, soft(-s / (0.6 * edge)));
}
/** From 0, where it runs with its skein, to 1, where it is a stream. */
float pull(float s, vec4 birth) { return 1.0 - pow(soft((s - birth.y) / (birth.z - birth.y)), 1.15); }

/** In a skein of the past. */
vec4 fold(int skein, float s, float p, float spin) {
  float at = clamp(s / ${f(STEP)}, 0.0, float(textureSize(folds, 0).x) - 1.001);
  int low = int(at);
  float part = at - float(low);
  vec4 line = mix(texelFetch(folds, ivec2(low, 2 * skein), 0), texelFetch(folds, ivec2(low + 1, 2 * skein), 0), part);
  vec4 more = mix(texelFetch(folds, ivec2(low, 2 * skein + 1), 0), texelFetch(folds, ivec2(low + 1, 2 * skein + 1), 0), part);
  float angle = more.x + spin * time;
  float side = clamp((p + 1.0) / 2.0, 0.0, 1.0);
  float over = (2.4 * side * side - 0.8) * cos(angle) + (p * p - 0.35) * sin(angle) * more.y;
  float own = float(skein) * 7.3;
  vec2 sway = 13.0 * vec2(noise(s / 190.0 + own, time / 25.0), noise(s / 190.0 + own + 90.0, time / 25.0));
  vec2 here = line.xy + sway + over * line.zw;
  return vec4(here.x, under(high + 14.0, 9.0, here.y), more.zw);
}

void main() {
  gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
  gl_PointSize = 1.0;
  colour = vec4(0.0);
  spot = vec3(0.0);

  float since = time - run.y;
  float gone = run.x + since - lag(run.z, run.w, max(0.0, since));
  float level = mix(turn.x, turn.y, soft((time - turn.z) / ${f(FADE)}));
  if (gone < 0.0 || level <= 0.0) return;
  float cycle = floor(gone / fixedly.z);
  float u = fixedly.y + gone - cycle * fixedly.z;

  int group = int(fixedly.x);
  vec4 a = texelFetch(about, ivec2(0, group), 0), b = texelFetch(about, ivec2(1, group), 0), c = texelFetch(about, ivec2(2, group), 0), d = texelFetch(about, ivec2(3, group), 0);
  int skein = int(a.y), strand = int(a.z), birth = int(a.w), of = int(b.x);
  float beat = min(u / ${f(BEAT)}, float(textureSize(places, 0).x) - 1.001);
  int low = int(beat);
  float s = mix(texelFetch(places, ivec2(low, int(a.x)), 0).r, texelFetch(places, ivec2(low + 1, int(a.x)), 0).r, beat - float(low));

  // It comes up where its group gathers: some of it in the skein already, and most on the way out of it.
  if (d.y > d.x) {
    float full = strand < 0 ? (u - d.x) / (d.y - d.x) : 0.1 * soft((u - d.x) / (c.w - d.x)) + 0.9 * pow(pull(s, c), 1.6);
    level *= clamp((1.3 * full - ends.x) / 0.3, 0.0, 1.0);
  }
  // As long as no stream has set out, nothing leaves the past.
  if (strand >= 0 && run.w == 0.0) level *= 1.0 - gate * soft((u - c.w) / 0.8 + 1.0);
  if (level <= 0.0) return;

  uint times = uint(cycle);
  vec4 one = roll(times, 0u), two = roll(times, 1u), three = roll(times, 2u), four = roll(times, 3u);
  vec2 off = bells(one.xy), more = bells(one.zw);
  vec2 at;
  float size, ink;

  if (strand < 0) {
    vec4 there = fold(skein, s, clamp((two.x * 2.0 - 1.0) * 0.94 + 0.06 * more.x, -1.15, 1.15), d.z);
    at = there.xy + there.z * off;
    ink = mix(0.55, 1.0, fixedly.w) * there.w * mix(1.2, 0.6, two.x);
    size = grain * ${f(COARSE)};
  } else {
    vec4 way = texelFetch(form, ivec2(2 * of, strands + 1), 0), kind = texelFetch(form, ivec2(2 * of + 1, strands + 1), 0);
    float deep = way.x, start = way.y, rich = way.z, home = way.w, air = kind.y;
    float slim = texelFetch(form, ivec2(birth, strands), 0).x;
    float chance = two.y, come = clamp((start - s) / (start + deep), 0.0, 1.0);
    bool thread = two.x < 0.35, stray = chance < 0.03;

    float held = pull(s - (1.0 - gate) * (chance < 0.12 ? 22.0 : 5.0) * more.x * slim, c);
    if (b.z > 0.5) level *= clamp((1.2 * (1.0 - held * held * held) - ends.y) / 0.2, 0.0, 1.0);
    {
      // The dust thins out grain by grain, and each goes softly.
      float near = ${f(GOES / 2)} * edge, before = remains(s + near, way.xyz), after = remains(s - near, way.xyz);
      level *= clamp((before - ends.y) / max(before - after, 0.03), 0.0, 1.0);
    }
    if (level <= 0.0) return;
    // What the company does not ask for gives way to the pull later.
    float stays = b.z > 0.5 ? 0.9 : (0.3 + 0.5 * two.z * two.z) * mix(kind.x, 1.0 - kind.x, b.y);
    float k = skein < 0 ? 1.0 : held * (1.0 - stays * (1.0 - held));

    // Some of it runs in fine threads, one grain behind the other: in twelve, which draw together to four as the stream gets thin.
    vec2 lines = 2.0 * fract(0.618034 * floor(vec2(4.0, 12.0) * pow(two.w, 1.4)) + 0.37 * a.z) - 1.0;
    float across = thread ? mix(lines.x, lines.y, soft((rich - 0.3) / 0.6)) : clamp((two.w * 2.0 - 1.0) * 0.92 + 0.07 * more.y, -1.15, 1.15);
    at = vec2(s, home);
    if (k > 0.0) {
      // A thread thins out straight on; only the sand of a stream has the room to turn.
      float x = clamp((min(s, 0.0) * mix(0.15, 1.0, rich) + max(s, 0.0) + edge) / ${f(STEP)}, 0.0, float(textureSize(form, 0).x) - 1.001);
      int left = int(x);
      vec3 line = mix(texelFetch(form, ivec2(left, strand), 0), texelFetch(form, ivec2(left + 1, strand), 0), x - float(left)).xyz;
      at.y = line.x + line.y * across + line.z * (across * across - 0.35);
      float far = edge / 3.5;
      // In the row the whole of it sways a little and draws away from the lines, so that it has no straight rim.
      if (s < 0.0) at.y = mix(at.y, home + 0.35 * unit * rich * noise(s / (1.2 * far) + air, 90.0), 0.2 * soft(-s / (0.4 * deep)));
      // Once it has let go, the air takes it: a little to a height of its own, and with all that is near it up and down. Thick and thin places are of the sand and go on with it.
      float free = mix(0.05, -0.4 * b.w, three.x) * deep - s;
      if (free > 0.0) {
        float go = soft(free / (0.65 * deep));
        vec2 drift = 2.1 * vec2(three.y + three.z - 1.0, three.w + four.x - 1.0);
        float came = (run.y - run.x + cycle * fixedly.z) / 2.5 + air;
        drift.y = 0.85 * drift.y + 0.6 * noise(came, drift.y / 0.8 + 5.0) + 0.35 * noise(came / 0.5 + 40.0, drift.y / 0.4);
        at.y = mix(at.y, home + 0.23 * unit * drift.y, 0.85 * rich * go);
        vec2 there = vec2(s / far + air, (at.y - home) / unit);
        at.y += 0.24 * unit * mix(0.1, 1.0, rich) * go * (1.0 - clamp(2.5 * there.y * there.y, 0.0, 1.0)) * (noise(there.x / 1.6, there.y / 0.6 + time / 50.0) + 0.6 * noise(there.x / 0.6 + 40.0, there.y / 0.3 + time / 50.0));
        at.x += 0.05 * drift.x * unit * go * (1.0 + s / deep);
      }
    }
    float body = 0.0, shine = 1.0;
    if (skein >= 0 && k < 1.0) {
      vec4 there = fold(skein, s + c.x, across * slim, d.z);
      at = mix(there.xy, at, k);
      body = there.z * slim;
      shine = there.w * mix(1.2, 0.6, clamp((across + 1.0) / 2.0, 0.0, 1.0));
    }
    float tight = stray ? 4.0 : mix(1.0, 3.0, come) * (thread ? 0.4 : chance < 0.25 ? mix(1.0, 2.0, rich) : mix(0.5, 0.7, rich));
    at += mix(body, tight, k) * off;
    // In the window it floats in its own row and touches no line.
    float over = abs(at.y - home) / unit - 0.25, room = 0.17 + 0.08 * (three.y + three.z - 1.0);
    if (s < 0.2 * unit && over > 0.0) at.y -= sign(at.y - home) * unit * soft(0.5 - s / (0.4 * unit)) * (over - room * (1.0 - exp(-over / room)));

    float lit = (thread ? mix(0.75, 1.05, fixedly.w) : mix(0.45, 0.9, fixedly.w)) * mix(1.25, 1.0, rich) * (stray ? 0.6 : 1.0) * (b.y > 0.5 ? 1.0 : mix(1.0, 0.85, k));
    ink = lit * mix(shine, mix(1.0, 1.25, come), k);
    size = grain * mix(${f(COARSE)}, mix(0.85, 1.0, rich), k) * mix(1.0, 0.38, clamp(1.15 * come + 0.17 * (four.y + four.z - 1.0), 0.0, 1.0));
  }

  // It gets finer as it goes, and paler. None is as fine as one dot: spread over four of them it would hardly be seen.
  size = max(dots < 1.5 ? 1.05 : 1.22, size * dots + 0.06) * mix(0.6, 1.0, level);
  vec2 middle = vec2(edge + at.x, at.y) * dots;
  colour = vec4(b.y > 0.5 ? won : lost, 1.0) * clamp(ink, 0.0, 1.0) * level * light[of];
  spot = vec3(middle, size);
  gl_PointSize = ceil(size) + 2.0;
  gl_Position = vec4(middle.x / paper.x * 2.0 - 1.0, 1.0 - middle.y / paper.y * 2.0, 0.0, 1.0);
}
`

/** A square with exact edges: a dot of the screen that it covers in part is painted in part, so that a slow grain does not tremble. */
export const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
flat in vec4 colour;
flat in vec3 spot;
uniform vec2 paper;
uniform float rim;
out vec4 paint;
void main() {
  vec2 away = abs(vec2(gl_FragCoord.x, paper.y - gl_FragCoord.y) - spot.xy);
  vec2 cover = clamp(0.5 * spot.z + 0.5 - away, 0.0, 1.0);
  // A dot that is half covered looks more than half as bright on a dark ground, and on a light one less than half as dark.
  cover = pow(cover, vec2(rim));
  paint = colour * cover.x * cover.y;
}
`
