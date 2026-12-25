// Procedural WebGL2 Alpine Light & Topographic Mist Shader
export function initHeroCanvas(canvas: HTMLCanvasElement | null): () => void {
  if (!canvas) return () => {};
  const setFallback = () => { canvas.dataset.webglFallback = 'true'; };
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    powerPreference: 'low-power',
  });
  if (!gl) {
    setFallback();
    return () => {};
  }

  const vsSource = `#version 300 es
  in vec2 a_pos;
  out vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }`;

  const fsSource = `#version 300 es
  precision highp float;
  in vec2 v_uv;
  out vec4 outColor;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform vec2 u_res;
  uniform float u_isDark;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  void main() {
    vec2 uv = v_uv;
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float n1 = noise(p * 2.4 + vec2(u_time * 0.04, -u_time * 0.025));
    float n2 = noise(p * 5.2 - vec2(u_time * 0.03, u_time * 0.02));
    float elev = n1 * 0.65 + n2 * 0.35;
    float contour = abs(fract(elev * 9.0) - 0.5);
    float line = smoothstep(0.47, 0.495, contour);
    vec2 mPos = (u_mouse - 0.5) * vec2(aspect, 1.0);
    float dist = length(p - mPos);
    float glow = exp(-dist * dist * 2.4);
    vec3 darkBg = vec3(0.047, 0.063, 0.055);
    vec3 darkAccent = vec3(0.282, 0.388, 0.294);
    vec3 lightBg = vec3(0.953, 0.965, 0.957);
    vec3 lightAccent = vec3(0.239, 0.341, 0.251);
    vec3 baseCol = mix(lightBg, darkBg, u_isDark);
    vec3 sageCol = mix(lightAccent, darkAccent, u_isDark);
    vec3 col = baseCol;
    col = mix(col, sageCol, glow * (u_isDark > 0.5 ? 0.26 : 0.14));
    col += sageCol * line * (u_isDark > 0.5 ? 0.085 : 0.055);
    outColor = vec4(col, 1.0);
  }`;

  const compile = (type: number, source: string): WebGLShader | null => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const program = gl.createProgram();
  if (!program) {
    setFallback();
    return () => {};
  }
  const vertexShader = compile(gl.VERTEX_SHADER, vsSource);
  const fragmentShader = compile(gl.FRAGMENT_SHADER, fsSource);
  if (!vertexShader || !fragmentShader) {
    if (vertexShader) gl.deleteShader(vertexShader);
    if (fragmentShader) gl.deleteShader(fragmentShader);
    gl.deleteProgram(program);
    setFallback();
    return () => {};
  }
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    gl.deleteProgram(program);
    setFallback();
    return () => {};
  }

  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    gl.deleteProgram(program);
    setFallback();
    return () => {};
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(program, 'a_pos');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uMouse = gl.getUniformLocation(program, 'u_mouse');
  const uRes = gl.getUniformLocation(program, 'u_res');
  const uIsDark = gl.getUniformLocation(program, 'u_isDark');

  let mouseX = 0.68;
  let mouseY = 0.48;
  let targetX = 0.68;
  let targetY = 0.48;
  let rafId = 0;
  let pageVisible = !document.hidden;
  let inViewport = true;
  let contextLost = false;
  let destroyed = false;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = motionQuery.matches;
  const start = performance.now();

  const resize = () => {
    const maxDpr = window.matchMedia('(max-width: 768px)').matches ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  };
  const cancelFrame = () => {
    if (rafId !== 0) window.cancelAnimationFrame(rafId);
    rafId = 0;
  };
  const draw = (now: number) => {
    mouseX += (targetX - mouseX) * 0.08;
    mouseY += (targetY - mouseY) * 0.08;
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light' ? 1 : 0;
    const time = prefersReducedMotion ? 0 : (now - start) * 0.001;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.enableVertexAttribArray(aPos);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(uTime, time);
    gl.uniform2f(uMouse, mouseX, mouseY);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uIsDark, isDark);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const render = (now: number) => {
    rafId = 0;
    if (destroyed || contextLost || !pageVisible || !inViewport) return;
    draw(now);
    if (!prefersReducedMotion) scheduleFrame();
  };
  const scheduleFrame = () => {
    if (rafId !== 0 || destroyed || contextLost || !pageVisible || !inViewport) return;
    rafId = window.requestAnimationFrame(render);
  };
  const onPointerMove = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    targetX = (event.clientX - rect.left) / rect.width;
    targetY = 1 - (event.clientY - rect.top) / rect.height;
    if (prefersReducedMotion) scheduleFrame();
  };
  const onResize = () => { resize(); scheduleFrame(); };
  const onVisibilityChange = () => {
    pageVisible = !document.hidden;
    if (pageVisible) scheduleFrame();
    else cancelFrame();
  };
  const onContextLost = (event: Event) => {
    event.preventDefault();
    contextLost = true;
    cancelFrame();
    setFallback();
  };
  const onMotionChange = (event: MediaQueryListEvent) => {
    prefersReducedMotion = event.matches;
    scheduleFrame();
  };
  const parent = canvas.parentElement;
  const intersectionObserver = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => {
        inViewport = entries.some((entry) => entry.isIntersecting);
        if (inViewport) scheduleFrame();
        else cancelFrame();
      }, { threshold: 0 })
    : null;
  const themeObserver = new MutationObserver(scheduleFrame);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  resize();
  canvas.removeAttribute('data-webgl-fallback');
  parent?.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  canvas.addEventListener('webglcontextlost', onContextLost);
  motionQuery.addEventListener('change', onMotionChange);
  intersectionObserver?.observe(parent ?? canvas);
  scheduleFrame();

  return () => {
    destroyed = true;
    cancelFrame();
    intersectionObserver?.disconnect();
    themeObserver.disconnect();
    parent?.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    motionQuery.removeEventListener('change', onMotionChange);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
  };
}
