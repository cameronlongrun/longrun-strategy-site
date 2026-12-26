/* The hero and footer pictures. A photograph is graded to newsprint grey with
   film grain, two running lines are laid over it, and the hero carries the big
   LONGRUN. Blocks under the cursor slide, then ease home. If WebGL or the
   photograph is missing, the page keeps its plain dark ground and HTML word. */
(() => {
  // Photos from Pexels: hero 41244775, crowd 10313674
  const src = (id, w) => `assets/photos/${id}-${w}.jpg`;
  // photo id, 0 mirrors it, width to fetch on phone and laptop, then per shape: [point on photo, where it sits on screen, photo height in screens]
  const SCENES = {
    hero: { id: 'hero', flip: 1, fade: [.5, .38], px: [1100, 1800], wide: [[.475, .52], [.50, .52], 2.15], tall: [[.475, .50], [.50, .40], 1.12] },
    crowd: { id: 'crowd', flip: 1, fade: [.74, .74], px: [1600, 2200], wide: [[.50, .50], [.50, .36], 1.42], tall: [[.46, .48], [.50, .36], 1.25] },
  };
  const FRAG = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D A,T,D,C;uniform vec2 R,F,S,aA;uniform float X,H,mode,crowd,smear,dpr,cell;
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
float h1(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
vec2 toA(vec2 q){return F+(q-S*R)*vec2(X,1)/(H*R.y*vec2(aA.x/aA.y,1));}
vec3 ph(vec2 u,float l){return textureLod(A,1.-abs(1.-mod(u,2.)),l).rgb;}
void main(){vec2 q=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
 if(mode<.5){vec2 g=texelFetch(D,ivec2(q/cell),0).rg;vec2 s=(q-g)/R;o=texture(C,vec2(s.x,1.-s.y));return;}
 vec2 p=q/R;float lod=max(log2(aA.y/(H*R.y)),0.);
 vec3 b=vec3(0);float w=0.,j=h1(q+1.);for(int i=0;i<48;i++){float s=(float(i)+j)/48.-.5,k=1.-abs(s)*.9;b+=ph(toA(q+vec2(smear,0)*s*R.y),lod+1.)*k;w+=k;}b/=w;
 float L=lum(mix(ph(toA(q),lod),b,mix(.35,.8,crowd)));
 float v=mix(.20+pow(L,.72)*.74,.08+pow(L,.95)*.98,crowd);
 v*=mix(.40,1.,smoothstep(.04,.26,p.y+crowd));
 v*=mix(.86,1.,crowd);
 vec4 t=texture(T,p);v*=1.-t.a;
 vec2 g=q/(1.5*dpr);v+=(vn(g)*.6+h1(floor(q/dpr))*.4-.5)*.17;
 vec3 c=vec3(v)*vec3(1.,.995,.98);
 c=mix(c,vec3(1.,.416,.239),t.g*.94);c=mix(c,vec3(.561,.706,1.),t.b*.94);
 c=mix(c,vec3(1),t.r);
 o=vec4(clamp(c,0.,1.),1);}`;

  const cv = document.createElement('canvas');
  let gl, U, texT, texD, texC;
  const wrap = (f) => {
    const p = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v);
    p(gl.TEXTURE_MIN_FILTER, f);
    p(gl.TEXTURE_MAG_FILTER, f === gl.NEAREST ? f : gl.LINEAR);
    p(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    p(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const bind = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); };

  function init() {
    gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
    if (!gl) throw new Error('WebGL 2 is not available');
    const prog = gl.createProgram();
    const vert = '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}';
    [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, text]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    });
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const loc = {};
    U = (n) => (loc[n] ??= gl.getUniformLocation(prog, n));
    ['A', 'T', 'D', 'C'].forEach((n, i) => gl.uniform1i(U(n), i));
    [texT, texD, texC] = [0, 0, 0].map(() => gl.createTexture());
  }

  const photos = {};
  const photo = (id, w) => (photos[id] ||= (async () => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = src(id, w); });
    const t = gl.createTexture();
    bind(0, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, i);
    gl.generateMipmap(gl.TEXTURE_2D);
    wrap(gl.LINEAR_MIPMAP_LINEAR);
    return { t, a: [i.naturalWidth, i.naturalHeight] };
  })());

  /* Drawn over the picture. red: the word, green and blue: the hero's running lines,
     alpha: how far to darken the picture. No canvas filter or letterSpacing here: Safari has neither */
  function overlay(box, name, sc, W, H, d) {
    const c = document.createElement('canvas');
    const k = c.getContext('2d', { willReadFrequently: true });
    c.width = W; c.height = H;
    const out = k.createImageData(W, H);
    const at = box.getBoundingClientRect();
    const lay = (ch, fn) => {
      c.width = W; k.fillStyle = '#000'; k.fillRect(0, 0, W, H);
      k.fillStyle = k.strokeStyle = '#fff'; fn();
      const x = k.getImageData(0, 0, W, H).data;
      for (let i = 0; i < x.length; i += 4) out.data[i + ch] = x[i];
    };
    const word = box.parentElement.querySelector('.wordmark');
    if (word) lay(0, () => {
      const r = word.getBoundingClientRect(), s = r.height * d / word.viewBox.baseVal.height;
      k.setTransform(s, 0, 0, s, (r.x - at.x) * d, (r.y - at.y) * d);
      k.fill(new Path2D(word.querySelector('path').getAttribute('d')));
    });
    const z = H > W ? .55 : 1, y = .915;
    if (name === 'hero') [[1, -.04, y - .04, 1.55, .0030], [2, -.10, y + .03, 1.38, .0033]].forEach(([ch, x0, y0, bend, len]) =>
      lay(ch, () => window.runningLine(k, { x: x0 * W, y: y0 * H, W, H, bend, step: H * len * z, seed: ch, wide: 1 })));
    /* One long fade that starts out of sight above the text and holds to the bottom edge */
    lay(3, () => {
      const text = box.parentElement.querySelector('h1, h2').getBoundingClientRect();
      const end = (text.y - at.y) * d, start = end - H * .34, deep = sc.fade[+(H > W)];
      const g = k.createLinearGradient(0, start, 0, end);
      for (let i = 0; i <= 8; i++) {
        const t = i / 8, v = Math.round(255 * deep * t * t * (3 - 2 * t));
        g.addColorStop(t, `rgb(${v},${v},${v})`);
      }
      k.fillStyle = g; k.fillRect(0, 0, W, H);
    });
    return out;
  }

  const CELL = 15;
  let live = null, raf = 0;
  async function render(box) {
    const name = box.dataset.scene, sc = SCENES[name];
    if (!gl) init();
    await Promise.all([document.fonts.load('700 40px Unbounded'), document.fonts.ready]);
    const P = await photo(sc.id, innerWidth < 700 ? sc.px[0] : sc.px[1]);
    const w = box.clientWidth, h = box.clientHeight;
    const d = Math.min(Math.max(devicePixelRatio || 1, 1.5), 2, 2400 / w), W = Math.round(w * d), H = Math.round(h * d);
    const L = h > w ? sc.tall : sc.wide, ov = overlay(box, name, sc, W, H, d);
    cancelAnimationFrame(raf); raf = 0; live = null;
    cv.width = W; cv.height = H; gl.viewport(0, 0, W, H);
    bind(0, P.t); bind(1, texT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, ov.data); wrap(gl.LINEAR);
    const cover = name === 'crowd' ? w * 1.01 * P.a[1] / (h * P.a[0]) : 0;
    const one = { H: Math.max(L[2], cover), X: sc.flip ? 1 : -1, mode: 1, crowd: +(name === 'crowd'), smear: name === 'hero' ? .03 : h > w ? .028 : .045, dpr: d, cell: CELL * d };
    const two = { R: [W, H], aA: P.a, F: L[0], S: L[1] };
    for (const n in one) gl.uniform1f(U(n), one[n]);
    for (const n in two) gl.uniform2f(U(n), ...two[n]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    bind(3, texC); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 0, 0, W, H, 0); wrap(gl.LINEAR);
    const c = box.querySelector('canvas') || box.appendChild(document.createElement('canvas'));
    c.width = W; c.height = H;
    const k = c.getContext('2d', { alpha: false });
    k.drawImage(cv, 0, 0);
    box.parentElement.classList.add('drawn');
    live = { box, k, d, W, H, gw: Math.ceil(w / CELL) + 1, gh: Math.ceil(h / CELL) + 1, f: null, x: null, y: null };
  }

  /* Cursor: each block remembers how far it was dragged and eases home */
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function stir(e) {
    const v = live;
    if (!v || still.matches || e.pointerType === 'touch') return;
    const b = v.box.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    if (y < 0 || y > b.height) { v.x = null; return; }
    if (v.x === null) { v.x = x; v.y = y; return; }
    const dx = x - v.x, dy = y - v.y, cx = x / CELL, cy = y / CELL, r = 118 / CELL;
    v.x = x; v.y = y; v.f ||= new Float32Array(v.gw * v.gh * 2);
    const cap = (n, m) => Math.max(-m, Math.min(m, n));
    for (let j = Math.max(0, cy - r | 0); j < Math.min(v.gh, cy + r + 1); j++) {
      for (let i = Math.max(0, cx - r | 0); i < Math.min(v.gw, cx + r + 1); i++) {
        const near = 1 - Math.hypot(i + .5 - cx, j + .5 - cy) / r;
        if (near <= 0) continue;
        const g = near * near * 1.5, n = (j * v.gw + i) * 2;
        v.f[n] = cap(v.f[n] + dx * g, 190);
        v.f[n + 1] = cap(v.f[n + 1] + dy * g * .45, 90);
      }
    }
    if (!raf) raf = requestAnimationFrame(settle);
  }
  function settle() {
    const v = live;
    raf = 0;
    if (!v || !v.f) return;
    let moving = false;
    for (let i = 0; i < v.f.length; i++) { v.f[i] *= .94; if (Math.abs(v.f[i]) < .4) v.f[i] = 0; else moving = true; }
    bind(2, texD);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, v.gw, v.gh, 0, gl.RG, gl.FLOAT, v.f.map((n) => n * v.d)); wrap(gl.NEAREST);
    gl.uniform1f(U('mode'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    v.k.drawImage(cv, 0, 0);
    if (moving) raf = requestAnimationFrame(settle);
  }
  addEventListener('pointermove', stir, { passive: true });

  /* One picture is live at a time: whichever is on screen */
  let queue = Promise.resolve();
  const seen = new Set();
  const draw = (box, again) => { queue = queue.then(() => (again || live?.box !== box) && render(box)).catch((e) => console.warn(e)); return queue; };
  const watch = new IntersectionObserver((list) => list.forEach((e) => {
    if (e.isIntersecting) { seen.add(e.target); draw(e.target); } else seen.delete(e.target);
  }), { rootMargin: '300px 0px' });
  document.querySelectorAll('.art').forEach((b) => watch.observe(b));
  // The hero opens the page, so draw it without waiting for the observer
  const first = document.querySelector('.hero .art');
  if (first && scrollY < innerHeight) { seen.add(first); draw(first); }
  let timer, width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width) return;   // phone toolbars change only the height
    width = innerWidth;
    clearTimeout(timer);
    timer = setTimeout(() => { document.querySelectorAll('.art').forEach((b) => { if (seen.has(b)) draw(b, true); }); }, 200);
  });
})();
