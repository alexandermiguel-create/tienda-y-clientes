// ============================================================
// CONEXIÓN entre la página del cliente y la del dueño.
// Las dos páginas usan las mismas funciones; aquí se decide si
// los datos viajan por Firebase o en modo de prueba.
// ============================================================
{
  const cfg = window.CONFIG_FIREBASE || {};
  const real = Boolean(cfg.apiKey && cfg.projectId);

  // Revisa un pedido recibido, porque cualquiera puede mandar datos raros
  const limpiar = (id, d) => ({
    id: String(id),
    nombre: String(d.nombre || '').slice(0, 60),
    tel: String(d.tel || '').replace(/\D/g, '').slice(0, 15),
    nota: String(d.nota || '').slice(0, 300),
    total: Number(d.total) || 0,
    estado: ['nuevo', 'aceptado', 'listo', 'entregado', 'rechazado'].includes(d.estado) ? d.estado : 'nuevo',
    f: typeof d.f === 'number' ? d.f : d.f?.toMillis?.() ?? Date.now(),
    items: (Array.isArray(d.items) ? d.items : []).slice(0, 40)
      .map(i => ({ id: String(i?.id || ''), n: String(i?.n || '').slice(0, 40), q: Number(i?.q) }))
      .filter(i => Number.isInteger(i.q) && i.q > 0 && i.q <= 999)
  });

  // ---------- MODO DE PRUEBA: guarda en este navegador ----------
  function dePrueba() {
    const CAT = 'tienda-prueba-catalogo', PED = 'tienda-prueba-pedidos', oyentes = [];
    const leer = (k, si) => { try { return JSON.parse(localStorage.getItem(k)) ?? si; } catch { return si; } };
    const avisar = k => oyentes.filter(o => o.k === k).forEach(o => o.fn());
    const escribir = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); avisar(k); };
    addEventListener('storage', e => avisar(e.key));          // avisa si cambió en la otra página
    const oir = (k, fn) => { oyentes.push({ k, fn }); fn(); };
    const lista = () => leer(PED, []).map(p => limpiar(p.id, p));
    return {
      sesion: cb => cb(true),
      entrar: async () => {}, salir: async () => {},
      catalogo: cb => oir(CAT, () => cb(leer(CAT, null))),
      publicar: async c => escribir(CAT, c),
      enviar: async p => {
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        escribir(PED, [{ ...p, id, estado: 'nuevo', f: Date.now() }, ...leer(PED, [])].slice(0, 100));
        return id;
      },
      miPedido: (id, cb) => oir(PED, () => cb(lista().find(p => p.id === id) || null)),
      pedidos: cb => oir(PED, () => cb(lista())),
      estado: async (id, estado) => escribir(PED, leer(PED, []).map(p => p.id === id ? { ...p, estado } : p))
    };
  }

  // ---------- MODO REAL: Firebase ----------
  function deFirebase() {
    const V = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
    const listo = Promise.all([import(V + 'app.js'), import(V + 'firestore.js'), import(V + 'auth.js')]).then(([a, f, u]) => {
      const app = a.initializeApp(cfg);
      return { f, u, db: f.getFirestore(app), auth: u.getAuth(app) };
    });
    // Escucha en vivo; devuelve una función para dejar de escuchar
    const vivo = (hacer, mal) => { let quitar, fin = false; listo.then(k => { if (!fin) quitar = hacer(k); }).catch(mal); return () => { fin = true; quitar?.(); }; };
    return {
      sesion: (cb, mal) => vivo(k => k.u.onAuthStateChanged(k.auth, x => cb(Boolean(x))), mal),
      entrar: async (correo, clave) => { const k = await listo; await k.u.signInWithEmailAndPassword(k.auth, correo, clave); },
      salir: async () => { const k = await listo; await k.u.signOut(k.auth); },
      catalogo: (cb, mal) => vivo(k => k.f.onSnapshot(k.f.doc(k.db, 'catalogo', 'actual'), d => cb(d.exists() ? d.data() : null), mal), mal),
      publicar: async c => { const k = await listo; await k.f.setDoc(k.f.doc(k.db, 'catalogo', 'actual'), c); },
      enviar: async p => { const k = await listo; return (await k.f.addDoc(k.f.collection(k.db, 'pedidos'), { ...p, estado: 'nuevo', f: k.f.serverTimestamp() })).id; },
      miPedido: (id, cb, mal) => vivo(k => k.f.onSnapshot(k.f.doc(k.db, 'pedidos', id), d => cb(d.exists() ? limpiar(d.id, d.data()) : null), mal), mal),
      pedidos: (cb, mal) => vivo(k => k.f.onSnapshot(k.f.query(k.f.collection(k.db, 'pedidos'), k.f.orderBy('f', 'desc'), k.f.limit(100)), s => cb(s.docs.map(d => limpiar(d.id, d.data()))), mal), mal),
      estado: async (id, estado) => { const k = await listo; await k.f.updateDoc(k.f.doc(k.db, 'pedidos', id), { estado }); }
    };
  }
  window.Conexion = { real, ...(real ? deFirebase() : dePrueba()) };
}
