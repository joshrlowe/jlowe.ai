import { createGraphics } from "@/components/_design/stellar/graphics";
import { columns, steps, traceRays } from "@/components/_design/stellar/rays";
import { flightStart, flightEnd } from "@/components/_design/stellar/flight";

test("the ray texture keeps captured rays opaque and joins successive disk crossings", () => {
  const data = traceRays();
  expect(data).toHaveLength(columns * (steps + 1) * 4);
  const sample = (x, y, channel) => data[(y * columns + x) * 4 + channel];
  for (let x = 0; x < columns; x++) {
    for (const channel of [0, 1]) {
      if (sample(x, steps, channel) !== sample(x, 0, channel + 1)) {
        throw new Error(`Discontinuity at column ${x}, channel ${channel}`);
      }
    }
  }
  expect(sample(0, steps, 2)).toBe(1);
  expect(sample(0, 0, 3)).toBe(0);
  const remoteRay = sample(columns - 1, 0, 3);
  expect(remoteRay).toBeGreaterThan(0);
  expect(remoteRay).toBeLessThan(sample(columns / 2, 0, 3));
  expect(sample(columns - 1, steps, 3)).toBe(remoteRay);
});

// Exercise the real renderer's API calls without requiring a browser GPU.
function webgl() {
  const gl = {
    drawingBufferWidth: 1600,
    drawingBufferHeight: 1000,
    getProgramParameter: jest.fn(() => true),
    getUniformLocation: (_, name) => (name === "uMist" ? null : name),
    createShader: () => ({}),
    createTexture: jest.fn(() => ({})),
    createProgram: jest.fn(() => ({})),
    createFramebuffer: jest.fn(() => ({})),
  };
  for (const name of [
    "shaderSource",
    "compileShader",
    "attachShader",
    "linkProgram",
    "useProgram",
    "activeTexture",
    "bindTexture",
    "bindFramebuffer",
    "framebufferTexture2D",
    "viewport",
    "drawArrays",
    "generateMipmap",
    "texParameteri",
    "texImage2D",
    "uniform1i",
    "uniform1f",
    "uniform2f",
    "uniform3f",
    "uniform3fv",
    "uniform4fv",
    "blitFramebuffer",
    "enable",
    "blendFunc",
    "disable",
    "drawArraysInstanced",
    "deleteShader",
    "deleteTexture",
    "deleteFramebuffer",
    "deleteProgram",
  ])
    gl[name] = jest.fn();
  for (const key of [
    "VERTEX_SHADER",
    "FRAGMENT_SHADER",
    "LINK_STATUS",
    "TEXTURE0",
    "TEXTURE1",
    "TEXTURE2",
    "TEXTURE_2D",
    "RGBA8",
    "RGBA16F",
    "RGBA",
    "UNSIGNED_BYTE",
    "FLOAT",
    "FRAMEBUFFER",
    "COLOR_ATTACHMENT0",
    "TRIANGLES",
    "TEXTURE_MIN_FILTER",
    "LINEAR_MIPMAP_LINEAR",
    "LINEAR",
    "TEXTURE_WRAP_S",
    "TEXTURE_WRAP_T",
    "CLAMP_TO_EDGE",
    "DRAW_FRAMEBUFFER",
    "READ_FRAMEBUFFER",
    "COLOR_BUFFER_BIT",
    "BLEND",
    "ONE",
    "TRIANGLE_STRIP",
    "POINTS",
  ])
    gl[key] = key;
  return gl;
}

test("shader link errors include compiler diagnostics and release the failed program", () => {
  const gl = webgl();
  gl.getProgramParameter.mockReturnValue(false);
  gl.getAttachedShaders = () => [{}];
  gl.getShaderInfoLog = () => "missing uniform";
  gl.getProgramInfoLog = () => "link failed";
  expect(() => createGraphics(gl)).toThrow("link failed\nmissing uniform");
  expect(gl.deleteProgram).toHaveBeenCalledWith(gl.createProgram.mock.results[0].value);
  expect(gl.createTexture).not.toHaveBeenCalled();
});

test("the adaptive scene resizes only on pixel changes and releases all graphics resources", () => {
  const gl = webgl();
  const graphics = createGraphics(gl);
  expect(gl.texImage2D).toHaveBeenCalledWith(
    gl.TEXTURE_2D,
    0,
    gl.RGBA16F,
    columns,
    steps + 1,
    0,
    gl.RGBA,
    gl.FLOAT,
    expect.any(Float32Array)
  );
  gl.texImage2D.mockClear();
  graphics.resize(800, 500, 1);
  graphics.resize(800, 500, 0.8);
  expect(gl.texImage2D).toHaveBeenCalledTimes(1);
  expect(gl.uniform1f).toHaveBeenLastCalledWith("uHero", 0.8);
  graphics.resize(800, 600, 1);
  expect(gl.texImage2D).toHaveBeenCalledTimes(2);
  expect(gl.uniform2f).toHaveBeenCalledWith("uResolution", 800, 600);
  graphics.setPalette("ember");
  expect(gl.uniform3f).toHaveBeenCalledWith("uHot", 1, 203 / 255, 122 / 255);
  expect(gl.uniform3f).not.toHaveBeenCalledWith(
    null,
    expect.anything(),
    expect.anything(),
    expect.anything()
  );
  graphics.dispose();
  for (const resource of ["Program", "Framebuffer", "Texture"]) {
    const allocated = gl["create" + resource].mock.results.map(({ value }) => value);
    const released = gl["delete" + resource].mock.calls.map(([value]) => value);
    expect(released).toHaveLength(allocated.length);
    for (const object of allocated) expect(released).toContain(object);
  }
});

test.each([
  [false, 19200, 5200],
  [true, 11500, 2800],
])("uses full-resolution star trails only during flight (mobile %s)", (mobile, count, extra) => {
  const gl = webgl();
  const graphics = createGraphics(gl);
  graphics.resize(800, 500, 1);
  const draw = (entry) => graphics.draw(1, 0.1, 0.2, 1.5, mobile, 0, 0, entry);
  draw(flightStart);
  expect(gl.blitFramebuffer).toHaveBeenCalledWith(
    0,
    0,
    800,
    500,
    0,
    0,
    1600,
    1000,
    gl.COLOR_BUFFER_BIT,
    gl.LINEAR
  );
  expect(gl.uniform2f).toHaveBeenCalledWith("uFrame", 1600, 1000);
  expect(gl.uniform1i).toHaveBeenCalledWith("uStacked", Number(mobile));
  expect(gl.drawArraysInstanced).toHaveBeenCalledWith(gl.TRIANGLE_STRIP, 0, 4, count + extra);
  draw(flightEnd);
  expect(gl.drawArraysInstanced).toHaveBeenCalledTimes(1);
  expect(gl.drawArrays).toHaveBeenLastCalledWith(gl.POINTS, 0, count);
  expect(gl.disable).toHaveBeenLastCalledWith(gl.BLEND);
  graphics.dispose();
});
