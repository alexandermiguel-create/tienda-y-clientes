// ============================================================
// ESTANTE 3D (Three.js). Lo usan la página del dueño y la del cliente.
// crearEstante(v, alTocar): v es la caja donde se dibuja y alTocar
// es lo que pasa cuando alguien toca un producto.
// ============================================================
window.crearEstante = (v, alTocar) => {
  let prods = [], pagina = 0, activo = () => false, letra = p => p.n;
  let escena, camara, render, mueble, cosas, texturas = [], volando = null;
  const COLORES = ['#e8431f', '#f5a800', '#7a2fa0', '#1677c8', '#e0457b', '#2e9447'];
  const calmado = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const dibujar = () => render && render.render(escena, camara);

  function textura(ancho, alto, pinta) {   // convierte un dibujo 2D en etiqueta
    const c = document.createElement('canvas'); c.width = ancho; c.height = alto;
    pinta(c.getContext('2d'), ancho, alto);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; texturas.push(t); return t;
  }
  function letrero(g, texto, x, y, ancho, tam) {
    do g.font = `${tam}px "Lilita One",Impact,sans-serif`; while (g.measureText(texto).width > ancho && --tam > 14);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, x, y, ancho);
  }
  function crearPieza(p, color, etiqueta) {
    const grupo = new THREE.Group(), mat = (c, r = .5) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const poner = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = o.receiveShadow = true; grupo.add(o); return o; };
    if (p.t === 'bolsa' || p.t === 'caja') {
      const bolsa = p.t === 'bolsa', alto = bolsa ? 1.45 : 1.25;
      const geo = new THREE.BoxGeometry(.8, alto, bolsa ? .5 : .46, bolsa ? 6 : 1, bolsa ? 12 : 1, bolsa ? 2 : 1);
      if (bolsa) {   // aplasta las orillas para que parezca bolsa inflada
        const v = geo.attributes.position;
        for (let i = 0; i < v.count; i++) { const y = Math.abs(v.getY(i)) / (alto / 2), x = Math.abs(v.getX(i)) / .4; v.setZ(i, v.getZ(i) * (1 - .9 * y ** 4) * (1 - .45 * x ** 4)); }
        geo.computeVertexNormals();
      }
      const lado = mat(color, bolsa ? .3 : .7), frente = new THREE.MeshStandardMaterial({ map: etiqueta, roughness: bolsa ? .3 : .7 });
      poner(geo, [lado, lado, lado, lado, frente, lado], alto / 2);
    } else {
      const bot = p.t === 'botella', r = bot ? .32 : .36;
      if (bot) {
        const perfil = [[0, 0], [.29, 0], [.32, .06], [.32, .85], [.13, 1.2], [.12, 1.36], [0, 1.36]].map(a => new THREE.Vector2(...a));
        poner(new THREE.LatheGeometry(perfil, 24), mat(color, .15), 0);
        poner(new THREE.CylinderGeometry(.15, .15, .15, 20), mat('#35100c'), 1.42);
      } else poner(new THREE.CylinderGeometry(r, r, 1, 28), new THREE.MeshStandardMaterial({ color: '#d5d8da', metalness: .5, roughness: .3 }), .5);
      const faja = poner(new THREE.CylinderGeometry(r + .006, r + .006, bot ? .5 : .82, 28, 1, true), new THREE.MeshStandardMaterial({ map: etiqueta, roughness: .5 }), bot ? .5 : .5);
      faja.rotation.y = Math.PI;
    }
    grupo.userData.id = p.id;
    return grupo;
  }
  function iniciar3D() {
    escena = new THREE.Scene();
    camara = new THREE.PerspectiveCamera(30, 1, .1, 100);
    render = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    render.setPixelRatio(Math.min(devicePixelRatio, 2));
    render.outputEncoding = THREE.sRGBEncoding;
    render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFSoftShadowMap;
    v.append(render.domElement);
    escena.add(new THREE.HemisphereLight('#fff6e6', '#8a4a2a', .75));
    const sol = new THREE.DirectionalLight('#fff1d6', .75);
    sol.position.set(-5, 10, 12); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.002;
    Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 9, bottom: -8 });
    escena.add(sol);
    mueble = new THREE.Group(); cosas = new THREE.Group(); escena.add(mueble); mueble.add(cosas);
    const tabla = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: .8 })); m.position.set(x, y, z); m.receiveShadow = m.castShadow = true; mueble.add(m); };
    tabla(9.4, 8.3, .15, 0, 3.55, -1.2, '#f3cf8e');
    for (const x of [-4.75, 4.75]) tabla(.2, 8.5, 2.6, x, 3.5, 0, '#b8702c');
    for (const y of [-.1, 2.5, 5.1, 7.7]) tabla(9.4, .2, 2.6, 0, y, 0, '#c9803a');
    // Girar arrastrando; un toque sin arrastrar elige el producto
    let x0 = null, giro = 0, movido = false; 
    v.onpointerdown = e => { x0 = e.clientX; giro = mueble.rotation.y; movido = false; };
    v.onpointermove = e => { if (x0 === null) return; const d = e.clientX - x0; if (Math.abs(d) > 6) movido = true; mueble.rotation.y = Math.max(-.7, Math.min(.7, giro + d / 260)); dibujar(); };
    v.onpointercancel = v.onpointerleave = () => x0 = null;
    v.onpointerup = e => {
      x0 = null; if (movido) return;
      const r = v.getBoundingClientRect(), rayo = new THREE.Raycaster();
      rayo.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camara);
      let o = rayo.intersectObjects(cosas.children, true)[0]?.object;
      while (o && !o.userData.id) o = o.parent;
      if (o) alTocar(o.userData.id);
    };
    mueble.rotation.y = -.22;
    const tamano = new ResizeObserver(() => {
      const w = v.clientWidth, h = v.clientHeight; if (!w || !h) return;
      render.setSize(w, h); camara.aspect = w / h;
      const t = Math.tan(Math.PI / 12), d = Math.max(4.75 / t, 5.1 / (t * camara.aspect)) + 1.6;
      camara.position.set(0, 5.6, d); camara.lookAt(0, 3.5, 0); camara.updateProjectionMatrix(); dibujar();
    });
    tamano.observe(v);
  }
  // Acomoda hasta 9 productos por estante y muestra hasta 6 piezas de cada uno
  function armarEstante() {
    if (!render) return;
    cosas.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => m.dispose()); } });
    cosas.clear(); texturas.forEach(t => t.dispose()); texturas = []; volando = null;
    prods.slice(pagina * 9, pagina * 9 + 9).forEach((p, i) => {
      const color = COLORES[(pagina * 9 + i) % COLORES.length], x = (i % 3 - 1) * 3.05, y = 5.2 - Math.floor(i / 3) * 2.6;
      const redondo = p.t === 'botella' || p.t === 'lata';
      const etiqueta = textura(256, 256, (g, w, h) => {
        g.fillStyle = color; g.fillRect(0, 0, w, h);
        g.fillStyle = '#fff6e0'; g.fillRect(0, h * .3, w, h * .4);
        g.fillStyle = '#35100c'; letrero(g, p.n, w / 2, h / 2, w * .88, 70);
      });
      etiqueta.encoding = THREE.sRGBEncoding;
      if (redondo) { etiqueta.wrapS = THREE.RepeatWrapping; etiqueta.repeat.x = 3; }
      for (let k = Math.min(p.q, 6) - 1; k >= 0; k--) {
        const pieza = crearPieza(p, color, etiqueta);
        pieza.position.set(x + (k % 3 - 1) * .88, y, k < 3 ? .6 : -.45); cosas.add(pieza);
      }
      const poca = p.q <= p.min, marcado = activo(p);
      const cartel = textura(512, 92, (g, w, h) => {
        g.fillStyle = marcado ? '#ffc72c' : poca ? '#b3150c' : '#fff'; g.fillRect(0, 0, w, h);
        g.fillStyle = poca && !marcado ? '#fff' : '#35100c'; letrero(g, p.q ? letra(p) : `${p.n}: agotado`, w / 2, h / 2 + 3, w * .92, 62);
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, .5), new THREE.MeshBasicMaterial({ map: cartel }));
      cartel.encoding = THREE.sRGBEncoding; m.position.set(x, y - .12, 1.33); m.userData.id = p.id; cosas.add(m);
    });
    dibujar();
  }
  // La pieza vendida salta hacia el frente y desaparece
  function animarVenta(p) {
    if (!render || calmado || Math.floor(prods.findIndex(x => x.id === p.id) / 9) !== pagina) return;
    const lugar = prods.findIndex(x => x.id === p.id), i = lugar % 9, t0 = performance.now();
    const g = crearPieza(p, COLORES[lugar % COLORES.length], null); cosas.add(g); volando = g;
    const x = (i % 3 - 1) * 3.05, y = 5.2 - Math.floor(i / 3) * 2.6;
    const paso = t => {
      if (volando !== g) return;
      const k = Math.min(1, Math.max(0, (t - t0) / 650));
      g.position.set(x, y + Math.sin(k * Math.PI) * 1.1 - k * k * 1.5, 1.5 + k * 3.5); g.rotation.y = k * 5; g.scale.setScalar(Math.max(.01, 1 - k ** 3));
      if (k === 1) { cosas.remove(g); volando = null; } else requestAnimationFrame(paso);
      dibujar();
    };
    requestAnimationFrame(paso);
  }
  try { iniciar3D(); } catch { render = null; v.innerHTML = '<p>El estante 3D no está disponible aquí, pero todo lo demás funciona normal.</p>'; }
  document.fonts?.load('40px "Lilita One"').then(armarEstante, () => {});
  return {
    // lista de productos, número de estante, cuál se marca y qué dice su letrero
    pintar(lista, pag, marcar, texto) { prods = lista; pagina = pag; activo = marcar; letra = texto; armarEstante(); },
    animar: animarVenta
  };
};
