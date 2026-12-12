import { columns, steps, traceRays } from "./rays";
import { lens } from "./scene";
import { noise, starField } from "./sky";

// One full-screen triangle. No scene graph, vertex data or camera matrices.
const vertex = `#version 300 es
void main(){
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`;

function program(gl: WebGL2RenderingContext, fragment: string) {
  const result = gl.createProgram()!;
  function attach(type: number, source: string) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(result, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(
    gl.FRAGMENT_SHADER,
    `#version 300 es
precision highp float;
out vec4 pixelColor;
${noise}
${fragment}`
  );
  gl.linkProgram(result);
  if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
    const logs = gl.getAttachedShaders(result)?.map((s) => gl.getShaderInfoLog(s));
    const reason = gl.getProgramInfoLog(result);
    gl.deleteProgram(result);
    throw new Error([reason, ...(logs || [])].join("\n"));
  }
  return result;
}

export function createGraphics(gl: WebGL2RenderingContext) {
  const disk = program(gl, lens);
  const sky = program(gl, starField);
  const stars = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, stars);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1536, 1536, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, stars, 0);
  gl.viewport(0, 0, 1536, 1536);
  gl.useProgram(sky);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.deleteFramebuffer(frame);
  gl.deleteProgram(sky);

  const rays = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, rays);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA16F,
    columns,
    steps + 1,
    0,
    gl.RGBA,
    gl.FLOAT,
    traceRays()
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.useProgram(disk);
  const location = (name: string) => gl.getUniformLocation(disk, name);
  gl.uniform1i(location("uSky"), 0);
  gl.uniform1i(location("uRays"), 1);
  const pointer = location("uPointer");
  const time = location("uTime");
  const travel = location("uTravel");
  const stacked = location("uStacked");
  const resolution = location("uResolution");
  return {
    resize(width: number, height: number) {
      gl.viewport(0, 0, width, height);
      gl.uniform2f(resolution, width, height);
    },
    draw(t: number, x: number, y: number, position: number, mobile: boolean) {
      gl.uniform1f(time, t);
      gl.uniform2f(pointer, x, y);
      gl.uniform1f(travel, position);
      gl.uniform1i(stacked, Number(mobile));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteProgram(disk);
      gl.deleteTexture(stars);
      gl.deleteTexture(rays);
    },
  };
}
