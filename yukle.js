// Battı 21'in tarayıcı yükleyicisi (31 Aralık 2026). BATTI = {surum, parca: [[ad, boy], ...], boy, wasm, wasmBoy, wasmInen}: mobil/web-bol.js yazar.
// Oyun verisi parça parça iner. Kopan parça yeniden denenir, inen parça telefonda saklanır; ekran kilitlense de kaldığı yerden sürer.
// Sayfa açılırken ya da oyunda çökerse (iPhone belleği dolunca sayfayı kapatır) bir sonraki açılış daha hafif kipte olur.
const $ = (k) => document.getElementById(k), bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const DEFTER = 'batti-acilis', KIPLER = [2, 1.5, 1.1];   // kip -> ekran keskinliği
const oku = () => { try { return JSON.parse(localStorage.getItem(DEFTER)) || {}; } catch (e) { return {}; } };
const yaz = (o) => { try { localStorage.setItem(DEFTER, JSON.stringify(Object.assign(oku(), o))); } catch (e) { /* gizli sekme */ } };
const once = oku();
let kip = once.surum === BATTI.surum ? once.kip || 0 : 0, coktu = 0;
if (once.surum === BATTI.surum && (once.adim === 'açılış' || once.adim === 'oyun')) { coktu = (once.coktu || 0) + 1; kip = Math.min(KIPLER.length - 1, kip + 1); }
yaz({ surum: BATTI.surum, kip, coktu, adim: 'indirme' });
window.BATTI_DPR = KIPLER[kip];
const ios = /OS (\d+[_\d]*) like Mac/.exec(navigator.userAgent), surucu = ios ? 'iOS ' + ios[1].replace(/_/g, '.') : (/Android [\d.]+/.exec(navigator.userAgent) || [''])[0];
$('kunye').textContent = [BATTI.surum, surucu, kip ? 'hafif kip ' + kip : '', coktu ? 'çökme ' + coktu : ''].filter(Boolean).join(' · ');

// Çentik payını oyun buradan okur (ortak/web.gd): [üst, alt, ekran eni] css pikseli
window.battiPay = () => { const s = getComputedStyle($('olcu')); return JSON.stringify([parseFloat(s.paddingTop) || 0, parseFloat(s.paddingBottom) || 0, window.innerWidth]); };
for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });

// iPhone her dokunuşa yeni bir numara verir (1701, 1702...), Android en küçük boş numarayı (ilk parmak hep 0). Oyun ilk parmağı 0 bekliyor: numaralar Android düzenine çevrilir.
// Yoksa harita ve sayfalar iPhone'da hiçbir dokunuşu duymuyordu (2 Ocak 2027). index.js'deki çağrıyı mobil/web-bol.js yazar. tip: 0 bastı, 1 kalktı, 2 sürüklüyor
const parmak = [];
window.battiParmak = (olay, d, tip) => {
	if (tip === 0) { const l = Array.from(olay.touches, (q) => q.identifier); parmak.forEach((k, i) => { if (!l.includes(k)) parmak[i] = null; }); }
	let i = parmak.indexOf(d.identifier);
	if (i < 0) { i = parmak.indexOf(null); if (i < 0) i = parmak.length; parmak[i] = d.identifier; }
	if (tip === 1) parmak[i] = null;
	return i;
};

const hata = (y) => { if (!$('status')) return; $('yazi').textContent = y; $('cubuk').hidden = true; $('tekrar').hidden = false; $('kunye').hidden = true; $('yazi').style.bottom = 'calc(80px + var(--alt))'; };
$('tekrar').onclick = () => { yaz({ adim: 'indirme', coktu: 0 }); location.reload(); };
// oyun açıldı (ana.gd hazir): bundan sonra ekrandayken kapanırsa çökmüş sayılır
let oyunda = false;
window.battiHazir = () => { oyunda = true; yaz({ adim: document.hidden ? 'arka' : 'oyun', coktu: 0 }); };
document.addEventListener('visibilitychange', () => { if (oyunda) yaz({ adim: document.hidden ? 'arka' : 'oyun' }); });
window.addEventListener('pagehide', () => yaz({ adim: 'arka' }));
// ekran kartı belleği biterse görüntü son karede donar: kayıt zaten yazılı, sayfa kendini yeniden açar
$('canvas').addEventListener('webglcontextlost', () => {
	yaz({ kip: Math.min(KIPLER.length - 1, kip + 1), adim: 'arka' });
	const y = () => { if (!document.hidden) setTimeout(() => location.reload(), 600); };
	document.addEventListener('visibilitychange', y); y();
});

let inen = {}, sonYazi = 0;
const goster = (not) => {
	const top = BATTI.boy + BATTI.wasmInen, a = Object.values(inen).reduce((x, y) => x + y, 0), MB = (x) => Math.round(x / 1048576);
	$('dol').style.width = (100 * a / top).toFixed(1) + '%';
	if (not) { $('yazi').textContent = not; sonYazi = Date.now() + 1500; } else if (Date.now() > sonYazi) $('yazi').textContent = a < top ? `Oyun indiriliyor: ${MB(a)} / ${MB(top)} MB` : 'Açılıyor…';
};
// parça adı içeriğinin parmak izidir (sha-256'nın ilk 12 hanesi). Safari akışın sonunu çok seyrek de olsa bozuk verebiliyor (31 Aralık denemesinde bir kez oldu, oyun %66'da kaldı): tutmayan parça yeniden iner
const saglam = async (ad, v) => {
	if (!window.crypto || !crypto.subtle) return true;
	const h = new Uint8Array(await crypto.subtle.digest('SHA-256', v));
	return ad.includes([...h.subarray(0, 6)].map((x) => x.toString(16).padStart(2, '0')).join(''));
};
// bir dosyayı hedef diziye indirir; 20 saniye veri gelmezse ya da bağlantı koparsa yeniden dener
async function indir(ad, hedef, agirlik) {
	for (let den = 0; ; den++) {
		const k = new AbortController();
		let son = Date.now(), n = 0;
		const gozcu = setInterval(() => { if (Date.now() - son > 20000) k.abort(); }, 1000);
		try {
			const r = await fetch(ad, { signal: k.signal, cache: den ? 'reload' : 'default' });
			if (!r.ok) throw new Error('sunucu ' + r.status);
			const o = r.body.getReader();
			for (;;) {
				const { done, value } = await o.read();
				if (done) break;
				if (n + value.length > hedef.length) throw new Error('boyu tutmuyor');
				hedef.set(value, n); n += value.length; son = Date.now();
				inen[ad] = agirlik * n / hedef.length; goster();
			}
			if (n !== hedef.length) throw new Error('eksik geldi');
			if (!await saglam(ad, hedef)) throw new Error('bozuk geldi');
			return;
		} catch (e) {
			console.warn('indirme', ad, den, e && e.message);
			inen[ad] = 0;
			if (den >= 30 || (den >= 3 && /sunucu 4/.test(e.message))) throw new Error('Bağlantı kurulamadı (' + e.message + ')');
			goster('Bağlantı koptu, yeniden deneniyor…');
			await Promise.race([bekle(Math.min(6000, 600 * (den + 1))), new Promise((r) => { document.addEventListener('visibilitychange', r, { once: true }); window.addEventListener('online', r, { once: true }); })]);
		} finally { clearInterval(gozcu); }
	}
}
async function getir(depo, ad, hedef, agirlik) {
	const v = depo && await depo.match(ad).catch(() => null);
	if (v) {
		const b = await v.arrayBuffer().catch(() => null);
		if (b && b.byteLength === hedef.length) { hedef.set(new Uint8Array(b)); if (await saglam(ad, hedef)) { inen[ad] = agirlik; goster(); return; } }
		await depo.delete(ad).catch(() => {});
	}
	await indir(ad, hedef, agirlik);
	if (depo) await depo.put(ad, new Response(hedef)).catch((e) => console.warn('saklanamadı', e && e.message));
}
async function battiBaslat() {
	try {
		if (coktu >= 3) return hata('Oyun bu telefonda belleğe sığmadı. Öteki sekme ve uygulamaları kapatıp yeniden dene. (' + $('kunye').textContent + ')');
		const eksik = Engine.getMissingFeatures({ threads: false });
		if (eksik.length) return hata('Bu tarayıcıda ' + eksik.join(', ') + ' yok. Telefonun yazılımını güncellemen gerekebilir. (' + surucu + ')');
		if (navigator.serviceWorker) navigator.serviceWorker.register(GODOT_CONFIG.serviceWorker || 'index.service.worker.js').catch(() => {});
		let kilit = null;
		if (navigator.wakeLock) navigator.wakeLock.request('screen').then((k) => { kilit = k; }, () => {});   // inerken ekran kararmasın
		const depo = window.caches ? await caches.open('batti-veri').catch(() => null) : null;
		goster();
		// önce büyük veri, aynı anda üç parça; hepsi tek dizide birikir
		const veri = new Uint8Array(BATTI.boy), sira = [];
		let y = 0;
		for (const [ad, boy] of BATTI.parca) { sira.push([ad, veri.subarray(y, y + boy)]); y += boy; }
		const hepsi = sira.slice(), isci = async () => { for (let q; (q = sira.shift());) await getir(depo, q[0], q[1], q[1].length); };
		await Promise.all([isci(), isci(), isci()]);
		for (const q of hepsi) for (let i = 0; !await saglam(q[0], q[1]); i++) { if (i > 3) throw new Error('veri bozuk'); await getir(depo, q[0], q[1], q[1].length); }
		let wasm = new Uint8Array(BATTI.wasmBoy);
		await getir(depo, BATTI.wasm, wasm, BATTI.wasmInen);
		if (depo) { const kal = new Set([BATTI.wasm, ...BATTI.parca.map((p) => p[0])].map((a) => new URL(a, location.href).href)); depo.keys().then((l) => l.forEach((q) => { if (!kal.has(q.url)) depo.delete(q); })).catch(() => {}); }
		if (kilit) kilit.release().catch(() => {});
		$('yazi').textContent = 'Açılıyor…';
		yaz({ adim: 'açılış' });
		const f = window.fetch;
		window.fetch = (a, ...b) => { if (String(a).endsWith('.wasm')) { const w = wasm; wasm = null; window.fetch = f; return Promise.resolve(new Response(w, { headers: { 'content-type': 'application/wasm' } })); } return f(a, ...b); };
		const motor = new Engine(Object.assign({}, GODOT_CONFIG, { serviceWorker: '', args: ['--main-pack', 'index.pck'] }));
		await motor.init('index');
		await motor.preloadFile(veri.buffer, 'index.pck');
		await motor.start({});
		$('status').remove();
	} catch (e) {
		console.error(e);
		yaz({ adim: 'indirme' });
		hata('Oyun açılamadı: ' + (e && e.message || e) + ' (' + $('kunye').textContent + ')');
	}
}
