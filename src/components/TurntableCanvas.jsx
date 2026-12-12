import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { markVideoActive } from '../utils/videoManager';

const VERTEX_SRC = `
attribute vec2 a_pos;
uniform vec2 u_xrange;
varying vec2 v_uv;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
  vec2 uv01 = a_pos * 0.5 + 0.5;
  v_uv = vec2(uv01.x * u_xrange.y + u_xrange.x, 1.0 - uv01.y);
}
`;

function getFragmentSrc(chroma) {
  if (chroma === 'green') {
    return `
precision mediump float;
uniform sampler2D u_tex;
varying vec2 v_uv;
void main() {
  vec4 t = texture2D(u_tex, v_uv);
  vec3 c = t.rgb;
  float d = c.g - max(c.r, c.b);
  float a = 1.0 - smoothstep(0.10, 0.30, d);
  c.g = min(c.g, max(c.r, c.b) * 0.96);
  gl_FragColor = vec4(c * a, a);
}
`;
  }
  return `
precision mediump float;
uniform sampler2D u_tex;
varying vec2 v_uv;
void main() {
  vec4 t = texture2D(u_tex, v_uv);
  vec3 c = t.rgb;
  float d = min(c.r, c.b) - c.g;
  float a = 1.0 - smoothstep(0.10, 0.30, d);
  float sp = max(d, 0.0) * 0.9;
  c.r = max(c.r - sp, 0.0);
  c.b = max(c.b - sp, 0.0);
  gl_FragColor = vec4(c * a, a);
}
`;
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function findNearestSlot(slots, target) {
  if (slots[target]) return slots[target];
  for (let offset = 1; offset <= 36; offset++) {
    const up = (target + offset) % 72;
    if (slots[up]) return slots[up];
    const down = (target - offset + 72) % 72;
    if (slots[down]) return slots[down];
  }
  return null;
}

const TurntableCanvas = forwardRef(function TurntableCanvas(
  { figure, onFirstFrame, onDraggingChange, onDidDrag },
  ref
) {
  const glCanvasRef = useRef(null);
  const scrubCanvasRef = useRef(null);
  const stateRef = useRef(null);

  useImperativeHandle(ref, () => ({
    handlePointerDown(e) {
      const st = stateRef.current;
      if (!st || !st.slots.some(Boolean)) return false;

      e.preventDefault();
      e.stopPropagation();

      if (st.coastRaf) {
        cancelAnimationFrame(st.coastRaf);
        st.coastRaf = 0;
      }
      if (st.seekedHandler) {
        st.video.removeEventListener('seeked', st.seekedHandler);
        st.seekedHandler = null;
      }
      st.pendingSwapToGL = false;
      st.video.pause();

      const dur = st.video.duration || 10;
      if (!st.isScrubMode) {
        st.pos = (((st.video.currentTime % dur) + dur) % dur) / dur * 72;
        st.isScrubMode = true;
      }

      st.isDragging = true;
      st.activePointerId = e.pointerId;
      st.startX = e.clientX;
      st.startPos = st.pos;
      st.vel = 0;

      st.scrubCanvas.style.display = 'block';
      st.glCanvas.style.display = 'none';
      st.renderScrub(st.pos);
      onDraggingChange?.(true);

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
      return true;
    },

    handlePointerMove(e) {
      const st = stateRef.current;
      if (!st || !st.isDragging || e.pointerId !== st.activePointerId) return;

      const rect = st.scrubCanvas.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const dx = e.clientX - st.startX;
      if (Math.abs(dx) > 4) {
        onDidDrag?.();
      }

      const nextPos = st.startPos - (dx / width) * 72 * 0.8;
      const delta = nextPos - st.pos;
      st.vel = st.vel * 0.4 + delta * 0.6;
      st.pos = nextPos;
      st.renderScrub(st.pos);
    },

    handlePointerUp(e) {
      const st = stateRef.current;
      if (!st || !st.isDragging || e.pointerId !== st.activePointerId) return;

      st.isDragging = false;
      st.activePointerId = null;
      onDraggingChange?.(false);

      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const resumePlayback = () => {
        if (st.destroyed || st.isDragging) return;
        const dur = st.video.duration || 10;
        const norm = ((st.pos % 72) + 72) % 72;
        const targetTime = (norm / 72) * dur;

        if (Math.abs(st.video.currentTime - targetTime) < 0.002) {
          st.pendingSwapToGL = true;
          st.video.play().catch(() => {});
          return;
        }

        const onSeeked = () => {
          st.seekedHandler = null;
          if (st.destroyed || st.isDragging) return;
          st.pendingSwapToGL = true;
          st.video.play().catch(() => {});
        };
        st.seekedHandler = onSeeked;
        st.video.addEventListener('seeked', onSeeked, { once: true });
        st.video.currentTime = targetTime;
      };

      const coastStep = () => {
        if (st.destroyed || st.isDragging) return;
        if (Math.abs(st.vel) > 0.02 && !reducedMotion) {
          st.pos += st.vel;
          st.vel *= 0.93;
          st.renderScrub(st.pos);
          st.coastRaf = requestAnimationFrame(coastStep);
        } else {
          st.coastRaf = 0;
          resumePlayback();
        }
      };

      coastStep();
    },
  }));

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const scrubCanvas = scrubCanvasRef.current;
    if (!glCanvas || !scrubCanvas) return;

    const qw = figure.qw;
    const qh = 946;
    glCanvas.width = qw;
    glCanvas.height = qh;
    scrubCanvas.width = qw;
    scrubCanvas.height = qh;

    const sctx = scrubCanvas.getContext('2d');
    const video = markVideoActive(figure.video);
    const slots = new Array(72).fill(null);
    const capturing = new Array(72).fill(false);

    let destroyed = false;
    let firstFrameSent = false;
    let vfcId = null;
    let rafId = null;
    let lastVideoTime = -1;

    // Setup WebGL or 2D fallback
    const glOpts = { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true };
    const glCandidate = glCanvas.getContext('webgl2', glOpts) || glCanvas.getContext('webgl', glOpts);
    const gl = glCandidate && !glCandidate.isContextLost() ? glCandidate : null;
    let drawFrame;
    let glResources = null;

    const vs = gl ? compileShader(gl, gl.VERTEX_SHADER, VERTEX_SRC) : null;
    const fs = gl ? compileShader(gl, gl.FRAGMENT_SHADER, getFragmentSrc(figure.chroma)) : null;

    if (gl && vs && fs) {
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      const posLoc = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      const xrangeLoc = gl.getUniformLocation(prog, 'u_xrange');
      gl.uniform2f(xrangeLoc, figure.x0 / 2206.0, qw / 2206.0);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      const texLoc = gl.getUniformLocation(prog, 'u_tex');
      gl.uniform1i(texLoc, 0);

      gl.viewport(0, 0, qw, qh);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);

      glResources = { gl, prog, vs, fs, buf, tex };

      drawFrame = () => {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
    } else {
      const ctx2d = glCanvas.getContext('2d', { willReadFrequently: true });
      const isGreen = figure.chroma === 'green';
      drawFrame = () => {
        ctx2d.clearRect(0, 0, qw, qh);
        ctx2d.drawImage(video, figure.x0, 0, qw, qh, 0, 0, qw, qh);
        const imgData = ctx2d.getImageData(0, 0, qw, qh);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
          let r = data[i];
          let g = data[i + 1];
          let b = data[i + 2];
          const d = isGreen ? g - Math.max(r, b) : Math.min(r, b) - g;
          let t = (d - 25) / 52;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          const s = t * t * (3 - 2 * t);
          const a = Math.round((1 - s) * 255);
          if (isGreen) {
            const cap = Math.round(Math.max(r, b) * 0.96);
            if (g > cap) g = cap;
          } else if (d > 0) {
            const sp = Math.round(d * 0.9);
            r = Math.max(0, r - sp);
            b = Math.max(0, b - sp);
          }
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = a;
        }
        ctx2d.putImageData(imgData, 0, 0);
      };
    }

    const renderScrub = (pos) => {
      if (!sctx) return;
      const norm = ((pos % 72) + 72) % 72;
      const i0 = Math.floor(norm) % 72;
      const i1 = (i0 + 1) % 72;
      const frac = norm - Math.floor(norm);

      const bmp0 = findNearestSlot(slots, i0);
      sctx.globalAlpha = 1;
      sctx.clearRect(0, 0, qw, qh);
      if (bmp0) {
        sctx.drawImage(bmp0, 0, 0);
      }
      if (slots[i1] && slots[i1] !== bmp0) {
        sctx.globalAlpha = frac;
        sctx.drawImage(slots[i1], 0, 0);
        sctx.globalAlpha = 1;
      }
    };

    const st = {
      video,
      glCanvas,
      scrubCanvas,
      slots,
      isDragging: false,
      isScrubMode: false,
      pendingSwapToGL: false,
      activePointerId: null,
      pos: 0,
      startX: 0,
      startPos: 0,
      vel: 0,
      coastRaf: 0,
      seekedHandler: null,
      destroyed: false,
      renderScrub,
    };
    stateRef.current = st;

    const processFrame = (mediaTime) => {
      if (destroyed || video.readyState < 2) return;
      drawFrame();

      if (!firstFrameSent) {
        firstFrameSent = true;
        onFirstFrame?.();
      }

      if (st.pendingSwapToGL && !st.isDragging) {
        st.pendingSwapToGL = false;
        st.isScrubMode = false;
        glCanvas.style.display = 'block';
        scrubCanvas.style.display = 'none';
      }

      const dur = video.duration || 10;
      const t = typeof mediaTime === 'number' ? mediaTime : video.currentTime;
      const slot = Math.floor((((t % dur) + dur) % dur) / dur * 72) % 72;

      if (!slots[slot] && !capturing[slot] && typeof createImageBitmap === 'function') {
        capturing[slot] = true;
        createImageBitmap(glCanvas)
          .then((bmp) => {
            if (destroyed) {
              bmp.close();
              return;
            }
            slots[slot] = bmp;
          })
          .catch(() => {
            capturing[slot] = false;
          });
      }
    };

    const hasVFC = typeof video.requestVideoFrameCallback === 'function';

    const scheduleFrame = () => {
      if (destroyed) return;
      if (hasVFC) {
        vfcId = video.requestVideoFrameCallback((_, metadata) => {
          if (destroyed) return;
          processFrame(metadata?.mediaTime);
          scheduleFrame();
        });
      } else {
        rafId = requestAnimationFrame(() => {
          if (destroyed) return;
          if (!video.paused && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            processFrame(video.currentTime);
          }
          scheduleFrame();
        });
      }
    };

    const startPlayback = () => {
      if (destroyed) return;
      const begin = () => {
        if (destroyed) return;
        scheduleFrame();
        video.play().catch(() => {});
      };

      if (Math.abs(video.currentTime) > 0.05) {
        video.addEventListener('seeked', begin, { once: true });
        video.currentTime = 0;
      } else {
        video.currentTime = 0;
        begin();
      }
    };

    let metaHandler = null;
    if (video.readyState >= 1) {
      startPlayback();
    } else {
      metaHandler = () => startPlayback();
      video.addEventListener('loadedmetadata', metaHandler, { once: true });
      video.load();
    }

    return () => {
      destroyed = true;
      st.destroyed = true;
      if (metaHandler) video.removeEventListener('loadedmetadata', metaHandler);
      if (st.seekedHandler) video.removeEventListener('seeked', st.seekedHandler);
      if (st.coastRaf) cancelAnimationFrame(st.coastRaf);
      if (vfcId !== null && typeof video.cancelVideoFrameCallback === 'function') {
        video.cancelVideoFrameCallback(vfcId);
      }
      if (rafId !== null) cancelAnimationFrame(rafId);
      video.pause();

      for (let i = 0; i < slots.length; i++) {
        if (slots[i]) {
          slots[i].close();
          slots[i] = null;
        }
      }

      if (glResources) {
        const { gl: ctx, prog, vs, fs, buf, tex } = glResources;
        if (!ctx.isContextLost()) {
          ctx.deleteTexture(tex);
          ctx.deleteBuffer(buf);
          ctx.deleteProgram(prog);
          ctx.deleteShader(vs);
          ctx.deleteShader(fs);
        }
      }

      stateRef.current = null;
    };
  }, [figure, onFirstFrame, onDraggingChange, onDidDrag]);

  const boxStyle = {
    position: 'absolute',
    left: `${figure.canvas.left * 100}%`,
    top: `${figure.canvas.top * 100}%`,
    width: `${figure.canvas.width * 100}%`,
    height: `${figure.canvas.height * 100}%`,
  };

  return (
    <>
      <canvas
        ref={glCanvasRef}
        className="turntable-surface pointer-events-auto"
        style={boxStyle}
      />
      <canvas
        ref={scrubCanvasRef}
        className="turntable-surface pointer-events-auto"
        style={{ ...boxStyle, display: 'none' }}
      />
    </>
  );
});

export default TurntableCanvas;
