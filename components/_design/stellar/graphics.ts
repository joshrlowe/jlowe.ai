import { flightFragment, flightVertex } from "./flight";
import { columns, steps, traceRays } from "./rays";
import { lens } from "./scene";
import { noise, starField } from "./sky";

// One full-screen triangle. No scene graph, vertex data or camera matrices.
const vertex = `#version 300 es
void main(){
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`;

function program(gl: WebGL2RenderingContext, fragment: string, vertexSource = vertex) {
  const result = gl.createProgram()!;
  function attach(type: number, source: string) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(result, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertexSource);
  attach(
    gl.FRAGMENT_SHADER,
    fragment.startsWith("#version")
      ? fragment
      : `#version 300 es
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

export function createGraphics(gl: WebGL2RenderingContext, invalidate: () => void) {
  const flight = program(gl, flightFragment, flightVertex);
  const flightSize = gl.getUniformLocation(flight, "uResolution");
  const flightTime = gl.getUniformLocation(flight, "uArrival");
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
  // Keep the first frame independent of network requests for the Earth maps.
  const maps = ["earth-day", "earth-night"].map((name, i) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2 + i);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([10, 33, 68, 255])
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform1i(location(i === 0 ? "uDay" : "uNight"), 2 + i);
    const img = new Image();
    img.onload = () => {
      gl.activeTexture(gl.TEXTURE2 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      invalidate();
    };
    img.src = "/images/" + name + ".jpg";
    return { texture, img };
  });
  const hero = location("uHero");
  const arrival = location("uArrival");
  const clock = location("uClock");
  const depth = location("uDepth");
  const pointer = location("uPointer");
  const time = location("uTime");
  const travel = location("uTravel");
  const stacked = location("uStacked");
  const resolution = location("uResolution");
  return {
    resize(width: number, height: number, proportion: number) {
      gl.viewport(0, 0, width, height);
      gl.uniform2f(resolution, width, height);
      gl.uniform1f(hero, proportion);
    },
    draw(
      t: number,
      x: number,
      y: number,
      position: number,
      mobile: boolean,
      phase: number,
      zoom: number,
      entry: number
    ) {
      gl.uniform1f(arrival, entry);
      gl.uniform1f(time, t);
      gl.uniform1f(clock, phase);
      gl.uniform1f(depth, zoom);
      gl.uniform2f(pointer, x, y);
      gl.uniform1f(travel, position);
      gl.uniform1i(stacked, Number(mobile));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (entry < 1.92) {
        gl.useProgram(flight);
        gl.uniform2f(flightSize, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.uniform1f(flightTime, entry);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        const count = Math.min(
          mobile ? 4500 : 7000,
          Math.round(Math.max(gl.drawingBufferWidth, gl.drawingBufferHeight) * 4.5)
        );
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
        gl.disable(gl.BLEND);
        gl.useProgram(disk);
      }
    },
    dispose() {
      maps.forEach(({ texture, img }) => {
        img.onload = null;
        gl.deleteTexture(texture);
      });
      gl.deleteProgram(flight);
      gl.deleteProgram(disk);
      gl.deleteTexture(stars);
      gl.deleteTexture(rays);
    },
  };
}
