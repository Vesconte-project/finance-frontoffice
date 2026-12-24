import { moon, sun, type Place } from './sky'

/**
 * The measured heights under a given light, drawn by the reader's own graphics card. Nothing here knows Apple: a place
 * is its files, its size and its coordinates. Two steps: how far each point lies in shadow, then the tone.
 */
export type Theme = 'light' | 'dark'

/** The files of one cut. `north` and `reach`: the plan units they go down to, seen and only throwing shadows. `metres`: one unit. */
export type Cut = { name: string; left: number; width: number; north: number; reach: number; metres: number; radius: number; inner: number }

export type Light = { azimuth: number; altitude: number; direct: number; ambient: number; night: number }

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** The light of a moment, without a break from one to the next, so that a day can also be run through. */
export function lightAt(time: number, place: Place, theme: Theme): Light {
  const day = sun(time, place)
  const up = smooth(-1, 2, day.altitude)
  // The lower the sun, the more of the light comes from the whole sky.
  const sky = (0.2 + 0.26 * (1 - smooth(2, 30, day.altitude))) * (theme === 'dark' ? 1.25 : 1)
  const still = theme === 'dark' ? 0.62 : 0.66
  if (up > 0) return { azimuth: day.azimuth, altitude: Math.max(1.5, day.altitude), direct: up, ambient: still + (sky - still) * up, night: 1 - up }
  const { azimuth, altitude, lit } = moon(time, place)
  const by = lit < 0.25 ? 0 : smooth(3, 5, altitude) * smooth(-4, -6, day.altitude)
  return { azimuth, altitude: Math.max(1.5, altitude), direct: by * (0.42 + 0.3 * lit), ambient: still + ((theme === 'dark' ? 0.42 : 0.36) - still) * by, night: 1 }
}

/** Ink on paper; near-black, ivory and gold; and the same without its gold, for the night. Seventeen even steps. */
const steps = (ink: string) => new Float32Array(ink.split(' ').flatMap((hex) => [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)))
const INKS = {
  light: steps('0A1730 0F1E3B 132546 182C51 1D335D 2A406B 3E527C 51658D 64789E 788BAE 8D9DBB A2AFC8 B8C2D4 CCD3E0 D9DFE8 E7EBF0 F6F7F9'),
  dark: steps('070B12 0C1119 0F151F 1A1C21 282420 362E20 4C3E26 634E2B 7B5F31 907039 A68242 BD944B CEAA68 DDC08B EAD7AD F1E5CA F8F3E8'),
  night: steps('070B12 0C1119 0F151F 161C26 1F242E 292E37 393E47 4A4E57 5C6068 717478 87898A 9E9E9B B3B2AC C7C4BC DBD7CD E8E4DB F6F2E9'),
}

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0., 1.); }`

/** The highest thing towards the light, less what the light has come down by then. Each turn looks twice as far. */
const SHADOW = `#version 300 es
precision highp float;
uniform sampler2D from; uniform vec2 size, toward; uniform float drop, first; out float highest;
void main() {
  vec2 at = gl_FragCoord.xy / size;
  float there = texture(from, at + toward / size).r * mix(1., 42., first) - drop;
  highest = first > .5 ? there : max(texture(from, at).r, there);
}`

const TONE = `#version 300 es
precision highp float;
uniform sampler2D slope, matter, height, sky, shadow;
uniform vec2 size; uniform vec4 box; uniform vec4 plan; uniform vec2 rings;
uniform vec3 toward; uniform float direct, ambient, night, dark; uniform vec3 inks[17], nights[17];
out vec4 colour;
vec3 ink(vec3 of[17], float v) { float x = clamp(v, 0., 1.) * 16.; int i = min(int(x), 15); return mix(of[i], of[i + 1], x - float(i)); }
void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
  vec2 unit = box.xy + at * box.zw;
  vec2 uv = vec2((unit.x - plan.x) / plan.y, unit.y / plan.z);
  float half_ = clamp(uv.y * .5, .001, .499);
  vec2 n = vec2(texture(slope, vec2(uv.x, half_)).r, texture(slope, vec2(uv.x, half_ + .5)).r) * 2. - 1.;
  float lit = max(0., toward.z * sqrt(max(0., 1. - dot(n, n))) - dot(n, toward.xy)) / pow(max(toward.z, .0175), .72);
  vec2 deep = vec2(uv.x, unit.y / plan.w);
  float seen = 1. - smoothstep(.1, .6, texture(shadow, deep).r - texture(height, deep).r * 42.);
  float a = texture(matter, uv).r, open = texture(sky, uv).r;
  float far = length(unit - vec2(0., plan.z)), px = size.x / box.z;
  float inside = clamp((rings.x - far) * px + .5, 0., 1.), garden = clamp((rings.y - far) * px + .5, 0., 1.), roof = inside - garden;
  float v;
  if (dark > .5) {
    float e = direct * lit * seen + ambient * open * .8;
    float g = 1. - exp(-1.25 * a * pow(e, 1.1));
    v = roof * min(1., a * (ambient * .8 + direct * min(lit, 1.6) * (.2 + .8 * seen))) + garden * clamp(g, .02, .86) + (1. - inside) * clamp(.02 + .48 * g, .02, .40);
    colour = vec4(mix(ink(inks, v), ink(nights, v), night), 1.);
  } else {
    float e = direct * lit * seen + ambient * open;
    float g = tanh(1.3 * a * e) / tanh(1.3);
    v = roof * min(1., a * (.16 + ambient * .6 + direct * min(lit, 1.4) * (.2 + .8 * seen) * .75)) + garden * min(1., .06 + .94 * g) + (1. - inside) * min(.96, .44 + .53 * g);
    colour = vec4(ink(inks, mix(v, .05 + .8 * v, night)), 1.);
  }
}`

async function picture(url: string) {
  const answer = await fetch(url)
  if (!answer.ok) throw new Error(`${answer.status} ${url}`)
  return createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
}

/** Everything one place needs on the card, or nothing when the browser cannot: then the picture under it stands. */
export async function openRelief(canvas: HTMLCanvasElement, cut: Cut, place: Place, files: string) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' })
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null

  const program = (fragment: string) => {
    const made = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(made, shader)
    }
    gl.linkProgram(made)
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? 'relief')
    const places = new Map<string, WebGLUniformLocation | null>()
    return { made, at: (name: string) => { if (!places.has(name)) places.set(name, gl.getUniformLocation(made, name)); return places.get(name)! } }
  }
  const texture = () => {
    const made = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, made)
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value)
    return made
  }
  const load = async (name: string) => {
    const image = await picture(`${files}${cut.name}-${name}.avif`)
    const made = texture()
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image)
    const size = [image.width, image.height] as const
    image.close()
    return { made, size }
  }

  const matters: Partial<Record<Theme, Promise<{ made: WebGLTexture }>>> = {}
  const matter = (theme: Theme) => (matters[theme] ??= load(`matter-${theme}`))
  const [slope, height, sky] = await Promise.all(['slope', 'height', 'sky'].map(load))
  const [w, h] = height.size
  const metres = (cut.metres * cut.width) / w
  const throwing = program(SHADOW)
  const toning = program(TONE)
  const frame = gl.createFramebuffer()
  const pair = [0, 1].map(() => { const made = texture(); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, w, h); return made })
  gl.bindVertexArray(gl.createVertexArray())

  const bind = (unit: number, made: WebGLTexture, to: { at: (name: string) => WebGLUniformLocation }, name: string) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, made)
    gl.uniform1i(to.at(name), unit)
  }

  return {
    ready: (theme: Theme) => matter(theme).then(() => undefined),
    /** `box`: what of the plan the canvas shows: left, top, width, height. */
    async draw(light: Light, theme: Theme, box: readonly [number, number, number, number]) {
      const own = await matter(theme)
      if (gl.isContextLost()) return
      const turn = light.azimuth * RAD
      const rise = light.altitude * RAD
      const toward = [Math.sin(turn), -Math.cos(turn)]
      const drop = Math.tan(rise) * metres
      // The tallest thing here is 42 m over the lowest ground.
      const looks = Math.ceil(Math.log2(Math.min(cut.metres * cut.reach, 42 / Math.tan(rise)) / metres))

      gl.useProgram(throwing.made)
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
      gl.viewport(0, 0, w, h)
      gl.uniform2f(throwing.at('size'), w, h)
      let last = 0
      for (let look = -1; look < (light.direct > 0 ? looks : 0); look++) {
        const far = look < 0 ? 1 : 2 ** look
        last = 1 - last
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pair[last], 0)
        bind(0, look < 0 ? height.made : pair[1 - last], throwing, 'from')
        gl.uniform2f(throwing.at('toward'), toward[0] * far, toward[1] * far)
        gl.uniform1f(throwing.at('drop'), drop * far)
        gl.uniform1f(throwing.at('first'), look < 0 ? 1 : 0)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(toning.made)
      bind(0, slope.made, toning, 'slope')
      bind(1, own.made, toning, 'matter')
      bind(2, height.made, toning, 'height')
      bind(3, sky.made, toning, 'sky')
      bind(4, pair[last], toning, 'shadow')
      gl.uniform2f(toning.at('size'), canvas.width, canvas.height)
      gl.uniform4f(toning.at('box'), ...box)
      gl.uniform4f(toning.at('plan'), cut.left, cut.width, cut.north, cut.reach)
      gl.uniform2f(toning.at('rings'), cut.radius, cut.inner)
      gl.uniform3f(toning.at('toward'), toward[0] * Math.cos(rise), toward[1] * Math.cos(rise), Math.sin(rise))
      gl.uniform1f(toning.at('direct'), light.direct)
      gl.uniform1f(toning.at('ambient'), light.ambient)
      gl.uniform1f(toning.at('night'), light.night)
      gl.uniform1f(toning.at('dark'), theme === 'dark' ? 1 : 0)
      gl.uniform3fv(toning.at('inks'), INKS[theme])
      gl.uniform3fv(toning.at('nights'), INKS.night)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    /** Another cut is wanted on the same canvas: its context stays, everything on the card goes. */
    async clear() {
      const tones = await Promise.all(Object.values(matters))
      for (const made of [slope.made, height.made, sky.made, ...pair, ...tones.map((tone) => tone.made)]) gl.deleteTexture(made)
      for (const { made } of [throwing, toning]) gl.deleteProgram(made)
      gl.deleteFramebuffer(frame)
    },
    close: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  }
}

const RAD = Math.PI / 180
export type Relief = NonNullable<Awaited<ReturnType<typeof openRelief>>>
