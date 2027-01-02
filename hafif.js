// Tarayıcı sürümünü iPhone belleğine sığdıran ara katman (31 Aralık 2026). Oyundan önce çalışır, yalnız ekran kartına giden çağrılara bakar.
// 1) Ekran keskinliği en çok 2 kat: 3 katlık iPhone'da görünür fark yok, bellek yarıdan az.
// 2) Godot her yeni harfte 1024'lük harf tahtasını baştan yolluyor (açılışta 5.126 kez). Burada bekletilir, çizimden hemen önce son hali bir kez gider.
// 3) İki boyutlu oyunda derinlik tamponu kullanılmaz ama her levhaya ayrılır: ayrılmaz.
(() => {
	const DPR = Math.min(window.devicePixelRatio || 1, window.BATTI_DPR || 2);
	Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => DPR });
	if (typeof WebGL2RenderingContext === 'undefined') return;
	const P = WebGL2RenderingContext.prototype, ti = P.texImage2D, bt = P.bindTexture, gp = P.getParameter, ps = P.pixelStorei;
	const T2 = 0x0DE1, LA = 0x190A, DS = 0x88F0, BAG = 0x8069, HIZA = 0x0CF5;
	const bek = new Map(), bos = [], sahte = new WeakSet();
	const yolla = (gl) => {
		const eski = gp.call(gl, BAG), h = gp.call(gl, HIZA);
		ps.call(gl, HIZA, 1);
		for (const [t, b] of bek) { bt.call(gl, T2, t); ti.call(gl, T2, 0, LA, b.w, b.h, 0, b.f, b.t, b.d, 0); bos.push(b.d); }
		bek.clear();
		while (bos.length > 3) bos.shift();
		bt.call(gl, T2, eski); ps.call(gl, HIZA, h);
	};
	P.texImage2D = function (...a) {
		if (a[0] === T2 && a.length > 8) {
			if (a[2] === LA && a[1] === 0 && a[8] && a[8].BYTES_PER_ELEMENT === 1) {
				const t = gp.call(this, BAG), n = a[3] * a[4] * 2, o = a[9] || 0;
				let b = bek.get(t);
				if (!b || b.d.length !== n) { const i = bos.findIndex((x) => x.length === n); b = { d: i < 0 ? new Uint8Array(n) : bos.splice(i, 1)[0] }; bek.set(t, b); }
				b.w = a[3]; b.h = a[4]; b.f = a[6]; b.t = a[7]; b.d.set(a[8].subarray(o, o + n));
				return;
			}
			if (a[2] === DS && !a[8]) { sahte.add(gp.call(this, BAG)); a[3] = a[4] = 1; }
		}
		return ti.apply(this, a);
	};
	const fb = P.framebufferTexture2D;
	P.framebufferTexture2D = function (h, e, tt, t, l) { if (t && sahte.has(t)) return; return fb.call(this, h, e, tt, t, l); };
	const dt = P.deleteTexture;
	P.deleteTexture = function (t) { bek.delete(t); return dt.call(this, t); };
	for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'generateMipmap', 'texSubImage2D', 'copyTexSubImage2D', 'blitFramebuffer']) {
		const e = P[f];
		P[f] = function (...a) { if (bek.size) yolla(this); return e.apply(this, a); };
	}
})();
