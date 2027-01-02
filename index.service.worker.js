// Küçük dosyaları saklar: internet yokken de açılsın. Büyük oyun verisine karışmaz (onu yukle.js saklar). SURUM ve DOSYA'yı mobil/web-bol.js yazar.
const SURUM = '43c-b25019648ee4', DOSYA = ["./", "yukle.js?0e626eba9d44", "hafif.js?644032153154", "index.js?94cf4581a4b6", "index.jpg", "index.180x180.png", "index.audio.worklet.js", "index.audio.position.worklet.js", "index.manifest.json"], AD = 'batti-kucuk-' + SURUM;
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(AD).then((c) => c.addAll(DOSYA.map((d) => new Request(d, { cache: 'reload' })))).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
	const l = await caches.keys(), ilk = l.filter((k) => k.startsWith('Battı 21-sw-cache-'));   // ilk sürümün saklayıcısı: eski oyunu tutuyor
	await Promise.all(l.filter((k) => k !== AD && k !== 'batti-veri').map((k) => caches.delete(k)));
	await self.clients.claim();
	if (ilk.length) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener('fetch', (e) => {
	const u = new URL(e.request.url);
	if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/veri/')) return;
	const sayfa = e.request.mode === 'navigate', ad = sayfa ? './' : u.pathname.split('/').pop() + u.search;
	if (!sayfa && !DOSYA.includes(ad)) return;
	e.respondWith((async () => {
		const c = await caches.open(AD);
		if (!sayfa) return (await c.match(ad)) || fetch(e.request);
		// sayfa: önce ağ (yeni sürüm varsa o gelsin), 5 saniyede gelmezse saklanan
		const sakli = await c.match('./');
		if (!sakli) return fetch(e.request);
		return Promise.race([fetch(e.request).then((r) => (r.ok ? r : sakli)).catch(() => sakli), new Promise((r) => setTimeout(() => r(sakli), 5000))]);
	})());
});
