// Generic data layer: Firebase (Firestore + Auth) when configured, otherwise a localStorage
// demo mode that syncs across tabs of the same browser (each tab is a separate "phone").
// Paths are "collection/docId". Patches may use dotted keys ("votes.r1.uid.o") and the
// SERVER_TIME / DELETE sentinels.
import { FIREBASE_CONFIG } from "./config.js";

export const SERVER_TIME = "__server_time__";
export const DELETE = "__delete__";

export function isFirebaseConfigured() {
  return !!FIREBASE_CONFIG.apiKey;
}

export async function createStore({ anonymous = false } = {}) {
  return isFirebaseConfigured() ? firebaseStore(anonymous) : localStore();
}

/* ---------------- Firebase ---------------- */

async function firebaseStore(anonymous) {
  const base = "https://www.gstatic.com/firebasejs/10.12.2/";
  const [appMod, fs, au] = await Promise.all([
    import(base + "firebase-app.js"),
    import(base + "firebase-firestore.js"),
    import(base + "firebase-auth.js"),
  ]);
  const app = appMod.initializeApp(FIREBASE_CONFIG);
  const db = fs.getFirestore(app);
  const auth = au.getAuth(app);

  await new Promise((resolve) => {
    const off = au.onAuthStateChanged(auth, () => {
      off();
      resolve();
    });
  });
  if (anonymous && !auth.currentUser) await au.signInAnonymously(auth);

  const ref = (path) => fs.doc(db, ...path.split("/"));
  const plain = (v) => {
    if (v && typeof v.toMillis === "function") return v.toMillis();
    if (Array.isArray(v)) return v.map(plain);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
    return v;
  };
  const toPlain = (snap) => ({ id: snap.id, ...plain(snap.data({ serverTimestamps: "estimate" })) });
  const toWrite = (patch) =>
    Object.fromEntries(
      Object.entries(patch).map(([k, v]) => [k, v === SERVER_TIME ? fs.serverTimestamp() : v === DELETE ? fs.deleteField() : v])
    );

  return {
    mode: "firebase",
    get uid() {
      return auth.currentUser?.uid || null;
    },
    onAuth(cb) {
      return au.onAuthStateChanged(auth, (u) => cb(u && !u.isAnonymous ? u : null));
    },
    adminSignIn: (email, password) => au.signInWithEmailAndPassword(auth, email, password),
    adminSignOut: () => au.signOut(auth),

    onDoc(path, cb) {
      return fs.onSnapshot(
        ref(path),
        (s) => cb(s.exists() ? toPlain(s) : null),
        (err) => (console.warn(path, err), cb(null))
      );
    },
    onCollection(name, cb) {
      return fs.onSnapshot(fs.collection(db, name), (qs) => cb(qs.docs.map(toPlain)));
    },
    async getDoc(path) {
      const s = await fs.getDoc(ref(path));
      return s.exists() ? toPlain(s) : null;
    },
    async getCollection(name) {
      return (await fs.getDocs(fs.collection(db, name))).docs.map(toPlain);
    },
    set: (path, data, merge = false) => fs.setDoc(ref(path), toWrite(data), { merge }),
    update: (path, patch) => fs.updateDoc(ref(path), toWrite({ ...patch, updatedAt: SERVER_TIME })),
    remove: (path) => fs.deleteDoc(ref(path)),
    // ops: [{ op: "set" | "update" | "delete", path, data }]
    async batch(ops) {
      for (let i = 0; i < ops.length; i += 400) {
        const b = fs.writeBatch(db);
        for (const o of ops.slice(i, i + 400)) {
          if (o.op === "set") b.set(ref(o.path), toWrite(o.data), { merge: !!o.merge });
          else if (o.op === "update") b.update(ref(o.path), toWrite({ ...o.data, updatedAt: SERVER_TIME }));
          else b.delete(ref(o.path));
        }
        await b.commit();
      }
    },
    // fn(currentDocOrNull) returns a patch for an existing doc (or throws to abort).
    transact(path, fn) {
      return fs.runTransaction(db, async (tx) => {
        const s = await tx.get(ref(path));
        const patch = fn(s.exists() ? toPlain(s) : null);
        if (patch) tx.update(ref(path), toWrite({ ...patch, updatedAt: SERVER_TIME }));
        return patch;
      });
    },
  };
}

/* ---------------- Local demo mode ---------------- */

function localStore() {
  const uid = sessionStorage.getItem("gl:uid") || "tab" + Math.random().toString(36).slice(2, 10);
  sessionStorage.setItem("gl:uid", uid);
  const key = (col) => `gl:${col}`;
  const readCol = (col) => {
    try {
      return JSON.parse(localStorage.getItem(key(col))) || {};
    } catch {
      return {};
    }
  };
  const subs = new Map(); // col -> Set(cb)
  const emit = (col) => {
    const docs = readCol(col);
    subs.get(col)?.forEach((cb) => cb(docs));
  };
  window.addEventListener("storage", (e) => {
    if (e.key === null) [...subs.keys()].forEach(emit);
    else if (e.key.startsWith("gl:")) emit(e.key.slice(3));
  });
  const subscribe = (col, cb) => {
    if (!subs.has(col)) subs.set(col, new Set());
    subs.get(col).add(cb);
    cb(readCol(col));
    return () => subs.get(col).delete(cb);
  };
  const split = (path) => path.split("/");
  const resolve = (v) => (v === SERVER_TIME ? Date.now() : v);
  const applyPatch = (obj, patch) => {
    const out = structuredClone(obj);
    for (const [path, raw] of Object.entries(patch)) {
      const v = resolve(raw);
      const parts = path.split(".");
      let cur = out;
      for (const p of parts.slice(0, -1)) cur = cur[p] = cur[p] && typeof cur[p] === "object" ? cur[p] : {};
      if (v === DELETE) delete cur[parts.at(-1)];
      else cur[parts.at(-1)] = v;
    }
    return out;
  };
  const resolveDeep = (data) => applyPatch({}, data);
  // Apply many writes, then emit once per touched collection.
  const write = (ops) => {
    const cache = {};
    for (const o of ops) {
      const [col, id] = split(o.path);
      cache[col] ??= readCol(col);
      if (o.op === "delete") delete cache[col][id];
      else if (o.op === "set") cache[col][id] = o.merge ? applyPatch(cache[col][id] || {}, o.data) : resolveDeep(o.data);
      else {
        if (!cache[col][id]) throw new Error("NOT_FOUND");
        cache[col][id] = applyPatch(cache[col][id], { ...o.data, updatedAt: SERVER_TIME });
      }
    }
    for (const [col, docs] of Object.entries(cache)) localStorage.setItem(key(col), JSON.stringify(docs));
    Object.keys(cache).forEach(emit);
  };

  return {
    mode: "local",
    uid,
    onAuth(cb) {
      cb({ email: "local demo" });
      return () => {};
    },
    adminSignIn: async () => {},
    adminSignOut: async () => {},

    onDoc(path, cb) {
      const [col, id] = split(path);
      return subscribe(col, (docs) => cb(docs[id] ? { id, ...docs[id] } : null));
    },
    onCollection(name, cb) {
      return subscribe(name, (docs) => cb(Object.entries(docs).map(([id, d]) => ({ id, ...d }))));
    },
    async getDoc(path) {
      const [col, id] = split(path);
      const d = readCol(col)[id];
      return d ? { id, ...d } : null;
    },
    async getCollection(name) {
      return Object.entries(readCol(name)).map(([id, d]) => ({ id, ...d }));
    },
    async set(path, data, merge = false) {
      write([{ op: "set", path, data, merge }]);
    },
    async update(path, patch) {
      write([{ op: "update", path, data: patch }]);
    },
    async remove(path) {
      write([{ op: "delete", path }]);
    },
    async batch(ops) {
      write(ops);
    },
    async transact(path, fn) {
      const [col, id] = split(path);
      const d = readCol(col)[id];
      const patch = fn(d ? { id, ...d } : null);
      if (patch) write([{ op: "update", path, data: patch }]);
      return patch;
    },
  };
}
