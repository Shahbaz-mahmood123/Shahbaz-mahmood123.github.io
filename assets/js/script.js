'use strict';

(() => {
  document.getElementById('year').textContent = new Date().getFullYear();

  const menuButton = document.querySelector('.menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  const closeMenu = () => {
    mobileNav.hidden = true;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation');
  };

  menuButton.addEventListener('click', () => {
    const expanded = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(expanded));
    menuButton.setAttribute('aria-label', expanded ? 'Close navigation' : 'Open navigation');
    mobileNav.hidden = !expanded;
  });
  mobileNav.addEventListener('click', (event) => {
    if (event.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !mobileNav.hidden) {
      closeMenu();
      menuButton.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!mobileNav.hidden && !event.target.closest('.site-header')) closeMenu();
  });
  window.matchMedia('(min-width: 761px)').addEventListener('change', closeMenu);

  const copyButton = document.getElementById('copy-email');
  const copyStatus = document.getElementById('copy-status');
  const email = document.querySelector('.email-link').textContent;
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email);
      copyStatus.textContent = 'Email copied. Let’s make something happen.';
    } catch {
      copyStatus.textContent = 'Select the email address below to copy it, or use Say hello.';
    }
  });

  const canvas = document.getElementById('constellation');
  const context = canvas.getContext('2d');
  const motionButton = document.getElementById('motion-toggle');
  const motionLabel = motionButton.querySelector('.motion-label');
  const motionSymbol = motionButton.querySelector('.motion-symbol');
  if (!context) {
    motionButton.hidden = true;
    return;
  }

  const hero = document.querySelector('.hero');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: -1000, y: -1000 };
  const nodes = [];
  const edges = [];
  const stars = [];
  const meteors = [
    { offset: 0, x: 0.57, y: 0.13, length: 100 },
    { offset: 6, x: 0.94, y: 0.3, length: 65 }
  ];
  let width = 0;
  let height = 0;
  let smallScreen = false;
  let frameId = 0;
  let lastFrame = 0;
  let elapsed = 0;
  let inView = true;
  let userPaused = false;

  // Fixed geometry and precomputed edges keep pairwise work out of the frame loop.
  function createGeometry() {
    nodes.length = 0;
    edges.length = 0;
    stars.length = 0;
    const count = smallScreen ? 64 : 112;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let index = 0; index < count; index++) {
      const y = 1 - (index / (count - 1)) * 2;
      const radius = Math.sqrt(1 - y * y);
      const angle = goldenAngle * index;
      nodes.push({ x: Math.cos(angle) * radius, y, z: Math.sin(angle) * radius, px: 0, py: 0, depth: 0 });
    }
    const maxDistance = smallScreen ? 0.58 : 0.44;
    for (let first = 0; first < count; first++) {
      for (let second = first + 1; second < count; second++) {
        const a = nodes[first];
        const b = nodes[second];
        if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < maxDistance) edges.push([first, second]);
      }
    }
    for (let index = 0; index < (smallScreen ? 38 : 90); index++) {
      stars.push({ x: Math.random(), y: Math.random(), radius: Math.random() * 1.1 + 0.25, brightness: Math.random() * 0.4 + 0.13 });
    }
  }

  function draw() {
    context.clearRect(0, 0, width, height);
    const rotation = elapsed * 0.055 + 0.45;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const tilt = -0.23;
    const tiltCos = Math.cos(tilt);
    const tiltSin = Math.sin(tilt);
    const centerX = width * (smallScreen ? 0.66 : 0.775);
    const centerY = height * (smallScreen ? 0.755 : 0.495);
    const radius = smallScreen ? Math.min(width * 0.32, 155) : Math.min(width * 0.225, height * 0.345, 340);

    context.fillStyle = '#d5e6c1';
    for (const star of stars) {
      const textZone = star.x < 0.5 && star.y > 0.17 && star.y < 0.78;
      context.globalAlpha = star.brightness * (textZone ? 0.25 : 1);
      context.beginPath();
      context.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
      context.fill();
    }

    context.strokeStyle = '#a0c67b';
    context.lineWidth = 0.7;
    context.globalAlpha = 0.13;
    context.beginPath();
    context.ellipse(centerX, centerY, radius * 1.18, radius * 0.39, -0.4, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 0.07;
    context.beginPath();
    context.ellipse(centerX, centerY, radius * 1.12, radius * 0.63, 0.75, 0, Math.PI * 2);
    context.stroke();

    for (const node of nodes) {
      const rotatedX = node.x * cos - node.z * sin;
      const rotatedZ = node.x * sin + node.z * cos;
      const rotatedY = node.y * tiltCos - rotatedZ * tiltSin;
      node.depth = (node.y * tiltSin + rotatedZ * tiltCos + 1) / 2;
      node.px = centerX + rotatedX * radius;
      node.py = centerY + rotatedY * radius;
      if (!reducedMotion.matches && !userPaused) {
        const dx = node.px - pointer.x;
        const dy = node.py - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0 && distance < 125) {
          const force = (1 - distance / 125) * 24;
          node.px += dx / distance * force;
          node.py += dy / distance * force;
        }
      }
    }

    context.strokeStyle = '#b2d88d';
    for (const edge of edges) {
      const first = nodes[edge[0]];
      const second = nodes[edge[1]];
      const depth = (first.depth + second.depth) / 2;
      context.globalAlpha = 0.045 + depth * depth * 0.29;
      context.beginPath();
      context.moveTo(first.px, first.py);
      context.lineTo(second.px, second.py);
      context.stroke();
    }

    context.fillStyle = '#d4f5ac';
    for (const node of nodes) {
      context.globalAlpha = 0.15 + node.depth * 0.7;
      context.beginPath();
      context.arc(node.px, node.py, 0.65 + node.depth * 1.35, 0, Math.PI * 2);
      context.fill();
      if (node.depth > 0.8) {
        context.globalAlpha = 0.06;
        context.beginPath();
        context.arc(node.px, node.py, 5, 0, Math.PI * 2);
        context.fill();
      }
    }

    if (!reducedMotion.matches && !userPaused) {
      for (const meteor of meteors) {
        const phase = (elapsed + meteor.offset) % 15;
        if (phase > 1.2) continue;
        const progress = phase / 1.2;
        const x = width * meteor.x - progress * 160;
        const y = height * meteor.y + progress * 130;
        const length = smallScreen ? meteor.length * 0.55 : meteor.length;
        const gradient = context.createLinearGradient(x, y, x + length, y - length * 0.8);
        gradient.addColorStop(0, '#d2f898');
        gradient.addColorStop(1, '#d2f89800');
        context.strokeStyle = gradient;
        context.globalAlpha = Math.sin(progress * Math.PI) * 0.55;
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + length, y - length * 0.8);
        context.stroke();
      }
    }
    context.globalAlpha = 1;
  }

  function shouldAnimate() {
    return !userPaused && !reducedMotion.matches && inView && !document.hidden;
  }

  function animate(timestamp) {
    frameId = 0;
    if (!shouldAnimate()) return;
    if (!lastFrame || timestamp - lastFrame >= 1000 / 30) {
      if (lastFrame) elapsed += Math.min((timestamp - lastFrame) / 1000, 0.1);
      lastFrame = timestamp;
      draw();
    }
    frameId = requestAnimationFrame(animate);
  }

  function updateMotion() {
    const enabled = !userPaused && !reducedMotion.matches;
    motionButton.setAttribute('aria-pressed', String(enabled));
    motionButton.disabled = reducedMotion.matches;
    motionLabel.textContent = reducedMotion.matches ? 'Reduced motion' : enabled ? 'Pause motion' : 'Resume motion';
    motionSymbol.textContent = enabled ? 'Ⅱ' : '▷';
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrame = 0;
    draw();
    if (shouldAnimate()) frameId = requestAnimationFrame(animate);
  }

  function resize() {
    const nextWidth = hero.clientWidth;
    const nextHeight = hero.clientHeight;
    if (nextWidth === width && nextHeight === height) return;
    const nextSmallScreen = nextWidth <= 760;
    if (!nodes.length || smallScreen !== nextSmallScreen) {
      smallScreen = nextSmallScreen;
      createGeometry();
    }
    width = nextWidth;
    height = nextHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }

  hero.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const bounds = hero.getBoundingClientRect();
    pointer.x = event.clientX - bounds.left;
    pointer.y = event.clientY - bounds.top;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1000; });
  motionButton.addEventListener('click', () => { userPaused = !userPaused; updateMotion(); });
  reducedMotion.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', updateMotion);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updateMotion();
  }).observe(hero);
  new ResizeObserver(resize).observe(hero);
  resize();
  updateMotion();
})();
