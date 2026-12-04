import type { Day } from "@/types/wrapped";

export function terrainGeometry(days: Day[], year: number) {
  const start = new Date(Date.UTC(year, 0, 1));
  const offset = start.getUTCDay();
  const max = Math.max(1, ...days.map(({ count }) => count));
  const vertices: number[] = [];
  const low = [0.07, 0.32, 0.18];
  const high = [0.61, 1, 0.65];

  for (const day of days) {
    const index = (Date.parse(day.date) - start.getTime()) / 86_400_000 + offset;
    const x = (Math.floor(index / 7) - 26) * 0.108;
    const z = ((index % 7) - 3) * 0.38;
    const intensity = Math.sqrt(day.count / max);
    const top = 0.024 + intensity * 1.42;
    const width = 0.087;
    const depth = 0.318;
    const a = [x, 0, z], b = [x + width, 0, z], c = [x + width, 0, z + depth], d = [x, 0, z + depth];
    const e = [x, top, z], f = [x + width, top, z], g = [x + width, top, z + depth], h = [x, top, z + depth];
    const faces = [[e, h, g, f], [a, e, f, b], [d, c, g, h], [a, d, h, e], [b, f, g, c]];

    for (const [face, corners] of faces.entries()) {
      const shade = [1, 0.57, 0.76, 0.45, 0.66][face];
      const color = low.map((base, channel) => (base + (high[channel] - base) * intensity) * shade);
      for (const corner of [0, 1, 2, 0, 2, 3]) vertices.push(...corners[corner], ...color);
    }
  }
  return new Float32Array(vertices);
}

const vertexSource = `
  attribute vec3 a_position;
  attribute vec3 a_color;
  uniform float u_yaw;
  uniform float u_aspect;
  varying vec3 v_color;
  void main() {
    float c = cos(u_yaw);
    float s = sin(u_yaw);
    vec3 p = a_position - vec3(0.0, 0.63, 0.0);
    float px = p.x * c + p.z * s;
    float pz = -p.x * s + p.z * c;
    float y = p.y * 0.80 - pz * 0.60;
    float z = p.y * 0.60 + pz * 0.80;
    float depth = 1.0 + z * 0.08;
    gl_Position = vec4(px / max(3.15, 2.1 * u_aspect), y / max(1.95, 2.8 / u_aspect), -z * 0.12, depth);
    v_color = a_color;
  }
`;
const fragmentSource = `
  precision mediump float;
  varying vec3 v_color;
  void main() { gl_FragColor = vec4(v_color, 1.0); }
`;

function compile(gl: WebGLRenderingContext, kind: number, source: string) {
  const shader = gl.createShader(kind);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function createTerrainRenderer(canvas: HTMLCanvasElement, vertices: Float32Array) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "low-power" });
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  function dispose() {
    if (vertex) gl?.deleteShader(vertex);
    if (fragment) gl?.deleteShader(fragment);
    if (program) gl?.deleteProgram(program);
    if (buffer) gl?.deleteBuffer(buffer);
  }
  if (!vertex || !fragment || !program || !buffer) { dispose(); return null; }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { dispose(); return null; }
  const position = gl.getAttribLocation(program, "a_position");
  const color = gl.getAttribLocation(program, "a_color");
  const yaw = gl.getUniformLocation(program, "u_yaw");
  const aspect = gl.getUniformLocation(program, "u_aspect");
  if (position < 0 || color < 0 || !yaw || !aspect) { dispose(); return null; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(color);
  gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 24, 0);
  gl.vertexAttribPointer(color, 3, gl.FLOAT, false, 24, 12);
  gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.DEPTH_TEST);

  return {
    draw(angle: number) {
      if (gl.isContextLost()) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(yaw, angle);
      gl.uniform1f(aspect, width / height);
      gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 6);
    },
    dispose,
  };
}
