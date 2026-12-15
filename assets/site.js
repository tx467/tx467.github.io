// All of the profile and research content lives in index.html.
(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const storageKey = 'xt-homepage-v2';
  const defaults = JSON.parse($('#tweak-defaults').textContent.replace(/\/\*EDITMODE-(BEGIN|END)\*\//g, ''));
  let preferences = defaults;
  try { preferences = {...defaults, ...JSON.parse(localStorage.getItem(storageKey))}; } catch {}
  function save(values) {
    preferences = { ...preferences, ...values };
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch {}
  }

  // Optional appearance settings used by the embedding editor.
  function appearance() {
    const {accent, density, fontPair} = preferences;
    root.dataset.accent = accent;
    root.dataset.density = density;
    root.dataset.fontPair = fontPair;
    if (fontPair !== 'default' && !$('#optional-fonts')) {
      const link = document.createElement('link');
      link.id = 'optional-fonts';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Fraunces:wght@400;500;600&family=Instrument+Serif&family=JetBrains+Mono&family=Newsreader:wght@400;500;600&display=swap';
      document.head.append(link);
    }
  }
  appearance();
  if (window.parent !== window) {
    const choices = {
      accent: ["marine","oxblood","forest","ink","cobalt","ochre","plum"],
      fontPair: ['default', 'fraunces', 'newsread', 'grotesk'],
      density: ['compact', 'comfortable', 'spacious']
    };
    const panel = document.createElement('details');
    panel.className = 'tweaks';
    panel.hidden = true;
    panel.open = true;
    const heading = document.createElement('summary');
    heading.textContent = 'Tweaks';
    panel.append(heading);
    for (const [key, values] of Object.entries(choices)) {
      const group = document.createElement('fieldset');
      const label = document.createElement('legend');
      label.textContent = key === 'fontPair' ? 'Font pairing' : key;
      group.append(label);
      for (const value of values) {
        const button = document.createElement('button');
        button.textContent = value;
        button.setAttribute('aria-pressed', preferences[key] === value);
        button.addEventListener('click', () => {
          const edits = {[key]: value};
          save(edits);
          appearance();
          group.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', item === button));
          window.parent.postMessage({type: '__edit_mode_set_keys', edits}, '*');
        });
        group.append(button);
      }
      panel.append(group);
    }
    document.body.append(panel);
    window.addEventListener('message', event => {
      if (event.source !== window.parent) return;
      if (event.data?.type === '__activate_edit_mode') panel.hidden = false;
      if (event.data?.type === '__deactivate_edit_mode') panel.hidden = true;
    });
    window.parent.postMessage({type: '__edit_mode_available'}, '*');
  }

  const modes = all('.theme button');
  function showMode(mode) {
    root.dataset.mode = mode;
    modes.forEach(button => button.setAttribute('aria-pressed', button.dataset.mode === mode));
  }
  showMode(preferences.mode === 'dark' ? 'dark' : 'light');
  $('.theme').hidden = false;
  modes.forEach(button => button.addEventListener('click', event => {
    const mode = button.dataset.mode;
    if (root.dataset.mode === mode) return;
    save({mode});
    if (reduced.matches || !document.startViewTransition) return showMode(mode);
    const {clientX: x, clientY: y} = event;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transition = document.startViewTransition(() => showMode(mode));
    transition.ready.then(() => root.animate({
      clipPath: ['circle(0 at ' + x + 'px ' + y + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)']
    }, { duration: 550, easing: 'cubic-bezier(.2,.6,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  }));

  const sections = all('main section');
  const nav = all('nav a');
  const progress = $('.progress');
  function scrollState() {
    const active = sections.filter(section => section.getBoundingClientRect().top < 140).pop() || sections[0];
    nav.forEach(link => {
      if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const distance = Math.max(1, root.scrollHeight - innerHeight);
    progress.style.transform = 'scaleX(' + Math.max(0, Math.min(1, scrollY / distance)) + ')';
  }
  addEventListener('scroll', scrollState, {passive: true});
  addEventListener('resize', scrollState);
  addEventListener('load', scrollState);

  // Keep every abstract available to readers without scripting.
  const papers = all('.papers article');
  const filters = {year: 'all', topic: 'all'};
  const controls = $('.filters');
  function expand(paper, open) {
    paper.classList.toggle('expanded', open);
    paper.querySelector('.abstract').hidden = !open;
    paper.querySelector('h3 button').setAttribute('aria-expanded', open);
  }
  for (const paper of papers) {
    const title = paper.querySelector('h3');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = title.textContent;
    button.setAttribute('aria-controls', paper.querySelector('.abstract').id);
    title.replaceChildren(button);
    function toggle() {
      const open = !paper.classList.contains('expanded');
      papers.forEach(other => expand(other, other === paper && open));
      if (paper.getBoundingClientRect().top < -60) paper.scrollIntoView({block: 'start'});
      scrollState();
    }
    button.addEventListener('click', toggle);
    paper.querySelector('.figure').addEventListener('click', toggle);
    paper.classList.add('interactive');
    expand(paper, false);

    if (navigator.clipboard?.writeText) {
      const copy = document.createElement('button');
      const citation = paper.querySelector('pre');
      copy.type = 'button';
      copy.className = 'copy';
      copy.textContent = 'Copy BibTeX';
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(citation.textContent);
          copy.textContent = 'Copied ✓';
        } catch {
          const selection = getSelection();
          selection.selectAllChildren(citation);
          copy.textContent = 'Selected for copying';
        }
        setTimeout(() => { copy.textContent = 'Copy BibTeX'; }, 1600);
      });
      citation.after(copy);
    }
  }
  function filterPapers() {
    for (const paper of papers) {
      paper.hidden = Object.entries(filters).some(([key, value]) => value !== 'all' && paper.dataset[key] !== value);
      if (paper.hidden) expand(paper, false);
    }
    $('.empty').hidden = papers.some(paper => !paper.hidden);
    for (const button of controls.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', filters[button.name] === button.value);
    }
    scrollState();
  }
  for (const key of Object.keys(filters)) {
    const group = document.createElement('div');
    const label = document.createElement('span');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Filter by ' + key);
    label.textContent = key + ':';
    group.append(label);
    const values = new Set(papers.map(paper => paper.dataset[key]));
    for (const value of ['all', ...values]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.name = key;
      button.value = value;
      button.textContent = value === 'all' ? 'ALL' : value;
      button.addEventListener('click', () => {
        filters[key] = value;
        filterPapers();
      });
      group.append(button);
    }
    controls.append(group);
  }
  controls.hidden = false;
  filterPapers();

  if ('IntersectionObserver' in window && !reduced.matches) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal');
          observer.unobserve(entry.target);
        }
      }
    });
    sections.slice(1).forEach(section => {
      if (section.getBoundingClientRect().top >= innerHeight) observer.observe(section);
    });
  }

  const portrait = $('.portrait');
  portrait.addEventListener('mousemove', event => {
    if (reduced.matches || innerWidth <= 760) return;
    const bounds = portrait.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    portrait.style.transform = 'perspective(600px) rotateY(' + x * 10 + 'deg) rotateX(' + y * -10 + 'deg) scale(1.02)';
  });
  portrait.addEventListener('mouseleave', () => { portrait.style.transform = ''; });

  function constellation() {
    const canvas = $('#constellation');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frame, color;
    let width = canvas.width = root.clientWidth || 1;
    let height = canvas.height = root.clientHeight || 1;
    const points = Array.from({length: 44}, () => ({
      x: Math.random() * width, y: Math.random() * height,
      vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22
    }));
    function resize() {
      const w = root.clientWidth, h = root.clientHeight;
      if (!w || !h || (w === width && h === height)) return;
      // Only move the centers. Radii, strokes and connection lengths stay in CSS pixels.
      for (const p of points) {
        p.x *= w / width;
        p.y *= h / height;
      }
      width = canvas.width = w;
      height = canvas.height = h;
    }
    function draw() {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      for (const p of points) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;
      }
      points.forEach((a, i) => {
        ctx.globalAlpha = .45;
        ctx.beginPath();
        ctx.arc(a.x, a.y, 1.3, 0, 2 * Math.PI);
        ctx.fill();
        for (let j = i + 1; j < points.length; j++) {
          const b = points[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d >= 130) continue;
          ctx.globalAlpha = (1 - d / 130) * .22;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      });
      frame = requestAnimationFrame(draw);
    }
    function update() {
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, width, height);
      if (reduced.matches || document.hidden) return;
      resize();
      color = getComputedStyle(root).getPropertyValue('--accent').trim();
      frame = requestAnimationFrame(draw);
    }
    update();
    new MutationObserver(update).observe(root, {attributes: true, attributeFilter: ['data-mode', 'data-accent']});
    document.addEventListener('visibilitychange', update);
    reduced.addEventListener('change', update);
    addEventListener('resize', resize);
  }
  constellation();
})();
