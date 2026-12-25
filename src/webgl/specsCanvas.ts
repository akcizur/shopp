// Interactive 3D Rotating Architectural Wireframe & Double-Wall Cross-Section of Material Flask
export function initSpecsCanvas(canvas: HTMLCanvasElement | null): () => void {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = motionQuery.matches;
  let angle = 0;
  const targetSpeed = 0.008;
  let hoverBoost = 0;
  let rafId = 0;
  let pageVisible = !document.hidden;
  let inViewport = true;
  let destroyed = false;
  const parent = canvas.parentElement;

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

  const rings = [
    { y: -0.92, r: 0.44 }, { y: -0.82, r: 0.48 }, { y: 0.25, r: 0.48 },
    { y: 0.44, r: 0.36 }, { y: 0.56, r: 0.34 }, { y: 0.62, r: 0.37 },
    { y: 0.74, r: 0.37 }, { y: 0.86, r: 0.24 }, { y: 0.98, r: 0.24 },
  ];

  const draw = () => {
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const strokeMain = isDark ? 'rgba(239, 243, 241, 0.28)' : 'rgba(17, 22, 20, 0.24)';
    const strokeAccent = isDark ? 'rgba(82, 122, 90, 0.85)' : 'rgba(61, 87, 64, 0.85)';
    const cx = width * 0.68;
    const cy = height * 0.46;
    const scaleY = Math.min(width, height) * 0.36;
    const scaleX = scaleY * 0.82;
    if (!prefersReducedMotion) angle += targetSpeed + hoverBoost;

    ctx.lineWidth = Math.max(1.2, width / 420);
    for (let i = 0; i < rings.length; i++) {
      const { y, r } = rings[i];
      ctx.beginPath();
      ctx.strokeStyle = i === 4 || i === 5 ? strokeAccent : strokeMain;
      ctx.ellipse(cx, cy - y * scaleY, r * scaleX, r * scaleX * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let m = 0; m < 12; m++) {
      const theta = angle + (m * Math.PI * 2) / 12;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      ctx.beginPath();
      ctx.strokeStyle = m % 3 === 0 ? strokeAccent : strokeMain;
      for (let i = 0; i < rings.length; i++) {
        const { y, r } = rings[i];
        const px = cx + cosT * r * scaleX;
        const py = cy - y * scaleY + sinT * r * scaleX * 0.22;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  };

  const render = () => {
    rafId = 0;
    if (destroyed || !pageVisible || !inViewport) return;
    draw();
    if (!prefersReducedMotion) scheduleFrame();
  };
  const scheduleFrame = () => {
    if (rafId !== 0 || destroyed || !pageVisible || !inViewport) return;
    rafId = window.requestAnimationFrame(render);
  };
  const cancelFrame = () => {
    if (rafId !== 0) window.cancelAnimationFrame(rafId);
    rafId = 0;
  };
  const onEnter = () => { hoverBoost = 0.018; if (prefersReducedMotion) scheduleFrame(); };
  const onLeave = () => { hoverBoost = 0; if (prefersReducedMotion) scheduleFrame(); };
  const onVisibilityChange = () => {
    pageVisible = !document.hidden;
    if (pageVisible) scheduleFrame();
    else cancelFrame();
  };
  const onResize = () => { resize(); scheduleFrame(); };
  const onMotionChange = (event: MediaQueryListEvent) => {
    prefersReducedMotion = event.matches;
    scheduleFrame();
  };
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
  parent?.addEventListener('pointerenter', onEnter);
  parent?.addEventListener('pointerleave', onLeave);
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  motionQuery.addEventListener('change', onMotionChange);
  intersectionObserver?.observe(parent ?? canvas);
  scheduleFrame();

  return () => {
    destroyed = true;
    cancelFrame();
    intersectionObserver?.disconnect();
    themeObserver.disconnect();
    parent?.removeEventListener('pointerenter', onEnter);
    parent?.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    motionQuery.removeEventListener('change', onMotionChange);
  };
}
