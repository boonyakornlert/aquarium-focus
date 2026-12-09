// Firebase adapter
// The app was first built as a Claude artifact and talks to its backend through
// claude.use("db" | "user" | "sample"). This file provides the same interface on
// top of Firebase: Firestore for saves and shared tanks, Auth for accounts, and
// Firebase AI Logic (Gemini) for the sheet summary and AI schedule.

const CFG = window.FIREBASE_CONFIG;
const V = window.FIREBASE_SDK_VERSION || "13.2.0";
const CDN = `https://www.gstatic.com/firebasejs/${V}/`;

function done(v) { window.__fbResolve && window.__fbResolve(v); }

async function start() {
  if (!CFG || !CFG.apiKey) { done(null); return; }

  const [appM, authM, fsM] = await Promise.all([
    import(CDN + "firebase-app.js"),
    import(CDN + "firebase-auth.js"),
    import(CDN + "firebase-firestore.js"),
  ]);
  const app = appM.initializeApp(CFG);

  // App Check (required by Firebase AI Logic)
  if (window.RECAPTCHA_ENTERPRISE_SITE_KEY) {
    try {
      const acM = await import(CDN + "firebase-app-check.js");
      acM.initializeAppCheck(app, {
        provider: new acM.ReCaptchaEnterpriseProvider(window.RECAPTCHA_ENTERPRISE_SITE_KEY),
        isTokenAutoRefreshEnabled: true,
      });
    } catch (e) { console.warn("App Check", e); }
  }

  /* ---------- auth ---------- */
  const auth = authM.getAuth(app);
  // finishing a Google redirect sign-in can hang on some setups: never wait more than 4 s
  try {
    await Promise.race([authM.getRedirectResult(auth), new Promise((r) => setTimeout(r, 4000))]);
  } catch (e) { console.warn("redirect", e); }
  const user = await new Promise((res) => {
    const off = authM.onAuthStateChanged(auth, (u) => { off(); res(u); });
  });
  if (!user) {
    try { await authM.signInAnonymously(auth); } catch (e) { console.warn("anon sign-in", e); }
  }
  accountButton(auth, authM);

  /* ---------- firestore (same shape as claude db) ---------- */
  const fs = fsM.getFirestore(app);
  const wrap = (s) => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: { fromCache: !!(s.metadata && s.metadata.fromCache) } });
  const Q = (base, cons) => ({
    orderBy: (f, d) => Q(base, [...cons, fsM.orderBy(f, d)]),
    limit: (n) => Q(base, [...cons, fsM.limit(n)]),
    get: async () => { const s = await fsM.getDocs(fsM.query(base, ...cons)); return { docs: s.docs.map(wrap) }; },
  });
  const db = {
    doc: (p) => ({
      get: async () => wrap(await fsM.getDoc(fsM.doc(fs, p))),
      set: (o) => fsM.setDoc(fsM.doc(fs, p), o),
      delete: () => fsM.deleteDoc(fsM.doc(fs, p)),
    }),
    collection: (p) => Q(fsM.collection(fs, p), []),
  };
  const userNs = { id: async () => (auth.currentUser ? auth.currentUser.uid : null) };

  /* ---------- AI (lazy) ---------- */
  let aiP = null;
  const getModels = () => aiP || (aiP = (async () => {
    const aiM = await import(CDN + "firebase-ai.js");
    const ai = aiM.getAI(app, { backend: new aiM.GoogleAIBackend() });
    const model = window.GEMINI_MODEL || "gemini-3.8-flash";
    return {
      text: aiM.getGenerativeModel(ai, { model }),
      json: aiM.getGenerativeModel(ai, { model, generationConfig: { responseMimeType: "application/json" } }),
    };
  })());
  const blobPart = (b) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onloadend = () => res({ inlineData: { data: String(r.result).split(",")[1], mimeType: b.type || "image/jpeg" } });
    r.onerror = rej;
    r.readAsDataURL(b);
  });
  const errCode = (e) => {
    const m = String((e && (e.message || e.code)) || "");
    if (/free tier is not available|billing/i.test(m)) return { code: "billing", message: m };
    if (/\b429\b|quota|RESOURCE_EXHAUSTED|rate limit/i.test(m)) return { code: "rate_limited", message: m };
    if (/app-check|permission|403/i.test(m)) return { code: "not_granted", message: m };
    return { code: "error", message: m };
  };
  async function run(kind, input, opts = {}) {
    const m = (await getModels())[kind];
    const prompt = typeof input === "string" ? input : input.map((x) => x.content).join("\n\n");
    const parts = [prompt];
    for (const b of opts.images || []) parts.push(await blobPart(b));
    try {
      const r = await m.generateContent(parts);
      return r.response.text();
    } catch (e) { console.warn("AI", e); throw errCode(e); }
  }
  const sample = async (input, opts) => ({ text: await run("text", input, opts), truncated: false });
  sample.json = async (input, opts) => {
    const t = await run("json", input, opts);
    try { return JSON.parse(t); } catch (e) {
      const m = t.match(/[\[{][\s\S]*[\]}]/);
      if (m) return JSON.parse(m[0]);
      throw { code: "error", message: "bad json" };
    }
  };
  sample.limits = async () => ({ images: true });

  const ns = { db, user: userNs, sample };
  done({ use: (n) => ns[n] || null });
}

/* small account button in the header: anonymous until you sign in with Google */
function accountButton(auth, authM) {
  const pills = document.querySelector(".pills");
  if (!pills) return;
  const b = document.createElement("button");
  b.className = "pill";
  const paint = () => {
    const u = auth.currentUser;
    b.textContent = u && !u.isAnonymous ? (u.displayName || u.email || "บัญชี").split(" ")[0].slice(0, 10) : "เข้าสู่ระบบ";
    b.setAttribute("aria-label", u && !u.isAnonymous ? "บัญชี Google ที่ใช้อยู่" : "เข้าสู่ระบบด้วย Google เพื่อซิงก์ข้อมูล");
  };
  paint();
  b.onclick = async () => {
    const u = auth.currentUser;
    if (u && !u.isAnonymous) {
      if (b.dataset.arm && Date.now() - +b.dataset.arm < 3000) { await authM.signOut(auth); location.reload(); return; }
      b.dataset.arm = Date.now(); b.textContent = "แตะอีกครั้งเพื่อออก"; setTimeout(paint, 3000); return;
    }
    const prov = new authM.GoogleAuthProvider();
    try {
      // keep the anonymous progress by linking it to the Google account
      if (u && u.isAnonymous) await authM.linkWithPopup(u, prov);
      else await authM.signInWithPopup(auth, prov);
      location.reload();
    } catch (e) {
      if (e && e.code === "auth/credential-already-in-use") {
        // this Google account already has data: switch to it
        const cred = authM.GoogleAuthProvider.credentialFromError(e);
        if (cred) await authM.signInWithCredential(auth, cred);
        else await authM.signInWithPopup(auth, prov);
        location.reload();
      } else if (e && /popup/.test(e.code || "")) {
        await authM.signInWithRedirect(auth, prov);
      } else console.warn("sign-in", e);
    }
  };
  pills.prepend(b);
}

start().catch((e) => { console.warn("firebase", e); done(null); });
