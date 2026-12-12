import { defaultPalette, palettes, type Palette } from "./palettes";
import { starFragment, starVertex } from "./stars";
import { cameraAt, arrivalDuration, exposureSeconds, hyperspaceAt } from "./flight";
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

export function createGraphics(gl: WebGL2RenderingContext) {
  const disk = program(gl, lens);
  const points = program(gl, starFragment, starVertex);
  const frameSize = gl.getUniformLocation(points, "uFrame");
  const pointPointer = gl.getUniformLocation(points, "uPointer");
  const pointTime = gl.getUniformLocation(points, "uTime");
  const pointTravel = gl.getUniformLocation(points, "uTravel");
  const pointCamera = gl.getUniformLocation(points, "uCamera");
  const pointPrior = gl.getUniformLocation(points, "uPrior");
  const pointFlight = gl.getUniformLocation(points, "uFlight");
  const pointCount = gl.getUniformLocation(points, "uCount");
  gl.useProgram(points);
  gl.uniform1i(gl.getUniformLocation(points, "uScene"), 2);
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
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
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

  // The lens and dust share an adaptive render target. The
  // unused alpha channel carries visibility for the full-resolution stars.
  const scene = gl.createTexture();
  const surface = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, scene);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, surface);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let heroHeight = 1;
  let width = 0,
    height = 0;

  function setPalette(key: Palette) {
    const palette = palettes[key];
    for (const shader of [disk, points]) {
      gl.useProgram(shader);
      for (const name of ["cool", "hot", "rim", "mist", "dust"] as const) {
        const uniform = gl.getUniformLocation(shader, "u" + name[0].toUpperCase() + name.slice(1));
        if (!uniform) continue;
        const rgb = Number.parseInt(palette[name].slice(1), 16);
        gl.uniform3f(uniform, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255);
      }
    }
    gl.useProgram(disk);
  }
  setPalette(defaultPalette);
  const location = (name: string) => gl.getUniformLocation(disk, name);
  gl.uniform1i(location("uSky"), 0);
  gl.uniform1i(location("uRays"), 1);
  const camera = location("uCamera");
  const flight = location("uFlight");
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
    setPalette,
    resize(w: number, h: number, proportion: number) {
      if (w !== width || h !== height) {
        width = w;
        height = h;
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          width,
          height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null
        );
        gl.uniform2f(resolution, width, height);
      }
      heroHeight = proportion;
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
      gl.bindFramebuffer(gl.FRAMEBUFFER, surface);
      gl.viewport(0, 0, width, height);
      const targetY = 1 - (mobile ? 0.269 : 0.262) * heroHeight;
      const pose = cameraAt(entry, targetY);
      const motion = hyperspaceAt(entry);
      gl.uniform3fv(flight, motion);
      gl.uniform4fv(camera, pose);
      gl.uniform1f(arrival, entry);
      gl.uniform1f(time, t);
      gl.uniform1f(clock, phase);
      gl.uniform1f(depth, zoom);
      gl.uniform2f(pointer, x, y);
      gl.uniform1f(travel, position);
      gl.uniform1i(stacked, Number(mobile));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      const count = mobile ? 11500 : 19200;
      gl.viewport(0, 0, w, h);
      gl.useProgram(points);
      gl.uniform2f(frameSize, w, h);
      gl.uniform3fv(pointFlight, motion);
      gl.uniform4fv(pointCamera, pose);
      gl.uniform4fv(pointPrior, cameraAt(entry - exposureSeconds, targetY));
      gl.uniform1i(pointCount, count);
      gl.uniform1f(pointTime, t);
      gl.uniform1f(pointTravel, position);
      gl.uniform2f(pointPointer, x, y);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const total = count + (entry < arrivalDuration ? (mobile ? 2800 : 5200) : 0);
      // Long trails use narrow oriented quads, avoiding hardware point-size
      // limits and shading hundreds of empty pixels on either side of a line.
      if (motion[2] > 0) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, total);
      else gl.drawArrays(gl.POINTS, 0, total);
      gl.disable(gl.BLEND);
      gl.useProgram(disk);
    },
    dispose() {
      gl.deleteProgram(points);
      gl.deleteFramebuffer(surface);
      gl.deleteTexture(scene);
      gl.deleteProgram(disk);
      gl.deleteTexture(stars);
      gl.deleteTexture(rays);
    },
  };
}
