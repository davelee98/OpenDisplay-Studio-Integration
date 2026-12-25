//#region src/tree.ts
var e = {
	x: 0,
	y: 0
}, t = (e) => e.kind === "container", n = (e) => e.kind === "container" && e.grouped, r = (e) => t(e) && e.layoutRules !== void 0 && "display" in e.layoutRules, i = (e) => e !== void 0 && r(e), a = (e, t) => i(t) ? e : e.toReversed(), o = (e, n, r, i) => {
	for (let [a, s] of e.entries()) {
		if (s.id === n) return {
			item: s,
			parent: r,
			siblings: e,
			index: a,
			offset: i
		};
		if (t(s)) {
			let e = o(s.children, n, s, {
				x: i.x + s.x,
				y: i.y + s.y
			});
			if (e) return e;
		}
	}
}, s = (t, n) => o(t, n, void 0, e), c = (e, t) => s(e, t)?.item, l = (e) => e.flatMap((e) => t(e) ? [e, ...l(e.children)] : [e]), u = (e) => l(e).length, d = (e, t) => {
	let n = [], r = s(e, t)?.parent;
	for (; r;) n.push(r), r = s(e, r.id)?.parent;
	return n;
}, f = (e, t, n) => t === n || d(e, t).some((e) => e.id === n), p = (e, t) => ({
	...e,
	x: e.x + t.x,
	y: e.y + t.y
}), m = (e, t, n) => t >= e.x && t < e.x + e.width && n >= e.y && n < e.y + e.height, h = (e, t) => e.x < t.x + t.width && t.x < e.x + e.width && e.y < t.y + t.height && t.y < e.y + e.height, g = (n, r, i, a, o) => {
	let c = s(n.items, r);
	if (!c || i !== void 0 && f(n.items, i, r)) return;
	c.siblings.splice(c.index, 1);
	let l = i === void 0 ? void 0 : s(n.items, i), u = l && t(l.item) ? l.item : void 0, d = l && u ? {
		x: l.offset.x + u.x,
		y: l.offset.y + u.y
	} : e, p = u ? u.children : n.items;
	a(c.item, c.offset.x - d.x, c.offset.y - d.y), p.splice(o ?? p.length, 0, c.item);
}, _ = (e, t) => {
	let n = s(e.items, t);
	n && n.siblings.splice(n.index, 1);
}, v = (e, n, r, i) => {
	let a = r === void 0 ? void 0 : s(e.items, r), o = a && t(a.item) ? a.item.children : e.items;
	o.splice(i ?? o.length, 0, n);
}, y = (e, t) => {
	let n = t.map((t) => s(e, t));
	return n.length === 0 || n.some((e) => !e) || new Set(n.map((e) => e?.parent?.id)).size !== 1 ? !1 : { parentId: n[0]?.parent?.id };
}, ee = (e, t) => {
	let n = new Set(t);
	return l(e).filter((e) => n.has(e.id)).map((e) => e.id);
}, b = (e, t, n) => {
	let r = [...d(e, t)].reverse(), i = n ? /* @__PURE__ */ new Set([n, ...d(e, n).map((e) => e.id)]) : /* @__PURE__ */ new Set();
	return r.find((e) => e.grouped && !i.has(e.id))?.id ?? t;
}, x = (e, t, n) => {
	let r = s(e, t);
	if (r) return {
		target: r,
		index: i(r.parent) === (n === "after") ? r.index + 1 : r.index
	};
}, te = (e, t, n, r, i) => {
	if (t === n || f(e.items, n, t)) return;
	let a = s(e.items, t);
	if (!a || !s(e.items, n)) return;
	a.siblings.splice(a.index, 1);
	let o = x(e.items, n, r);
	if (!o) return;
	let { target: c, index: l } = o, u = c.offset;
	i(a.item, a.offset.x - u.x, a.offset.y - u.y), c.siblings.splice(l, 0, a.item);
}, ne = (t) => t.flatMap((t) => re({
	item: t,
	offset: e,
	depth: 0,
	arranged: !1,
	concealed: t.hidden
})), re = (e) => {
	let { item: n, offset: i, depth: a, arranged: o, concealed: s } = e;
	return t(n) ? [e, ...n.children.flatMap((e) => re({
		item: e,
		offset: {
			x: i.x + n.x,
			y: i.y + n.y
		},
		parent: n,
		depth: a + 1,
		arranged: o || r(n),
		concealed: s || e.hidden
	}))] : [e];
}, ie = (e, t) => e.concealed ? void 0 : t(e.item, !0), ae = (e, n, i) => {
	let a = n ? s(e, n) : void 0;
	if (!a || !t(a.item)) return {
		x: 0,
		y: 0
	};
	let o = d(e, a.item.id).some(r) ? i[a.item.id] : void 0;
	if (o) return {
		x: o.x,
		y: o.y
	};
	let { x: c, y: l } = ae(e, a.parent?.id, i);
	return {
		x: c + a.item.x,
		y: l + a.item.y
	};
}, oe = (e, n) => {
	if (t(e.item)) return e.arranged ? ie(e, n) : {
		x: e.offset.x + e.item.x,
		y: e.offset.y + e.item.y,
		width: e.item.width,
		height: e.item.height
	};
}, se = (e, t, n) => {
	let r = t?.layoutRules;
	if (!r || !("display" in r)) return e;
	let i = "direction" in r && r.direction === "column";
	if (r.display === "masonry" || i) {
		let t = Math.min(n, e.height / 4);
		return {
			...e,
			y: e.y + t,
			height: e.height - 2 * t
		};
	}
	let a = Math.min(n, e.width / 4);
	return {
		...e,
		x: e.x + a,
		width: e.width - 2 * a
	};
}, ce = (e, n, i, a, o, s, c = 0) => {
	let l = new Set(o ? [o, ...d(e, o).map((e) => e.id)] : []), u = ne(e).filter((o) => {
		let u = oe(o, s);
		if (!u || !t(o.item) || o.concealed) return !1;
		let d = r(o.item) && o.item.children.some(({ id: e }) => a.includes(e));
		return o.item.locked && !d || o.item.grouped && !l.has(o.item.id) || a.some((t) => f(e, o.item.id, t)) ? !1 : m(se(u, o.parent, c), n, i);
	}), p = u[u.length - 1]?.item;
	return p && t(p) ? p : void 0;
}, le = (e, t) => {
	let n = s(e.items, t.id);
	n && (n.siblings[n.index] = t);
}, ue = (e, t) => e.filter((e) => t.has(e.id)), de = (e, t) => new Map(t.flatMap((t) => {
	let n = s(e.items, t);
	return n ? [[n.siblings, n.parent]] : [];
})), fe = (e, t) => {
	let n = new Set(t), r = de(e, t);
	for (let e of r.keys()) me(e, n, "end");
}, pe = (e, t) => {
	let n = new Set(t), r = de(e, t);
	for (let e of r.keys()) me(e, n, "start");
}, me = (e, t, n) => {
	let r = ue(e, t), i = e.filter((e) => !t.has(e.id));
	e.splice(0, e.length, ...n === "end" ? [...i, ...r] : [...r, ...i]);
}, he = (e, t, n) => {
	let r = new Set(t), a = de(e, t);
	for (let [e, t] of a) {
		let a = i(t) === (n === "down"), o = a ? 1 : -1, s = e.map((e, t) => t);
		for (let t of a ? s.reverse() : s) {
			let n = e[t], i = e[t + o];
			n && i && r.has(n.id) && !r.has(i.id) && (e[t] = i, e[t + o] = n);
		}
	}
}, ge = (e, t) => {
	let n = s(e, t);
	if (!n) return;
	let { siblings: r, parent: i, item: o } = n;
	return {
		place: a(r, i).indexOf(o) + 1,
		count: r.length
	};
}, _e = {
	w: !0,
	h: !0,
	min_w: !0,
	min_h: !0,
	max_w: !0,
	max_h: !0,
	aspect_ratio: !0
}, ve = {
	..._e,
	grow: !0,
	shrink: !0,
	align_self: !0
}, ye = {
	..._e,
	span: !0,
	row_span: !0
}, be = {
	flex: ve,
	grid: ye,
	masonry: _e
}, xe = {
	...ve,
	...ye
}, Se = (e) => e in xe, Ce = (e, t) => Se(e) && !(t && e in be[t]), we = (e) => t(e) && e.layoutRules && "display" in e.layoutRules ? e.layoutRules.display : void 0, Te = (e, n) => {
	for (let r of e) {
		let e = we(r);
		!n && !e && delete r.layoutRules;
		for (let e of Object.keys(r.layoutRules ?? {})) Ce(e, n) && Reflect.deleteProperty(r.layoutRules ?? {}, e);
		t(r) && Te(r.children, e);
	}
}, Ee = [
	"place",
	"align",
	"size",
	"fields",
	"rules",
	"request"
], De = /* @__PURE__ */ new Set([
	"copy",
	"cut",
	"paste",
	"paste-here",
	"duplicate",
	"delete-item",
	"rename",
	"toggle-hidden",
	"toggle-locked",
	"enter-group",
	"exit-group",
	"undo",
	"redo",
	"deselect",
	"save",
	"toggle-code",
	"zoom-in",
	"zoom-out",
	"zoom-reset",
	"show-shortcuts"
]), Oe = /* @__PURE__ */ new Set([
	"structure",
	"bring-to-front",
	"send-to-back",
	"move-up",
	"move-down"
]), ke = /* @__PURE__ */ new Set([
	"nudge-left",
	"nudge-right",
	"nudge-up",
	"nudge-down"
]), Ae = /* @__PURE__ */ new Set([
	...ke,
	"nudge-left-snap",
	"nudge-right-snap",
	"nudge-up-snap",
	"nudge-down-snap"
]), je = (e) => Ee.some((t) => t === e), Me = {
	x: "place",
	y: "place",
	x_start: "place",
	y_start: "place",
	x_end: "place",
	y_end: "place",
	points: "place",
	rotation: "place",
	width: "size",
	height: "size"
}, Ne = (e) => Me[e] ?? "fields", Pe = (e) => Se(e) ? "request" : "rules", Fe = (e, i, a = () => !0) => {
	let o = /* @__PURE__ */ new Set(), s = /* @__PURE__ */ new Set(), c = /* @__PURE__ */ new Set(), l = /* @__PURE__ */ new Set(), u = /* @__PURE__ */ new Set(), d = {
		place: /* @__PURE__ */ new Set(),
		align: /* @__PURE__ */ new Set(),
		size: /* @__PURE__ */ new Set(),
		fields: /* @__PURE__ */ new Set(),
		rules: /* @__PURE__ */ new Set(),
		request: /* @__PURE__ */ new Set()
	}, f, p = ne(e);
	for (let { item: e, parent: m, arranged: h, concealed: g } of p.reverse()) {
		let p = r(e);
		h && s.add(e.id), (h || p) && (o.add(e.id), g ? u.add(e.id) : h && i && !i[e.id] && (f ??= a(), f && u.add(e.id))), o.has(e.id) && m && o.add(m.id);
		let _ = m !== void 0 && r(m);
		_ && (c.add(e.id), e.locked && l.add(e.id)), (_ || h && !p) && (d.place.add(e.id), d.size.add(e.id), _ || d.fields.add(e.id)), _ || d.request.add(e.id), h && d.align.add(e.id), (!t(e) || n(e)) && d.rules.add(e.id);
	}
	let m = (e) => s.has(e), h = (e) => !o.has(e), g = (e) => !e.some(m) || e.length === 1 && !e.some((e) => l.has(e) || u.has(e)), _ = (e) => c.has(e) ? !l.has(e) && !u.has(e) : !m(e);
	return {
		withoutFrame: (e) => u.has(e),
		isInOrder: (e) => c.has(e),
		isArranged: m,
		isAbsolute: h,
		allows(e, t) {
			if (je(e)) return t.every((t) => !d[e].has(t));
			if (De.has(e)) return !0;
			let n = ke.has(e) && t.length > 0 && t.every((e) => c.has(e));
			return Oe.has(e) || n ? t.every((e) => !l.has(e)) : e === "drag" ? g(t) : e === "resize" ? t.every(_) : Ae.has(e) ? !t.some(m) : t.every(h);
		}
	};
}, Ie = (e, t, n) => n === "inside" ? t : s(e, t)?.parent?.id, Le = "visible", Re = (e) => typeof e == "string" && (e.includes("{{") || e.includes("{%")), ze = (e) => {
	let t = e.trim();
	if (!t.startsWith("{{") || !t.endsWith("}}")) return !1;
	let n = t.slice(2, -2);
	return ![
		"{{",
		"}}",
		"{%",
		"%}"
	].some((e) => n.includes(e));
}, Be = "\\", Ve = (e) => `'${e.replaceAll(Be, "\\\\").replaceAll("'", `${Be}'`)}'`, He = (e) => typeof e == "string" ? `{{ ${Ve(e)} }}` : typeof e == "boolean" || typeof e == "number" ? `{{ ${e} }}` : "{{ none }}", Ue = ({ expressions: e = {} }, t) => t?.fields.filter(({ key: t }) => t in e) ?? [], We = (e, t) => {
	let { expressions: n = {} } = e, r = n[Le];
	if (r !== void 0 && !ze(r)) return {
		field: Le,
		wrapperHelps: !1
	};
	if (e.kind !== "primitive") return;
	let { primitive: i } = e, a = Ue(e, t.find(({ type: e }) => e === i.type)).find(({ key: e, shape: t }) => t === "points" || t === "coordinate" && !ze(n[e]));
	return a && {
		field: a.key,
		wrapperHelps: !1
	};
}, Ge = (e, t) => {
	let n = We(e, t);
	if (n || e.kind !== "primitive") return n;
	let { primitive: r } = e, i = t.find(({ type: e }) => e === r.type);
	if (!i?.automaticPlacement) return {
		field: "type",
		wrapperHelps: !0
	};
	if ("rotation" in r && r.rotation) return {
		field: "rotation",
		wrapperHelps: !0
	};
	let a = Ue(e, i).find(({ key: e, shape: t }) => e === "rotation" || t === "coordinate");
	return a && {
		field: a.key,
		wrapperHelps: !0
	};
}, S = (e, t, n) => Math.max(t, Math.min(n, e)), Ke = (e, t, n = 0) => n + Math.round((e - n) / t) * t, qe = [
	"nw",
	"n",
	"ne",
	"e",
	"se",
	"s",
	"sw",
	"w"
], Je = (e) => e.includes("e") || e.includes("w"), Ye = (e) => e.includes("n") || e.includes("s"), Xe = (e, t, n, r) => r ? Ke(e, t, n) : Math.round(e), Ze = (e) => {
	if (e.startHandle) return e.originalEnd - e.areaStart;
	if (e.endHandle) return e.areaEnd - e.originalStart;
	let t = Math.min(e.originalCenter - e.areaStart, e.areaEnd - e.originalCenter);
	return Math.max(1, t * 2);
}, Qe = (e, t, n, r, i) => e ? n + r - i : t ? n : n + (r - i) / 2, $e = ({ bounds: e, handle: t, deltaX: n, deltaY: r, minimumWidth: i, minimumHeight: a, area: o, snapOrigin: s = o, maximumSize: c, preserveAspect: l, snapSize: u, snapEnabled: d }) => {
	let f = c?.width ?? Infinity, p = c?.height ?? Infinity, m = o.x + o.width, h = o.y + o.height, g = e.x, _ = e.y, v = e.x + e.width, y = e.y + e.height, ee = g + e.width / 2, b = _ + e.height / 2, x = g, te = _, ne = v, re = y;
	if (t.includes("w") && (x = Xe(g + n, u, s.x, d)), t.includes("e") && (ne = Xe(v + n, u, s.x, d)), t.includes("n") && (te = Xe(_ + r, u, s.y, d)), t.includes("s") && (re = Xe(y + r, u, s.y, d)), t.includes("w") && (x = S(x, Math.max(o.x, v - f), v - i)), t.includes("e") && (ne = S(ne, g + i, Math.min(m, g + f))), t.includes("n") && (te = S(te, Math.max(o.y, y - p), y - a)), t.includes("s") && (re = S(re, _ + a, Math.min(h, _ + p))), !l) return {
		x: Math.round(x),
		y: Math.round(te),
		width: Math.round(ne - x),
		height: Math.round(re - te)
	};
	let ie = e.width / Math.max(1, e.height), ae = Math.max(i, ne - x), oe = Math.max(a, re - te), se = Math.abs(ae - e.width) / Math.max(1, e.width), ce = Math.abs(oe - e.height) / Math.max(1, e.height), le, ue;
	Je(t) && (!Ye(t) || se >= ce) ? (le = ae, ue = le / ie) : (ue = oe, le = ue * ie);
	let de = Math.min(f, Ze({
		startHandle: t.includes("w"),
		endHandle: t.includes("e"),
		originalStart: g,
		originalEnd: v,
		originalCenter: ee,
		areaStart: o.x,
		areaEnd: m
	})), fe = Math.min(p, Ze({
		startHandle: t.includes("n"),
		endHandle: t.includes("s"),
		originalStart: _,
		originalEnd: y,
		originalCenter: b,
		areaStart: o.y,
		areaEnd: h
	})), pe = Math.max(i / Math.max(1, e.width), a / Math.max(1, e.height)), me = Math.min(de / Math.max(1, e.width), fe / Math.max(1, e.height)), he = S(Math.max(le / Math.max(1, e.width), ue / Math.max(1, e.height)), Math.min(pe, me), me);
	return le = Math.max(1, Math.round(e.width * he)), ue = Math.max(1, Math.round(e.height * he)), x = t.includes("w") ? v - le : t.includes("e") ? g : ee - le / 2, te = t.includes("n") ? y - ue : t.includes("s") ? _ : b - ue / 2, x = S(Math.round(x), o.x, m - le), te = S(Math.round(te), o.y, h - ue), {
		x,
		y: te,
		width: le,
		height: ue
	};
}, et = (e, t, n, r) => {
	let i = Qe(r.includes("w"), r.includes("e"), e.x, e.width, t), a = Qe(r.includes("n"), r.includes("s"), e.y, e.height, n);
	return {
		x: Math.round(i),
		y: Math.round(a),
		width: t,
		height: n
	};
}, tt = {
	l: 0,
	m: .5,
	r: 1
}, nt = {
	a: 0,
	t: 0,
	m: .5,
	s: .8,
	b: 1,
	d: 1
}, rt = (e, t) => {
	let n = e && e.length === 2 ? e : t;
	return {
		x: tt[n[0]] ?? 0,
		y: nt[n[1]] ?? 0
	};
}, it = (e, t, n, r) => ({
	x: Math.round(e - n.width * r.x),
	y: Math.round(t - n.height * r.y),
	width: n.width,
	height: n.height
}), at = (e) => "x_end" in e, ot = 21, st = "lt", ct = "lm", lt = "la", ut = .62, dt = 1.25, ft = (e) => [
	"text",
	"multiline",
	"qrcode",
	"debug_grid"
].includes(e.type), pt = (e, t) => {
	let n = e.split("\n"), r = Math.max(...n.map((e) => e.length));
	return {
		width: Math.max(t, Math.round(r * t * ut)),
		height: Math.max(1, Math.round(n.length * t * dt))
	};
}, mt = (e, t) => {
	let n = pt(e.value, e.size), r = t ?? {
		width: e.max_width ? Math.min(n.width, e.max_width) : n.width,
		height: n.height
	};
	return it(e.x, e.y, r, rt(e.anchor, st));
}, ht = (e, t) => {
	let n = e.value.replaceAll("\n", "").split(e.delimiter), r = (n.length - 1) * e.offset_y, i = Math.max(...n.map((e) => e.length)), a = t ?? {
		width: Math.max(e.size, Math.round(i * e.size * ut)),
		height: Math.round(e.size * dt) + r
	}, o = rt(e.anchor, ct), s = a.height - r;
	return {
		x: Math.round(e.x - a.width * o.x),
		y: Math.round(e.y - s * o.y),
		width: a.width,
		height: a.height
	};
}, gt = (e) => it(e.x, e.y, {
	width: e.size,
	height: e.size
}, rt(e.anchor, lt)), _t = (e) => e.size + (e.spacing ?? Math.floor(e.size / 4)), vt = {
	right: {
		x: 1,
		y: 0
	},
	left: {
		x: -1,
		y: 0
	},
	down: {
		x: 0,
		y: 1
	},
	up: {
		x: 0,
		y: -1
	}
}, yt = (e) => {
	let t = vt[e.direction], n = _t(e), r = rt(e.anchor, lt), i = {
		width: e.size,
		height: e.size
	}, a = it(e.x, e.y, i, r), o = it(e.x + t.x * n * (e.icons.length - 1), e.y + t.y * n * (e.icons.length - 1), i, r), s = Math.min(a.x, o.x), c = Math.min(a.y, o.y);
	return {
		x: s,
		y: c,
		width: Math.max(a.x, o.x) + e.size - s,
		height: Math.max(a.y, o.y) + e.size - c
	};
}, bt = (e) => ({
	x: Math.min(e.x_start, e.x_end),
	y: Math.min(e.y_start, e.y_end),
	width: Math.abs(e.x_end - e.x_start) + 1,
	height: Math.abs(e.y_end - e.y_start) + 1
}), xt = (e) => ({
	x: e.x - e.radius,
	y: e.y - e.radius,
	width: e.radius * 2 + 1,
	height: e.radius * 2 + 1
}), St = (e) => ({
	x: e.x_start,
	y: e.y_start,
	width: (e.x_repeat - 1) * (e.x_size + e.x_offset) + e.x_size + 1,
	height: (e.y_repeat - 1) * (e.y_size + e.y_offset) + e.y_size + 1
}), Ct = (e) => {
	let t = e.points.map(([e]) => e), n = e.points.map(([, e]) => e), r = Math.min(...t), i = Math.min(...n);
	return {
		x: r,
		y: i,
		width: Math.max(...t) - r + 1,
		height: Math.max(...n) - i + 1
	};
}, wt = (e, t) => {
	let n = t?.width ?? (ot + e.border * 2) * e.boxsize;
	return {
		x: e.x,
		y: e.y,
		width: n,
		height: n
	};
}, Tt = (e, t) => ({
	...e,
	width: Math.max(1, Math.round(e.width * t)),
	height: Math.max(1, Math.round(e.height * t))
}), Et = (e, t, n) => {
	if ((e.type === "text" || e.type === "multiline") && t.type === e.type) return Tt(n, t.size / e.size);
	if (e.type === "qrcode" && t.type === "qrcode") {
		let r = (n.width / e.boxsize - 2 * e.border + 2 * t.border) * t.boxsize;
		return {
			...n,
			width: r,
			height: r
		};
	}
	return n;
}, Dt = (e, t) => {
	switch (e.type) {
		case "text": return mt(e, t);
		case "multiline": return ht(e, t);
		case "rectangle":
		case "ellipse":
		case "line":
		case "progress_bar":
		case "plot": return bt(e);
		case "rectangle_pattern": return St(e);
		case "polygon": return Ct(e);
		case "circle":
		case "arc": return xt(e);
		case "icon": return gt(e);
		case "icon_sequence": return yt(e);
		case "qrcode": return wt(e, t);
		case "dlimg": return {
			x: e.x,
			y: e.y,
			width: e.xsize,
			height: e.ysize
		};
		case "debug_grid": return {
			x: 0,
			y: 0,
			width: t?.width ?? 1,
			height: t?.height ?? 1
		};
	}
}, Ot = (e, t, n) => {
	if (!("anchor" in e) || !("x" in e)) return;
	let r = Dt(e, n);
	e.anchor = t;
	let i = Dt(e, n);
	kt(e, r.x - i.x, r.y - i.y);
}, kt = (e, t, n) => {
	if (at(e)) {
		e.x_start += t, e.x_end += t, e.y_start += n, e.y_end += n;
		return;
	}
	switch (e.type) {
		case "rectangle_pattern":
			e.x_start += t, e.y_start += n;
			return;
		case "polygon":
			e.points = e.points.map(([e, r]) => [e + t, r + n]);
			return;
		case "debug_grid": return;
		default: e.x += t, e.y += n;
	}
}, At = 6, jt = 256, Mt = 8, Nt = (e, t) => t ? Math.max(1, Math.round(t.width / e.boxsize)) : 21 + e.border * 2, Pt = (e, t, n) => {
	let r = t / e.size, i = Dt(e, n);
	return {
		x: i.x,
		y: i.y,
		width: Math.max(1, Math.round(i.width * r)),
		height: Math.max(1, Math.round(i.height * r))
	};
}, Ft = (e, t) => {
	switch (e.type) {
		case "circle":
		case "arc": return {
			minimumWidth: 3,
			minimumHeight: 3,
			intrinsicAspect: !0
		};
		case "qrcode": {
			let n = Nt(e, t);
			return {
				minimumWidth: n,
				minimumHeight: n,
				intrinsicAspect: !0
			};
		}
		case "icon":
		case "icon_sequence": return {
			minimumWidth: Mt,
			minimumHeight: Mt,
			intrinsicAspect: !0
		};
		case "text":
		case "multiline": {
			let n = Pt(e, At, t);
			return {
				minimumWidth: n.width,
				minimumHeight: n.height,
				intrinsicAspect: !0
			};
		}
		case "line":
		case "dlimg": return {
			minimumWidth: 1,
			minimumHeight: 1,
			intrinsicAspect: !1
		};
		default: return {
			minimumWidth: 2,
			minimumHeight: 2,
			intrinsicAspect: !1
		};
	}
}, It = (e) => e.type !== "debug_grid", Lt = (e, { requested: t }, n) => {
	let r = t.x + t.width - 1, i = t.y + t.height - 1;
	if (e.type !== "line") {
		e.x_start = t.x, e.y_start = t.y, e.x_end = r, e.y_end = i;
		return;
	}
	let a = e.x_start <= e.x_end, o = e.y_start <= e.y_end;
	e.x_start = a ? t.x : r, e.x_end = a ? r : t.x, e.y_start = o ? t.y : i, e.y_end = o ? i : t.y, e.x_start === e.x_end && e.y_start === e.y_end && (e.x_end = Math.min(n - 1, e.x_start + 1));
}, Rt = (e, { requested: t, handle: n }) => {
	let r = Math.max(1, Math.floor((Math.min(t.width, t.height) - 1) / 2)), i = r * 2 + 1, a = et(t, i, i, n);
	e.x = a.x + r, e.y = a.y + r, e.radius = r;
}, zt = (e, { requested: t, handle: n, measured: r }) => {
	let i = Nt(e, r);
	e.boxsize = S(Math.floor(Math.min(t.width, t.height) / i), 1, 16);
	let a = i * e.boxsize, o = et(t, a, a, n);
	e.x = o.x, e.y = o.y;
}, Bt = (e, t, n) => kt(e, n.x - t.x, n.y - t.y), Vt = (e, { requested: t, before: n, handle: r }) => {
	let i = e.size, a = e.type === "icon" ? Math.min(t.width, t.height) / Math.max(1, i) : t.width / Math.max(1, n.width);
	e.size = S(Math.round(i * a), Mt, 256), e.type === "icon_sequence" && e.spacing !== null && (e.spacing = Math.round(e.spacing * e.size / i));
	let o = Dt(e);
	Bt(e, o, et(t, o.width, o.height, r));
}, Ht = (e, { requested: t, before: n, handle: r, measured: i }) => {
	let a = e.size, o = S(Math.round(a * t.width / Math.max(1, n.width)), At, jt), s = Pt(e, o, i);
	e.size = o, e.type === "multiline" && (e.offset_y = Math.max(1, Math.round(e.offset_y * o / a)));
	let c = Dt(e, s);
	Bt(e, c, et(t, c.width, c.height, r));
}, Ut = (e, t, n) => Math.max(1, Math.floor((e - 1 - (t - 1) * n) / t)), Wt = (e, { requested: t }) => {
	e.x_start = t.x, e.y_start = t.y, e.x_size = Ut(t.width, e.x_repeat, e.x_offset), e.y_size = Ut(t.height, e.y_repeat, e.y_offset);
}, Gt = (e, { requested: t, before: n }) => {
	let r = (t.width - 1) / Math.max(1, n.width - 1), i = (t.height - 1) / Math.max(1, n.height - 1);
	e.points = e.points.map(([e, a]) => [Math.round(t.x + (e - n.x) * r), Math.round(t.y + (a - n.y) * i)]);
}, Kt = (e, t) => {
	if (at(e)) {
		Lt(e, t, t.displayWidth);
		return;
	}
	switch (e.type) {
		case "circle":
		case "arc":
			Rt(e, t);
			return;
		case "qrcode":
			zt(e, t);
			return;
		case "icon":
		case "icon_sequence":
			Vt(e, t);
			return;
		case "text":
		case "multiline":
			Ht(e, t);
			return;
		case "rectangle_pattern":
			Wt(e, t);
			return;
		case "polygon":
			Gt(e, t);
			return;
		case "dlimg":
			e.x = t.requested.x, e.y = t.requested.y, e.xsize = t.requested.width, e.ysize = t.requested.height;
			return;
		case "debug_grid": return;
	}
}, qt = (e) => 2 * e, Jt = (e) => [-e, 2 * e], Yt = (e, t, n, r) => e === "display_width" ? r(t.width) : e === "display_height" ? r(t.height) : e === "display_shorter_side" ? r(Math.min(t.width, t.height)) : e ?? n, Xt = (e, t, n) => Yt(e, t, n, qt), Zt = (e, t, n) => Yt(e, t, n, (e) => e), Qt = (e, t) => e.default === void 0 ? e.nullable || e.optional ? null : 0 : e.shape !== "number" || typeof e.default != "number" ? structuredClone(e.default) : S(e.default, Zt(e.min, t, -Infinity), Zt(e.max, t, Infinity)), $t = (e, t, n) => {
	if (!Array.isArray(e)) return;
	let [r] = e, [i, a] = Array.isArray(r) ? r : [0, 0];
	e.forEach((r, o) => {
		Array.isArray(r) && (e[o] = [t + r[0] - i, n + r[1] - a]);
	});
}, en = (e, t, n) => {
	let { x: r, y: i, displayWidth: a, displayHeight: o } = n;
	switch (e.geometry) {
		case "canvas": return;
		case "pattern":
			t.x_start = r, t.y_start = i;
			return;
		case "points":
			$t(t.points, r, i);
			return;
		case "box":
		case "line": {
			let n = e.extent ?? {
				x: 0,
				y: 0
			};
			t.x_start = r, t.y_start = i, t.x_end = Math.min(a - 1, r + n.x), t.y_end = Math.min(o - 1, i + n.y);
			return;
		}
		default: t.x = r, t.y = i;
	}
}, tn = (e, t) => {
	if (!e) return;
	let n = {
		width: t.displayWidth,
		height: t.displayHeight
	}, r = { type: e.type };
	for (let t of e.fields) r[t.key] = Qt(t, n);
	return en(e, r, t), r;
}, nn = (e) => Math.sqrt(e.sx * e.sy), rn = (e, t, n) => Math.max(n, Math.round(e * t)), an = (e, t) => {
	let n = t.definitions.find((t) => t.type === e.primitive.type), r = { ...e.primitive };
	for (let e of n?.fields ?? []) {
		let n = r[e.key];
		if (e.shape === "points" && Array.isArray(n)) {
			r[e.key] = n.map(([e, n]) => [Math.round(e * t.sx), Math.round(n * t.sy)]);
			continue;
		}
		if (typeof n == "number") {
			if (e.shape === "coordinate") {
				r[e.key] = Math.round(n * (e.axis === "x" ? t.sx : t.sy));
				continue;
			}
			if (e.shape === "number" && e.unit === "px") {
				let i = e.min === 0 && n === 0 ? 0 : 1, a = Xt(e.max, t.display, Infinity);
				r[e.key] = S(rn(n, nn(t), i), i, a);
			}
		}
	}
	Object.assign(e.primitive, r), on(e);
}, on = (e) => {
	let t = e.primitive;
	if (at(t)) {
		if (t.type === "line") {
			t.x_start === t.x_end && t.y_start === t.y_end && (t.x_end += 1);
			return;
		}
		t.x_end <= t.x_start && (t.x_end = t.x_start + 1), t.y_end <= t.y_start && (t.y_end = t.y_start + 1);
	}
}, sn = (e, t) => {
	e.x = Math.round(e.x * t.sx), e.y = Math.round(e.y * t.sy), e.width = rn(e.width, t.sx, 1), e.height = rn(e.height, t.sy, 1);
}, cn = (e, t) => {
	if (e.kind === "primitive") {
		an(e, t);
		return;
	}
	if (e.kind === "widget") {
		sn(e.frame, t), e.layout.padding = rn(e.layout.padding, nn(t), 0);
		return;
	}
	if (sn(e, t), !r(e)) for (let n of e.children) cn(n, t);
}, ln = (e, t, n, r, i) => {
	let a = {
		sx: t,
		sy: n,
		definitions: r,
		display: i
	};
	for (let t of e.children) cn(t, a);
}, C = (e, t) => e.kind === "widget" ? e.frame : e.kind === "container" ? {
	x: e.x,
	y: e.y,
	width: e.width,
	height: e.height
} : Dt(e.primitive, ft(e.primitive) ? t : void 0), un = (e) => {
	let t = e.display.padding;
	return {
		x: t,
		y: t,
		width: e.display.width - t * 2,
		height: e.display.height - t * 2
	};
}, dn = (e, t, n) => n ? Ke(e, t.display.snapSize, t.display.padding) : Math.round(e), w = (e, t, n) => {
	if (e.kind === "widget") {
		e.frame.x += t, e.frame.y += n;
		return;
	}
	if (e.kind === "container") {
		e.x += t, e.y += n;
		return;
	}
	kt(e.primitive, t, n);
}, fn = (e, t, n) => {
	let r = un(t), i = C(e, n);
	w(e, S(i.x, r.x, Math.max(r.x, r.x + r.width - i.width)) - i.x, S(i.y, r.y, Math.max(r.y, r.y + r.height - i.height)) - i.y), e.kind === "widget" && (e.frame.width = Math.min(e.frame.width, r.width), e.frame.height = Math.min(e.frame.height, r.height)), e.kind === "container" && (e.width = Math.min(e.width, r.width), e.height = Math.min(e.height, r.height));
}, pn = (e, t) => {
	if (e.kind === "primitive") return;
	let n = e.kind === "widget" ? e.frame : e;
	n.x = S(n.x, ...Jt(t.width)), n.y = S(n.y, ...Jt(t.height));
}, mn = (e, t, n) => [e - n, e + t], hn = (e, t) => {
	let [n, r] = Jt(e.width), [i, a] = Jt(e.height), o = Math.min(n, t.x), s = Math.min(i, t.y), c = Math.max(r, t.x + t.width), l = Math.max(a, t.y + t.height);
	return {
		x: o,
		y: s,
		width: c - o,
		height: l - s
	};
}, gn = {
	width: 60,
	height: 48
}, _n = (e, t = gn, n) => e.kind === "widget" ? {
	minimumWidth: t.width,
	minimumHeight: t.height,
	intrinsicAspect: !1
} : e.kind === "container" ? {
	minimumWidth: 8,
	minimumHeight: 8,
	intrinsicAspect: !1
} : Ft(e.primitive, n), vn = {
	n: "ne",
	e: "se",
	s: "se",
	w: "sw"
}, yn = (e, t, n, r, i, a, o) => {
	let s = C(e, o.measured), { minimumWidth: c, minimumHeight: l, intrinsicAspect: u } = _n(e, o.minSize, o.measured), d = u ? vn[t] ?? t : t, f = $e({
		bounds: s,
		handle: d,
		deltaX: n,
		deltaY: r,
		minimumWidth: c,
		minimumHeight: l,
		area: hn(a.display, s),
		snapOrigin: un(a),
		maximumSize: {
			width: qt(a.display.width),
			height: qt(a.display.height)
		},
		preserveAspect: i || u,
		snapSize: a.display.snapSize,
		snapEnabled: o.snapEnabled
	});
	if (e.kind === "widget") {
		e.frame = f;
		return;
	}
	if (e.kind === "container") {
		Object.assign(e, {
			x: f.x,
			y: f.y,
			width: f.width,
			height: f.height
		}), e.grouped && ln(e, f.width / Math.max(1, s.width), f.height / Math.max(1, s.height), o.definitions ?? [], a.display);
		return;
	}
	It(e.primitive) && Kt(e.primitive, {
		requested: f,
		before: s,
		handle: d,
		measured: o.measured,
		displayWidth: a.display.width,
		displayHeight: a.display.height
	});
}, bn = (e, t, n, r, i, a) => {
	let o = structuredClone(e);
	if (o.locked) return o;
	let s = a.offset ?? {
		x: 0,
		y: 0
	};
	return w(o, s.x, s.y), xn(o, t, n, r, i, a), w(o, -s.x, -s.y), o;
}, xn = (e, t, n, r, i, a) => {
	if (t.mode === "resize") {
		yn(e, t.handle, n, r, t.shiftKey, i, a);
		return;
	}
	let o = C(e, a.measured), s = un(i), c = S(dn(o.x + n, i, a.snapEnabled), ...mn(s.x, s.width, o.width)), l = S(dn(o.y + r, i, a.snapEnabled), ...mn(s.y, s.height, o.height));
	w(e, c - o.x, l - o.y);
}, Sn = "{\n  \"bw\": {\n    \"schemes\": [\n      \"MONO\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  },\n  \"bwr\": {\n    \"schemes\": [\n      \"BWR\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      }\n    ]\n  },\n  \"bwy\": {\n    \"schemes\": [\n      \"BWY\"\n    ],\n    \"accent\": \"yellow\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      }\n    ]\n  },\n  \"bwry\": {\n    \"schemes\": [\n      \"BWRY\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      }\n    ]\n  },\n  \"spectra6\": {\n    \"schemes\": [\n      \"BWGBRY\",\n      \"BWGBRY_SPLIT\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      },\n      {\n        \"id\": \"blue\",\n        \"value\": \"blue\",\n        \"hex\": \"#0000ff\"\n      },\n      {\n        \"id\": \"green\",\n        \"value\": \"green\",\n        \"hex\": \"#00ff00\"\n      }\n    ]\n  },\n  \"seven_color\": {\n    \"schemes\": [\n      \"SEVEN_COLOR\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      },\n      {\n        \"id\": \"blue\",\n        \"value\": \"blue\",\n        \"hex\": \"#0000ff\"\n      },\n      {\n        \"id\": \"green\",\n        \"value\": \"green\",\n        \"hex\": \"#00ff00\"\n      },\n      {\n        \"id\": \"orange\",\n        \"value\": \"#ff8000\",\n        \"hex\": \"#ff8000\"\n      }\n    ]\n  },\n  \"grayscale4\": {\n    \"schemes\": [\n      \"GRAYSCALE_4\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"gray1\",\n        \"value\": \"#555555\",\n        \"hex\": \"#555555\"\n      },\n      {\n        \"id\": \"gray2\",\n        \"value\": \"#aaaaaa\",\n        \"hex\": \"#aaaaaa\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  },\n  \"grayscale16\": {\n    \"schemes\": [\n      \"GRAYSCALE_16\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"gray1\",\n        \"value\": \"#111111\",\n        \"hex\": \"#111111\"\n      },\n      {\n        \"id\": \"gray2\",\n        \"value\": \"#222222\",\n        \"hex\": \"#222222\"\n      },\n      {\n        \"id\": \"gray3\",\n        \"value\": \"#333333\",\n        \"hex\": \"#333333\"\n      },\n      {\n        \"id\": \"gray4\",\n        \"value\": \"#444444\",\n        \"hex\": \"#444444\"\n      },\n      {\n        \"id\": \"gray5\",\n        \"value\": \"#555555\",\n        \"hex\": \"#555555\"\n      },\n      {\n        \"id\": \"gray6\",\n        \"value\": \"#666666\",\n        \"hex\": \"#666666\"\n      },\n      {\n        \"id\": \"gray7\",\n        \"value\": \"#777777\",\n        \"hex\": \"#777777\"\n      },\n      {\n        \"id\": \"gray8\",\n        \"value\": \"#888888\",\n        \"hex\": \"#888888\"\n      },\n      {\n        \"id\": \"gray9\",\n        \"value\": \"#999999\",\n        \"hex\": \"#999999\"\n      },\n      {\n        \"id\": \"gray10\",\n        \"value\": \"#aaaaaa\",\n        \"hex\": \"#aaaaaa\"\n      },\n      {\n        \"id\": \"gray11\",\n        \"value\": \"#bbbbbb\",\n        \"hex\": \"#bbbbbb\"\n      },\n      {\n        \"id\": \"gray12\",\n        \"value\": \"#cccccc\",\n        \"hex\": \"#cccccc\"\n      },\n      {\n        \"id\": \"gray13\",\n        \"value\": \"#dddddd\",\n        \"hex\": \"#dddddd\"\n      },\n      {\n        \"id\": \"gray14\",\n        \"value\": \"#eeeeee\",\n        \"hex\": \"#eeeeee\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  }\n}\n", Cn = Symbol.for("yaml.alias"), wn = Symbol.for("yaml.document"), Tn = Symbol.for("yaml.map"), En = Symbol.for("yaml.pair"), Dn = Symbol.for("yaml.scalar"), On = Symbol.for("yaml.seq"), kn = Symbol.for("yaml.node.type"), An = (e) => !!e && typeof e == "object" && e[kn] === Cn, jn = (e) => !!e && typeof e == "object" && e[kn] === wn, Mn = (e) => !!e && typeof e == "object" && e[kn] === Tn, T = (e) => !!e && typeof e == "object" && e[kn] === En, E = (e) => !!e && typeof e == "object" && e[kn] === Dn, Nn = (e) => !!e && typeof e == "object" && e[kn] === On;
function D(e) {
	if (e && typeof e == "object") switch (e[kn]) {
		case Tn:
		case On: return !0;
	}
	return !1;
}
function O(e) {
	if (e && typeof e == "object") switch (e[kn]) {
		case Cn:
		case Tn:
		case Dn:
		case On: return !0;
	}
	return !1;
}
var Pn = (e) => (E(e) || D(e)) && !!e.anchor, Fn = Symbol("break visit"), In = Symbol("skip children"), Ln = Symbol("remove node");
function Rn(e, t) {
	let n = Bn(t);
	jn(e) ? zn(null, e.contents, n, Object.freeze([e])) === Ln && (e.contents = null) : zn(null, e, n, Object.freeze([]));
}
Rn.BREAK = Fn, Rn.SKIP = In, Rn.REMOVE = Ln;
function zn(e, t, n, r) {
	let i = Vn(e, t, n, r);
	if (O(i) || T(i)) return Hn(e, r, i), zn(e, i, n, r);
	if (typeof i != "symbol") {
		if (D(t)) {
			r = Object.freeze(r.concat(t));
			for (let e = 0; e < t.items.length; ++e) {
				let i = zn(e, t.items[e], n, r);
				if (typeof i == "number") e = i - 1;
				else if (i === Fn) return Fn;
				else i === Ln && (t.items.splice(e, 1), --e);
			}
		} else if (T(t)) {
			r = Object.freeze(r.concat(t));
			let e = zn("key", t.key, n, r);
			if (e === Fn) return Fn;
			e === Ln && (t.key = null);
			let i = zn("value", t.value, n, r);
			if (i === Fn) return Fn;
			i === Ln && (t.value = null);
		}
	}
	return i;
}
function Bn(e) {
	return typeof e == "object" && (e.Collection || e.Node || e.Value) ? Object.assign({
		Alias: e.Node,
		Map: e.Node,
		Scalar: e.Node,
		Seq: e.Node
	}, e.Value && {
		Map: e.Value,
		Scalar: e.Value,
		Seq: e.Value
	}, e.Collection && {
		Map: e.Collection,
		Seq: e.Collection
	}, e) : e;
}
function Vn(e, t, n, r) {
	if (typeof n == "function") return n(e, t, r);
	if (Mn(t)) return n.Map?.(e, t, r);
	if (Nn(t)) return n.Seq?.(e, t, r);
	if (T(t)) return n.Pair?.(e, t, r);
	if (E(t)) return n.Scalar?.(e, t, r);
	if (An(t)) return n.Alias?.(e, t, r);
}
function Hn(e, t, n) {
	let r = t[t.length - 1];
	if (D(r)) r.items[e] = n;
	else if (T(r)) e === "key" ? r.key = n : r.value = n;
	else if (jn(r)) r.contents = n;
	else {
		let e = An(r) ? "alias" : "scalar";
		throw Error(`Cannot replace node with ${e} parent`);
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/doc/directives.js
var Un = {
	"!": "%21",
	",": "%2C",
	"[": "%5B",
	"]": "%5D",
	"{": "%7B",
	"}": "%7D"
}, Wn = (e) => e.replace(/[!,[\]{}]/g, (e) => Un[e]), Gn = class e {
	constructor(t, n) {
		this.docStart = null, this.docEnd = !1, this.yaml = Object.assign({}, e.defaultYaml, t), this.tags = Object.assign({}, e.defaultTags, n);
	}
	clone() {
		let t = new e(this.yaml, this.tags);
		return t.docStart = this.docStart, t;
	}
	atDocument() {
		let t = new e(this.yaml, this.tags);
		switch (this.yaml.version) {
			case "1.1":
				this.atNextDocument = !0;
				break;
			case "1.2": this.atNextDocument = !1, this.yaml = {
				explicit: e.defaultYaml.explicit,
				version: "1.2"
			}, this.tags = Object.assign({}, e.defaultTags);
		}
		return t;
	}
	add(t, n) {
		this.atNextDocument &&= (this.yaml = {
			explicit: e.defaultYaml.explicit,
			version: "1.1"
		}, this.tags = Object.assign({}, e.defaultTags), !1);
		let r = t.trim().split(/[ \t]+/), i = r.shift();
		switch (i) {
			case "%TAG": {
				if (r.length !== 2 && (n(0, "%TAG directive should contain exactly two parts"), r.length < 2)) return !1;
				let [e, t] = r;
				return this.tags[e] = t, !0;
			}
			case "%YAML": {
				if (this.yaml.explicit = !0, r.length !== 1) return n(0, "%YAML directive should contain exactly one part"), !1;
				let [e] = r;
				if (e === "1.1" || e === "1.2") return this.yaml.version = e, !0;
				{
					let t = /^\d+\.\d+$/.test(e);
					return n(6, `Unsupported YAML version ${e}`, t), !1;
				}
			}
			default: return n(0, `Unknown directive ${i}`, !0), !1;
		}
	}
	tagName(e, t) {
		if (e === "!") return "!";
		if (e[0] !== "!") return t(`Not a valid tag: ${e}`), null;
		if (e[1] === "<") {
			let n = e.slice(2, -1);
			return n === "!" || n === "!!" ? (t(`Verbatim tags aren't resolved, so ${e} is invalid.`), null) : (e[e.length - 1] !== ">" && t("Verbatim tags must end with a >"), n);
		}
		let [, n, r] = e.match(/^(.*!)([^!]*)$/s);
		r || t(`The ${e} tag has no suffix`);
		let i = this.tags[n];
		if (i) try {
			return i + decodeURIComponent(r);
		} catch (e) {
			return t(String(e)), null;
		}
		return n === "!" ? e : (t(`Could not resolve tag: ${e}`), null);
	}
	tagString(e) {
		for (let [t, n] of Object.entries(this.tags)) if (e.startsWith(n)) return t + Wn(e.substring(n.length));
		return e[0] === "!" ? e : `!<${e}>`;
	}
	toString(e) {
		let t = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [], n = Object.entries(this.tags), r;
		if (e && n.length > 0 && O(e.contents)) {
			let t = {};
			Rn(e.contents, (e, n) => {
				O(n) && n.tag && (t[n.tag] = !0);
			}), r = Object.keys(t);
		} else r = [];
		for (let [i, a] of n) (i !== "!!" || a !== "tag:yaml.org,2002:") && (!e || r.some((e) => e.startsWith(a))) && t.push(`%TAG ${i} ${a}`);
		return t.join("\n");
	}
};
Gn.defaultYaml = {
	explicit: !1,
	version: "1.2"
}, Gn.defaultTags = { "!!": "tag:yaml.org,2002:" };
//#endregion
//#region node_modules/yaml/browser/dist/doc/anchors.js
function Kn(e) {
	if (/[\x00-\x19\s,[\]{}]/.test(e)) {
		let t = `Anchor must not contain whitespace or control characters: ${JSON.stringify(e)}`;
		throw Error(t);
	}
	return !0;
}
function qn(e) {
	let t = /* @__PURE__ */ new Set();
	return Rn(e, { Value(e, n) {
		n.anchor && t.add(n.anchor);
	} }), t;
}
function Jn(e, t) {
	for (let n = 1;; ++n) {
		let r = `${e}${n}`;
		if (!t.has(r)) return r;
	}
}
function Yn(e, t) {
	let n = [], r = /* @__PURE__ */ new Map(), i = null;
	return {
		onAnchor: (r) => {
			n.push(r), i ??= qn(e);
			let a = Jn(t, i);
			return i.add(a), a;
		},
		setAnchors: () => {
			for (let e of n) {
				let t = r.get(e);
				if (typeof t == "object" && t.anchor && (E(t.node) || D(t.node))) t.node.anchor = t.anchor;
				else {
					let t = /* @__PURE__ */ Error("Failed to resolve repeated object (this should not happen)");
					throw t.source = e, t;
				}
			}
		},
		sourceObjects: r
	};
}
//#endregion
//#region node_modules/yaml/browser/dist/doc/applyReviver.js
function Xn(e, t, n, r) {
	if (r && typeof r == "object") {
		if (Array.isArray(r)) for (let t = 0, n = r.length; t < n; ++t) {
			let n = r[t], i = Xn(e, r, String(t), n);
			i === void 0 ? delete r[t] : i !== n && (r[t] = i);
		}
		else if (r instanceof Map) for (let t of Array.from(r.keys())) {
			let n = r.get(t), i = Xn(e, r, t, n);
			i === void 0 ? r.delete(t) : i !== n && r.set(t, i);
		}
		else if (r instanceof Set) for (let t of Array.from(r)) {
			let n = Xn(e, r, t, t);
			n === void 0 ? r.delete(t) : n !== t && (r.delete(t), r.add(n));
		}
		else for (let [t, n] of Object.entries(r)) {
			let i = Xn(e, r, t, n);
			i === void 0 ? delete r[t] : i !== n && (r[t] = i);
		}
	}
	return e.call(t, n, r);
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/toJS.js
function Zn(e, t, n) {
	if (Array.isArray(e)) return e.map((e, t) => Zn(e, String(t), n));
	if (e && typeof e.toJSON == "function") {
		if (!n || !Pn(e)) return e.toJSON(t, n);
		let r = {
			aliasCount: 0,
			count: 1,
			res: void 0
		};
		n.anchors.set(e, r), n.onCreate = (e) => {
			r.res = e, delete n.onCreate;
		};
		let i = e.toJSON(t, n);
		return n.onCreate && n.onCreate(i), i;
	}
	return typeof e == "bigint" && !n?.keep ? Number(e) : e;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Node.js
var Qn = class {
	constructor(e) {
		Object.defineProperty(this, kn, { value: e });
	}
	clone() {
		let e = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
		return this.range && (e.range = this.range.slice()), e;
	}
	toJS(e, { mapAsMap: t, maxAliasCount: n, onAnchor: r, reviver: i } = {}) {
		if (!jn(e)) throw TypeError("A document argument is required");
		let a = {
			anchors: /* @__PURE__ */ new Map(),
			doc: e,
			keep: !0,
			mapAsMap: t === !0,
			mapKeyWarned: !1,
			maxAliasCount: typeof n == "number" ? n : 100
		}, o = Zn(this, "", a);
		if (typeof r == "function") for (let { count: e, res: t } of a.anchors.values()) r(t, e);
		return typeof i == "function" ? Xn(i, { "": o }, "", o) : o;
	}
}, $n = class extends Qn {
	constructor(e) {
		super(Cn), this.source = e, Object.defineProperty(this, "tag", { set() {
			throw Error("Alias nodes cannot have tags");
		} });
	}
	resolve(e, t) {
		if (t?.maxAliasCount === 0) throw ReferenceError("Alias resolution is disabled");
		let n;
		t?.aliasResolveCache ? n = t.aliasResolveCache : (n = [], Rn(e, { Node: (e, t) => {
			(An(t) || Pn(t)) && n.push(t);
		} }), t && (t.aliasResolveCache = n));
		let r;
		for (let e of n) {
			if (e === this) break;
			e.anchor === this.source && (r = e);
		}
		if (r && t) {
			let { anchors: e, doc: n, maxAliasCount: i } = t, a = e.get(r);
			/* istanbul ignore if */
			if (a ||= (Zn(r, null, t), e.get(r)), a?.res === void 0) throw ReferenceError("This should not happen: Alias anchor was not resolved?");
			if (i >= 0 && (a.count += 1, a.aliasCount === 0 && (a.aliasCount = er(n, r, e)), a.count * a.aliasCount > i)) throw ReferenceError("Excessive alias count indicates a resource exhaustion attack");
		}
		return r;
	}
	toJSON(e, t) {
		if (!t) return { source: this.source };
		let n = this.resolve(t.doc, t);
		if (!n) {
			let e = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
			throw ReferenceError(e);
		}
		return t.anchors.get(n).res;
	}
	toString(e, t, n) {
		let r = `*${this.source}`;
		if (e) {
			if (Kn(this.source), e.options.verifyAliasOrder && !e.anchors.has(this.source)) {
				let e = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
				throw Error(e);
			}
			if (e.implicitKey) return `${r} `;
		}
		return r;
	}
};
function er(e, t, n) {
	if (An(t)) {
		let r = t.resolve(e), i = n && r && n.get(r);
		return i ? i.count * i.aliasCount : 0;
	}
	if (D(t)) {
		let r = 0;
		for (let i of t.items) {
			let t = er(e, i, n);
			t > r && (r = t);
		}
		return r;
	}
	if (T(t)) {
		let r = er(e, t.key, n), i = er(e, t.value, n);
		return Math.max(r, i);
	}
	return 1;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Scalar.js
var tr = (e) => !e || typeof e != "function" && typeof e != "object", k = class extends Qn {
	constructor(e) {
		super(Dn), this.value = e;
	}
	toJSON(e, t) {
		return t?.keep ? this.value : Zn(this.value, e, t);
	}
	toString() {
		return String(this.value);
	}
};
k.BLOCK_FOLDED = "BLOCK_FOLDED", k.BLOCK_LITERAL = "BLOCK_LITERAL", k.PLAIN = "PLAIN", k.QUOTE_DOUBLE = "QUOTE_DOUBLE", k.QUOTE_SINGLE = "QUOTE_SINGLE";
//#endregion
//#region node_modules/yaml/browser/dist/doc/createNode.js
var nr = "tag:yaml.org,2002:";
function rr(e, t, n) {
	if (t) {
		let e = n.filter((e) => e.tag === t), r = e.find((e) => !e.format) ?? e[0];
		if (!r) throw Error(`Tag ${t} not found`);
		return r;
	}
	return n.find((t) => t.identify?.(e) && !t.format);
}
function ir(e, t, n) {
	if (jn(e) && (e = e.contents), O(e)) return e;
	if (T(e)) {
		let t = n.schema[Tn].createNode?.(n.schema, null, n);
		return t.items.push(e), t;
	}
	(e instanceof String || e instanceof Number || e instanceof Boolean || typeof BigInt < "u" && e instanceof BigInt) && (e = e.valueOf());
	let { aliasDuplicateObjects: r, onAnchor: i, onTagObj: a, schema: o, sourceObjects: s } = n, c;
	if (r && e && typeof e == "object") {
		if (c = s.get(e), c) return c.anchor ?? (c.anchor = i(e)), new $n(c.anchor);
		c = {
			anchor: null,
			node: null
		}, s.set(e, c);
	}
	t?.startsWith("!!") && (t = nr + t.slice(2));
	let l = rr(e, t, o.tags);
	if (!l) {
		if (e && typeof e.toJSON == "function" && (e = e.toJSON()), !e || typeof e != "object") {
			let t = new k(e);
			return c && (c.node = t), t;
		}
		l = e instanceof Map ? o[Tn] : Symbol.iterator in Object(e) ? o[On] : o[Tn];
	}
	a && (a(l), delete n.onTagObj);
	let u = l?.createNode ? l.createNode(n.schema, e, n) : typeof l?.nodeClass?.from == "function" ? l.nodeClass.from(n.schema, e, n) : new k(e);
	return t ? u.tag = t : l.default || (u.tag = l.tag), c && (c.node = u), u;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Collection.js
function ar(e, t, n) {
	let r = n;
	for (let e = t.length - 1; e >= 0; --e) {
		let n = t[e];
		if (typeof n == "number" && Number.isInteger(n) && n >= 0) {
			let e = [];
			e[n] = r, r = e;
		} else r = /* @__PURE__ */ new Map([[n, r]]);
	}
	return ir(r, void 0, {
		aliasDuplicateObjects: !1,
		keepUndefined: !1,
		onAnchor: () => {
			throw Error("This should not happen, please report a bug.");
		},
		schema: e,
		sourceObjects: /* @__PURE__ */ new Map()
	});
}
var or = (e) => e == null || typeof e == "object" && !!e[Symbol.iterator]().next().done, sr = class extends Qn {
	constructor(e, t) {
		super(e), Object.defineProperty(this, "schema", {
			value: t,
			configurable: !0,
			enumerable: !1,
			writable: !0
		});
	}
	clone(e) {
		let t = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
		return e && (t.schema = e), t.items = t.items.map((t) => O(t) || T(t) ? t.clone(e) : t), this.range && (t.range = this.range.slice()), t;
	}
	addIn(e, t) {
		if (or(e)) this.add(t);
		else {
			let [n, ...r] = e, i = this.get(n, !0);
			if (D(i)) i.addIn(r, t);
			else if (i === void 0 && this.schema) this.set(n, ar(this.schema, r, t));
			else throw Error(`Expected YAML collection at ${n}. Remaining path: ${r}`);
		}
	}
	deleteIn(e) {
		let [t, ...n] = e;
		if (n.length === 0) return this.delete(t);
		let r = this.get(t, !0);
		if (D(r)) return r.deleteIn(n);
		throw Error(`Expected YAML collection at ${t}. Remaining path: ${n}`);
	}
	getIn(e, t) {
		let [n, ...r] = e, i = this.get(n, !0);
		return r.length === 0 ? !t && E(i) ? i.value : i : D(i) ? i.getIn(r, t) : void 0;
	}
	hasAllNullValues(e) {
		return this.items.every((t) => {
			if (!T(t)) return !1;
			let n = t.value;
			return n == null || e && E(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
		});
	}
	hasIn(e) {
		let [t, ...n] = e;
		if (n.length === 0) return this.has(t);
		let r = this.get(t, !0);
		return D(r) ? r.hasIn(n) : !1;
	}
	setIn(e, t) {
		let [n, ...r] = e;
		if (r.length === 0) this.set(n, t);
		else {
			let e = this.get(n, !0);
			if (D(e)) e.setIn(r, t);
			else if (e === void 0 && this.schema) this.set(n, ar(this.schema, r, t));
			else throw Error(`Expected YAML collection at ${n}. Remaining path: ${r}`);
		}
	}
}, cr = (e) => e.replace(/^(?!$)(?: $)?/gm, "#");
function lr(e, t) {
	return /^\n+$/.test(e) ? e.substring(1) : t ? e.replace(/^(?! *$)/gm, t) : e;
}
var ur = (e, t, n) => e.endsWith("\n") ? lr(n, t) : n.includes("\n") ? "\n" + lr(n, t) : (e.endsWith(" ") ? "" : " ") + n, dr = "flow", fr = "block", pr = "quoted";
function mr(e, t, n = "flow", { indentAtStart: r, lineWidth: i = 80, minContentWidth: a = 20, onFold: o, onOverflow: s } = {}) {
	if (!i || i < 0) return e;
	i < a && (a = 0);
	let c = Math.max(1 + a, 1 + i - t.length);
	if (e.length <= c) return e;
	let l = [], u = {}, d = i - t.length;
	typeof r == "number" && (r > i - Math.max(2, a) ? l.push(0) : d = i - r);
	let f, p, m = !1, h = -1, g = -1, _ = -1;
	n === "block" && (h = hr(e, h, t.length), h !== -1 && (d = h + c));
	for (let r; r = e[h += 1];) {
		if (n === "quoted" && r === "\\") {
			switch (g = h, e[h + 1]) {
				case "x":
					h += 3;
					break;
				case "u":
					h += 5;
					break;
				case "U":
					h += 9;
					break;
				default: h += 1;
			}
			_ = h;
		}
		if (r === "\n") n === "block" && (h = hr(e, h, t.length)), d = h + t.length + c, f = void 0;
		else {
			if (r === " " && p && p !== " " && p !== "\n" && p !== "	") {
				let t = e[h + 1];
				t && t !== " " && t !== "\n" && t !== "	" && (f = h);
			}
			if (h >= d) {
				if (f) l.push(f), d = f + c, f = void 0;
				else if (n === "quoted") {
					for (; p === " " || p === "	";) p = r, r = e[h += 1], m = !0;
					let t = h > _ + 1 ? h - 2 : g - 1;
					if (u[t]) return e;
					l.push(t), u[t] = !0, d = t + c, f = void 0;
				} else m = !0;
			}
		}
		p = r;
	}
	if (m && s && s(), l.length === 0) return e;
	o && o();
	let v = e.slice(0, l[0]);
	for (let r = 0; r < l.length; ++r) {
		let i = l[r], a = l[r + 1] || e.length;
		i === 0 ? v = `\n${t}${e.slice(0, a)}` : (n === "quoted" && u[i] && (v += `${e[i]}\\`), v += `\n${t}${e.slice(i + 1, a)}`);
	}
	return v;
}
function hr(e, t, n) {
	let r = t, i = t + 1, a = e[i];
	for (; a === " " || a === "	";) if (t < i + n) a = e[++t];
	else {
		do
			a = e[++t];
		while (a && a !== "\n");
		r = t, i = t + 1, a = e[i];
	}
	return r;
}
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyString.js
var gr = (e, t) => ({
	indentAtStart: t ? e.indent.length : e.indentAtStart,
	lineWidth: e.options.lineWidth,
	minContentWidth: e.options.minContentWidth
}), _r = (e) => /^(%|---|\.\.\.)/m.test(e);
function vr(e, t, n) {
	if (!t || t < 0) return !1;
	let r = t - n, i = e.length;
	if (i <= r) return !1;
	for (let t = 0, n = 0; t < i; ++t) if (e[t] === "\n") {
		if (t - n > r) return !0;
		if (n = t + 1, i - n <= r) return !1;
	}
	return !0;
}
function yr(e, t) {
	let n = JSON.stringify(e);
	if (t.options.doubleQuotedAsJSON) return n;
	let { implicitKey: r } = t, i = t.options.doubleQuotedMinMultiLineLength, a = t.indent || (_r(e) ? "  " : ""), o = "", s = 0;
	for (let e = 0, t = n[e]; t; t = n[++e]) if (t === " " && n[e + 1] === "\\" && n[e + 2] === "n" && (o += n.slice(s, e) + "\\ ", e += 1, s = e, t = "\\"), t === "\\") switch (n[e + 1]) {
		case "u":
			{
				o += n.slice(s, e);
				let t = n.substr(e + 2, 4);
				switch (t) {
					case "0000":
						o += "\\0";
						break;
					case "0007":
						o += "\\a";
						break;
					case "000b":
						o += "\\v";
						break;
					case "001b":
						o += "\\e";
						break;
					case "0085":
						o += "\\N";
						break;
					case "00a0":
						o += "\\_";
						break;
					case "2028":
						o += "\\L";
						break;
					case "2029":
						o += "\\P";
						break;
					default: t.substr(0, 2) === "00" ? o += "\\x" + t.substr(2) : o += n.substr(e, 6);
				}
				e += 5, s = e + 1;
			}
			break;
		case "n":
			if (r || n[e + 2] === "\"" || n.length < i) e += 1;
			else {
				for (o += n.slice(s, e) + "\n\n"; n[e + 2] === "\\" && n[e + 3] === "n" && n[e + 4] !== "\"";) o += "\n", e += 2;
				o += a, n[e + 2] === " " && (o += "\\"), e += 1, s = e + 1;
			}
			break;
		default: e += 1;
	}
	return o = s ? o + n.slice(s) : n, r ? o : mr(o, a, pr, gr(t, !1));
}
function br(e, t) {
	if (t.options.singleQuote === !1 || t.implicitKey && e.includes("\n") || /[ \t]\n|\n[ \t]/.test(e)) return yr(e, t);
	let n = t.indent || (_r(e) ? "  " : ""), r = "'" + e.replace(/'/g, "''").replace(/\n+/g, `$&\n${n}`) + "'";
	return t.implicitKey ? r : mr(r, n, dr, gr(t, !1));
}
function xr(e, t) {
	let { singleQuote: n } = t.options, r;
	if (n === !1) r = yr;
	else {
		let t = e.includes("\""), i = e.includes("'");
		r = t && !i ? br : i && !t ? yr : n ? br : yr;
	}
	return r(e, t);
}
var Sr;
try {
	Sr = /* @__PURE__ */ RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch {
	Sr = /\n+(?!\n|$)/g;
}
function Cr({ comment: e, type: t, value: n }, r, i, a) {
	let { blockQuote: o, commentString: s, lineWidth: c } = r.options;
	if (!o || /\n[\t ]+$/.test(n)) return xr(n, r);
	let l = r.indent || (r.forceBlockIndent || _r(n) ? "  " : ""), u = o === "literal" ? !0 : o === "folded" || t === k.BLOCK_FOLDED ? !1 : t === k.BLOCK_LITERAL || !vr(n, c, l.length);
	if (!n) return u ? "|\n" : ">\n";
	let d, f;
	for (f = n.length; f > 0; --f) {
		let e = n[f - 1];
		if (e !== "\n" && e !== "	" && e !== " ") break;
	}
	let p = n.substring(f), m = p.indexOf("\n");
	m === -1 ? d = "-" : n === p || m !== p.length - 1 ? (d = "+", a && a()) : d = "", p &&= (n = n.slice(0, -p.length), p[p.length - 1] === "\n" && (p = p.slice(0, -1)), p.replace(Sr, `$&${l}`));
	let h = !1, g, _ = -1;
	for (g = 0; g < n.length; ++g) {
		let e = n[g];
		if (e === " ") h = !0;
		else if (e === "\n") _ = g;
		else break;
	}
	let v = n.substring(0, _ < g ? _ + 1 : g);
	v &&= (n = n.substring(v.length), v.replace(/\n+/g, `$&${l}`));
	let y = (h ? l ? "2" : "1" : "") + d;
	if (e && (y += " " + s(e.replace(/ ?[\r\n]+/g, " ")), i && i()), !u) {
		let e = n.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${l}`), i = !1, a = gr(r, !0);
		o !== "folded" && t !== k.BLOCK_FOLDED && (a.onOverflow = () => {
			i = !0;
		});
		let s = mr(`${v}${e}${p}`, l, fr, a);
		if (!i) return `>${y}\n${l}${s}`;
	}
	return n = n.replace(/\n+/g, `$&${l}`), `|${y}\n${l}${v}${n}${p}`;
}
function wr(e, t, n, r) {
	let { type: i, value: a } = e, { actualString: o, implicitKey: s, indent: c, indentStep: l, inFlow: u } = t;
	if (s && a.includes("\n") || u && /[[\]{},]/.test(a)) return xr(a, t);
	if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(a)) return s || u || !a.includes("\n") ? xr(a, t) : Cr(e, t, n, r);
	if (!s && !u && i !== k.PLAIN && a.includes("\n")) return Cr(e, t, n, r);
	if (_r(a)) {
		if (c === "") return t.forceBlockIndent = !0, Cr(e, t, n, r);
		if (s && c === l) return xr(a, t);
	}
	let d = a.replace(/\n+/g, `$&\n${c}`);
	if (o) {
		let e = (e) => e.default && e.tag !== "tag:yaml.org,2002:str" && e.test?.test(d), { compat: n, tags: r } = t.doc.schema;
		if (r.some(e) || n?.some(e)) return xr(a, t);
	}
	return s ? d : mr(d, c, dr, gr(t, !1));
}
function Tr(e, t, n, r) {
	let { implicitKey: i, inFlow: a } = t, o = typeof e.value == "string" ? e : Object.assign({}, e, { value: String(e.value) }), { type: s } = e;
	s !== k.QUOTE_DOUBLE && /[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(o.value) && (s = k.QUOTE_DOUBLE);
	let c = (e) => {
		switch (e) {
			case k.BLOCK_FOLDED:
			case k.BLOCK_LITERAL: return i || a ? xr(o.value, t) : Cr(o, t, n, r);
			case k.QUOTE_DOUBLE: return yr(o.value, t);
			case k.QUOTE_SINGLE: return br(o.value, t);
			case k.PLAIN: return wr(o, t, n, r);
			default: return null;
		}
	}, l = c(s);
	if (l === null) {
		let { defaultKeyType: e, defaultStringType: n } = t.options, r = i && e || n;
		if (l = c(r), l === null) throw Error(`Unsupported default string type ${r}`);
	}
	return l;
}
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringify.js
function Er(e, t) {
	let n = Object.assign({
		blockQuote: !0,
		commentString: cr,
		defaultKeyType: null,
		defaultStringType: "PLAIN",
		directives: null,
		doubleQuotedAsJSON: !1,
		doubleQuotedMinMultiLineLength: 40,
		falseStr: "false",
		flowCollectionPadding: !0,
		indentSeq: !0,
		lineWidth: 80,
		minContentWidth: 20,
		nullStr: "null",
		simpleKeys: !1,
		singleQuote: null,
		trailingComma: !1,
		trueStr: "true",
		verifyAliasOrder: !0
	}, e.schema.toStringOptions, t), r;
	switch (n.collectionStyle) {
		case "block":
			r = !1;
			break;
		case "flow":
			r = !0;
			break;
		default: r = null;
	}
	return {
		anchors: /* @__PURE__ */ new Set(),
		doc: e,
		flowCollectionPadding: n.flowCollectionPadding ? " " : "",
		indent: "",
		indentStep: typeof n.indent == "number" ? " ".repeat(n.indent) : "  ",
		inFlow: r,
		options: n
	};
}
function Dr(e, t) {
	if (t.tag) {
		let n = e.filter((e) => e.tag === t.tag);
		if (n.length > 0) return n.find((e) => e.format === t.format) ?? n[0];
	}
	let n, r;
	if (E(t)) {
		r = t.value;
		let i = e.filter((e) => e.identify?.(r));
		if (i.length > 1) {
			let e = i.filter((e) => e.test);
			e.length > 0 && (i = e);
		}
		n = i.find((e) => e.format === t.format) ?? i.find((e) => !e.format);
	} else r = t, n = e.find((e) => e.nodeClass && r instanceof e.nodeClass);
	if (!n) {
		let e = r?.constructor?.name ?? (r === null ? "null" : typeof r);
		throw Error(`Tag not resolved for ${e} value`);
	}
	return n;
}
function Or(e, t, { anchors: n, doc: r }) {
	if (!r.directives) return "";
	let i = [], a = (E(e) || D(e)) && e.anchor;
	a && Kn(a) && (n.add(a), i.push(`&${a}`));
	let o = e.tag ?? (t.default ? null : t.tag);
	return o && i.push(r.directives.tagString(o)), i.join(" ");
}
function kr(e, t, n, r) {
	if (T(e)) return e.toString(t, n, r);
	if (An(e)) {
		if (t.doc.directives) return e.toString(t);
		if (t.resolvedAliases?.has(e)) throw TypeError("Cannot stringify circular structure without alias nodes");
		t.resolvedAliases ? t.resolvedAliases.add(e) : t.resolvedAliases = /* @__PURE__ */ new Set([e]), e = e.resolve(t.doc);
	}
	let i, a = O(e) ? e : t.doc.createNode(e, { onTagObj: (e) => i = e });
	i ??= Dr(t.doc.schema.tags, a);
	let o = Or(a, i, t);
	o.length > 0 && (t.indentAtStart = (t.indentAtStart ?? 0) + o.length + 1);
	let s = typeof i.stringify == "function" ? i.stringify(a, t, n, r) : E(a) ? Tr(a, t, n, r) : a.toString(t, n, r);
	return o ? E(a) || s[0] === "{" || s[0] === "[" ? `${o} ${s}` : `${o}\n${t.indent}${s}` : s;
}
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyPair.js
function Ar({ key: e, value: t }, n, r, i) {
	let { allNullValues: a, doc: o, indent: s, indentStep: c, options: { commentString: l, indentSeq: u, simpleKeys: d } } = n, f = O(e) && e.comment || null;
	if (d) {
		if (f) throw Error("With simple keys, key nodes cannot have comments");
		if (D(e) || !O(e) && typeof e == "object") throw Error("With simple keys, collection cannot be used as a key value");
	}
	let p = !d && (!e || f && t == null && !n.inFlow || D(e) || (E(e) ? e.type === k.BLOCK_FOLDED || e.type === k.BLOCK_LITERAL : typeof e == "object"));
	n = Object.assign({}, n, {
		allNullValues: !1,
		implicitKey: !p && (d || !a),
		indent: s + c
	});
	let m = !1, h = !1, g = kr(e, n, () => m = !0, () => h = !0);
	if (!p && !n.inFlow && g.length > 1024) {
		if (d) throw Error("With simple keys, single line scalar must not span more than 1024 characters");
		p = !0;
	}
	if (n.inFlow) {
		if (a || t == null) return m && r && r(), g === "" ? "?" : p ? `? ${g}` : g;
	} else if (a && !d || t == null && p) return g = `? ${g}`, f && !m ? g += ur(g, n.indent, l(f)) : h && i && i(), g;
	m && (f = null), p ? (f && (g += ur(g, n.indent, l(f))), g = `? ${g}\n${s}:`) : (g = `${g}:`, f && (g += ur(g, n.indent, l(f))));
	let _, v, y;
	O(t) ? (_ = !!t.spaceBefore, v = t.commentBefore, y = t.comment) : (_ = !1, v = null, y = null, t && typeof t == "object" && (t = o.createNode(t))), n.implicitKey = !1, !p && !f && E(t) && (n.indentAtStart = g.length + 1), h = !1, !u && c.length >= 2 && !n.inFlow && !p && Nn(t) && !t.flow && !t.tag && !t.anchor && (n.indent = n.indent.substring(2));
	let ee = !1, b = kr(t, n, () => ee = !0, () => h = !0), x = " ";
	if (f || _ || v) {
		if (x = _ ? "\n" : "", v) {
			let e = l(v);
			x += `\n${lr(e, n.indent)}`;
		}
		b === "" && !n.inFlow ? x === "\n" && y && (x = "\n\n") : x += `\n${n.indent}`;
	} else if (!p && D(t)) {
		let e = b[0], r = b.indexOf("\n"), i = r !== -1, a = n.inFlow ?? t.flow ?? t.items.length === 0;
		if (i || !a) {
			let t = !1;
			if (i && (e === "&" || e === "!")) {
				let n = b.indexOf(" ");
				e === "&" && n !== -1 && n < r && b[n + 1] === "!" && (n = b.indexOf(" ", n + 1)), (n === -1 || r < n) && (t = !0);
			}
			t || (x = `\n${n.indent}`);
		}
	} else (b === "" || b[0] === "\n") && (x = "");
	return g += x + b, n.inFlow ? ee && r && r() : y && !ee ? g += ur(g, n.indent, l(y)) : h && i && i(), g;
}
//#endregion
//#region node_modules/yaml/browser/dist/log.js
function jr(e, t) {
	(e === "debug" || e === "warn") && console.warn(t);
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
var Mr = "<<", Nr = {
	identify: (e) => e === Mr || typeof e == "symbol" && e.description === Mr,
	default: "key",
	tag: "tag:yaml.org,2002:merge",
	test: /^<<$/,
	resolve: () => Object.assign(new k(Symbol(Mr)), { addToJSMap: Fr }),
	stringify: () => Mr
}, Pr = (e, t) => (Nr.identify(t) || E(t) && (!t.type || t.type === k.PLAIN) && Nr.identify(t.value)) && e?.doc.schema.tags.some((e) => e.tag === Nr.tag && e.default);
function Fr(e, t, n) {
	let r = Lr(e, n);
	if (Nn(r)) for (let n of r.items) Ir(e, t, n);
	else if (Array.isArray(r)) for (let n of r) Ir(e, t, n);
	else Ir(e, t, r);
}
function Ir(e, t, n) {
	let r = Lr(e, n);
	if (!Mn(r)) throw Error("Merge sources must be maps or map aliases");
	let i = r.toJSON(null, e, Map);
	for (let [e, n] of i) t instanceof Map ? t.has(e) || t.set(e, n) : t instanceof Set ? t.add(e) : Object.prototype.hasOwnProperty.call(t, e) || Object.defineProperty(t, e, {
		value: n,
		writable: !0,
		enumerable: !0,
		configurable: !0
	});
	return t;
}
function Lr(e, t) {
	return e && An(t) ? t.resolve(e.doc, e) : t;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function Rr(e, t, { key: n, value: r }) {
	if (O(n) && n.addToJSMap) n.addToJSMap(e, t, r);
	else if (Pr(e, n)) Fr(e, t, r);
	else {
		let i = Zn(n, "", e);
		if (t instanceof Map) t.set(i, Zn(r, i, e));
		else if (t instanceof Set) t.add(i);
		else {
			let a = zr(n, i, e), o = Zn(r, a, e);
			a in t ? Object.defineProperty(t, a, {
				value: o,
				writable: !0,
				enumerable: !0,
				configurable: !0
			}) : t[a] = o;
		}
	}
	return t;
}
function zr(e, t, n) {
	if (t === null) return "";
	if (typeof t != "object") return String(t);
	if (O(e) && n?.doc) {
		let t = Er(n.doc, {});
		t.anchors = /* @__PURE__ */ new Set();
		for (let e of n.anchors.keys()) t.anchors.add(e.anchor);
		t.inFlow = !0, t.inStringifyKey = !0;
		let r = e.toString(t);
		if (!n.mapKeyWarned) {
			let e = JSON.stringify(r);
			e.length > 40 && (e = e.substring(0, 36) + "...\""), jr(n.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${e}. Set mapAsMap: true to use object keys.`), n.mapKeyWarned = !0;
		}
		return r;
	}
	return JSON.stringify(t);
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Pair.js
function Br(e, t, n) {
	return new Vr(ir(e, void 0, n), ir(t, void 0, n));
}
var Vr = class e {
	constructor(e, t = null) {
		Object.defineProperty(this, kn, { value: En }), this.key = e, this.value = t;
	}
	clone(t) {
		let { key: n, value: r } = this;
		return O(n) && (n = n.clone(t)), O(r) && (r = r.clone(t)), new e(n, r);
	}
	toJSON(e, t) {
		return Rr(t, t?.mapAsMap ? /* @__PURE__ */ new Map() : {}, this);
	}
	toString(e, t, n) {
		return e?.doc ? Ar(this, e, t, n) : JSON.stringify(this);
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function Hr(e, t, n) {
	return (t.inFlow ?? e.flow ? Wr : Ur)(e, t, n);
}
function Ur({ comment: e, items: t }, n, { blockItemPrefix: r, flowChars: i, itemIndent: a, onChompKeep: o, onComment: s }) {
	let { indent: c, options: { commentString: l } } = n, u = Object.assign({}, n, {
		indent: a,
		type: null
	}), d = !1, f = [];
	for (let e = 0; e < t.length; ++e) {
		let i = t[e], o = null;
		if (O(i)) !d && i.spaceBefore && f.push(""), Gr(n, f, i.commentBefore, d), i.comment && (o = i.comment);
		else if (T(i)) {
			let e = O(i.key) ? i.key : null;
			e && (!d && e.spaceBefore && f.push(""), Gr(n, f, e.commentBefore, d));
		}
		d = !1;
		let s = kr(i, u, () => o = null, () => d = !0);
		o && (s += ur(s, a, l(o))), d && o && (d = !1), f.push(r + s);
	}
	let p;
	if (f.length === 0) p = i.start + i.end;
	else {
		p = f[0];
		for (let e = 1; e < f.length; ++e) {
			let t = f[e];
			p += t ? `\n${c}${t}` : "\n";
		}
	}
	return e ? (p += "\n" + lr(l(e), c), s && s()) : d && o && o(), p;
}
function Wr({ items: e }, t, { flowChars: n, itemIndent: r }) {
	let { indent: i, indentStep: a, flowCollectionPadding: o, options: { commentString: s } } = t;
	r += a;
	let c = Object.assign({}, t, {
		indent: r,
		inFlow: !0,
		type: null
	}), l = !1, u = 0, d = [];
	for (let n = 0; n < e.length; ++n) {
		let i = e[n], a = null;
		if (O(i)) i.spaceBefore && d.push(""), Gr(t, d, i.commentBefore, !1), i.comment && (a = i.comment);
		else if (T(i)) {
			let e = O(i.key) ? i.key : null;
			e && (e.spaceBefore && d.push(""), Gr(t, d, e.commentBefore, !1), e.comment && (l = !0));
			let n = O(i.value) ? i.value : null;
			n ? (n.comment && (a = n.comment), n.commentBefore && (l = !0)) : i.value == null && e?.comment && (a = e.comment);
		}
		a && (l = !0);
		let o = kr(i, c, () => a = null);
		l ||= d.length > u || o.includes("\n"), n < e.length - 1 ? o += "," : t.options.trailingComma && (t.options.lineWidth > 0 && (l ||= d.reduce((e, t) => e + t.length + 2, 2) + (o.length + 2) > t.options.lineWidth), l && (o += ",")), a && (o += ur(o, r, s(a))), d.push(o), u = d.length;
	}
	let { start: f, end: p } = n;
	if (d.length === 0) return f + p;
	if (!l) {
		let e = d.reduce((e, t) => e + t.length + 2, 2);
		l = t.options.lineWidth > 0 && e > t.options.lineWidth;
	}
	if (l) {
		let e = f;
		for (let t of d) e += t ? `\n${a}${i}${t}` : "\n";
		return `${e}\n${i}${p}`;
	}
	return `${f}${o}${d.join(" ")}${o}${p}`;
}
function Gr({ indent: e, options: { commentString: t } }, n, r, i) {
	if (r && i && (r = r.replace(/^\n+/, "")), r) {
		let i = lr(t(r), e);
		n.push(i.trimStart());
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/YAMLMap.js
function Kr(e, t) {
	let n = E(t) ? t.value : t;
	for (let r of e) if (T(r) && (r.key === t || r.key === n || E(r.key) && r.key.value === n)) return r;
}
var qr = class extends sr {
	static get tagName() {
		return "tag:yaml.org,2002:map";
	}
	constructor(e) {
		super(Tn, e), this.items = [];
	}
	static from(e, t, n) {
		let { keepUndefined: r, replacer: i } = n, a = new this(e), o = (e, o) => {
			if (typeof i == "function") o = i.call(t, e, o);
			else if (Array.isArray(i) && !i.includes(e)) return;
			(o !== void 0 || r) && a.items.push(Br(e, o, n));
		};
		if (t instanceof Map) for (let [e, n] of t) o(e, n);
		else if (t && typeof t == "object") for (let e of Object.keys(t)) o(e, t[e]);
		return typeof e.sortMapEntries == "function" && a.items.sort(e.sortMapEntries), a;
	}
	add(e, t) {
		let n;
		n = T(e) ? e : !e || typeof e != "object" || !("key" in e) ? new Vr(e, e?.value) : new Vr(e.key, e.value);
		let r = Kr(this.items, n.key), i = this.schema?.sortMapEntries;
		if (r) {
			if (!t) throw Error(`Key ${n.key} already set`);
			E(r.value) && tr(n.value) ? r.value.value = n.value : r.value = n.value;
		} else if (i) {
			let e = this.items.findIndex((e) => i(n, e) < 0);
			e === -1 ? this.items.push(n) : this.items.splice(e, 0, n);
		} else this.items.push(n);
	}
	delete(e) {
		let t = Kr(this.items, e);
		return t ? this.items.splice(this.items.indexOf(t), 1).length > 0 : !1;
	}
	get(e, t) {
		let n = Kr(this.items, e)?.value;
		return (!t && E(n) ? n.value : n) ?? void 0;
	}
	has(e) {
		return !!Kr(this.items, e);
	}
	set(e, t) {
		this.add(new Vr(e, t), !0);
	}
	toJSON(e, t, n) {
		let r = n ? new n() : t?.mapAsMap ? /* @__PURE__ */ new Map() : {};
		t?.onCreate && t.onCreate(r);
		for (let e of this.items) Rr(t, r, e);
		return r;
	}
	toString(e, t, n) {
		if (!e) return JSON.stringify(this);
		for (let e of this.items) if (!T(e)) throw Error(`Map items must all be pairs; found ${JSON.stringify(e)} instead`);
		return !e.allNullValues && this.hasAllNullValues(!1) && (e = Object.assign({}, e, { allNullValues: !0 })), Hr(this, e, {
			blockItemPrefix: "",
			flowChars: {
				start: "{",
				end: "}"
			},
			itemIndent: e.indent || "",
			onChompKeep: n,
			onComment: t
		});
	}
}, Jr = {
	collection: "map",
	default: !0,
	nodeClass: qr,
	tag: "tag:yaml.org,2002:map",
	resolve(e, t) {
		return Mn(e) || t("Expected a mapping for this tag"), e;
	},
	createNode: (e, t, n) => qr.from(e, t, n)
}, Yr = class extends sr {
	static get tagName() {
		return "tag:yaml.org,2002:seq";
	}
	constructor(e) {
		super(On, e), this.items = [];
	}
	add(e) {
		this.items.push(e);
	}
	delete(e) {
		let t = Xr(e);
		return typeof t == "number" && this.items.splice(t, 1).length > 0;
	}
	get(e, t) {
		let n = Xr(e);
		if (typeof n != "number") return;
		let r = this.items[n];
		return !t && E(r) ? r.value : r;
	}
	has(e) {
		let t = Xr(e);
		return typeof t == "number" && t < this.items.length;
	}
	set(e, t) {
		let n = Xr(e);
		if (typeof n != "number") throw Error(`Expected a valid index, not ${e}.`);
		let r = this.items[n];
		E(r) && tr(t) ? r.value = t : this.items[n] = t;
	}
	toJSON(e, t) {
		let n = [];
		t?.onCreate && t.onCreate(n);
		let r = 0;
		for (let e of this.items) n.push(Zn(e, String(r++), t));
		return n;
	}
	toString(e, t, n) {
		return e ? Hr(this, e, {
			blockItemPrefix: "- ",
			flowChars: {
				start: "[",
				end: "]"
			},
			itemIndent: (e.indent || "") + "  ",
			onChompKeep: n,
			onComment: t
		}) : JSON.stringify(this);
	}
	static from(e, t, n) {
		let { replacer: r } = n, i = new this(e);
		if (t && Symbol.iterator in Object(t)) {
			let e = 0;
			for (let a of t) {
				if (typeof r == "function") {
					let n = t instanceof Set ? a : String(e++);
					a = r.call(t, n, a);
				}
				i.items.push(ir(a, void 0, n));
			}
		}
		return i;
	}
};
function Xr(e) {
	let t = E(e) ? e.value : e;
	return t && typeof t == "string" && (t = Number(t)), typeof t == "number" && Number.isInteger(t) && t >= 0 ? t : null;
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/common/seq.js
var Zr = {
	collection: "seq",
	default: !0,
	nodeClass: Yr,
	tag: "tag:yaml.org,2002:seq",
	resolve(e, t) {
		return Nn(e) || t("Expected a sequence for this tag"), e;
	},
	createNode: (e, t, n) => Yr.from(e, t, n)
}, Qr = {
	identify: (e) => typeof e == "string",
	default: !0,
	tag: "tag:yaml.org,2002:str",
	resolve: (e) => e,
	stringify(e, t, n, r) {
		return t = Object.assign({ actualString: !0 }, t), Tr(e, t, n, r);
	}
}, $r = {
	identify: (e) => e == null,
	createNode: () => new k(null),
	default: !0,
	tag: "tag:yaml.org,2002:null",
	test: /^(?:~|[Nn]ull|NULL)?$/,
	resolve: () => new k(null),
	stringify: ({ source: e }, t) => typeof e == "string" && $r.test.test(e) ? e : t.options.nullStr
}, ei = {
	identify: (e) => typeof e == "boolean",
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
	resolve: (e) => new k(e[0] === "t" || e[0] === "T"),
	stringify({ source: e, value: t }, n) {
		return e && ei.test.test(e) && t === (e[0] === "t" || e[0] === "T") ? e : t ? n.options.trueStr : n.options.falseStr;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function ti({ format: e, minFractionDigits: t, tag: n, value: r }) {
	if (typeof r == "bigint") return String(r);
	let i = typeof r == "number" ? r : Number(r);
	if (!isFinite(i)) return isNaN(i) ? ".nan" : i < 0 ? "-.inf" : ".inf";
	let a = Object.is(r, -0) ? "-0" : JSON.stringify(r);
	if (!e && t && (!n || n === "tag:yaml.org,2002:float") && /^-?\d/.test(a) && !a.includes("e")) {
		let e = a.indexOf(".");
		e < 0 && (e = a.length, a += ".");
		let n = t - (a.length - e - 1);
		for (; n-- > 0;) a += "0";
	}
	return a;
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/core/float.js
var ni = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (e) => e.slice(-3).toLowerCase() === "nan" ? NaN : e[0] === "-" ? -Infinity : Infinity,
	stringify: ti
}, ri = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
	resolve: (e) => parseFloat(e),
	stringify(e) {
		let t = Number(e.value);
		return isFinite(t) ? t.toExponential() : ti(e);
	}
}, ii = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
	resolve(e) {
		let t = new k(parseFloat(e)), n = e.indexOf(".");
		return n !== -1 && e[e.length - 1] === "0" && (t.minFractionDigits = e.length - n - 1), t;
	},
	stringify: ti
}, ai = (e) => typeof e == "bigint" || Number.isInteger(e), oi = (e, t, n, { intAsBigInt: r }) => r ? BigInt(e) : parseInt(e.substring(t), n);
function si(e, t, n) {
	let { value: r } = e;
	return ai(r) && r >= 0 ? n + r.toString(t) : ti(e);
}
var ci = {
	identify: (e) => ai(e) && e >= 0,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^0o[0-7]+$/,
	resolve: (e, t, n) => oi(e, 2, 8, n),
	stringify: (e) => si(e, 8, "0o")
}, li = {
	identify: ai,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9]+$/,
	resolve: (e, t, n) => oi(e, 0, 10, n),
	stringify: ti
}, ui = {
	identify: (e) => ai(e) && e >= 0,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^0x[0-9a-fA-F]+$/,
	resolve: (e, t, n) => oi(e, 2, 16, n),
	stringify: (e) => si(e, 16, "0x")
}, di = [
	Jr,
	Zr,
	Qr,
	$r,
	ei,
	ci,
	li,
	ui,
	ni,
	ri,
	ii
];
//#endregion
//#region node_modules/yaml/browser/dist/schema/json/schema.js
function fi(e) {
	return typeof e == "bigint" || Number.isInteger(e);
}
var pi = ({ value: e }) => JSON.stringify(e), mi = [
	{
		identify: (e) => typeof e == "string",
		default: !0,
		tag: "tag:yaml.org,2002:str",
		resolve: (e) => e,
		stringify: pi
	},
	{
		identify: (e) => e == null,
		createNode: () => new k(null),
		default: !0,
		tag: "tag:yaml.org,2002:null",
		test: /^null$/,
		resolve: () => null,
		stringify: pi
	},
	{
		identify: (e) => typeof e == "boolean",
		default: !0,
		tag: "tag:yaml.org,2002:bool",
		test: /^true$|^false$/,
		resolve: (e) => e === "true",
		stringify: pi
	},
	{
		identify: fi,
		default: !0,
		tag: "tag:yaml.org,2002:int",
		test: /^-?(?:0|[1-9][0-9]*)$/,
		resolve: (e, t, { intAsBigInt: n }) => n ? BigInt(e) : parseInt(e, 10),
		stringify: ({ value: e }) => fi(e) ? e.toString() : JSON.stringify(e)
	},
	{
		identify: (e) => typeof e == "number",
		default: !0,
		tag: "tag:yaml.org,2002:float",
		test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
		resolve: (e) => parseFloat(e),
		stringify: pi
	}
], hi = [Jr, Zr].concat(mi, {
	default: !0,
	tag: "",
	test: /^/,
	resolve(e, t) {
		return t(`Unresolved plain scalar ${JSON.stringify(e)}`), e;
	}
}), gi = {
	identify: (e) => e instanceof Uint8Array,
	default: !1,
	tag: "tag:yaml.org,2002:binary",
	resolve(e, t) {
		if (typeof atob == "function") {
			let t = atob(e.replace(/[\n\r]/g, "")), n = new Uint8Array(t.length);
			for (let e = 0; e < t.length; ++e) n[e] = t.charCodeAt(e);
			return n;
		}
		return t("This environment does not support reading binary tags; either Buffer or atob is required"), e;
	},
	stringify({ comment: e, type: t, value: n }, r, i, a) {
		if (!n) return "";
		let o = n, s;
		if (typeof btoa == "function") {
			let e = "";
			for (let t = 0; t < o.length; ++t) e += String.fromCharCode(o[t]);
			s = btoa(e);
		} else throw Error("This environment does not support writing binary tags; either Buffer or btoa is required");
		if (t ??= k.BLOCK_LITERAL, t !== k.QUOTE_DOUBLE) {
			let e = Math.max(r.options.lineWidth - r.indent.length, r.options.minContentWidth), n = Math.ceil(s.length / e), i = Array(n);
			for (let t = 0, r = 0; t < n; ++t, r += e) i[t] = s.substr(r, e);
			s = i.join(t === k.BLOCK_LITERAL ? "\n" : " ");
		}
		return Tr({
			comment: e,
			type: t,
			value: s
		}, r, i, a);
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function _i(e, t) {
	if (Nn(e)) for (let n = 0; n < e.items.length; ++n) {
		let r = e.items[n];
		if (!T(r)) {
			if (Mn(r)) {
				r.items.length > 1 && t("Each pair must have its own sequence indicator");
				let e = r.items[0] || new Vr(new k(null));
				if (r.commentBefore && (e.key.commentBefore = e.key.commentBefore ? `${r.commentBefore}\n${e.key.commentBefore}` : r.commentBefore), r.comment) {
					let t = e.value ?? e.key;
					t.comment = t.comment ? `${r.comment}\n${t.comment}` : r.comment;
				}
				r = e;
			}
			e.items[n] = T(r) ? r : new Vr(r);
		}
	}
	else t("Expected a sequence for this tag");
	return e;
}
function vi(e, t, n) {
	let { replacer: r } = n, i = new Yr(e);
	i.tag = "tag:yaml.org,2002:pairs";
	let a = 0;
	if (t && Symbol.iterator in Object(t)) for (let e of t) {
		typeof r == "function" && (e = r.call(t, String(a++), e));
		let o, s;
		if (Array.isArray(e)) {
			if (e.length === 2) o = e[0], s = e[1];
			else throw TypeError(`Expected [key, value] tuple: ${e}`);
		} else if (e && e instanceof Object) {
			let t = Object.keys(e);
			if (t.length === 1) o = t[0], s = e[o];
			else throw TypeError(`Expected tuple with one key, not ${t.length} keys`);
		} else o = e;
		i.items.push(Br(o, s, n));
	}
	return i;
}
var yi = {
	collection: "seq",
	default: !1,
	tag: "tag:yaml.org,2002:pairs",
	resolve: _i,
	createNode: vi
}, bi = class e extends Yr {
	constructor() {
		super(), this.add = qr.prototype.add.bind(this), this.delete = qr.prototype.delete.bind(this), this.get = qr.prototype.get.bind(this), this.has = qr.prototype.has.bind(this), this.set = qr.prototype.set.bind(this), this.tag = e.tag;
	}
	toJSON(e, t) {
		if (!t) return super.toJSON(e);
		let n = /* @__PURE__ */ new Map();
		t?.onCreate && t.onCreate(n);
		for (let e of this.items) {
			let r, i;
			if (T(e) ? (r = Zn(e.key, "", t), i = Zn(e.value, r, t)) : r = Zn(e, "", t), n.has(r)) throw Error("Ordered maps must not include duplicate keys");
			n.set(r, i);
		}
		return n;
	}
	static from(e, t, n) {
		let r = vi(e, t, n), i = new this();
		return i.items = r.items, i;
	}
};
bi.tag = "tag:yaml.org,2002:omap";
var xi = {
	collection: "seq",
	identify: (e) => e instanceof Map,
	nodeClass: bi,
	default: !1,
	tag: "tag:yaml.org,2002:omap",
	resolve(e, t) {
		let n = _i(e, t), r = [];
		for (let { key: e } of n.items) E(e) && (r.includes(e.value) ? t(`Ordered maps must not include duplicate keys: ${e.value}`) : r.push(e.value));
		return Object.assign(new bi(), n);
	},
	createNode: (e, t, n) => bi.from(e, t, n)
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function Si({ value: e, source: t }, n) {
	return t && (e ? Ci : wi).test.test(t) ? t : e ? n.options.trueStr : n.options.falseStr;
}
var Ci = {
	identify: (e) => e === !0,
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
	resolve: () => new k(!0),
	stringify: Si
}, wi = {
	identify: (e) => e === !1,
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
	resolve: () => new k(!1),
	stringify: Si
}, Ti = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (e) => e.slice(-3).toLowerCase() === "nan" ? NaN : e[0] === "-" ? -Infinity : Infinity,
	stringify: ti
}, Ei = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
	resolve: (e) => parseFloat(e.replace(/_/g, "")),
	stringify(e) {
		let t = Number(e.value);
		return isFinite(t) ? t.toExponential() : ti(e);
	}
}, Di = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
	resolve(e) {
		let t = new k(parseFloat(e.replace(/_/g, ""))), n = e.indexOf(".");
		if (n !== -1) {
			let r = e.substring(n + 1).replace(/_/g, "");
			r[r.length - 1] === "0" && (t.minFractionDigits = r.length);
		}
		return t;
	},
	stringify: ti
}, Oi = (e) => typeof e == "bigint" || Number.isInteger(e);
function ki(e, t, n, { intAsBigInt: r }) {
	let i = e[0];
	if ((i === "-" || i === "+") && (t += 1), e = e.substring(t).replace(/_/g, ""), r) {
		switch (n) {
			case 2:
				e = `0b${e}`;
				break;
			case 8:
				e = `0o${e}`;
				break;
			case 16: e = `0x${e}`;
		}
		let t = BigInt(e);
		return i === "-" ? BigInt(-1) * t : t;
	}
	let a = parseInt(e, n);
	return i === "-" ? -1 * a : a;
}
function Ai(e, t, n) {
	let { value: r } = e;
	if (Oi(r)) {
		let e = r.toString(t);
		return r < 0 ? "-" + n + e.substr(1) : n + e;
	}
	return ti(e);
}
var ji = {
	identify: Oi,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "BIN",
	test: /^[-+]?0b[0-1_]+$/,
	resolve: (e, t, n) => ki(e, 2, 2, n),
	stringify: (e) => Ai(e, 2, "0b")
}, Mi = {
	identify: Oi,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^[-+]?0[0-7_]+$/,
	resolve: (e, t, n) => ki(e, 1, 8, n),
	stringify: (e) => Ai(e, 8, "0")
}, Ni = {
	identify: Oi,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9][0-9_]*$/,
	resolve: (e, t, n) => ki(e, 0, 10, n),
	stringify: ti
}, Pi = {
	identify: Oi,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^[-+]?0x[0-9a-fA-F_]+$/,
	resolve: (e, t, n) => ki(e, 2, 16, n),
	stringify: (e) => Ai(e, 16, "0x")
}, Fi = class e extends qr {
	constructor(t) {
		super(t), this.tag = e.tag;
	}
	add(e) {
		let t;
		t = T(e) ? e : e && typeof e == "object" && "key" in e && "value" in e && e.value === null ? new Vr(e.key, null) : new Vr(e, null), Kr(this.items, t.key) || this.items.push(t);
	}
	get(e, t) {
		let n = Kr(this.items, e);
		return !t && T(n) ? E(n.key) ? n.key.value : n.key : n;
	}
	set(e, t) {
		if (typeof t != "boolean") throw Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof t}`);
		let n = Kr(this.items, e);
		n && !t ? this.items.splice(this.items.indexOf(n), 1) : !n && t && this.items.push(new Vr(e));
	}
	toJSON(e, t) {
		return super.toJSON(e, t, Set);
	}
	toString(e, t, n) {
		if (!e) return JSON.stringify(this);
		if (this.hasAllNullValues(!0)) return super.toString(Object.assign({}, e, { allNullValues: !0 }), t, n);
		throw Error("Set items must all have null values");
	}
	static from(e, t, n) {
		let { replacer: r } = n, i = new this(e);
		if (t && Symbol.iterator in Object(t)) for (let e of t) typeof r == "function" && (e = r.call(t, e, e)), i.items.push(Br(e, null, n));
		return i;
	}
};
Fi.tag = "tag:yaml.org,2002:set";
var Ii = {
	collection: "map",
	identify: (e) => e instanceof Set,
	nodeClass: Fi,
	default: !1,
	tag: "tag:yaml.org,2002:set",
	createNode: (e, t, n) => Fi.from(e, t, n),
	resolve(e, t) {
		if (Mn(e)) {
			if (e.hasAllNullValues(!0)) return Object.assign(new Fi(), e);
			t("Set items must all have null values");
		} else t("Expected a mapping for this tag");
		return e;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
function Li(e, t) {
	let n = e[0], r = n === "-" || n === "+" ? e.substring(1) : e, i = (e) => t ? BigInt(e) : Number(e), a = r.replace(/_/g, "").split(":").reduce((e, t) => e * i(60) + i(t), i(0));
	return n === "-" ? i(-1) * a : a;
}
function Ri(e) {
	let { value: t } = e, n = (e) => e;
	if (typeof t == "bigint") n = (e) => BigInt(e);
	else if (isNaN(t) || !isFinite(t)) return ti(e);
	let r = "";
	t < 0 && (r = "-", t *= n(-1));
	let i = n(60), a = [t % i];
	return t < 60 ? a.unshift(0) : (t = (t - a[0]) / i, a.unshift(t % i), t >= 60 && (t = (t - a[0]) / i, a.unshift(t))), r + a.map((e) => String(e).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
var zi = {
	identify: (e) => typeof e == "bigint" || Number.isInteger(e),
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
	resolve: (e, t, { intAsBigInt: n }) => Li(e, n),
	stringify: Ri
}, Bi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
	resolve: (e) => Li(e, !1),
	stringify: Ri
}, Vi = {
	identify: (e) => e instanceof Date,
	default: !0,
	tag: "tag:yaml.org,2002:timestamp",
	test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
	resolve(e) {
		let t = e.match(Vi.test);
		if (!t) throw Error("!!timestamp expects a date, starting with yyyy-mm-dd");
		let [, n, r, i, a, o, s] = t.map(Number), c = t[7] ? Number((t[7] + "00").substr(1, 3)) : 0, l = Date.UTC(n, r - 1, i, a || 0, o || 0, s || 0, c), u = t[8];
		if (u && u !== "Z") {
			let e = Li(u, !1);
			Math.abs(e) < 30 && (e *= 60), l -= 6e4 * e;
		}
		return new Date(l);
	},
	stringify: ({ value: e }) => e?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
}, Hi = [
	Jr,
	Zr,
	Qr,
	$r,
	Ci,
	wi,
	ji,
	Mi,
	Ni,
	Pi,
	Ti,
	Ei,
	Di,
	gi,
	Nr,
	xi,
	yi,
	Ii,
	zi,
	Bi,
	Vi
], Ui = /* @__PURE__ */ new Map([
	["core", di],
	["failsafe", [
		Jr,
		Zr,
		Qr
	]],
	["json", hi],
	["yaml11", Hi],
	["yaml-1.1", Hi]
]), Wi = {
	binary: gi,
	bool: ei,
	float: ii,
	floatExp: ri,
	floatNaN: ni,
	floatTime: Bi,
	int: li,
	intHex: ui,
	intOct: ci,
	intTime: zi,
	map: Jr,
	merge: Nr,
	null: $r,
	omap: xi,
	pairs: yi,
	seq: Zr,
	set: Ii,
	timestamp: Vi
}, Gi = {
	"tag:yaml.org,2002:binary": gi,
	"tag:yaml.org,2002:merge": Nr,
	"tag:yaml.org,2002:omap": xi,
	"tag:yaml.org,2002:pairs": yi,
	"tag:yaml.org,2002:set": Ii,
	"tag:yaml.org,2002:timestamp": Vi
};
function Ki(e, t, n) {
	let r = Ui.get(t);
	if (r && !e) return n && !r.includes(Nr) ? r.concat(Nr) : r.slice();
	let i = r;
	if (!i) {
		if (Array.isArray(e)) i = [];
		else {
			let e = Array.from(Ui.keys()).filter((e) => e !== "yaml11").map((e) => JSON.stringify(e)).join(", ");
			throw Error(`Unknown schema "${t}"; use one of ${e} or define customTags array`);
		}
	}
	if (Array.isArray(e)) for (let t of e) i = i.concat(t);
	else typeof e == "function" && (i = e(i.slice()));
	return n && (i = i.concat(Nr)), i.reduce((e, t) => {
		let n = typeof t == "string" ? Wi[t] : t;
		if (!n) {
			let e = JSON.stringify(t), n = Object.keys(Wi).map((e) => JSON.stringify(e)).join(", ");
			throw Error(`Unknown custom tag ${e}; use one of ${n}`);
		}
		return e.includes(n) || e.push(n), e;
	}, []);
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/Schema.js
var qi = (e, t) => e.key < t.key ? -1 : +(e.key > t.key), Ji = class e {
	constructor({ compat: e, customTags: t, merge: n, resolveKnownTags: r, schema: i, sortMapEntries: a, toStringDefaults: o }) {
		this.compat = Array.isArray(e) ? Ki(e, "compat") : e ? Ki(null, e) : null, this.name = typeof i == "string" && i || "core", this.knownTags = r ? Gi : {}, this.tags = Ki(t, this.name, n), this.toStringOptions = o ?? null, Object.defineProperty(this, Tn, { value: Jr }), Object.defineProperty(this, Dn, { value: Qr }), Object.defineProperty(this, On, { value: Zr }), this.sortMapEntries = typeof a == "function" ? a : a === !0 ? qi : null;
	}
	clone() {
		let t = Object.create(e.prototype, Object.getOwnPropertyDescriptors(this));
		return t.tags = this.tags.slice(), t;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function Yi(e, t) {
	let n = [], r = t.directives === !0;
	if (t.directives !== !1 && e.directives) {
		let t = e.directives.toString(e);
		t ? (n.push(t), r = !0) : e.directives.docStart && (r = !0);
	}
	r && n.push("---");
	let i = Er(e, t), { commentString: a } = i.options;
	if (e.commentBefore) {
		n.length !== 1 && n.unshift("");
		let t = a(e.commentBefore);
		n.unshift(lr(t, ""));
	}
	let o = !1, s = null;
	if (e.contents) {
		if (O(e.contents)) {
			if (e.contents.spaceBefore && r && n.push(""), e.contents.commentBefore) {
				let t = a(e.contents.commentBefore);
				n.push(lr(t, ""));
			}
			i.forceBlockIndent = !!e.comment, s = e.contents.comment;
		}
		let t = s ? void 0 : () => o = !0, c = kr(e.contents, i, () => s = null, t);
		s && (c += ur(c, "", a(s))), (c[0] === "|" || c[0] === ">") && n[n.length - 1] === "---" ? n[n.length - 1] = `--- ${c}` : n.push(c);
	} else n.push(kr(e.contents, i));
	if (e.directives?.docEnd) {
		if (e.comment) {
			let t = a(e.comment);
			t.includes("\n") ? (n.push("..."), n.push(lr(t, ""))) : n.push(`... ${t}`);
		} else n.push("...");
	} else {
		let t = e.comment;
		t && o && (t = t.replace(/^\n+/, "")), t && ((!o || s) && n[n.length - 1] !== "" && n.push(""), n.push(lr(a(t), "")));
	}
	return n.join("\n") + "\n";
}
//#endregion
//#region node_modules/yaml/browser/dist/doc/Document.js
var Xi = class e {
	constructor(e, t, n) {
		this.commentBefore = null, this.comment = null, this.errors = [], this.warnings = [], Object.defineProperty(this, kn, { value: wn });
		let r = null;
		typeof t == "function" || Array.isArray(t) ? r = t : n === void 0 && t && (n = t, t = void 0);
		let i = Object.assign({
			intAsBigInt: !1,
			keepSourceTokens: !1,
			logLevel: "warn",
			prettyErrors: !0,
			strict: !0,
			stringKeys: !1,
			uniqueKeys: !0,
			version: "1.2"
		}, n);
		this.options = i;
		let { version: a } = i;
		n?._directives ? (this.directives = n._directives.atDocument(), this.directives.yaml.explicit && (a = this.directives.yaml.version)) : this.directives = new Gn({ version: a }), this.setSchema(a, n), this.contents = e === void 0 ? null : this.createNode(e, r, n);
	}
	clone() {
		let t = Object.create(e.prototype, { [kn]: { value: wn } });
		return t.commentBefore = this.commentBefore, t.comment = this.comment, t.errors = this.errors.slice(), t.warnings = this.warnings.slice(), t.options = Object.assign({}, this.options), this.directives && (t.directives = this.directives.clone()), t.schema = this.schema.clone(), t.contents = O(this.contents) ? this.contents.clone(t.schema) : this.contents, this.range && (t.range = this.range.slice()), t;
	}
	add(e) {
		Zi(this.contents) && this.contents.add(e);
	}
	addIn(e, t) {
		Zi(this.contents) && this.contents.addIn(e, t);
	}
	createAlias(e, t) {
		if (!e.anchor) {
			let n = qn(this);
			e.anchor = !t || n.has(t) ? Jn(t || "a", n) : t;
		}
		return new $n(e.anchor);
	}
	createNode(e, t, n) {
		let r;
		if (typeof t == "function") e = t.call({ "": e }, "", e), r = t;
		else if (Array.isArray(t)) {
			let e = t.filter((e) => typeof e == "number" || e instanceof String || e instanceof Number).map(String);
			e.length > 0 && (t = t.concat(e)), r = t;
		} else n === void 0 && t && (n = t, t = void 0);
		let { aliasDuplicateObjects: i, anchorPrefix: a, flow: o, keepUndefined: s, onTagObj: c, tag: l } = n ?? {}, { onAnchor: u, setAnchors: d, sourceObjects: f } = Yn(this, a || "a"), p = {
			aliasDuplicateObjects: i ?? !0,
			keepUndefined: s ?? !1,
			onAnchor: u,
			onTagObj: c,
			replacer: r,
			schema: this.schema,
			sourceObjects: f
		}, m = ir(e, l, p);
		return o && D(m) && (m.flow = !0), d(), m;
	}
	createPair(e, t, n = {}) {
		return new Vr(this.createNode(e, null, n), this.createNode(t, null, n));
	}
	delete(e) {
		return Zi(this.contents) ? this.contents.delete(e) : !1;
	}
	deleteIn(e) {
		return or(e) ? this.contents != null && (this.contents = null, !0) : Zi(this.contents) ? this.contents.deleteIn(e) : !1;
	}
	get(e, t) {
		return D(this.contents) ? this.contents.get(e, t) : void 0;
	}
	getIn(e, t) {
		return or(e) ? !t && E(this.contents) ? this.contents.value : this.contents : D(this.contents) ? this.contents.getIn(e, t) : void 0;
	}
	has(e) {
		return D(this.contents) ? this.contents.has(e) : !1;
	}
	hasIn(e) {
		return or(e) ? this.contents !== void 0 : D(this.contents) ? this.contents.hasIn(e) : !1;
	}
	set(e, t) {
		this.contents == null ? this.contents = ar(this.schema, [e], t) : Zi(this.contents) && this.contents.set(e, t);
	}
	setIn(e, t) {
		or(e) ? this.contents = t : this.contents == null ? this.contents = ar(this.schema, Array.from(e), t) : Zi(this.contents) && this.contents.setIn(e, t);
	}
	setSchema(e, t = {}) {
		typeof e == "number" && (e = String(e));
		let n;
		switch (e) {
			case "1.1":
				this.directives ? this.directives.yaml.version = "1.1" : this.directives = new Gn({ version: "1.1" }), n = {
					resolveKnownTags: !1,
					schema: "yaml-1.1"
				};
				break;
			case "1.2":
			case "next":
				this.directives ? this.directives.yaml.version = e : this.directives = new Gn({ version: e }), n = {
					resolveKnownTags: !0,
					schema: "core"
				};
				break;
			case null:
				this.directives && delete this.directives, n = null;
				break;
			default: {
				let t = JSON.stringify(e);
				throw Error(`Expected '1.1', '1.2' or null as first argument, but found: ${t}`);
			}
		}
		if (t.schema instanceof Object) this.schema = t.schema;
		else if (n) this.schema = new Ji(Object.assign(n, t));
		else throw Error("With a null YAML version, the { schema: Schema } option is required");
	}
	toJS({ json: e, jsonArg: t, mapAsMap: n, maxAliasCount: r, onAnchor: i, reviver: a } = {}) {
		let o = {
			anchors: /* @__PURE__ */ new Map(),
			doc: this,
			keep: !e,
			mapAsMap: n === !0,
			mapKeyWarned: !1,
			maxAliasCount: typeof r == "number" ? r : 100
		}, s = Zn(this.contents, t ?? "", o);
		if (typeof i == "function") for (let { count: e, res: t } of o.anchors.values()) i(t, e);
		return typeof a == "function" ? Xn(a, { "": s }, "", s) : s;
	}
	toJSON(e, t) {
		return this.toJS({
			json: !0,
			jsonArg: e,
			mapAsMap: !1,
			onAnchor: t
		});
	}
	toString(e = {}) {
		if (this.errors.length > 0) throw Error("Document with errors cannot be stringified");
		if ("indent" in e && (!Number.isInteger(e.indent) || Number(e.indent) <= 0)) {
			let t = JSON.stringify(e.indent);
			throw Error(`"indent" option must be a positive integer, not ${t}`);
		}
		return Yi(this, e);
	}
};
function Zi(e) {
	if (D(e)) return !0;
	throw Error("Expected a YAML collection as document contents");
}
//#endregion
//#region node_modules/yaml/browser/dist/errors.js
var Qi = class extends Error {
	constructor(e, t, n, r) {
		super(), this.name = e, this.code = n, this.message = r, this.pos = t;
	}
}, $i = class extends Qi {
	constructor(e, t, n) {
		super("YAMLParseError", e, t, n);
	}
}, ea = class extends Qi {
	constructor(e, t, n) {
		super("YAMLWarning", e, t, n);
	}
}, ta = (e, t) => (n) => {
	if (n.pos[0] === -1) return;
	n.linePos = n.pos.map((e) => t.linePos(e));
	let { line: r, col: i } = n.linePos[0];
	n.message += ` at line ${r}, column ${i}`;
	let a = i - 1, o = e.substring(t.lineStarts[r - 1], t.lineStarts[r]).replace(/[\n\r]+$/, "");
	if (a >= 60 && o.length > 80) {
		let e = Math.min(a - 39, o.length - 79);
		o = "…" + o.substring(e), a -= e - 1;
	}
	if (o.length > 80 && (o = o.substring(0, 79) + "…"), r > 1 && /^ *$/.test(o.substring(0, a))) {
		let n = e.substring(t.lineStarts[r - 2], t.lineStarts[r - 1]);
		n.length > 80 && (n = n.substring(0, 79) + "…\n"), o = n + o;
	}
	if (/[^ ]/.test(o)) {
		let e = 1, t = n.linePos[1];
		t?.line === r && t.col > i && (e = Math.max(1, Math.min(t.col - i, 80 - a)));
		let s = " ".repeat(a) + "^".repeat(e);
		n.message += `:\n\n${o}\n${s}\n`;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-props.js
function na(e, { flow: t, indicator: n, next: r, offset: i, onError: a, parentIndent: o, startOnNewline: s }) {
	let c = !1, l = s, u = s, d = "", f = "", p = !1, m = !1, h = null, g = null, _ = null, v = null, y = null, ee = null, b = null;
	for (let i of e) switch (m &&= (i.type !== "space" && i.type !== "newline" && i.type !== "comma" && a(i.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space"), !1), h &&= (l && i.type !== "comment" && i.type !== "newline" && a(h, "TAB_AS_INDENT", "Tabs are not allowed as indentation"), null), i.type) {
		case "space":
			!t && (n !== "doc-start" || r?.type !== "flow-collection") && i.source.includes("	") && (h = i), u = !0;
			break;
		case "comment": {
			u || a(i, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
			let e = i.source.substring(1) || " ";
			d ? d += f + e : d = e, f = "", l = !1;
			break;
		}
		case "newline":
			l ? d ? d += i.source : (!ee || n !== "seq-item-ind") && (c = !0) : f += i.source, l = !0, p = !0, (g || _) && (v = i), u = !0;
			break;
		case "anchor":
			g && a(i, "MULTIPLE_ANCHORS", "A node can have at most one anchor"), i.source.endsWith(":") && a(i.offset + i.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", !0), g = i, b ??= i.offset, l = !1, u = !1, m = !0;
			break;
		case "tag":
			_ && a(i, "MULTIPLE_TAGS", "A node can have at most one tag"), _ = i, b ??= i.offset, l = !1, u = !1, m = !0;
			break;
		case n:
			(g || _) && a(i, "BAD_PROP_ORDER", `Anchors and tags must be after the ${i.source} indicator`), ee && a(i, "UNEXPECTED_TOKEN", `Unexpected ${i.source} in ${t ?? "collection"}`), ee = i, l = n === "seq-item-ind" || n === "explicit-key-ind", u = !1;
			break;
		case "comma": if (t) {
			y && a(i, "UNEXPECTED_TOKEN", `Unexpected , in ${t}`), y = i, l = !1, u = !1;
			break;
		}
		default: a(i, "UNEXPECTED_TOKEN", `Unexpected ${i.type} token`), l = !1, u = !1;
	}
	let x = e[e.length - 1], te = x ? x.offset + x.source.length : i;
	return m && r && r.type !== "space" && r.type !== "newline" && r.type !== "comma" && (r.type !== "scalar" || r.source !== "") && a(r.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space"), h && (l && h.indent <= o || r?.type === "block-map" || r?.type === "block-seq") && a(h, "TAB_AS_INDENT", "Tabs are not allowed as indentation"), {
		comma: y,
		found: ee,
		spaceBefore: c,
		comment: d,
		hasNewline: p,
		anchor: g,
		tag: _,
		newlineAfterProp: v,
		end: te,
		start: b ?? te
	};
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-contains-newline.js
function ra(e) {
	if (!e) return null;
	switch (e.type) {
		case "alias":
		case "scalar":
		case "double-quoted-scalar":
		case "single-quoted-scalar":
			if (e.source.includes("\n")) return !0;
			if (e.end) {
				for (let t of e.end) if (t.type === "newline") return !0;
			}
			return !1;
		case "flow-collection":
			for (let t of e.items) {
				for (let e of t.start) if (e.type === "newline") return !0;
				if (t.sep) {
					for (let e of t.sep) if (e.type === "newline") return !0;
				}
				if (ra(t.key) || ra(t.value)) return !0;
			}
			return !1;
		default: return !0;
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function ia(e, t, n) {
	if (t?.type === "flow-collection") {
		let r = t.end[0];
		r.indent === e && (r.source === "]" || r.source === "}") && ra(t) && n(r, "BAD_INDENT", "Flow end indicator should be more indented than parent", !0);
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-map-includes.js
function aa(e, t, n) {
	let { uniqueKeys: r } = e.options;
	if (r === !1) return !1;
	let i = typeof r == "function" ? r : (e, t) => e === t || E(e) && E(t) && e.value === t.value;
	return t.some((e) => i(e.key, n));
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-block-map.js
var oa = "All mapping items must start at the same column";
function sa({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = new ((a?.nodeClass) ?? qr)(n.schema);
	n.atRoot &&= !1;
	let s = r.offset, c = null;
	for (let a of r.items) {
		let { start: l, key: u, sep: d, value: f } = a, p = na(l, {
			indicator: "explicit-key-ind",
			next: u ?? d?.[0],
			offset: s,
			onError: i,
			parentIndent: r.indent,
			startOnNewline: !0
		}), m = !p.found;
		if (m) {
			if (u && (u.type === "block-seq" ? i(s, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key") : "indent" in u && u.indent !== r.indent && i(s, "BAD_INDENT", oa)), !p.anchor && !p.tag && !d) {
				c = p.end, p.comment && (o.comment ? o.comment += "\n" + p.comment : o.comment = p.comment);
				continue;
			}
			(p.newlineAfterProp || ra(u)) && i(u ?? l[l.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
		} else p.found?.indent !== r.indent && i(s, "BAD_INDENT", oa);
		n.atKey = !0;
		let h = p.end, g = u ? e(n, u, p, i) : t(n, h, l, null, p, i);
		n.schema.compat && ia(r.indent, u, i), n.atKey = !1, aa(n, o.items, g) && i(h, "DUPLICATE_KEY", "Map keys must be unique");
		let _ = na(d ?? [], {
			indicator: "map-value-ind",
			next: f,
			offset: g.range[2],
			onError: i,
			parentIndent: r.indent,
			startOnNewline: !u || u.type === "block-scalar"
		});
		if (s = _.end, _.found) {
			m && (f?.type === "block-map" && !_.hasNewline && i(s, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings"), n.options.strict && p.start < _.found.offset - 1024 && i(g.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key"));
			let c = f ? e(n, f, _, i) : t(n, s, d, null, _, i);
			n.schema.compat && ia(r.indent, f, i), s = c.range[2];
			let l = new Vr(g, c);
			n.options.keepSourceTokens && (l.srcToken = a), o.items.push(l);
		} else {
			m && i(g.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values"), _.comment && (g.comment ? g.comment += "\n" + _.comment : g.comment = _.comment);
			let e = new Vr(g);
			n.options.keepSourceTokens && (e.srcToken = a), o.items.push(e);
		}
	}
	return c && c < s && i(c, "IMPOSSIBLE", "Map comment with trailing content"), o.range = [
		r.offset,
		s,
		c ?? s
	], o;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-block-seq.js
function ca({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = new ((a?.nodeClass) ?? Yr)(n.schema);
	n.atRoot &&= !1, n.atKey &&= !1;
	let s = r.offset, c = null;
	for (let { start: a, value: l } of r.items) {
		let u = na(a, {
			indicator: "seq-item-ind",
			next: l,
			offset: s,
			onError: i,
			parentIndent: r.indent,
			startOnNewline: !0
		});
		if (!u.found) {
			if (u.anchor || u.tag || l) l?.type === "block-seq" ? i(u.end, "BAD_INDENT", "All sequence items must start at the same column") : i(s, "MISSING_CHAR", "Sequence item without - indicator");
			else {
				c = u.end, u.comment && (o.comment = u.comment);
				continue;
			}
		}
		let d = l ? e(n, l, u, i) : t(n, u.end, a, null, u, i);
		n.schema.compat && ia(r.indent, l, i), s = d.range[2], o.items.push(d);
	}
	return o.range = [
		r.offset,
		s,
		c ?? s
	], o;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-end.js
function la(e, t, n, r) {
	let i = "";
	if (e) {
		let a = !1, o = "";
		for (let s of e) {
			let { source: e, type: c } = s;
			switch (c) {
				case "space":
					a = !0;
					break;
				case "comment": {
					n && !a && r(s, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
					let t = e.substring(1) || " ";
					i ? i += o + t : i = t, o = "";
					break;
				}
				case "newline":
					i && (o += e), a = !0;
					break;
				default: r(s, "UNEXPECTED_TOKEN", `Unexpected ${c} at node end`);
			}
			t += e.length;
		}
	}
	return {
		comment: i,
		offset: t
	};
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-flow-collection.js
var ua = "Block collections are not allowed within flow collections", da = (e) => e && (e.type === "block-map" || e.type === "block-seq");
function fa({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = r.start.source === "{", s = o ? "flow map" : "flow sequence", c = new ((a?.nodeClass) ?? (o ? qr : Yr))(n.schema);
	c.flow = !0;
	let l = n.atRoot;
	l && (n.atRoot = !1), n.atKey &&= !1;
	let u = r.offset + r.start.source.length;
	for (let a = 0; a < r.items.length; ++a) {
		let l = r.items[a], { start: d, key: f, sep: p, value: m } = l, h = na(d, {
			flow: s,
			indicator: "explicit-key-ind",
			next: f ?? p?.[0],
			offset: u,
			onError: i,
			parentIndent: r.indent,
			startOnNewline: !1
		});
		if (!h.found) {
			if (!h.anchor && !h.tag && !p && !m) {
				a === 0 && h.comma ? i(h.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${s}`) : a < r.items.length - 1 && i(h.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${s}`), h.comment && (c.comment ? c.comment += "\n" + h.comment : c.comment = h.comment), u = h.end;
				continue;
			}
			!o && n.options.strict && ra(f) && i(f, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
		}
		if (a === 0) h.comma && i(h.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${s}`);
		else if (h.comma || i(h.start, "MISSING_CHAR", `Missing , between ${s} items`), h.comment) {
			let e = "";
			loop: for (let t of d) switch (t.type) {
				case "comma":
				case "space": break;
				case "comment":
					e = t.source.substring(1);
					break loop;
				default: break loop;
			}
			if (e) {
				let t = c.items[c.items.length - 1];
				T(t) && (t = t.value ?? t.key), t.comment ? t.comment += "\n" + e : t.comment = e, h.comment = h.comment.substring(e.length + 1);
			}
		}
		if (!o && !p && !h.found) {
			let r = m ? e(n, m, h, i) : t(n, h.end, p, null, h, i);
			c.items.push(r), u = r.range[2], da(m) && i(r.range, "BLOCK_IN_FLOW", ua);
		} else {
			n.atKey = !0;
			let a = h.end, g = f ? e(n, f, h, i) : t(n, a, d, null, h, i);
			da(f) && i(g.range, "BLOCK_IN_FLOW", ua), n.atKey = !1;
			let _ = na(p ?? [], {
				flow: s,
				indicator: "map-value-ind",
				next: m,
				offset: g.range[2],
				onError: i,
				parentIndent: r.indent,
				startOnNewline: !1
			});
			if (_.found) {
				if (!o && !h.found && n.options.strict) {
					if (p) for (let e of p) {
						if (e === _.found) break;
						if (e.type === "newline") {
							i(e, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
							break;
						}
					}
					h.start < _.found.offset - 1024 && i(_.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
				}
			} else m && ("source" in m && m.source?.[0] === ":" ? i(m, "MISSING_CHAR", `Missing space after : in ${s}`) : i(_.start, "MISSING_CHAR", `Missing , or : between ${s} items`));
			let v = m ? e(n, m, _, i) : _.found ? t(n, _.end, p, null, _, i) : null;
			v ? da(m) && i(v.range, "BLOCK_IN_FLOW", ua) : _.comment && (g.comment ? g.comment += "\n" + _.comment : g.comment = _.comment);
			let y = new Vr(g, v);
			if (n.options.keepSourceTokens && (y.srcToken = l), o) {
				let e = c;
				aa(n, e.items, g) && i(a, "DUPLICATE_KEY", "Map keys must be unique"), e.items.push(y);
			} else {
				let e = new qr(n.schema);
				e.flow = !0, e.items.push(y);
				let t = (v ?? g).range;
				e.range = [
					g.range[0],
					t[1],
					t[2]
				], c.items.push(e);
			}
			u = v ? v.range[2] : _.end;
		}
	}
	let d = o ? "}" : "]", [f, ...p] = r.end, m = u;
	if (f?.source === d) m = f.offset + f.source.length;
	else {
		let e = s[0].toUpperCase() + s.substring(1), t = l ? `${e} must end with a ${d}` : `${e} in block collection must be sufficiently indented and end with a ${d}`;
		i(u, l ? "MISSING_CHAR" : "BAD_INDENT", t), f && f.source.length !== 1 && p.unshift(f);
	}
	if (p.length > 0) {
		let e = la(p, m, n.options.strict, i);
		e.comment && (c.comment ? c.comment += "\n" + e.comment : c.comment = e.comment), c.range = [
			r.offset,
			m,
			e.offset
		];
	} else c.range = [
		r.offset,
		m,
		m
	];
	return c;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/compose-collection.js
function pa(e, t, n, r, i, a) {
	let o = n.type === "block-map" ? sa(e, t, n, r, a) : n.type === "block-seq" ? ca(e, t, n, r, a) : fa(e, t, n, r, a), s = o.constructor;
	return i === "!" || i === s.tagName ? (o.tag = s.tagName, o) : (i && (o.tag = i), o);
}
function ma(e, t, n, r, i) {
	let a = r.tag, o = a ? t.directives.tagName(a.source, (e) => i(a, "TAG_RESOLVE_FAILED", e)) : null;
	if (n.type === "block-seq") {
		let { anchor: e, newlineAfterProp: t } = r, n = e && a ? e.offset > a.offset ? e : a : e ?? a;
		n && (!t || t.offset < n.offset) && i(n, "MISSING_CHAR", "Missing newline after block sequence props");
	}
	let s = n.type === "block-map" ? "map" : n.type === "block-seq" ? "seq" : n.start.source === "{" ? "map" : "seq";
	if (!a || !o || o === "!" || o === qr.tagName && s === "map" || o === Yr.tagName && s === "seq") return pa(e, t, n, i, o);
	let c = t.schema.tags.find((e) => e.tag === o && e.collection === s);
	if (!c) {
		let r = t.schema.knownTags[o];
		if (r?.collection === s) t.schema.tags.push(Object.assign({}, r, { default: !1 })), c = r;
		else return r ? i(a, "BAD_COLLECTION_TYPE", `${r.tag} used for ${s} collection, but expects ${r.collection ?? "scalar"}`, !0) : i(a, "TAG_RESOLVE_FAILED", `Unresolved tag: ${o}`, !0), pa(e, t, n, i, o);
	}
	let l = pa(e, t, n, i, o, c), u = c.resolve?.(l, (e) => i(a, "TAG_RESOLVE_FAILED", e), t.options) ?? l, d = O(u) ? u : new k(u);
	return d.range = l.range, d.tag = o, c?.format && (d.format = c.format), d;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function ha(e, t, n) {
	let r = t.offset, i = ga(t, e.options.strict, n);
	if (!i) return {
		value: "",
		type: null,
		comment: "",
		range: [
			r,
			r,
			r
		]
	};
	let a = i.mode === ">" ? k.BLOCK_FOLDED : k.BLOCK_LITERAL, o = t.source ? _a(t.source) : [], s = o.length;
	for (let e = o.length - 1; e >= 0; --e) {
		let t = o[e][1];
		if (t === "" || t === "\r") s = e;
		else break;
	}
	if (s === 0) {
		let e = i.chomp === "+" && o.length > 0 ? "\n".repeat(Math.max(1, o.length - 1)) : "", n = r + i.length;
		return t.source && (n += t.source.length), {
			value: e,
			type: a,
			comment: i.comment,
			range: [
				r,
				n,
				n
			]
		};
	}
	let c = t.indent + i.indent, l = t.offset + i.length, u = 0;
	for (let t = 0; t < s; ++t) {
		let [r, a] = o[t];
		if (a === "" || a === "\r") i.indent === 0 && r.length > c && (c = r.length);
		else {
			r.length < c && n(l + r.length, "MISSING_CHAR", "Block scalars with more-indented leading empty lines must use an explicit indentation indicator"), i.indent === 0 && (c = r.length), u = t, c === 0 && !e.atRoot && n(l, "BAD_INDENT", "Block scalar values in collections must be indented");
			break;
		}
		l += r.length + a.length + 1;
	}
	for (let e = o.length - 1; e >= s; --e) o[e][0].length > c && (s = e + 1);
	let d = "", f = "", p = !1;
	for (let e = 0; e < u; ++e) d += o[e][0].slice(c) + "\n";
	for (let e = u; e < s; ++e) {
		let [t, r] = o[e];
		l += t.length + r.length + 1;
		let s = r[r.length - 1] === "\r";
		/* istanbul ignore if already caught in lexer */
		if (s && (r = r.slice(0, -1)), r && t.length < c) {
			let e = `Block scalar lines must not be less indented than their ${i.indent ? "explicit indentation indicator" : "first line"}`;
			n(l - r.length - (s ? 2 : 1), "BAD_INDENT", e), t = "";
		}
		a === k.BLOCK_LITERAL ? (d += f + t.slice(c) + r, f = "\n") : t.length > c || r[0] === "	" ? (f === " " ? f = "\n" : !p && f === "\n" && (f = "\n\n"), d += f + t.slice(c) + r, f = "\n", p = !0) : r === "" ? f === "\n" ? d += "\n" : f = "\n" : (d += f + r, f = " ", p = !1);
	}
	switch (i.chomp) {
		case "-": break;
		case "+":
			for (let e = s; e < o.length; ++e) d += "\n" + o[e][0].slice(c);
			d[d.length - 1] !== "\n" && (d += "\n");
			break;
		default: d += "\n";
	}
	let m = r + i.length + t.source.length;
	return {
		value: d,
		type: a,
		comment: i.comment,
		range: [
			r,
			m,
			m
		]
	};
}
function ga({ offset: e, props: t }, n, r) {
	/* istanbul ignore if should not happen */
	if (t[0].type !== "block-scalar-header") return r(t[0], "IMPOSSIBLE", "Block scalar header not found"), null;
	let { source: i } = t[0], a = i[0], o = 0, s = "", c = -1;
	for (let t = 1; t < i.length; ++t) {
		let n = i[t];
		if (!s && (n === "-" || n === "+")) s = n;
		else {
			let r = Number(n);
			!o && r ? o = r : c === -1 && (c = e + t);
		}
	}
	c !== -1 && r(c, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${i}`);
	let l = !1, u = "", d = i.length;
	for (let e = 1; e < t.length; ++e) {
		let i = t[e];
		switch (i.type) {
			case "space": l = !0;
			case "newline":
				d += i.source.length;
				break;
			case "comment":
				n && !l && r(i, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters"), d += i.source.length, u = i.source.substring(1);
				break;
			case "error":
				r(i, "UNEXPECTED_TOKEN", i.message), d += i.source.length;
				break;
			/* istanbul ignore next should not happen */
			default: {
				r(i, "UNEXPECTED_TOKEN", `Unexpected token in block scalar header: ${i.type}`);
				let e = i.source;
				e && typeof e == "string" && (d += e.length);
			}
		}
	}
	return {
		mode: a,
		indent: o,
		chomp: s,
		comment: u,
		length: d
	};
}
function _a(e) {
	let t = e.split(/\n( *)/), n = t[0], r = n.match(/^( *)/), i = [r?.[1] ? [r[1], n.slice(r[1].length)] : ["", n]];
	for (let e = 1; e < t.length; e += 2) i.push([t[e], t[e + 1]]);
	return i;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function va(e, t, n) {
	let { offset: r, type: i, source: a, end: o } = e, s, c, l = (e, t, i) => n(r + e, t, i);
	switch (i) {
		case "scalar":
			s = k.PLAIN, c = ya(a, l);
			break;
		case "single-quoted-scalar":
			s = k.QUOTE_SINGLE, c = ba(a, l);
			break;
		case "double-quoted-scalar":
			s = k.QUOTE_DOUBLE, c = Sa(a, l);
			break;
		/* istanbul ignore next should not happen */
		default: return n(e, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${i}`), {
			value: "",
			type: null,
			comment: "",
			range: [
				r,
				r + a.length,
				r + a.length
			]
		};
	}
	let u = r + a.length, d = la(o, u, t, n);
	return {
		value: c,
		type: s,
		comment: d.comment,
		range: [
			r,
			u,
			d.offset
		]
	};
}
function ya(e, t) {
	let n = "";
	switch (e[0]) {
		/* istanbul ignore next should not happen */
		case "	":
			n = "a tab character";
			break;
		case ",":
			n = "flow indicator character ,";
			break;
		case "%":
			n = "directive indicator character %";
			break;
		case "|":
		case ">":
			n = `block scalar indicator ${e[0]}`;
			break;
		case "@":
		case "`": n = `reserved character ${e[0]}`;
	}
	return n && t(0, "BAD_SCALAR_START", `Plain value cannot start with ${n}`), xa(e);
}
function ba(e, t) {
	return (e[e.length - 1] !== "'" || e.length === 1) && t(e.length, "MISSING_CHAR", "Missing closing 'quote"), xa(e.slice(1, -1)).replace(/''/g, "'");
}
function xa(e) {
	let t = /(.*?)\r?\n/sy, n = t.exec(e);
	if (!n) return e;
	let r, i;
	try {
		r = /* @__PURE__ */ RegExp("(?<![ 	])[ 	]+$"), i = /* @__PURE__ */ RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
	} catch {
		r = /[ \t]+$/, i = /^[ \t]+|[ \t]+$/g;
	}
	let a = n[1].replace(r, ""), o = " ", s = t.lastIndex;
	for (; n = t.exec(e);) {
		let e = n[1].replace(i, "");
		e === "" ? o === "\n" ? a += o : o = "\n" : (a += o + e, o = " "), s = t.lastIndex;
	}
	let c = /[ \t]*(.*)/sy;
	return c.lastIndex = s, n = c.exec(e), a + o + (n?.[1] ?? "");
}
function Sa(e, t) {
	let n = "";
	for (let r = 1; r < e.length - 1; ++r) {
		let i = e[r];
		if (i !== "\r" || e[r + 1] !== "\n") {
			if (i === "\n") {
				let { fold: t, offset: i } = Ca(e, r);
				n += t, r = i;
			} else if (i === "\\") {
				let i = e[++r], a = wa[i];
				if (a) n += a;
				else if (i === "\n") for (i = e[r + 1]; i === " " || i === "	";) i = e[++r + 1];
				else if (i === "\r" && e[r + 1] === "\n") for (i = e[++r + 1]; i === " " || i === "	";) i = e[++r + 1];
				else if (i === "x" || i === "u" || i === "U") {
					let a = i === "x" ? 2 : i === "u" ? 4 : 8;
					n += Ta(e, r + 1, a, t), r += a;
				} else {
					let i = e.substr(r - 1, 2);
					t(r - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${i}`), n += i;
				}
			} else if (i === " " || i === "	") {
				let t = r, a = e[r + 1];
				for (; a === " " || a === "	";) a = e[++r + 1];
				a !== "\n" && (a !== "\r" || e[r + 2] !== "\n") && (n += r > t ? e.slice(t, r + 1) : i);
			} else n += i;
		}
	}
	return (e[e.length - 1] !== "\"" || e.length === 1) && t(e.length, "MISSING_CHAR", "Missing closing \"quote"), n;
}
function Ca(e, t) {
	let n = "", r = e[t + 1];
	for (; (r === " " || r === "	" || r === "\n" || r === "\r") && (r !== "\r" || e[t + 2] === "\n");) r === "\n" && (n += "\n"), t += 1, r = e[t + 1];
	return n ||= " ", {
		fold: n,
		offset: t
	};
}
var wa = {
	0: "\0",
	a: "\x07",
	b: "\b",
	e: "\x1B",
	f: "\f",
	n: "\n",
	r: "\r",
	t: "	",
	v: "\v",
	N: "",
	_: "\xA0",
	L: "\u2028",
	P: "\u2029",
	" ": " ",
	"\"": "\"",
	"/": "/",
	"\\": "\\",
	"	": "	"
};
function Ta(e, t, n, r) {
	let i = e.substr(t, n), a = i.length === n && /^[0-9a-fA-F]+$/.test(i) ? parseInt(i, 16) : NaN;
	try {
		return String.fromCodePoint(a);
	} catch {
		let i = e.substr(t - 2, n + 2);
		return r(t - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${i}`), i;
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/compose-scalar.js
function Ea(e, t, n, r) {
	let { value: i, type: a, comment: o, range: s } = t.type === "block-scalar" ? ha(e, t, r) : va(t, e.options.strict, r), c = n ? e.directives.tagName(n.source, (e) => r(n, "TAG_RESOLVE_FAILED", e)) : null, l;
	l = e.options.stringKeys && e.atKey ? e.schema[Dn] : c ? Da(e.schema, i, c, n, r) : t.type === "scalar" ? Oa(e, i, t, r) : e.schema[Dn];
	let u;
	try {
		let a = l.resolve(i, (e) => r(n ?? t, "TAG_RESOLVE_FAILED", e), e.options);
		u = E(a) ? a : new k(a);
	} catch (e) {
		let a = e instanceof Error ? e.message : String(e);
		r(n ?? t, "TAG_RESOLVE_FAILED", a), u = new k(i);
	}
	return u.range = s, u.source = i, a && (u.type = a), c && (u.tag = c), l.format && (u.format = l.format), o && (u.comment = o), u;
}
function Da(e, t, n, r, i) {
	if (n === "!") return e[Dn];
	let a = [];
	for (let t of e.tags) if (!t.collection && t.tag === n) {
		if (t.default && t.test) a.push(t);
		else return t;
	}
	for (let e of a) if (e.test?.test(t)) return e;
	let o = e.knownTags[n];
	return o && !o.collection ? (e.tags.push(Object.assign({}, o, {
		default: !1,
		test: void 0
	})), o) : (i(r, "TAG_RESOLVE_FAILED", `Unresolved tag: ${n}`, n !== "tag:yaml.org,2002:str"), e[Dn]);
}
function Oa({ atKey: e, directives: t, schema: n }, r, i, a) {
	let o = n.tags.find((t) => (t.default === !0 || e && t.default === "key") && t.test?.test(r)) || n[Dn];
	if (n.compat) {
		let e = n.compat.find((e) => e.default && e.test?.test(r)) ?? n[Dn];
		o.tag !== e.tag && a(i, "TAG_RESOLVE_FAILED", `Value may be parsed as either ${t.tagString(o.tag)} or ${t.tagString(e.tag)}`, !0);
	}
	return o;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function ka(e, t, n) {
	if (t) {
		n ??= t.length;
		for (let r = n - 1; r >= 0; --r) {
			let n = t[r];
			switch (n.type) {
				case "space":
				case "comment":
				case "newline":
					e -= n.source.length;
					continue;
			}
			for (n = t[++r]; n?.type === "space";) e += n.source.length, n = t[++r];
			break;
		}
	}
	return e;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/compose-node.js
var Aa = {
	composeNode: ja,
	composeEmptyNode: Ma
};
function ja(e, t, n, r) {
	let i = e.atKey, { spaceBefore: a, comment: o, anchor: s, tag: c } = n, l, u = !0;
	switch (t.type) {
		case "alias":
			l = Na(e, t, r), (s || c) && r(t, "ALIAS_PROPS", "An alias node must not specify any properties");
			break;
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "block-scalar":
			l = Ea(e, t, c, r), s && (l.anchor = s.source.substring(1));
			break;
		case "block-map":
		case "block-seq":
		case "flow-collection":
			try {
				l = ma(Aa, e, t, n, r), s && (l.anchor = s.source.substring(1));
			} catch (e) {
				r(t, "RESOURCE_EXHAUSTION", e instanceof Error ? e.message : String(e));
			}
			break;
		default: r(t, "UNEXPECTED_TOKEN", t.type === "error" ? t.message : `Unsupported token (type: ${t.type})`), u = !1;
	}
	return l ??= Ma(e, t.offset, void 0, null, n, r), s && l.anchor === "" && r(s, "BAD_ALIAS", "Anchor cannot be an empty string"), i && e.options.stringKeys && (!E(l) || typeof l.value != "string" || l.tag && l.tag !== "tag:yaml.org,2002:str") && r(c ?? t, "NON_STRING_KEY", "With stringKeys, all keys must be strings"), a && (l.spaceBefore = !0), o && (t.type === "scalar" && t.source === "" ? l.comment = o : l.commentBefore = o), e.options.keepSourceTokens && u && (l.srcToken = t), l;
}
function Ma(e, t, n, r, { spaceBefore: i, comment: a, anchor: o, tag: s, end: c }, l) {
	let u = Ea(e, {
		type: "scalar",
		offset: ka(t, n, r),
		indent: -1,
		source: ""
	}, s, l);
	return o && (u.anchor = o.source.substring(1), u.anchor === "" && l(o, "BAD_ALIAS", "Anchor cannot be an empty string")), i && (u.spaceBefore = !0), a && (u.comment = a, u.range[2] = c), u;
}
function Na({ options: e }, { offset: t, source: n, end: r }, i) {
	let a = new $n(n.substring(1));
	a.source === "" && i(t, "BAD_ALIAS", "Alias cannot be an empty string"), a.source.endsWith(":") && i(t + n.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", !0);
	let o = t + n.length, s = la(r, o, e.strict, i);
	return a.range = [
		t,
		o,
		s.offset
	], s.comment && (a.comment = s.comment), a;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/compose-doc.js
function Pa(e, t, { offset: n, start: r, value: i, end: a }, o) {
	let s = new Xi(void 0, Object.assign({ _directives: t }, e)), c = {
		atKey: !1,
		atRoot: !0,
		directives: s.directives,
		options: s.options,
		schema: s.schema
	}, l = na(r, {
		indicator: "doc-start",
		next: i ?? a?.[0],
		offset: n,
		onError: o,
		parentIndent: 0,
		startOnNewline: !0
	});
	l.found && (s.directives.docStart = !0, i && (i.type === "block-map" || i.type === "block-seq") && !l.hasNewline && o(l.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker")), s.contents = i ? ja(c, i, l, o) : Ma(c, l.end, r, null, l, o);
	let u = s.contents.range[2], d = la(a, u, !1, o);
	return d.comment && (s.comment = d.comment), s.range = [
		n,
		u,
		d.offset
	], s;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/composer.js
function Fa(e) {
	if (typeof e == "number") return [e, e + 1];
	if (Array.isArray(e)) return e.length === 2 ? e : [e[0], e[1]];
	let { offset: t, source: n } = e;
	return [t, t + (typeof n == "string" ? n.length : 1)];
}
function Ia(e) {
	let t = "", n = !1, r = !1;
	for (let i = 0; i < e.length; ++i) {
		let a = e[i];
		switch (a[0]) {
			case "#":
				t += (t === "" ? "" : r ? "\n\n" : "\n") + (a.substring(1) || " "), n = !0, r = !1;
				break;
			case "%":
				e[i + 1]?.[0] !== "#" && (i += 1), n = !1;
				break;
			default: n || (r = !0), n = !1;
		}
	}
	return {
		comment: t,
		afterEmptyLine: r
	};
}
var La = class {
	constructor(e = {}) {
		this.doc = null, this.atDirectives = !1, this.prelude = [], this.errors = [], this.warnings = [], this.onError = (e, t, n, r) => {
			let i = Fa(e);
			r ? this.warnings.push(new ea(i, t, n)) : this.errors.push(new $i(i, t, n));
		}, this.directives = new Gn({ version: e.version || "1.2" }), this.options = e;
	}
	decorate(e, t) {
		let { comment: n, afterEmptyLine: r } = Ia(this.prelude);
		if (n) {
			let i = e.contents;
			if (t) e.comment = e.comment ? `${e.comment}\n${n}` : n;
			else if (r || e.directives.docStart || !i) e.commentBefore = n;
			else if (D(i) && !i.flow && i.items.length > 0) {
				let e = i.items[0];
				T(e) && (e = e.key);
				let t = e.commentBefore;
				e.commentBefore = t ? `${n}\n${t}` : n;
			} else {
				let e = i.commentBefore;
				i.commentBefore = e ? `${n}\n${e}` : n;
			}
		}
		if (t) {
			for (let t = 0; t < this.errors.length; ++t) e.errors.push(this.errors[t]);
			for (let t = 0; t < this.warnings.length; ++t) e.warnings.push(this.warnings[t]);
		} else e.errors = this.errors, e.warnings = this.warnings;
		this.prelude = [], this.errors = [], this.warnings = [];
	}
	streamInfo() {
		return {
			comment: Ia(this.prelude).comment,
			directives: this.directives,
			errors: this.errors,
			warnings: this.warnings
		};
	}
	*compose(e, t = !1, n = -1) {
		for (let t of e) yield* this.next(t);
		yield* this.end(t, n);
	}
	*next(e) {
		switch (e.type) {
			case "directive":
				this.directives.add(e.source, (t, n, r) => {
					let i = Fa(e);
					i[0] += t, this.onError(i, "BAD_DIRECTIVE", n, r);
				}), this.prelude.push(e.source), this.atDirectives = !0;
				break;
			case "document": {
				let t = Pa(this.options, this.directives, e, this.onError);
				this.atDirectives && !t.directives.docStart && this.onError(e, "MISSING_CHAR", "Missing directives-end/doc-start indicator line"), this.decorate(t, !1), this.doc && (yield this.doc), this.doc = t, this.atDirectives = !1;
				break;
			}
			case "byte-order-mark":
			case "space": break;
			case "comment":
			case "newline":
				this.prelude.push(e.source);
				break;
			case "error": {
				let t = e.source ? `${e.message}: ${JSON.stringify(e.source)}` : e.message, n = new $i(Fa(e), "UNEXPECTED_TOKEN", t);
				this.atDirectives || !this.doc ? this.errors.push(n) : this.doc.errors.push(n);
				break;
			}
			case "doc-end": {
				if (!this.doc) {
					this.errors.push(new $i(Fa(e), "UNEXPECTED_TOKEN", "Unexpected doc-end without preceding document"));
					break;
				}
				this.doc.directives.docEnd = !0;
				let t = la(e.end, e.offset + e.source.length, this.doc.options.strict, this.onError);
				if (this.decorate(this.doc, !0), t.comment) {
					let e = this.doc.comment;
					this.doc.comment = e ? `${e}\n${t.comment}` : t.comment;
				}
				this.doc.range[2] = t.offset;
				break;
			}
			default: this.errors.push(new $i(Fa(e), "UNEXPECTED_TOKEN", `Unsupported token ${e.type}`));
		}
	}
	*end(e = !1, t = -1) {
		if (this.doc) this.decorate(this.doc, !0), yield this.doc, this.doc = null;
		else if (e) {
			let e = new Xi(void 0, Object.assign({ _directives: this.directives }, this.options));
			this.atDirectives && this.onError(t, "MISSING_CHAR", "Missing directives-end indicator line"), e.range = [
				0,
				t,
				t
			], this.decorate(e, !1), yield e;
		}
	}
}, Ra = Symbol("break visit"), za = Symbol("skip children"), Ba = Symbol("remove item");
function Va(e, t) {
	"type" in e && e.type === "document" && (e = {
		start: e.start,
		value: e.value
	}), Ha(Object.freeze([]), e, t);
}
Va.BREAK = Ra, Va.SKIP = za, Va.REMOVE = Ba, Va.itemAtPath = (e, t) => {
	let n = e;
	for (let [e, r] of t) {
		let t = n?.[e];
		if (t && "items" in t) n = t.items[r];
		else return;
	}
	return n;
}, Va.parentCollection = (e, t) => {
	let n = Va.itemAtPath(e, t.slice(0, -1)), r = t[t.length - 1][0], i = n?.[r];
	if (i && "items" in i) return i;
	throw Error("Parent collection not found");
};
function Ha(e, t, n) {
	let r = n(t, e);
	if (typeof r == "symbol") return r;
	for (let i of ["key", "value"]) {
		let a = t[i];
		if (a && "items" in a) {
			for (let t = 0; t < a.items.length; ++t) {
				let r = Ha(Object.freeze(e.concat([[i, t]])), a.items[t], n);
				if (typeof r == "number") t = r - 1;
				else if (r === Ra) return Ra;
				else r === Ba && (a.items.splice(t, 1), --t);
			}
			typeof r == "function" && i === "key" && (r = r(t, e));
		}
	}
	return typeof r == "function" ? r(t, e) : r;
}
function Ua(e) {
	switch (e) {
		case "﻿": return "byte-order-mark";
		case "": return "doc-mode";
		case "": return "flow-error-end";
		case "": return "scalar";
		case "---": return "doc-start";
		case "...": return "doc-end";
		case "":
		case "\n":
		case "\r\n": return "newline";
		case "-": return "seq-item-ind";
		case "?": return "explicit-key-ind";
		case ":": return "map-value-ind";
		case "{": return "flow-map-start";
		case "}": return "flow-map-end";
		case "[": return "flow-seq-start";
		case "]": return "flow-seq-end";
		case ",": return "comma";
	}
	switch (e[0]) {
		case " ":
		case "	": return "space";
		case "#": return "comment";
		case "%": return "directive-line";
		case "*": return "alias";
		case "&": return "anchor";
		case "!": return "tag";
		case "'": return "single-quoted-scalar";
		case "\"": return "double-quoted-scalar";
		case "|":
		case ">": return "block-scalar-header";
	}
	return null;
}
//#endregion
//#region node_modules/yaml/browser/dist/parse/lexer.js
function Wa(e) {
	switch (e) {
		case void 0:
		case " ":
		case "\n":
		case "\r":
		case "	": return !0;
		default: return !1;
	}
}
var Ga = /* @__PURE__ */ new Set("0123456789ABCDEFabcdef"), Ka = /* @__PURE__ */ new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()"), qa = /* @__PURE__ */ new Set(",[]{}"), Ja = /* @__PURE__ */ new Set(" ,[]{}\n\r	"), Ya = (e) => !e || Ja.has(e), Xa = class {
	constructor() {
		this.atEnd = !1, this.blockScalarIndent = -1, this.blockScalarKeep = !1, this.buffer = "", this.flowKey = !1, this.flowLevel = 0, this.indentNext = 0, this.indentValue = 0, this.lineEndPos = null, this.next = null, this.pos = 0;
	}
	*lex(e, t = !1) {
		if (e) {
			if (typeof e != "string") throw TypeError("source is not a string");
			this.buffer = this.buffer ? this.buffer + e : e, this.lineEndPos = null;
		}
		this.atEnd = !t;
		let n = this.next ?? "stream";
		for (; n && (t || this.hasChars(1));) n = yield* this.parseNext(n);
	}
	atLineEnd() {
		let e = this.pos, t = this.buffer[e];
		for (; t === " " || t === "	";) t = this.buffer[++e];
		return !t || t === "#" || t === "\n" || t === "\r" && this.buffer[e + 1] === "\n";
	}
	charAt(e) {
		return this.buffer[this.pos + e];
	}
	continueScalar(e) {
		let t = this.buffer[e];
		if (this.indentNext > 0) {
			let n = 0;
			for (; t === " ";) t = this.buffer[++n + e];
			if (t === "\r") {
				let t = this.buffer[n + e + 1];
				if (t === "\n" || !t && !this.atEnd) return e + n + 1;
			}
			return t === "\n" || n >= this.indentNext || !t && !this.atEnd ? e + n : -1;
		}
		if (t === "-" || t === ".") {
			let t = this.buffer.substr(e, 3);
			if ((t === "---" || t === "...") && Wa(this.buffer[e + 3])) return -1;
		}
		return e;
	}
	getLine() {
		let e = this.lineEndPos;
		return (typeof e != "number" || e !== -1 && e < this.pos) && (e = this.buffer.indexOf("\n", this.pos), this.lineEndPos = e), e === -1 ? this.atEnd ? this.buffer.substring(this.pos) : null : (this.buffer[e - 1] === "\r" && --e, this.buffer.substring(this.pos, e));
	}
	hasChars(e) {
		return this.pos + e <= this.buffer.length;
	}
	setNext(e) {
		return this.buffer = this.buffer.substring(this.pos), this.pos = 0, this.lineEndPos = null, this.next = e, null;
	}
	peek(e) {
		return this.buffer.substr(this.pos, e);
	}
	*parseNext(e) {
		switch (e) {
			case "stream": return yield* this.parseStream();
			case "line-start": return yield* this.parseLineStart();
			case "block-start": return yield* this.parseBlockStart();
			case "doc": return yield* this.parseDocument();
			case "flow": return yield* this.parseFlowCollection();
			case "quoted-scalar": return yield* this.parseQuotedScalar();
			case "block-scalar": return yield* this.parseBlockScalar();
			case "plain-scalar": return yield* this.parsePlainScalar();
		}
	}
	*parseStream() {
		let e = this.getLine();
		if (e === null) return this.setNext("stream");
		if (e[0] === "﻿" && (yield* this.pushCount(1), e = e.substring(1)), e[0] === "%") {
			let t = e.length, n = e.indexOf("#");
			for (; n !== -1;) {
				let r = e[n - 1];
				if (r === " " || r === "	") {
					t = n - 1;
					break;
				}
				n = e.indexOf("#", n + 1);
			}
			for (;;) {
				let n = e[t - 1];
				if (n === " " || n === "	") --t;
				else break;
			}
			let r = (yield* this.pushCount(t)) + (yield* this.pushSpaces(!0));
			return yield* this.pushCount(e.length - r), this.pushNewline(), "stream";
		}
		if (this.atLineEnd()) {
			let t = yield* this.pushSpaces(!0);
			return yield* this.pushCount(e.length - t), yield* this.pushNewline(), "stream";
		}
		return yield "", yield* this.parseLineStart();
	}
	*parseLineStart() {
		let e = this.charAt(0);
		if (!e && !this.atEnd) return this.setNext("line-start");
		if (e === "-" || e === ".") {
			if (!this.atEnd && !this.hasChars(4)) return this.setNext("line-start");
			let e = this.peek(3);
			if ((e === "---" || e === "...") && Wa(this.charAt(3))) return yield* this.pushCount(3), this.indentValue = 0, this.indentNext = 0, e === "---" ? "doc" : "stream";
		}
		return this.indentValue = yield* this.pushSpaces(!1), this.indentNext > this.indentValue && !Wa(this.charAt(1)) && (this.indentNext = this.indentValue), yield* this.parseBlockStart();
	}
	*parseBlockStart() {
		let [e, t] = this.peek(2);
		if (!t && !this.atEnd) return this.setNext("block-start");
		if ((e === "-" || e === "?" || e === ":") && Wa(t)) {
			let e = (yield* this.pushCount(1)) + (yield* this.pushSpaces(!0));
			return this.indentNext = this.indentValue + 1, this.indentValue += e, "block-start";
		}
		return "doc";
	}
	*parseDocument() {
		yield* this.pushSpaces(!0);
		let e = this.getLine();
		if (e === null) return this.setNext("doc");
		let t = yield* this.pushIndicators();
		switch (e[t]) {
			case "#": yield* this.pushCount(e.length - t);
			case void 0: return yield* this.pushNewline(), yield* this.parseLineStart();
			case "{":
			case "[": return yield* this.pushCount(1), this.flowKey = !1, this.flowLevel = 1, "flow";
			case "}":
			case "]": return yield* this.pushCount(1), "doc";
			case "*": return yield* this.pushUntil(Ya), "doc";
			case "\"":
			case "'": return yield* this.parseQuotedScalar();
			case "|":
			case ">": return t += yield* this.parseBlockScalarHeader(), t += yield* this.pushSpaces(!0), yield* this.pushCount(e.length - t), yield* this.pushNewline(), yield* this.parseBlockScalar();
			default: return yield* this.parsePlainScalar();
		}
	}
	*parseFlowCollection() {
		let e, t, n = -1;
		do
			e = yield* this.pushNewline(), e > 0 ? (t = yield* this.pushSpaces(!1), this.indentValue = n = t) : t = 0, t += yield* this.pushSpaces(!0);
		while (e + t > 0);
		let r = this.getLine();
		if (r === null) return this.setNext("flow");
		if ((n !== -1 && n < this.indentNext && r[0] !== "#" || n === 0 && (r.startsWith("---") || r.startsWith("...")) && Wa(r[3])) && (n !== this.indentNext - 1 || this.flowLevel !== 1 || r[0] !== "]" && r[0] !== "}")) return this.flowLevel = 0, yield "", yield* this.parseLineStart();
		let i = 0;
		for (; r[i] === ",";) i += yield* this.pushCount(1), i += yield* this.pushSpaces(!0), this.flowKey = !1;
		switch (i += yield* this.pushIndicators(), r[i]) {
			case void 0: return "flow";
			case "#": return yield* this.pushCount(r.length - i), "flow";
			case "{":
			case "[": return yield* this.pushCount(1), this.flowKey = !1, this.flowLevel += 1, "flow";
			case "}":
			case "]": return yield* this.pushCount(1), this.flowKey = !0, --this.flowLevel, this.flowLevel ? "flow" : "doc";
			case "*": return yield* this.pushUntil(Ya), "flow";
			case "\"":
			case "'": return this.flowKey = !0, yield* this.parseQuotedScalar();
			case ":": {
				let e = this.charAt(1);
				if (this.flowKey || Wa(e) || e === ",") return this.flowKey = !1, yield* this.pushCount(1), yield* this.pushSpaces(!0), "flow";
			}
			default: return this.flowKey = !1, yield* this.parsePlainScalar();
		}
	}
	*parseQuotedScalar() {
		let e = this.charAt(0), t = this.buffer.indexOf(e, this.pos + 1);
		if (e === "'") for (; t !== -1 && this.buffer[t + 1] === "'";) t = this.buffer.indexOf("'", t + 2);
		else for (; t !== -1;) {
			let e = 0;
			for (; this.buffer[t - 1 - e] === "\\";) e += 1;
			if (e % 2 == 0) break;
			t = this.buffer.indexOf("\"", t + 1);
		}
		let n = this.buffer.substring(0, t), r = n.indexOf("\n", this.pos);
		if (r !== -1) {
			for (; r !== -1;) {
				let e = this.continueScalar(r + 1);
				if (e === -1) break;
				r = n.indexOf("\n", e);
			}
			r !== -1 && (t = r - (n[r - 1] === "\r" ? 2 : 1));
		}
		if (t === -1) {
			if (!this.atEnd) return this.setNext("quoted-scalar");
			t = this.buffer.length;
		}
		return yield* this.pushToIndex(t + 1, !1), this.flowLevel ? "flow" : "doc";
	}
	*parseBlockScalarHeader() {
		this.blockScalarIndent = -1, this.blockScalarKeep = !1;
		let e = this.pos;
		for (;;) {
			let t = this.buffer[++e];
			if (t === "+") this.blockScalarKeep = !0;
			else if (t > "0" && t <= "9") this.blockScalarIndent = Number(t) - 1;
			else if (t !== "-") break;
		}
		return yield* this.pushUntil((e) => Wa(e) || e === "#");
	}
	*parseBlockScalar() {
		let e = this.pos - 1, t = 0, n;
		loop: for (let r = this.pos; n = this.buffer[r]; ++r) switch (n) {
			case " ":
				t += 1;
				break;
			case "\n":
				e = r, t = 0;
				break;
			case "\r": {
				let e = this.buffer[r + 1];
				if (!e && !this.atEnd) return this.setNext("block-scalar");
				if (e === "\n") break;
			}
			default: break loop;
		}
		if (!n && !this.atEnd) return this.setNext("block-scalar");
		if (t >= this.indentNext) {
			this.indentNext = this.blockScalarIndent === -1 ? t : this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
			do {
				let t = this.continueScalar(e + 1);
				if (t === -1) break;
				e = this.buffer.indexOf("\n", t);
			} while (e !== -1);
			if (e === -1) {
				if (!this.atEnd) return this.setNext("block-scalar");
				e = this.buffer.length;
			}
		}
		let r = e + 1;
		for (n = this.buffer[r]; n === " ";) n = this.buffer[++r];
		if (n === "	") {
			for (; n === "	" || n === " " || n === "\r" || n === "\n";) n = this.buffer[++r];
			e = r - 1;
		} else if (!this.blockScalarKeep) do {
			let n = e - 1, r = this.buffer[n];
			r === "\r" && (r = this.buffer[--n]);
			let i = n;
			for (; r === " ";) r = this.buffer[--n];
			if (r === "\n" && n >= this.pos && n + 1 + t > i) e = n;
			else break;
		} while (!0);
		return yield "", yield* this.pushToIndex(e + 1, !0), yield* this.parseLineStart();
	}
	*parsePlainScalar() {
		let e = this.flowLevel > 0, t = this.pos - 1, n = this.pos - 1, r;
		for (; r = this.buffer[++n];) if (r === ":") {
			let r = this.buffer[n + 1];
			if (Wa(r) || e && qa.has(r)) break;
			t = n;
		} else if (Wa(r)) {
			let i = this.buffer[n + 1];
			if (r === "\r" && (i === "\n" ? (n += 1, r = "\n", i = this.buffer[n + 1]) : t = n), i === "#" || e && qa.has(i)) break;
			if (r === "\n") {
				let e = this.continueScalar(n + 1);
				if (e === -1) break;
				n = Math.max(n, e - 2);
			}
		} else {
			if (e && qa.has(r)) break;
			t = n;
		}
		return !r && !this.atEnd ? this.setNext("plain-scalar") : (yield "", yield* this.pushToIndex(t + 1, !0), e ? "flow" : "doc");
	}
	*pushCount(e) {
		return e > 0 ? (yield this.buffer.substr(this.pos, e), this.pos += e, e) : 0;
	}
	*pushToIndex(e, t) {
		let n = this.buffer.slice(this.pos, e);
		return n ? (yield n, this.pos += n.length, n.length) : (t && (yield ""), 0);
	}
	*pushIndicators() {
		let e = 0;
		loop: for (;;) {
			switch (this.charAt(0)) {
				case "!":
					e += yield* this.pushTag(), e += yield* this.pushSpaces(!0);
					continue loop;
				case "&":
					e += yield* this.pushUntil(Ya), e += yield* this.pushSpaces(!0);
					continue loop;
				case "-":
				case "?":
				case ":": {
					let t = this.flowLevel > 0, n = this.charAt(1);
					if (Wa(n) || t && qa.has(n)) {
						t ? this.flowKey &&= !1 : this.indentNext = this.indentValue + 1, e += yield* this.pushCount(1), e += yield* this.pushSpaces(!0);
						continue loop;
					}
				}
			}
			break loop;
		}
		return e;
	}
	*pushTag() {
		if (this.charAt(1) === "<") {
			let e = this.pos + 2, t = this.buffer[e];
			for (; !Wa(t) && t !== ">";) t = this.buffer[++e];
			return yield* this.pushToIndex(t === ">" ? e + 1 : e, !1);
		}
		{
			let e = this.pos + 1, t = this.buffer[e];
			for (; t;) if (Ka.has(t)) t = this.buffer[++e];
			else if (t === "%" && Ga.has(this.buffer[e + 1]) && Ga.has(this.buffer[e + 2])) t = this.buffer[e += 3];
			else break;
			return yield* this.pushToIndex(e, !1);
		}
	}
	*pushNewline() {
		let e = this.buffer[this.pos];
		return e === "\n" ? yield* this.pushCount(1) : e === "\r" && this.charAt(1) === "\n" ? yield* this.pushCount(2) : 0;
	}
	*pushSpaces(e) {
		let t = this.pos - 1, n;
		do
			n = this.buffer[++t];
		while (n === " " || e && n === "	");
		let r = t - this.pos;
		return r > 0 && (yield this.buffer.substr(this.pos, r), this.pos = t), r;
	}
	*pushUntil(e) {
		let t = this.pos, n = this.buffer[t];
		for (; !e(n);) n = this.buffer[++t];
		return yield* this.pushToIndex(t, !1);
	}
}, Za = class {
	constructor() {
		this.lineStarts = [], this.addNewLine = (e) => this.lineStarts.push(e), this.linePos = (e) => {
			let t = 0, n = this.lineStarts.length;
			for (; t < n;) {
				let r = t + n >> 1;
				this.lineStarts[r] < e ? t = r + 1 : n = r;
			}
			if (this.lineStarts[t] === e) return {
				line: t + 1,
				col: 1
			};
			if (t === 0) return {
				line: 0,
				col: e
			};
			let r = this.lineStarts[t - 1];
			return {
				line: t,
				col: e - r + 1
			};
		};
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/parse/parser.js
function Qa(e, t) {
	for (let n = 0; n < e.length; ++n) if (e[n].type === t) return !0;
	return !1;
}
function $a(e) {
	for (let t = 0; t < e.length; ++t) switch (e[t].type) {
		case "space":
		case "comment":
		case "newline": break;
		default: return t;
	}
	return -1;
}
function eo(e) {
	switch (e?.type) {
		case "alias":
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "flow-collection": return !0;
		default: return !1;
	}
}
function to(e) {
	switch (e.type) {
		case "document": return e.start;
		case "block-map": {
			let t = e.items[e.items.length - 1];
			return t.sep ?? t.start;
		}
		case "block-seq": return e.items[e.items.length - 1].start;
		/* istanbul ignore next should not happen */
		default: return [];
	}
}
function no(e) {
	if (e.length === 0) return [];
	let t = e.length;
	loop: for (; --t >= 0;) switch (e[t].type) {
		case "doc-start":
		case "explicit-key-ind":
		case "map-value-ind":
		case "seq-item-ind":
		case "newline": break loop;
	}
	for (; e[++t]?.type === "space";);
	return e.splice(t, e.length);
}
function ro(e, t) {
	if (t.length < 1e5) Array.prototype.push.apply(e, t);
	else for (let n = 0; n < t.length; ++n) e.push(t[n]);
}
function io(e) {
	if (e.start.type === "flow-seq-start") for (let t of e.items) t.sep && !t.value && !Qa(t.start, "explicit-key-ind") && !Qa(t.sep, "map-value-ind") && (t.key && (t.value = t.key), delete t.key, eo(t.value) ? t.value.end ? ro(t.value.end, t.sep) : t.value.end = t.sep : ro(t.start, t.sep), delete t.sep);
}
var ao = class {
	constructor(e) {
		this.atNewLine = !0, this.atScalar = !1, this.indent = 0, this.offset = 0, this.onKeyLine = !1, this.stack = [], this.source = "", this.type = "", this.lexer = new Xa(), this.onNewLine = e;
	}
	*parse(e, t = !1) {
		this.onNewLine && this.offset === 0 && this.onNewLine(0);
		for (let n of this.lexer.lex(e, t)) yield* this.next(n);
		t || (yield* this.end());
	}
	*next(e) {
		if (this.source = e, this.atScalar) {
			this.atScalar = !1, yield* this.step(), this.offset += e.length;
			return;
		}
		let t = Ua(e);
		if (!t) {
			let t = `Not a YAML token: ${e}`;
			yield* this.pop({
				type: "error",
				offset: this.offset,
				message: t,
				source: e
			}), this.offset += e.length;
		} else if (t === "scalar") this.atNewLine = !1, this.atScalar = !0, this.type = "scalar";
		else {
			switch (this.type = t, yield* this.step(), t) {
				case "newline":
					this.atNewLine = !0, this.indent = 0, this.onNewLine && this.onNewLine(this.offset + e.length);
					break;
				case "space":
					this.atNewLine && e[0] === " " && (this.indent += e.length);
					break;
				case "explicit-key-ind":
				case "map-value-ind":
				case "seq-item-ind":
					this.atNewLine && (this.indent += e.length);
					break;
				case "doc-mode":
				case "flow-error-end": return;
				default: this.atNewLine = !1;
			}
			this.offset += e.length;
		}
	}
	*end() {
		for (; this.stack.length > 0;) yield* this.pop();
	}
	get sourceToken() {
		return {
			type: this.type,
			offset: this.offset,
			indent: this.indent,
			source: this.source
		};
	}
	*step() {
		let e = this.peek(1);
		if (this.type === "doc-end" && e?.type !== "doc-end") {
			for (; this.stack.length > 0;) yield* this.pop();
			this.stack.push({
				type: "doc-end",
				offset: this.offset,
				source: this.source
			});
			return;
		}
		if (!e) return yield* this.stream();
		switch (e.type) {
			case "document": return yield* this.document(e);
			case "alias":
			case "scalar":
			case "single-quoted-scalar":
			case "double-quoted-scalar": return yield* this.scalar(e);
			case "block-scalar": return yield* this.blockScalar(e);
			case "block-map": return yield* this.blockMap(e);
			case "block-seq": return yield* this.blockSequence(e);
			case "flow-collection": return yield* this.flowCollection(e);
			case "doc-end": return yield* this.documentEnd(e);
		}
		/* istanbul ignore next should not happen */
		yield* this.pop();
	}
	peek(e) {
		return this.stack[this.stack.length - e];
	}
	*pop(e) {
		let t = e ?? this.stack.pop();
		/* istanbul ignore if should not happen */
		if (!t) yield {
			type: "error",
			offset: this.offset,
			source: "",
			message: "Tried to pop an empty stack"
		};
		else if (this.stack.length === 0) yield t;
		else {
			let e = this.peek(1);
			switch (t.type === "block-scalar" ? t.indent = "indent" in e ? e.indent : 0 : t.type === "flow-collection" && e.type === "document" && (t.indent = 0), t.type === "flow-collection" && io(t), e.type) {
				case "document":
					e.value = t;
					break;
				case "block-scalar":
					e.props.push(t);
					break;
				case "block-map": {
					let n = e.items[e.items.length - 1];
					if (n.value) {
						e.items.push({
							start: [],
							key: t,
							sep: []
						}), this.onKeyLine = !0;
						return;
					}
					if (n.sep) n.value = t;
					else {
						Object.assign(n, {
							key: t,
							sep: []
						}), this.onKeyLine = !n.explicitKey;
						return;
					}
					break;
				}
				case "block-seq": {
					let n = e.items[e.items.length - 1];
					n.value ? e.items.push({
						start: [],
						value: t
					}) : n.value = t;
					break;
				}
				case "flow-collection": {
					let n = e.items[e.items.length - 1];
					!n || n.value ? e.items.push({
						start: [],
						key: t,
						sep: []
					}) : n.sep ? n.value = t : Object.assign(n, {
						key: t,
						sep: []
					});
					return;
				}
				/* istanbul ignore next should not happen */
				default: yield* this.pop(), yield* this.pop(t);
			}
			if ((e.type === "document" || e.type === "block-map" || e.type === "block-seq") && (t.type === "block-map" || t.type === "block-seq")) {
				let n = t.items[t.items.length - 1];
				n && !n.sep && !n.value && n.start.length > 0 && $a(n.start) === -1 && (t.indent === 0 || n.start.every((e) => e.type !== "comment" || e.indent < t.indent)) && (e.type === "document" ? e.end = n.start : e.items.push({ start: n.start }), t.items.splice(-1, 1));
			}
		}
	}
	*stream() {
		switch (this.type) {
			case "directive-line":
				yield {
					type: "directive",
					offset: this.offset,
					source: this.source
				};
				return;
			case "byte-order-mark":
			case "space":
			case "comment":
			case "newline":
				yield this.sourceToken;
				return;
			case "doc-mode":
			case "doc-start": {
				let e = {
					type: "document",
					offset: this.offset,
					start: []
				};
				this.type === "doc-start" && e.start.push(this.sourceToken), this.stack.push(e);
				return;
			}
		}
		yield {
			type: "error",
			offset: this.offset,
			message: `Unexpected ${this.type} token in YAML stream`,
			source: this.source
		};
	}
	*document(e) {
		if (e.value) return yield* this.lineEnd(e);
		switch (this.type) {
			case "doc-start":
				$a(e.start) === -1 ? e.start.push(this.sourceToken) : (yield* this.pop(), yield* this.step());
				return;
			case "anchor":
			case "tag":
			case "space":
			case "comment":
			case "newline":
				e.start.push(this.sourceToken);
				return;
		}
		let t = this.startBlockValue(e);
		t ? this.stack.push(t) : yield {
			type: "error",
			offset: this.offset,
			message: `Unexpected ${this.type} token in YAML document`,
			source: this.source
		};
	}
	*scalar(e) {
		if (this.type === "map-value-ind") {
			let t = no(to(this.peek(2))), n;
			e.end ? (n = e.end, n.push(this.sourceToken), delete e.end) : n = [this.sourceToken];
			let r = {
				type: "block-map",
				offset: e.offset,
				indent: e.indent,
				items: [{
					start: t,
					key: e,
					sep: n
				}]
			};
			this.onKeyLine = !0, this.stack[this.stack.length - 1] = r;
		} else yield* this.lineEnd(e);
	}
	*blockScalar(e) {
		switch (this.type) {
			case "space":
			case "comment":
			case "newline":
				e.props.push(this.sourceToken);
				return;
			case "scalar":
				if (e.source = this.source, this.atNewLine = !0, this.indent = 0, this.onNewLine) {
					let e = this.source.indexOf("\n") + 1;
					for (; e !== 0;) this.onNewLine(this.offset + e), e = this.source.indexOf("\n", e) + 1;
				}
				yield* this.pop();
				break;
			/* istanbul ignore next should not happen */
			default: yield* this.pop(), yield* this.step();
		}
	}
	*blockMap(e) {
		let t = e.items[e.items.length - 1];
		switch (this.type) {
			case "newline":
				if (this.onKeyLine = !1, t.value) {
					let n = "end" in t.value ? t.value.end : void 0;
					(Array.isArray(n) ? n[n.length - 1] : void 0)?.type === "comment" ? n?.push(this.sourceToken) : e.items.push({ start: [this.sourceToken] });
				} else t.sep ? t.sep.push(this.sourceToken) : t.start.push(this.sourceToken);
				return;
			case "space":
			case "comment":
				if (t.value) e.items.push({ start: [this.sourceToken] });
				else if (t.sep) t.sep.push(this.sourceToken);
				else {
					if (this.atIndentedComment(t.start, e.indent)) {
						let n = e.items[e.items.length - 2]?.value?.end;
						if (Array.isArray(n)) {
							ro(n, t.start), n.push(this.sourceToken), e.items.pop();
							return;
						}
					}
					t.start.push(this.sourceToken);
				}
				return;
		}
		if (this.indent >= e.indent) {
			let n = !this.onKeyLine && this.indent === e.indent, r = n && (t.sep || t.explicitKey) && this.type !== "seq-item-ind", i = [];
			if (r && t.sep && !t.value) {
				let n = [];
				for (let r = 0; r < t.sep.length; ++r) {
					let i = t.sep[r];
					switch (i.type) {
						case "newline":
							n.push(r);
							break;
						case "space": break;
						case "comment":
							i.indent > e.indent && (n.length = 0);
							break;
						default: n.length = 0;
					}
				}
				n.length >= 2 && (i = t.sep.splice(n[1]));
			}
			switch (this.type) {
				case "anchor":
				case "tag":
					r || t.value ? (i.push(this.sourceToken), e.items.push({ start: i }), this.onKeyLine = !0) : t.sep ? t.sep.push(this.sourceToken) : t.start.push(this.sourceToken);
					return;
				case "explicit-key-ind":
					!t.sep && !t.explicitKey ? (t.start.push(this.sourceToken), t.explicitKey = !0) : r || t.value ? (i.push(this.sourceToken), e.items.push({
						start: i,
						explicitKey: !0
					})) : this.stack.push({
						type: "block-map",
						offset: this.offset,
						indent: this.indent,
						items: [{
							start: [this.sourceToken],
							explicitKey: !0
						}]
					}), this.onKeyLine = !0;
					return;
				case "map-value-ind":
					if (t.explicitKey) {
						if (!t.sep) {
							if (Qa(t.start, "newline")) Object.assign(t, {
								key: null,
								sep: [this.sourceToken]
							});
							else {
								let e = no(t.start);
								this.stack.push({
									type: "block-map",
									offset: this.offset,
									indent: this.indent,
									items: [{
										start: e,
										key: null,
										sep: [this.sourceToken]
									}]
								});
							}
						} else if (t.value) e.items.push({
							start: [],
							key: null,
							sep: [this.sourceToken]
						});
						else if (Qa(t.sep, "map-value-ind")) this.stack.push({
							type: "block-map",
							offset: this.offset,
							indent: this.indent,
							items: [{
								start: i,
								key: null,
								sep: [this.sourceToken]
							}]
						});
						else if (eo(t.key) && !Qa(t.sep, "newline")) {
							let e = no(t.start), n = t.key, r = t.sep;
							r.push(this.sourceToken), delete t.key, delete t.sep, this.stack.push({
								type: "block-map",
								offset: this.offset,
								indent: this.indent,
								items: [{
									start: e,
									key: n,
									sep: r
								}]
							});
						} else i.length > 0 ? t.sep = t.sep.concat(i, this.sourceToken) : t.sep.push(this.sourceToken);
					} else t.sep ? t.value || r ? e.items.push({
						start: i,
						key: null,
						sep: [this.sourceToken]
					}) : Qa(t.sep, "map-value-ind") ? this.stack.push({
						type: "block-map",
						offset: this.offset,
						indent: this.indent,
						items: [{
							start: [],
							key: null,
							sep: [this.sourceToken]
						}]
					}) : t.sep.push(this.sourceToken) : Object.assign(t, {
						key: null,
						sep: [this.sourceToken]
					});
					this.onKeyLine = !0;
					return;
				case "alias":
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": {
					let n = this.flowScalar(this.type);
					r || t.value ? (e.items.push({
						start: i,
						key: n,
						sep: []
					}), this.onKeyLine = !0) : t.sep ? this.stack.push(n) : (Object.assign(t, {
						key: n,
						sep: []
					}), this.onKeyLine = !0);
					return;
				}
				default: {
					let r = this.startBlockValue(e);
					if (r) {
						if (r.type === "block-seq") {
							if (!t.explicitKey && t.sep && !Qa(t.sep, "newline")) {
								yield* this.pop({
									type: "error",
									offset: this.offset,
									message: "Unexpected block-seq-ind on same line with key",
									source: this.source
								});
								return;
							}
						} else n && e.items.push({ start: i });
						this.stack.push(r);
						return;
					}
				}
			}
		}
		yield* this.pop(), yield* this.step();
	}
	*blockSequence(e) {
		let t = e.items[e.items.length - 1];
		switch (this.type) {
			case "newline":
				if (t.value) {
					let n = "end" in t.value ? t.value.end : void 0;
					(Array.isArray(n) ? n[n.length - 1] : void 0)?.type === "comment" ? n?.push(this.sourceToken) : e.items.push({ start: [this.sourceToken] });
				} else t.start.push(this.sourceToken);
				return;
			case "space":
			case "comment":
				if (t.value) e.items.push({ start: [this.sourceToken] });
				else {
					if (this.atIndentedComment(t.start, e.indent)) {
						let n = e.items[e.items.length - 2]?.value?.end;
						if (Array.isArray(n)) {
							ro(n, t.start), n.push(this.sourceToken), e.items.pop();
							return;
						}
					}
					t.start.push(this.sourceToken);
				}
				return;
			case "anchor":
			case "tag":
				if (t.value || this.indent <= e.indent) break;
				t.start.push(this.sourceToken);
				return;
			case "seq-item-ind":
				if (this.indent !== e.indent) break;
				t.value || Qa(t.start, "seq-item-ind") ? e.items.push({ start: [this.sourceToken] }) : t.start.push(this.sourceToken);
				return;
		}
		if (this.indent > e.indent) {
			let t = this.startBlockValue(e);
			if (t) {
				this.stack.push(t);
				return;
			}
		}
		yield* this.pop(), yield* this.step();
	}
	*flowCollection(e) {
		let t = e.items[e.items.length - 1];
		if (this.type === "flow-error-end") {
			let e;
			do
				yield* this.pop(), e = this.peek(1);
			while (e?.type === "flow-collection");
		} else if (e.end.length === 0) {
			switch (this.type) {
				case "comma":
				case "explicit-key-ind":
					!t || t.sep ? e.items.push({ start: [this.sourceToken] }) : t.start.push(this.sourceToken);
					return;
				case "map-value-ind":
					!t || t.value ? e.items.push({
						start: [],
						key: null,
						sep: [this.sourceToken]
					}) : t.sep ? t.sep.push(this.sourceToken) : Object.assign(t, {
						key: null,
						sep: [this.sourceToken]
					});
					return;
				case "space":
				case "comment":
				case "newline":
				case "anchor":
				case "tag":
					!t || t.value ? e.items.push({ start: [this.sourceToken] }) : t.sep ? t.sep.push(this.sourceToken) : t.start.push(this.sourceToken);
					return;
				case "alias":
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": {
					let n = this.flowScalar(this.type);
					!t || t.value ? e.items.push({
						start: [],
						key: n,
						sep: []
					}) : t.sep ? this.stack.push(n) : Object.assign(t, {
						key: n,
						sep: []
					});
					return;
				}
				case "flow-map-end":
				case "flow-seq-end":
					e.end.push(this.sourceToken);
					return;
			}
			let n = this.startBlockValue(e);
			/* istanbul ignore else should not happen */
			n ? this.stack.push(n) : (yield* this.pop(), yield* this.step());
		} else {
			let t = this.peek(2);
			if (t.type === "block-map" && (this.type === "map-value-ind" && t.indent === e.indent || this.type === "newline" && !t.items[t.items.length - 1].sep)) yield* this.pop(), yield* this.step();
			else if (this.type === "map-value-ind" && t.type !== "flow-collection") {
				let n = no(to(t));
				io(e);
				let r = e.end.splice(1, e.end.length);
				r.push(this.sourceToken);
				let i = {
					type: "block-map",
					offset: e.offset,
					indent: e.indent,
					items: [{
						start: n,
						key: e,
						sep: r
					}]
				};
				this.onKeyLine = !0, this.stack[this.stack.length - 1] = i;
			} else yield* this.lineEnd(e);
		}
	}
	flowScalar(e) {
		if (this.onNewLine) {
			let e = this.source.indexOf("\n") + 1;
			for (; e !== 0;) this.onNewLine(this.offset + e), e = this.source.indexOf("\n", e) + 1;
		}
		return {
			type: e,
			offset: this.offset,
			indent: this.indent,
			source: this.source
		};
	}
	startBlockValue(e) {
		switch (this.type) {
			case "alias":
			case "scalar":
			case "single-quoted-scalar":
			case "double-quoted-scalar": return this.flowScalar(this.type);
			case "block-scalar-header": return {
				type: "block-scalar",
				offset: this.offset,
				indent: this.indent,
				props: [this.sourceToken],
				source: ""
			};
			case "flow-map-start":
			case "flow-seq-start": return {
				type: "flow-collection",
				offset: this.offset,
				indent: this.indent,
				start: this.sourceToken,
				items: [],
				end: []
			};
			case "seq-item-ind": return {
				type: "block-seq",
				offset: this.offset,
				indent: this.indent,
				items: [{ start: [this.sourceToken] }]
			};
			case "explicit-key-ind": {
				this.onKeyLine = !0;
				let t = no(to(e));
				return t.push(this.sourceToken), {
					type: "block-map",
					offset: this.offset,
					indent: this.indent,
					items: [{
						start: t,
						explicitKey: !0
					}]
				};
			}
			case "map-value-ind": {
				this.onKeyLine = !0;
				let t = no(to(e));
				return {
					type: "block-map",
					offset: this.offset,
					indent: this.indent,
					items: [{
						start: t,
						key: null,
						sep: [this.sourceToken]
					}]
				};
			}
		}
		return null;
	}
	atIndentedComment(e, t) {
		return this.type !== "comment" || this.indent <= t ? !1 : e.every((e) => e.type === "newline" || e.type === "space");
	}
	*documentEnd(e) {
		this.type !== "doc-mode" && (e.end ? e.end.push(this.sourceToken) : e.end = [this.sourceToken], this.type === "newline" && (yield* this.pop()));
	}
	*lineEnd(e) {
		switch (this.type) {
			case "comma":
			case "doc-start":
			case "doc-end":
			case "flow-seq-end":
			case "flow-map-end":
			case "map-value-ind":
				yield* this.pop(), yield* this.step();
				break;
			case "newline": this.onKeyLine = !1;
			default: e.end ? e.end.push(this.sourceToken) : e.end = [this.sourceToken], this.type === "newline" && (yield* this.pop());
		}
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/public-api.js
function oo(e) {
	let t = e.prettyErrors !== !1;
	return {
		lineCounter: e.lineCounter || t && new Za() || null,
		prettyErrors: t
	};
}
function so(e, t = {}) {
	let { lineCounter: n, prettyErrors: r } = oo(t), i = new ao(n?.addNewLine), a = new La(t), o = null;
	for (let t of a.compose(i.parse(e), !0, e.length)) if (!o) o = t;
	else if (o.options.logLevel !== "silent") {
		o.errors.push(new $i(t.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
		break;
	}
	return r && n && (o.errors.forEach(ta(e, n)), o.warnings.forEach(ta(e, n))), o;
}
function co(e, t, n) {
	let r;
	typeof t == "function" ? r = t : n === void 0 && t && typeof t == "object" && (n = t);
	let i = so(e, n);
	if (!i) return null;
	if (i.warnings.forEach((e) => jr(i.options.logLevel, e)), i.errors.length > 0) {
		if (i.options.logLevel !== "silent") throw i.errors[0];
		i.errors = [];
	}
	return i.toJS(Object.assign({ reviver: r }, n));
}
//#endregion
//#region src/time-ago.ts
var lo = 60, uo = 3600, fo = (e, t) => {
	let n = new Intl.RelativeTimeFormat(t);
	return e < uo ? n.format(-Math.max(1, Math.floor(e / lo)), "minute") : n.format(-Math.floor(e / uo), "hour");
}, po = (e, t) => `${e} × ${t}`, A = {
	common: {
		increase: "Increase",
		decrease: "Decrease",
		cancel: "Cancel",
		close: "Close",
		apply: "Apply",
		applying: "Applying…",
		auto: "Auto",
		size: po,
		sizeInPixels: (e, t) => `${po(e, t)} px`,
		milliseconds: (e) => `${e.toFixed(1)} ms`
	},
	commands: {
		undo: "Undo",
		redo: "Redo",
		delete: "Delete",
		hide: "Hide",
		show: "Show",
		lock: "Lock",
		unlock: "Unlock",
		group: "Make group",
		ungroup: "Ungroup",
		enterGroup: "Enter group",
		exitGroup: "Exit group",
		deselect: "Deselect",
		copy: "Copy",
		cut: "Cut",
		paste: "Paste",
		pasteHere: "Paste here",
		duplicate: "Duplicate",
		rename: "Rename",
		bringToFront: "Bring to front",
		sendToBack: "Send to back",
		moveUp: "Move up",
		moveDown: "Move down",
		moveUpInOrder: "Move up",
		moveDownInOrder: "Move down",
		moveToStart: "Move to start",
		moveToEnd: "Move to end",
		align: {
			left: "Align left edges",
			center: "Align centers horizontally",
			right: "Align right edges",
			top: "Align top edges",
			middle: "Align centers vertically",
			bottom: "Align bottom edges"
		},
		distribute: {
			horizontal: "Space out evenly, left to right",
			vertical: "Space out evenly, top to bottom"
		},
		save: "Save dashboard",
		toggleCode: "Switch between design and ODL",
		zoomIn: "Zoom in",
		zoomOut: "Zoom out",
		zoomReset: "Reset zoom",
		showShortcuts: "Keyboard shortcuts",
		nudge: {
			left: "Nudge left",
			right: "Nudge right",
			up: "Nudge up",
			down: "Nudge down"
		},
		moveToRegion: {
			left: "Move to the region on the left",
			right: "Move to the region on the right",
			up: "Move to the region above",
			down: "Move to the region below"
		}
	},
	app: {
		exportFailed: "Could not export the dashboard",
		importFailed: "Could not read the file",
		fileTooLarge: (e) => `The file is too large. A dashboard file can be at most ${e}.`,
		contentTooLarge: (e) => `The file holds too much. The dashboard in it can be at most ${e}.`,
		invalidFallbackSize: (e) => `${e}.widget.fallbackSize: width and height must be whole numbers from 1 to 4096`,
		fileTooDeep: "The file is nested too deeply to be a dashboard",
		notAJsonFile: "The file is not a JSON file",
		notAYamlFile: "The file is not a YAML file",
		numberNotFinite: "The file has a number that is too large or is not a number",
		fileIsBasic: "The file holds a Basic dashboard, and this one is Advanced. Use Import in the list of dashboards to make a new dashboard from it.",
		fileIsAdvanced: "The file holds an Advanced dashboard, and this one is Basic. Use Import in the list of dashboards to make a new dashboard from it.",
		fileHasNoMode: "The file comes from an older version of Studio and does not say which editor it is for, so it cannot replace a Basic dashboard. Use Import in the list of dashboards to make a new Advanced dashboard from it.",
		fileLostGrid: "The file comes from an older version of Studio, which did not save the grid of a Basic dashboard. Use Import in the list of dashboards to make a new Advanced dashboard from it.",
		addressStays: "A widget uses a web address by default, so the address cannot be left out. Import the file again and keep it, or cancel.",
		entityDoesNotFit: "An entity you chose does not fit everything that uses it. Nothing was imported. Import the file again and choose another one.",
		entityNotHere: "An entity you chose is no longer in Home Assistant. Nothing was imported. Import the file again.",
		choiceNotInFile: "The choices do not match the file. Import it again.",
		tooManyAddresses: (e) => `The file has more than ${e} different web addresses. Nobody can check so many, so it cannot be imported.`,
		imported: (e) => `Imported ${e} elements`,
		loading: "Loading OpenDisplay Studio…",
		loadFailed: "Could not load OpenDisplay Studio",
		createFailed: "Could not create the dashboard",
		mayBeCreated: "No answer came, so the dashboard may already be in the list. Close this and look there before you try again.",
		mayBeCreatedListOld: "No answer came, so the dashboard may already be stored, and the list could not be loaded. Reload the page and look there before you try again.",
		sendFailed: "Could not send the dashboard to the device",
		saveUnconfirmed: "Couldn’t confirm the save. Your edits are still here. Try again.",
		saveFailed: "Could not save the dashboard",
		layoutDoesNotFit: "The layout does not fit the display. With these gaps and this padding, a widget would lie too far outside it, or a region would have no room. Use fewer columns, rows or split regions, or a smaller Gap or Outer padding.",
		modeIsFixed: "A dashboard stays Basic or Advanced. Create a new dashboard for the other editor.",
		dashboardChanged: "This dashboard was changed or deleted somewhere else. Reload the page to see how it is now.",
		newerLoaded: "This dashboard was saved somewhere else in the meantime, so your change was not saved. You see the newest version now. Check it and make your change again.",
		newerIsBroken: "This dashboard was saved somewhere else in the meantime, so your change was not saved. The newest version cannot be opened here. Select it to see what you can do.",
		deleteFailed: "Could not delete the dashboard",
		renameFailed: "Could not rename the dashboard",
		duplicateFailed: "Could not duplicate the dashboard",
		copyAsAdvancedFailed: "Could not copy the dashboard as Advanced",
		settingsFailed: "Could not update dashboard settings",
		previewFailed: "Could not render the preview",
		renameEmpty: "Dashboard name cannot be empty",
		discardChanges: "Discard unsaved dashboard changes?",
		unsupportedPrimitive: (e) => `Unsupported primitive type: ${e || "(empty)"}`,
		confirmRemoval: "Confirm removal",
		deleteElementTitle: (e) => `Delete ${e}?`,
		deleteElementsTitle: (e) => `Delete ${e} elements?`,
		deleteContainerBody: "This removes the container and everything in it. You can restore it with Undo.",
		deleteElementBody: "This removes the element from the dashboard. You can restore it with Undo.",
		deleteElement: "Delete element"
	},
	conflict: {
		eyebrow: "Not saved",
		newerTitle: "There is a newer version",
		newerBody: (e) => `This dashboard was saved somewhere else after you opened it${e && ` (${e})`}. What do you want to do with your changes?`,
		brokenBody: (e, t) => `This dashboard was saved somewhere else after you opened it${e && ` (${e})`}. The newer version cannot be opened here: ${t}`,
		deletedTitle: "This dashboard was deleted",
		deletedBody: "It was deleted somewhere else after you opened it. Your version is only in this window now.",
		open: "Open the newer version",
		openHelp: "Your unsaved changes here are lost.",
		copy: "Save mine as a copy",
		copyHelp: "Both versions are kept. You go on in the copy.",
		copyDeletedHelp: "Your version becomes a new dashboard.",
		overwrite: "Overwrite the newer version",
		overwriteHelp: "What was saved somewhere else stays in the earlier versions.",
		keepEditing: "Keep editing",
		changedAgain: "The dashboard was saved somewhere else once more, so nothing was overwritten.",
		savedAsCopy: (e) => `Saved as “${e}”`
	},
	delivery: {
		delivered: "The picture is on the display",
		unconfirmed: "Sent. OpenDisplay does not report whether it arrived",
		asksForSources: (e) => `The display asks for sources for: ${e}`,
		replacesNewer: "It then replaces the newer picture on the display",
		reasons: {
			expired: "it did not wake up in time",
			not_delivered: "OpenDisplay could not deliver it",
			replaced: "a newer picture took its place",
			lost: "OpenDisplay no longer has it, for example after a reload"
		},
		own: {
			replaced: "Not sent: a newer send of this dashboard has replaced this one",
			waiting: (e) => `The display is asleep. The picture is waiting and goes out when it wakes up, by ${e} at the latest`,
			arrived: (e) => `The waiting picture arrived at ${e}`,
			dropped: (e) => `The waiting picture did not reach the display: ${e}`,
			unknown: "OpenDisplay did not report whether the waiting picture arrived"
		},
		other: (e) => ({
			replaced: `A newer picture was sent to this display meanwhile: “${e}”`,
			waiting: (t) => `“${e}” is waiting for this display. It goes out when the display wakes up, by ${t} at the latest`,
			arrived: (t) => `“${e}” arrived on this display at ${t}`,
			dropped: (t) => `“${e}” did not reach this display: ${t}`,
			unknown: `OpenDisplay did not report whether “${e}” arrived on this display`
		}),
		card: {
			replaced: "A newer picture was sent to this display meanwhile",
			waiting: (e) => `The card with the numbers is waiting for this display. It goes out when the display wakes up, by ${e} at the latest`,
			arrived: (e) => `The card with the numbers arrived at ${e}`,
			dropped: (e) => `The card with the numbers did not reach the display: ${e}`,
			unknown: "OpenDisplay did not report whether the card with the numbers arrived"
		}
	},
	versions: {
		title: "Earlier versions",
		hint: "Studio keeps the last 10 saved versions. Going back is saved as a new version, so nothing is lost. The pictures use the data of right now, not of back then.",
		current: (e) => `The version in use was saved ${e}.`,
		list: "Earlier versions, newest first",
		empty: "There are no earlier versions yet. Studio keeps one each time you save a change.",
		loading: "Loading the versions…",
		loadFailed: "Could not load the earlier versions",
		unreadable: "The earlier versions cannot be read. The dashboard itself is not affected.",
		drawing: "Drawing…",
		picture: (e) => `Picture of the version of ${e}`,
		noPicture: "No picture",
		noTime: "Time unknown",
		broken: "Cannot be used any more:",
		restore: "Go back to this version",
		restoreLabel: (e) => `Go back to this version, saved ${e}`,
		restored: (e) => `The dashboard is now as it was saved ${e}. The version before is at the top of the list.`,
		sameAlready: (e) => `The dashboard already was as it was saved ${e}, so nothing was changed.`,
		restoreFailed: "Could not go back to this version",
		notKept: "The version that would be replaced could not be kept as an earlier version, so nothing was changed. The storage of Home Assistant may be full. Its log says more.",
		lost: (e) => `Saved, but the version before could not be kept: ${e.map((e) => `“${e}”`).join(", ")}. There is no way back to what was saved before. The storage of Home Assistant may be full. Its log says more.`,
		changedMeanwhile: "The dashboard was saved somewhere else in the meantime, so nothing was changed. You see the newest list now. Please choose again.",
		discardChanges: "This dashboard is open with changes you have not saved. They are lost if you go back to an earlier version. Go back anyway?",
		close: "Close"
	},
	gallery: {
		title: "Dashboards",
		count: (e) => `${e} ${e === 1 ? "dashboard" : "dashboards"}`,
		newDashboard: "New dashboard",
		importDashboard: "Import",
		importTitle: "Make a new dashboard from a dashboard file",
		settings: "Settings",
		addDashboard: "Add dashboard",
		filters: "Dashboard filters",
		search: "Search dashboards",
		searchPlaceholder: "Search dashboards…",
		sort: "Sort",
		sortDashboards: "Sort dashboards",
		sortUpdated: "Last updated",
		sortName: "Name A–Z",
		savedDashboards: "Saved dashboards",
		noResults: "No dashboards found",
		noResultsHint: "Try a different search.",
		updated: (e) => `Updated ${e}`,
		open: (e) => `Open dashboard ${e}`,
		actionsFor: (e) => `Dashboard actions for ${e}`,
		menuFor: (e) => `Actions for ${e}`,
		renameField: (e) => `Rename dashboard ${e}`,
		menu: {
			rename: "Rename",
			duplicate: "Duplicate",
			copyAsAdvanced: "Copy as Advanced",
			versions: "Earlier versions",
			delete: "Delete"
		},
		broken: {
			status: "Broken",
			count: (e) => `${e} broken`,
			unnamed: "Dashboard without a name",
			open: (e) => `What is wrong with ${e}`,
			hint: "Cannot be opened. Select to see what you can do.",
			title: "This dashboard cannot be opened",
			kept: "It no longer fits your widgets or this version of OpenDisplay Studio. Nothing is lost: it is stored exactly as you saved it, but it cannot be shown, edited, or sent.",
			reason: "What does not fit:",
			recover: "If you updated or replaced a widget, put the earlier version back. Then go to Settings, open Widgets, and select Reload widgets. The dashboard comes back on its own.",
			versions: "Or go back to an earlier version that still works:",
			copy: "You can also save an exact copy as a backup or to ask for help, or delete the dashboard. Import cannot read this copy.",
			export: "Export exact copy"
		},
		deleteTitle: "Delete dashboard?",
		deleteBody: "and all of its elements will be permanently removed.",
		deleteWarning: "Its earlier versions are deleted too. This action cannot be undone.",
		deleteAction: "Delete dashboard",
		deleting: "Deleting…"
	},
	newDashboard: {
		title: "New dashboard",
		subtitle: "Create a custom OpenDisplay canvas",
		startFrom: "Start from",
		sources: "Dashboard source",
		fromDevice: "From device",
		fromDeviceHint: "Size and colors",
		preset: "Predefined display",
		presetHint: "Pick a known display",
		customSize: "Custom size",
		customSizeHint: "Set size and colors",
		device: "Device",
		display: "Display",
		loadingDevices: "Looking for OpenDisplay devices…",
		noDevices: "No OpenDisplay devices found. Set up the OpenDisplay integration, or start from a predefined display.",
		deviceDetails: "Dashboard size and colors",
		colors: "Colors",
		create: "Create dashboard",
		previewLabel: "Display preview",
		turnLeft: "Turn 90° to the left",
		turnRight: "Turn 90° to the right",
		creating: "Creating…"
	},
	starters: {
		title: "Content",
		empty: "Empty dashboard",
		emptyHint: "Add everything yourself.",
		loading: "Looking for dashboards that fit…",
		nothingFits: "No starter dashboard fits this display.",
		failed: "The starter dashboards could not be loaded. You can begin with an empty one.",
		gone: (e) => `“${e}” does not fit this display.`,
		nameHint: (e) => `Leave the name empty to call it “${e}”.`,
		chooseSources: "Choose your sources",
		sourceDoesNotFit: "An entity you chose does not fit everything that uses it. Choose another one.",
		sourceNotHere: "An entity you chose is no longer in Home Assistant. Choose another one."
	},
	guide: {
		emptyTitle: "No dashboards yet",
		emptyHint: "Pick your display, pick what it shows, and send it.",
		start: "Set up your display",
		guideMe: "Guide me",
		step: (e, t) => `Step ${e} of ${t}`,
		pickDisplay: "Pick your display",
		pickContent: "Pick what it shows",
		send: "Send it",
		keep: "Save it",
		saved: "Your dashboard is saved",
		notSent: "Saved, but not sent",
		maybeSent: "Saved, and maybe sent",
		maybeSentHint: "The dashboard is saved, but no answer came after it was sent. The picture may already be on its way. Look at the display before you send it again.",
		maybeStored: (e) => `No answer came when “${e}” was saved, and nothing was sent. Look for it in the list of dashboards. If it is there, open it to go on. If not, start again.`,
		maybeStoredListOld: (e) => `No answer came when “${e}” was saved, and nothing was sent. The list of dashboards could not be loaded either. Reload the page and look there before you start again.`,
		notStored: (e) => `“${e}” was not saved. Open the guide to try again.`,
		reason: (e) => `The reason: ${e}`,
		noDisplay: "Studio found no display. Add yours in Home Assistant, where displays nearby show up by themselves. Then look again.",
		unavailable: (e) => `Home Assistant cannot reach ${e} now. If the display is asleep, wake it and look again. If that does not help, see what Home Assistant says about it.`,
		openIntegrations: "Open integrations",
		lookAgain: "Look again",
		looking: "Looking…",
		nothingNew: "No new display was found.",
		found: (e) => `Found: ${e}`,
		sizeHint: "You can also go on without a display. Pick a size, and choose your display later.",
		contentFor: (e) => `For ${e}`,
		contentHint: "The pictures show example data. You choose your own in a moment.",
		goesTo: (e) => `Goes to ${e}. It replaces what is on the display now.`,
		noDestination: "It will be saved as a draft. When you have a display, open the dashboard, choose the display in Dashboard settings and press “Send to device”.",
		withoutSource: (e) => `These have no source yet and ask for one on the display: ${e}`,
		refreshing: "Studio sends this picture once. To update it, open the dashboard and send it again.",
		drawing: "Drawing your dashboard with your data…",
		storing: "Saving…",
		sending: (e) => `Sending to ${e}. This can take some minutes.`,
		resultOf: (e, t) => `“${e}”: ${t}`,
		savedNotSent: (e, t) => `“${e}” is saved, but was not sent: ${t}`,
		actions: {
			withoutDisplay: "Continue without a display",
			empty: "Start with an empty dashboard",
			chooseSources: "Choose sources",
			keep: "Keep as draft",
			send: (e) => `Send to ${e}`,
			tryAgain: "Try again",
			open: "Open in the editor",
			done: "Done"
		}
	},
	dashboardSettings: {
		title: "Dashboard settings",
		subtitle: "Apply changes the dashboard in one step you can undo. Save stores it.",
		display: "Display",
		paddingTooLarge: (e) => `The outer padding leaves no room on this display. Choose ${e} pixels or less.`
	},
	sending: {
		title: "Sending",
		help: "Used when Studio sends the dashboard. An automation that uploads the Media Source has its own settings.",
		byDefault: "Default of OpenDisplay",
		notOffered: (e) => `${e} (not offered by your OpenDisplay)`,
		ditherMode: "Dithering",
		ditherModeHelp: "How colors the display lacks are made of dots. None uses the nearest color. The preview does not show it.",
		ditherModes: {
			none: "None",
			burkes: "Burkes",
			ordered: "Ordered",
			floyd_steinberg: "Floyd-Steinberg",
			atkinson: "Atkinson",
			stucki: "Stucki",
			sierra: "Sierra",
			sierra_lite: "Sierra Lite",
			jarvis_judice_ninke: "Jarvis, Judice & Ninke",
			dizzy: "Dizzy"
		},
		refreshMode: "Refresh mode",
		refreshModeHelp: "Full removes all traces of the old picture. Fast and partial flash less but can leave traces, and not every display supports them.",
		refreshModes: {
			full: "Full",
			fast: "Fast",
			partial: "Partial"
		}
	},
	displayReview: {
		title: "On the new display",
		subtitle: "Nothing has changed yet. Check this, then apply or go back.",
		colors: {
			title: "The new display has other colors",
			help: "Choose one of its colors for each color it lacks. Colors in templates stay as they are."
		},
		outside: {
			title: "These elements are cut or no longer visible",
			help: "Studio does not scale or move them. You can do so after you apply.",
			helpWithMoved: "Studio scales and moves only the elements in the next list. You can adjust the rest later."
		},
		cannotTell: {
			title: "Studio cannot tell which elements are cut or no longer visible",
			help: "The preview could not be drawn. Check the edges after you apply."
		},
		moved: {
			title: "These elements cannot keep their place or size",
			help: "They are too far outside or too large for the new display and get nearer or smaller."
		},
		back: "Back"
	},
	displayPicker: {
		missingDevice: "The display it has now, not available",
		otherSize: (e) => `${e} has another size now, so this dashboard no longer fits it.`,
		useSize: (e, t) => `Use ${po(e, t)}`,
		misfit: "This dashboard no longer fits its display",
		change: "Change display"
	},
	orientation: {
		title: "Which way up the display hangs",
		start: "Find out which way up",
		offer: (e) => `Studio sends a card with a number in each corner to ${e}.`,
		replaces: "It replaces the picture on the display and stays there until you send a dashboard.",
		send: "Send card",
		sendAgain: "Send again",
		sending: "Sending…",
		question: "Look at your display. Which number is at the top left?",
		asleep: "A display that is asleep can take some minutes to show the card.",
		answered: "The rotation is set. The card stays on the display until you send a dashboard.",
		notAvailable: "The display is not available, so Studio cannot send a card to find out which way up it hangs.",
		failed: "Could not send the card to the display"
	},
	yamlFile: {
		invalid: (e) => `This is not valid YAML. Look at line ${e}.`,
		otherVersion: "The file is not made for YAML 1.2, the version Studio reads",
		severalDocuments: "The file has more than one YAML document. Keep one dashboard in a file.",
		tooManyValues: "The file has too many values to be a dashboard",
		templateWithoutQuotes: (e) => `Line ${e} has a template without quotes. Put text with {{ }} or {% %} in quotes.`,
		repeatedKey: (e) => `Line ${e} repeats a name that is already used in the same place`,
		keyIsNotText: (e) => `Line ${e} has a name that is not text. Put it in quotes.`,
		tag: (e) => `Line ${e} has a YAML tag (!), which a dashboard file cannot use`,
		reference: (e) => `Line ${e} has a YAML reference (*). Write out what it stands for.`
	},
	header: {
		settings: (e) => `Dashboard settings: ${e}`,
		exportDashboard: "Export",
		exportTitle: "Download this dashboard as a file",
		exportAs: "Export as",
		formats: {
			json: "JSON file",
			yaml: "YAML file"
		},
		importDashboard: "Import",
		importTitle: "Replace the elements with those of a dashboard file",
		studio: "OpenDisplay Studio",
		dashboards: "Dashboards",
		name: "Dashboard name",
		view: "Dashboard view",
		design: "Design",
		yaml: "YAML",
		code: "ODL",
		setDraft: "Set Draft",
		setReady: "Set Ready",
		sendToDevice: "Send to device",
		sendingToDevice: "Sending…",
		save: "Save",
		saving: "Saving…",
		help: "Keyboard shortcuts"
	},
	library: {
		sections: {
			text: "Text",
			shapes: "Shapes",
			media: "Icons & media",
			data: "Data",
			debug: "Tools"
		},
		collapseSection: (e) => `Collapse ${e}`,
		expandSection: (e) => `Expand ${e}`,
		title: "Library",
		heading: "Elements",
		expand: "Expand element catalog",
		collapse: "Collapse element catalog",
		search: "Search widgets and primitives",
		searchPlaceholder: "Search elements…",
		widgets: "Widgets",
		primitives: "Primitives",
		containers: "Containers",
		container: "Container",
		containerHint: "Holds other elements and moves them together.",
		noWidgets: "No matching widgets",
		reloadWidgets: "Reload widgets",
		userWidget: "user",
		widgetErrors: (e) => `${e} widget ${e === 1 ? "package" : "packages"} could not be loaded`,
		widgetsReloaded: (e, t) => t === 0 ? `Widgets reloaded — ${e} loaded` : `Widgets reloaded — ${e} loaded, ${t} failed`,
		reloadFailed: "Could not reload the widgets",
		conversionFailed: "Could not bring the widgets to their new version. Nothing is lost: reload the widgets to try again.",
		noMatches: "No matching elements",
		entryHint: (e) => `${e} Click or drag to add.`
	},
	shortcuts: {
		eyebrow: "Help",
		title: "Keyboard shortcuts",
		open: "Keyboard shortcuts",
		groups: {
			edit: "Edit",
			arrange: "Arrange",
			group: "Groups",
			view: "View",
			history: "History"
		}
	},
	structure: {
		title: "Structure",
		heading: "Elements",
		collapse: "Collapse inspector",
		empty: "Drag widgets or primitives onto the canvas.",
		widget: "Widget",
		reorderTitle: "Reorder layer",
		reorder: (e) => `Reorder ${e}`,
		root: (e) => `Root (${e} ${e === 1 ? "widget" : "widgets"})`,
		rootName: "Root",
		breadcrumb: "Group being edited",
		exit: "Exit",
		container: "Container",
		group: "Group",
		groupBadge: "Group",
		search: "Search layers",
		searchPlaceholder: "Search layers…",
		rename: "Element name",
		position: (e, t, n) => `${e}: ${t} of ${n}`,
		moveTitle: (e) => `Move ${e}?`,
		moveBody: "These settings were made in YAML and have no meaning in the new place. They will be removed.",
		move: "Move",
		pasteTitle: "Paste without these settings?",
		pasteBody: "They were made in YAML and have no meaning in the new place. The pasted elements will not have them.",
		moveFailed: "The element could not be moved",
		pictureLate: "The picture is still being drawn. Try again in a moment.",
		pictureMissing: "Nobody knows where the elements are until the picture can be drawn again.",
		pasteFailed: "The elements could not be pasted",
		collapseRow: (e) => `Collapse ${e}`,
		expandRow: (e) => `Expand ${e}`
	},
	inspector: {
		advanced: "Advanced",
		reset: "reset",
		resetTitle: (e) => `Reset ${e} to the defaults`,
		changed: "Changed from the default",
		alignInParent: "Align in Parent",
		expand: "Expand inspector",
		rail: "Layers",
		resize: "Resize inspector",
		dashboard: "Dashboard",
		dashboardHint: "Working area settings",
		workingAreaHelp: "Padding defines the editable safe area. Snap aligns movement and resizing to pixel increments.",
		automaticLayout: "This element is in an automatic layout. Drag it on the canvas to move it. Change its size in the YAML tab.",
		automaticSelection: "An automatic layout is selected. Select one element to change its layout, or use the YAML tab.",
		automaticInGroup: "This group cannot be resized, because an automatic layout is in it.",
		unplaced: "This element is hidden or has no frame, so you cannot move or resize it on the canvas.",
		layout: "Layout",
		widgetSettings: "Widget settings",
		background: "Background",
		backgroundEnabled: "Background",
		backgroundFill: "Fill",
		backgroundOutline: "Outline",
		backgroundWidth: "Outline width",
		backgroundRadius: "Corner radius",
		kindContainer: "Container",
		kindGroup: "Group",
		groupedChip: "Grouped",
		selectedElements: (e) => `${e} elements`,
		selectionHint: "Move, hide, lock or delete them together. Group them to keep them as one.",
		boundingBox: "Bounding box",
		exampleData: "Example data",
		exampleHint: "Example data. Choose your own sources. Until then, the display shows a message.",
		dataSources: "Data sources",
		widgetNotConverted: (e) => `The widget ${e} has a new version. You can change its settings once it is converted.`,
		widgetMissing: (e) => `The widget ${e} is not installed. It keeps its settings and draws again once the package returns.`,
		appearance: "Appearance",
		diagnostics: "Render diagnostics",
		locked: "Position is locked",
		unlock: "Unlock",
		unlockElement: "Unlock element position",
		kindWidget: "Widget",
		kindPrimitive: "ODL primitive",
		subtitle: (e, t) => `${e} · ${t ? "position locked" : "editable"}`,
		metrics: {
			queue: "Queue",
			data: "Data",
			compile: "Compile",
			render: "Render",
			encode: "Encode",
			total: "Total"
		}
	},
	layoutRules: {
		layout: "Layout",
		choices: {
			absolute: "Absolute",
			row: "Row",
			column: "Column",
			grid: "Grid",
			masonry: "Masonry"
		},
		help: {
			absolute: "Every element stays where you put it.",
			row: "Elements side by side, from left to right.",
			column: "Elements below each other, from top to bottom.",
			grid: "Elements in columns, row by row.",
			masonry: "Elements in columns, each where there is room first."
		},
		refused: (e, t) => `${e} cannot be in ${{
			absolute: "a container",
			row: "a row",
			column: "a column",
			grid: "a grid",
			masonry: "a masonry"
		}[t] ?? t}.`,
		refusedBecause: (e, t) => e === "type" ? "Its type needs a fixed place." : e === "rotation" ? "It is rotated." : e === "visible" ? "Its visibility is not a single expression." : `An expression sets its ${t}.`,
		notSingle: (e) => `Its ${e} is not a single expression.`,
		groupFirst: "Group it first.",
		groupOutside: "Add it outside of the container and group it there first.",
		lockedContainer: (e) => `${e} is locked. Unlock it to put something into it.`,
		tooDeep: (e, t) => `${e} cannot go there. Containers can be nested at most ${t} levels deep.`,
		changeFailed: "The layout could not be changed",
		looksDifferent: (e) => `These elements can look different now: ${e}`,
		gap: "Gap",
		padding: "Padding",
		gaps: "Row and column gaps",
		rowGap: "Row gap",
		columnGap: "Column gap",
		gapUnused: "Gap has no effect, because both gaps have a value of their own.",
		horizontal: "Horizontal",
		vertical: "Vertical",
		left: "Left",
		center: "Center",
		right: "Right",
		top: "Top",
		bottom: "Bottom",
		spread: "Spread",
		stretch: "Stretch",
		wrap: "Wrap",
		columns: "Columns",
		fill: "Fill the rest",
		span: "Columns wide",
		rowSpan: "Rows high",
		placedByContainer: "The container decides the place. To change the order, drag the element on the canvas or in the structure, or select it on the canvas and press an arrow key.",
		limits: "Smallest and largest size",
		minWidth: "Smallest width",
		maxWidth: "Largest width",
		minHeight: "Smallest height",
		maxHeight: "Largest height",
		auto: "Auto",
		noLimit: "No limit",
		unitOf: (e) => `Unit of ${e.toLowerCase()}`,
		resetSize: (e) => `Reset ${e.toLowerCase()} to Auto`,
		removeLimit: (e) => `Remove ${e.toLowerCase()}`,
		custom: (e) => `Custom: ${e}`,
		replaceColumns: (e) => e === 1 ? "Use 1 column" : `Use ${e} equal columns`,
		replacePadding: (e) => `Use ${e} px on all sides`,
		fromYaml: "Set in YAML",
		remove: "Remove",
		removeRule: (e) => `Remove ${e}`,
		changeTitle: (e) => `Change the layout of ${e}?`,
		changeBody: "These settings were made in YAML and have no meaning in the new layout. They will be removed.",
		change: "Change layout",
		discarded: (e, t, n) => `${e}: ${t} ${n}`,
		rules: {
			columns: "Columns",
			rows: "Rows",
			padding: "Padding",
			aspect_ratio: "Aspect ratio",
			grow: "Grow",
			shrink: "Shrink",
			align_self: "Own alignment"
		}
	},
	expression: {
		toggleLabel: (e) => `Expression for ${e}`,
		toggleTooltip: "Expression (or type {)",
		placeholder: "{{ states('sensor.example') }}",
		visibleLabel: "Visible",
		alwaysVisible: "Always shown",
		positionLocked: (e) => `Position is driven by an expression (${e})`,
		scalingLocked: (e) => `The group cannot be resized: ${e} has a position or size driven by an expression`,
		cornerFields: "Edit corners",
		derivedFields: "Edit position and size"
	},
	canvas: {
		rendering: "Rendering…",
		menuLabel: "Canvas actions",
		enterGroupHint: "Enter / double-click to edit",
		previewAlt: "Authoritative rendered display preview",
		hidden: "Hidden",
		layers: (e) => `${e} layers`,
		padding: (e) => `Padding ${e}px`,
		snap: (e) => `Snap ${e}px`,
		arrangeLabel: "Arrange the selection",
		alignToSelection: "Align to the selection",
		alignToParent: "Align to the container or the working area",
		grid: "Grid",
		gridTitle: "Show the dots of the snap grid",
		pan: "Pan",
		panTitle: "Pan: the wheel moves the view; Ctrl + wheel zooms. Off: the wheel zooms.",
		addPoint: (e, t) => `Add a point to ${e} after point ${t}`,
		pointHandle: (e, t) => `Move point ${t} of ${e}`,
		rotateHandle: (e) => `Rotate ${e}`,
		resizeHandle: (e, t) => `Resize ${e} from ${t}`,
		sides: {
			nw: "north west",
			n: "north",
			ne: "north east",
			e: "east",
			se: "south east",
			s: "south",
			sw: "south west",
			w: "west"
		}
	},
	zoom: {
		out: "Zoom out",
		in: "Zoom in",
		reset: "Reset",
		fit: "Fit",
		preset: (e) => `${e}×`
	},
	warnings: {
		contentOverflow: {
			width: (e, t) => `${e}: the content needs ${t} px more width`,
			height: (e, t) => `${e}: the content needs ${t} px more height`
		},
		belowMinimumSize: {
			width: (e, t, n) => `${e}: the widget needs a width of ${t} px and has ${n} px`,
			height: (e, t, n) => `${e}: the widget needs a height of ${t} px and has ${n} px`
		},
		textOverflow: {
			width: (e, t) => `${e}: the text needs ${t} px more width`,
			height: (e, t) => `${e}: the text needs ${t} px more height`
		},
		withDroppedParts: (e) => `${e}. Some parts are not drawn.`,
		elementsDropped: (e) => `${e}: parts outside the frame are not drawn`,
		frameEmpty: {
			width: (e) => `${e}: its width is 0 px, so it is not drawn`,
			height: (e) => `${e}: its height is 0 px, so it is not drawn`
		},
		widgetNotInstalled: (e, t) => `${e}: the widget ${t} is not installed`,
		widgetSlow: (e, t) => `${e}: drawing the widget took longer than ${t} ms`,
		widgetFailed: (e, t) => `${e}: the widget could not be drawn. ${t}`,
		elementFailed: (e, t) => `${e}: left out, because it cannot be drawn. ${t}`,
		fontNotInstalled: (e, t, n) => `${e}: the font ${t} is not installed, so ${n} is used`,
		sourceFailedWithOldData: (e, t, n) => `${e}: ${t}, showing data from ${fo(n, "en")}`,
		imageFailed: (e, t) => `Image ${e}: ${t}`,
		recorderNotRunning: "History plot: the recorder is not running",
		historyEmpty: (e) => `History plot: no numeric history for ${e}`,
		historyFailed: (e) => `History plots are left out: ${e}`,
		unknown: (e, t) => e ? `${e}: unknown hint ${t}` : `Unknown hint ${t}`,
		several: (e) => `${e} hints about this dashboard. The Code view lists them.`,
		count: (e) => e === 1 ? "1 hint" : `${e} hints`
	},
	code: {
		eyebrow: "Generated output",
		title: "Generated ODL YAML",
		description: "Read-only output generated from the current dashboard.",
		copyLabel: "Copy generated ODL YAML",
		yaml: "Generated ODL YAML",
		copy: {
			idle: "Copy YAML",
			copied: "Copied",
			failed: "Copy failed"
		},
		status: {
			idle: "",
			copied: "YAML copied to clipboard",
			failed: "Clipboard access failed"
		},
		automaticLayout: "Positions reflect the current layout. Use dashboard YAML or Media Source to retain automatic reflow."
	},
	yaml: {
		eyebrow: "All settings",
		title: "Dashboard YAML",
		description: "Change anything in this dashboard. Apply updates Design in one step you can undo, and Save stays separate. Comments are not kept.",
		text: "Dashboard YAML",
		pending: "Your changes are not applied yet.",
		leaveTitle: "Apply your YAML changes?",
		leaveBody: "The dashboard does not have the changes you made to its YAML yet.",
		discard: "Discard changes",
		reviewTitle: "Check the new web addresses",
		displayUnlinked: "This dashboard is no longer linked to its display because the size changed.",
		addressStays: "A widget uses a web address by default, so the address cannot be left out. Apply again and keep it, or change the widget."
	},
	fields: {
		anchor: "Anchor",
		name: "Dashboard name",
		language: "Language",
		timeFormat: "Time format",
		hours24: "24 hours",
		hours12: "12 hours",
		timeFormatHelp: "Each widget uses its own switch until you choose.",
		resolution: "Resolution",
		width: "Width",
		height: "Height",
		palette: "Palette",
		background: "Background",
		advanced: "Advanced display options",
		padding: "Outer padding",
		snapSize: "Snap size",
		mediaAsDesigned: "Media Source picture as designed",
		mediaAsDesignedHelp: (e) => e === 0 ? "The picture of the Media Source is the same either way: this dashboard is not turned." : [
			"The picture of the Media Source keeps the orientation you see in the designer,",
			"which suits a preview or a card. It is not turned for the display, so to show",
			`it with opendisplay.upload_image set rotation to ${e}.`,
			"Left off, the picture is turned for the display.",
			"What the editor sends to a device is always turned for it."
		].join(" "),
		x: "X",
		y: "Y",
		pictureWidth: "Picture width",
		pictureHeight: "Picture height",
		innerPadding: "Inner padding"
	},
	customDisplay: {
		manufacturer: "Custom",
		name: "Custom display"
	},
	anchors: {
		lt: "Top left",
		mt: "Top center",
		rt: "Top right",
		lm: "Middle left",
		mm: "Center",
		rm: "Middle right",
		lb: "Bottom left",
		mb: "Bottom center",
		rb: "Bottom right"
	},
	iconPicker: {
		noMatch: "No icons found",
		search: "Search icons…",
		none: "No icons found",
		add: "Add icon",
		remove: "Remove icon",
		left: "Move left",
		right: "Move right",
		empty: "No icon"
	},
	pointsField: {
		x: "X",
		y: "Y",
		add: "Add point",
		remove: (e) => `Remove point ${e}`
	},
	fontField: {
		choose: "Choose a font",
		loading: "Loading fonts…",
		missing: (e) => `${e} (not installed)`
	},
	settings: {
		title: "Settings",
		subtitle: "Fonts, widgets and a look at your dashboards",
		open: "Open settings",
		back: "Back to dashboards",
		sections: "Settings sections",
		tabs: {
			overview: "Overview",
			fonts: "Fonts",
			widgets: "Widgets"
		},
		soon: "Coming soon",
		about: {
			overview: "A look at what you have built so far.",
			fonts: "Fonts decide how every text is drawn. Install a font once, then pick it in any Font field of an element or a widget.",
			widgets: "Widgets read your entities, calendars and forecasts and draw them for you. Packages in the widgets folder show up here."
		},
		abilities: {
			install: "Install",
			preview: "Preview",
			remove: "Remove",
			reload: "Reload",
			add: "Add a package",
			switch: "Turn on or off"
		},
		overview: {
			dashboards: "Dashboards",
			elements: "Elements placed",
			widgetsInstalled: "Widgets installed",
			fontsInstalled: "Fonts installed",
			mostUsed: "Widgets in your dashboards",
			noneUsed: "No widget is on a dashboard yet.",
			times: (e) => `${e}×`
		},
		fonts: {
			install: "Install font",
			installing: "Installing…",
			dropHint: "Drop .ttf or .otf files here",
			limit: (e) => `Up to ${e} each`,
			bundled: "Comes with OpenDisplay",
			unused: "Not used",
			usedIn: (e) => `Used in ${e} ${e === 1 ? "dashboard" : "dashboards"}`,
			noPreview: "No preview",
			sample: "Aa Zażółć gęślą 0123",
			list: "Installed fonts",
			remove: (e) => `Remove ${e}`,
			removeTitle: (e) => `Remove ${e}?`,
			removeUnusedBody: "The font file is deleted. You can install it again at any time.",
			removeUsedBody: (e, t) => `It is used in ${e} ${e === 1 ? "dashboard" : "dashboards"}: ${t}. Their text is drawn with the default font until you install it again.`,
			removeAction: "Remove font",
			eyebrow: "Fonts",
			installFailed: "Could not install the font",
			removeFailed: "Could not remove the font",
			loadFailed: "Could not load the fonts",
			notFontFile: (e) => `${e} is not a .ttf or .otf file`,
			errors: {
				invalid_font: "That file is not a font the renderer can read",
				unsupported_type: "Only .ttf and .otf files can be installed",
				invalid_size: "A font file must not be empty or larger than 2 MB",
				invalid_name: "That file name cannot be used for a font",
				font_exists: "A font with that name is already installed",
				reserved_name: "That name belongs to a font that comes with OpenDisplay",
				font_in_use: "Dashboards still use that font",
				bundled_font: "A font that comes with OpenDisplay cannot be removed",
				not_found: "That font is not installed"
			}
		},
		widgets: {
			upload: "Add package",
			noPreview: "No picture yet",
			reload: "Reload widgets",
			builtin: "Built in",
			custom: "Yours",
			version: (e) => `Version ${e}`,
			defaultSize: "Default size",
			errors: "Packages that did not load",
			list: "Installed widgets"
		}
	},
	dashboardStatus: {
		draft: "Draft",
		ready: "Ready"
	},
	rangesField: {
		from: "From",
		color: "Color",
		add: "Add range",
		remove: (e) => `Remove range ${e}`,
		hint: "Each range lasts until the next one starts. The first starts at the lowest value."
	},
	seriesField: {
		entity: "Entity",
		settings: "Line settings",
		add: "Add series",
		remove: (e) => `Remove series ${e}`
	},
	importDialog: {
		eyebrow: "Import",
		heading: "Import a dashboard",
		replaces: "Importing replaces the elements of this dashboard. It uses the file’s language and time format when present. The name, status and display settings stay the same.",
		replacesBasic: "Importing replaces the grid and all widgets of this dashboard. It uses the file’s language and time format when present. The name, status and display settings stay the same.",
		gridLost: {
			title: "The grid cannot be restored",
			help: "The file comes from an older version of Studio, which did not save the grid of a Basic dashboard. The import makes an Advanced dashboard with every widget where it was."
		},
		missingWidgets: {
			title: "Widgets that are not installed",
			help: "They stay in the dashboard and show a placeholder until you install them."
		},
		missingFonts: {
			title: "Fonts that are not installed",
			help: "Text in these fonts is drawn in another font until you add them in the settings."
		},
		entities: {
			heading: "Choose your entities",
			nothingToChoose: "Check the entities",
			help: "The file has the entities of whoever made it. Choose yours instead. A field you leave empty keeps the entity of the file, and you can change it later.",
			slotsHelp: "The dashboard needs these from your home. What you leave empty stays empty, and you can fill it later.",
			yours: "Your entity",
			missing: "This entity is not in your Home Assistant.",
			exists: (e) => `You have this one too: ${e}`,
			usedBy: (e) => `Used by: ${e}`,
			upTo: (e) => `You can choose up to ${e}.`,
			nothingFits: "You have no entity that fits everything that uses this. It stays as it is.",
			templatesTitle: "Templates",
			templatesHelp: "These templates use entities too. If you choose another entity above, it is replaced here as well.",
			inTemplate: (e) => `Entities in it: ${e}`,
			unclear: "Check this one yourself after the import. It may use entities, devices or areas in a way Studio cannot change, so that part stays as it is.",
			unknownFilter: "Studio does not know one of the filters for what fits here, so it cannot offer you anything. It stays as it is. Check it yourself after the import.",
			unclearWidgets: (e) => `Check these widgets yourself after the import. They use something else of a home, such as a device or an area, and keep what the file has: ${e}`,
			tooMany: "There are too many entities or templates to ask you about each. The dashboard is imported with the entities of the file. Check it yourself after the import.",
			notInstalled: (e) => `These widgets are not installed, so Studio cannot tell which entities they use. They keep what the file has: ${e}`,
			next: "Next",
			back: "Back",
			skip: "Skip"
		},
		webAddresses: {
			title: "Pictures from the web",
			help: "The dashboard can load these addresses each time it is drawn. Their servers can see that, and your home's internet address. Each is shown with its server, which can send Studio on to another one. Leave out every address you do not trust. Nothing is loaded before you confirm.",
			usedBy: (e) => `Used by: ${e}`,
			template: "This is a template. It can send values from your Home Assistant to the server.",
			shortened: (e) => `The text goes on for ${e} more characters.`,
			leaveOut: "Leave out:",
			serverUnknown: "Server not known",
			otherServerUnknown: "Maybe another server, not known",
			leaveAllOut: "Leave out all",
			keepAll: "Keep all",
			imagesLeftOut: (e) => `These images are left out of the dashboard: ${e}`,
			optionsLeftOut: (e) => `These widgets stay, without the setting that has the address: ${e}`
		},
		adjusted: "The file was made for a larger display, so some elements were made smaller or moved nearer. Move them where you want after the import.",
		colorsTitle: "The file was made for another set of colors",
		colorsHelp: "Choose a color of this dashboard for each color the file uses. Colors both have are kept.",
		confirm: "Import"
	},
	imagePicker: {
		address: "Address or path",
		media: "Choose from media",
		entity: "Camera or image entity",
		hint: "A file of the media browser (local media, Image upload and other sources that are a file on this server), a camera or image entity, or a web address. Streams and online services cannot be drawn.",
		unsupported: "Not a web address, a camera or image entity, a media source, or a file of /local or /media.",
		empty: "No image"
	},
	colors: {
		clear: "Clear color",
		none: "None",
		accent: "Accent",
		gray: (e) => `Gray ${e}`,
		replacementFor: (e) => `Replacement for ${e}`,
		names: {
			black: "Black",
			white: "White",
			red: "Red",
			yellow: "Yellow",
			blue: "Blue",
			green: "Green",
			orange: "Orange"
		}
	},
	palettes: {
		bw: "Black / white",
		bwr: "Black / white / red",
		bwy: "Black / white / yellow",
		bwry: "Black / white / red / yellow",
		spectra6: "Spectra 6 · black / white / red / yellow / blue / green",
		seven_color: "Seven colors · Spectra 6 and orange",
		grayscale4: "Grayscale · 4 levels",
		grayscale16: "Grayscale · 16 levels"
	},
	basic: {
		modeTitle: "Editor",
		basic: "Basic",
		basicHint: "A grid of regions, a widget in each.",
		advanced: "Advanced",
		advancedHint: "Place every element freely.",
		badgeBasic: "Basic",
		badgeAdvanced: "Advanced",
		stepsLabel: "Editor steps",
		stepLayout: "Layout",
		stepWidgets: "Widgets",
		widgetsHeading: "Widgets",
		layoutTitle: "Layout",
		layoutHeading: "Regions",
		readyMadeHeading: "Ready-made layouts",
		readyMade: {
			"one-region": "One region",
			"two-columns": "Two columns",
			"two-rows": "Two rows",
			"three-columns": "Three columns",
			"three-rows": "Three rows",
			"two-by-two": "Two by two",
			"large-top": "Large on top",
			"large-bottom": "Large at the bottom",
			"large-left": "Large on the left",
			"large-right": "Large on the right"
		},
		leftOutTitle: (e) => e === 1 ? "One widget does not fit" : `${e} widgets do not fit`,
		leftOutBody: (e) => e === 1 ? "The new layout has too few regions. This widget will be removed. You can restore it with Undo." : "The new layout has too few regions. These widgets will be removed. You can restore them with Undo.",
		changeLayout: "Change layout",
		gridHeading: "Grid",
		columns: "Columns",
		rows: "Rows",
		gap: "Gap",
		regionsHeading: "Regions",
		regionsHint: "Click one cell, then another, to join the cells between them into a region. Double-click a region to remove it.",
		joinStarted: "Click a second cell to finish the region.",
		joinInvalid: "That would cut a region in two.",
		cancelJoin: "Cancel",
		regionCount: (e) => `${e} ${e === 1 ? "region" : "regions"}`,
		cell: (e, t) => `Cell in row ${e} and column ${t}`,
		regionSize: (e, t) => `${e}×${t} region`,
		region: (e) => `Region ${e}`,
		emptyRegion: "Empty region",
		emptyRegionHint: "Pick a widget from the list.",
		moveHere: "Move here",
		swapWith: (e) => `Swap with ${e}`,
		movedTo: (e, t) => `${e} moved to region ${t}`,
		swapped: (e, t, n, r) => `${e} moved to region ${t}, ${n} to region ${r}`,
		noEmptyRegion: "Every region already holds a widget.",
		layoutStepHint: "Draw the regions first, then fill them on the Widgets tab.",
		widgetsStepHint: "Drag a widget into a region, or click one to fill the selected region."
	}
}, mo = Object.values(/* @__PURE__ */ Object.assign({ "../../custom_components/opendisplay_studio/palettes.json": Sn })).map((e) => co(String(e)))[0], ho = Object.keys(mo), go = A.palettes, _o = Object.fromEntries(ho.map((e) => [e, mo[e].colors.map((e) => e.value)])), vo = Object.fromEntries(ho.map((e) => [e, mo[e].colors])), yo = "accent", bo = (e, t) => [...ho].sort((e, n) => Number(n === t) - Number(e === t)).flatMap((e) => mo[e].colors).find((t) => t.value === e || t.id === e), xo = (e) => bo(e)?.hex ?? (e.startsWith("#") ? e : void 0), So = (e, t) => {
	let n = e === "accent" ? mo[t].accent : e;
	return mo[t].colors.find((e) => e.value === n || e.id === n)?.hex;
}, Co = (e) => {
	if (e === "accent") return A.colors.accent;
	let t = /^gray(\d+)$/.exec(e);
	return t ? A.colors.gray(Number(t[1])) : A.colors.names[e] ?? e;
}, wo = (e, t) => Co(bo(e, t)?.id ?? e), j = (e, t, n, r, i = !1) => ({
	id: `solum-${e}`,
	manufacturer: "SOLUM",
	name: `Newton Pro ${t}`,
	width: n,
	height: r,
	palettes: i ? ["bw"] : ["bw", "bwry"],
	defaultPalette: i ? "bw" : "bwry"
}), To = [
	{
		id: "seeed-e1001",
		manufacturer: "Seeed Studio",
		name: "reTerminal E1001 7.5″",
		width: 800,
		height: 480,
		palettes: ["bw"],
		defaultPalette: "bw"
	},
	{
		id: "seeed-sticky",
		manufacturer: "Seeed Studio",
		name: "reTerminal sticky 3.97″",
		width: 800,
		height: 480,
		palettes: ["bw"],
		defaultPalette: "bw"
	},
	{
		id: "seeed-xiao-7-5",
		manufacturer: "Seeed Studio",
		name: "XIAO 7.5″ ePaper kit",
		width: 800,
		height: 480,
		palettes: ["bw"],
		defaultPalette: "bw"
	},
	{
		id: "opendisplay-4-26",
		manufacturer: "OpenDisplay",
		name: "OpenDisplay 4.26″ Mono Kit",
		width: 800,
		height: 480,
		palettes: ["bw"],
		defaultPalette: "bw"
	},
	{
		id: "eink-spectra6-7-3",
		manufacturer: "E Ink",
		name: "Spectra 6 7.3″ · ED2208-GCA",
		width: 800,
		height: 480,
		palettes: ["spectra6"],
		defaultPalette: "spectra6"
	},
	{
		id: "eink-spectra6-13-3",
		manufacturer: "E Ink",
		name: "Spectra 6 13.3″ · ED2208-NCA",
		width: 1200,
		height: 1600,
		palettes: ["spectra6"],
		defaultPalette: "spectra6"
	},
	j("1-6-v", "1.6″ V", 200, 200),
	j("1-6-h", "1.6″ H", 200, 200),
	j("2-2", "2.2″", 296, 160),
	j("2-2-freezer", "2.2″ Freezer", 296, 160, !0),
	j("2-6", "2.6″", 360, 184),
	j("2-6-freezer", "2.6″ Freezer", 360, 184, !0),
	j("2-7", "2.7″", 300, 200),
	j("2-9", "2.9″", 384, 168),
	j("2-9-freezer", "2.9″ Freezer", 384, 168, !0),
	j("3-45", "3.5″ · 3.45 panel", 480, 224),
	j("3-52", "3.5″ · 3.52 panel", 384, 180),
	j("4-2", "4.2″", 400, 300),
	j("4-3", "4.3″", 522, 152),
	j("4-5", "4.5″", 480, 176),
	j("5-8", "5.8″", 792, 272),
	j("6-1", "6.1″", 648, 480),
	j("7-5", "7.5″", 800, 480),
	j("9-7", "9.7″", 672, 960),
	j("11-6", "11.6″", 640, 960),
	j("12-2", "12.2″", 768, 960),
	{
		id: "custom",
		get manufacturer() {
			return A.customDisplay.manufacturer;
		},
		get name() {
			return A.customDisplay.name;
		},
		width: 800,
		height: 480,
		palettes: ho,
		defaultPalette: "bw"
	}
], Eo = (e) => To.find((t) => t.id === e) ?? To[0], Do = (e) => e in go, Oo = Symbol("unchanged"), ko = "transparent", Ao = /^\s*(-?\d+)\s*[,;\s]\s*(-?\d+)\s*$/, jo = (e) => typeof e == "object" && !!e && Object.keys(e).length === 0, Mo = {
	flags: {
		toForm: (e) => typeof e == "string" && e !== "" ? e.split(",") : [],
		fromForm: (e) => Array.isArray(e) && e.length > 0 ? e.join(",") : null
	},
	points: {
		toForm: (e) => Array.isArray(e) ? e.map((e) => String(e).replace(",", ", ")).join("\n") : "",
		fromForm: (e) => {
			if (typeof e != "string") return Oo;
			let t = e.split("\n").filter((e) => e.trim() !== ""), n = [];
			for (let e of t) {
				let t = Ao.exec(e);
				if (!t) return Oo;
				n.push([Number(t[1]), Number(t[2])]);
			}
			return n;
		}
	},
	icons: {
		toForm: (e) => Array.isArray(e) ? e.join("\n") : "",
		fromForm: (e) => typeof e == "string" ? e.split("\n").map((e) => e.trim()).filter((e) => e !== "") : Oo
	},
	object: {
		toForm: (e) => e ?? {},
		fromForm: (e) => jo(e) ? null : e
	}
}, No = (e) => e === void 0 || e === "" || Number.isNaN(e), Po = (e, t) => {
	if (e.nullable && e.shape === "color" && t === null) return ko;
	if (!(t === null && e.optional && !Mo[e.shape])) return Mo[e.shape]?.toForm(t) ?? t;
}, Fo = (e, t) => {
	if (e.nullable && e.shape === "color" && t === ko) return null;
	let n = Mo[e.shape];
	return n ? n.fromForm(t) : e.optional && No(t) ? null : t;
}, Io = {
	grid: [],
	extra: []
}, Lo = "transparent", Ro = (e, t) => t.find((t) => t.type === e.primitive.type), M = (e, t, n, r, i, a = !1) => ({
	label: e,
	key: t,
	value: n,
	min: r,
	max: i,
	stored: a
}), zo = (e, t) => {
	let { width: n, height: r } = t.display, i = A.fields;
	return {
		grid: [
			M(i.x, "x", e.frame.x, 0, n),
			M(i.y, "y", e.frame.y, 0, r),
			M(i.width, "width", e.frame.width, 1, n),
			M(i.height, "height", e.frame.height, 1, r)
		],
		extra: [M(i.innerPadding, "padding", e.layout.padding, 0, 128)]
	};
}, Bo = (e, t) => {
	let { width: n, height: i } = t.display, a = A.fields, o = r(e), [s, c] = o ? Jt(n) : [-n, n], [l, u] = o ? Jt(i) : [-i, i], d = o ? qt(n) : n, f = o ? qt(i) : i;
	return {
		grid: [
			M(a.x, "x", e.x, s, c),
			M(a.y, "y", e.y, l, u),
			M(a.width, "width", e.width, 1, d),
			M(a.height, "height", e.height, 1, f)
		],
		extra: []
	};
}, Vo = (e, t) => {
	let n = e.primitive;
	if (!at(n)) return Io;
	let { width: r, height: i } = t.display, a = A.fields, o = Dt(n);
	return {
		grid: [
			M(a.x, "x", o.x, 0, r),
			M(a.y, "y", o.y, 0, i),
			M(a.width, "width", o.width, 1, r),
			M(a.height, "height", o.height, 1, i)
		],
		extra: []
	};
}, Ho = (e, t, n) => {
	let r = n.display, i = e.axis === "x" ? r.width : r.height, a = e.shape === "coordinate";
	return M(e.label, e.key, Number(t[e.key]), a ? 0 : Xt(e.min, r, 0), a ? i : Xt(e.max, r, i), !0);
}, Uo = (e) => e.shape === "coordinate" || e.shape === "number", Wo = (e) => Uo(e) && !e.optional, Go = (e, t, n) => {
	let r = { ...e.primitive };
	return {
		grid: t.fields.filter((e) => e.section === "layout" && Wo(e)).map((e) => Ho(e, r, n)),
		extra: []
	};
}, Ko = (e) => e.geometry === "box" || e.geometry === "line", qo = (e, t) => {
	if (e.kind !== "primitive") return !1;
	let n = Ro(e, t);
	return n !== void 0 && Ko(n);
}, Jo = (e, t, n, r = !1) => {
	if (e.kind === "widget") return zo(e, t);
	if (e.kind === "container") return Bo(e, t);
	let i = Ro(e, n);
	return i ? Ko(i) && !r ? Vo(e, t) : Go(e, i, t) : Io;
}, Yo = (e, t) => Object.fromEntries((e.nested ?? []).map((e) => [e.key, {
	label: e.label,
	selector: Zo(e, t)
}])), Xo = (e) => (e.options ?? []).map((t) => {
	let n = e.optionLabels?.[t];
	return n === void 0 ? t : {
		value: t,
		label: n
	};
}), Zo = (e, t) => {
	switch (e.shape) {
		case "boolean": return { boolean: {} };
		case "enum": return { select: { options: Xo(e) } };
		case "flags": return { select: {
			options: e.options ?? [],
			multiple: !0
		} };
		case "font": return { select: {
			options: e.options ?? [],
			custom_value: !0
		} };
		case "color": return { select: { options: e.nullable ? [Lo, ...t] : t } };
		case "number": return { number: {
			min: typeof e.min == "number" ? e.min : void 0,
			max: typeof e.max == "number" ? e.max : void 0,
			step: e.decimal ? "any" : void 0,
			mode: e.decimal ? "box" : void 0
		} };
		case "entity": return { entity: {} };
		case "points":
		case "icons": return { text: { multiline: !0 } };
		case "object": return { object: { fields: Yo(e, t) } };
		case "objects": return { object: {
			multiple: !0,
			label_field: e.nested?.[0]?.key,
			fields: Yo(e, t)
		} };
		default: return { text: {} };
	}
}, Qo = (e, t) => ({
	name: e.key,
	label: e.label,
	selector: Zo(e, [..._o[t], "accent"])
}), $o = (e, t, n) => (Ro(e, t)?.fields ?? []).filter((e) => e.visible !== !1 && e.section === n && (n === "appearance" || !Wo(e))), es = (e, t) => {
	let n = { ...e };
	for (let e of t?.fields ?? []) {
		if (!(e.key in n)) continue;
		let t = Fo(e, n[e.key]);
		t === Oo ? delete n[e.key] : n[e.key] = t;
	}
	return n;
}, ts = [
	"absolute",
	"row",
	"column",
	"grid",
	"masonry"
], ns = 1e4, rs = 100, is = 2, as = {
	gap: 8,
	padding: 8
}, os = {
	row: "flex",
	column: "flex",
	grid: "grid",
	masonry: "masonry"
}, ss = {
	direction: !0,
	wrap: !0,
	justify: !0,
	align: !0
}, cs = {
	columns: !0,
	rows: !0
}, ls = (e) => e.layoutRules ?? {}, us = (e) => e.display === "grid" || e.display === "masonry" ? e.display : e.direction === "column" ? "column" : "row", ds = (e) => e.display === void 0 ? "absolute" : us(e), fs = (e, t) => ({
	key: e,
	label: t,
	shape: "number",
	section: "layout",
	unit: "px",
	min: 0,
	max: ns,
	decimal: !0
}), ps = (e, t, n, r) => ({
	key: e,
	label: t,
	shape: "enum",
	section: "layout",
	options: Object.keys(n),
	optionLabels: n,
	default: r
}), ms = () => ({
	key: "layout",
	label: A.layoutRules.layout,
	shape: "enum",
	section: "layout",
	options: [...ts],
	optionLabels: A.layoutRules.choices
}), hs = () => [{
	...fs("gap", A.layoutRules.gap),
	default: 0
}, {
	...fs("padding", A.layoutRules.padding),
	default: 0
}], gs = (e) => {
	let t = String(e.gap ?? 0), { rowGap: n, columnGap: r } = A.layoutRules;
	return [{
		...fs("row_gap", n),
		optional: !0,
		placeholder: t
	}, {
		...fs("column_gap", r),
		optional: !0,
		placeholder: t
	}];
}, _s = (e, t, n, r) => ps("justify", e, {
	start: t,
	center: n,
	end: r,
	"space-between": A.layoutRules.spread
}, "start"), vs = (e, t, n, r) => ps("align", e, {
	start: t,
	center: n,
	end: r,
	stretch: A.layoutRules.stretch
}, "stretch"), ys = () => ({
	key: "columns",
	label: A.layoutRules.columns,
	shape: "number",
	section: "layout",
	required: !0,
	min: 1,
	max: rs,
	default: is
}), bs = (e) => {
	if (e === "grid" || e === "masonry") return [ys()];
	let t = A.layoutRules, n = e === "row" ? _s : vs, r = e === "row" ? vs : _s;
	return [
		n(t.horizontal, t.left, t.center, t.right),
		r(t.vertical, t.top, t.center, t.bottom),
		{
			key: "wrap",
			label: t.wrap,
			shape: "boolean",
			section: "layout",
			default: !1
		}
	];
}, xs = {
	w: "auto",
	h: "auto",
	min_w: "auto",
	min_h: "auto",
	max_w: "auto",
	max_h: "auto",
	grow: 0,
	span: 1,
	row_span: 1
}, Ss = (e, t) => ({
	key: e,
	label: t,
	shape: "number",
	section: "layout",
	min: 1,
	max: rs,
	default: xs[e]
}), Cs = () => ({
	key: "grow",
	label: A.layoutRules.fill,
	shape: "boolean",
	section: "layout",
	default: xs.grow
}), ws = (e, t) => {
	if (e === "masonry") return [];
	if (e === "grid") {
		let { span: e, rowSpan: t } = A.layoutRules;
		return [Ss("span", e), Ss("row_span", t)];
	}
	return As(t).some(({ key: e }) => e === "grow") ? [] : [Cs()];
}, Ts = [
	"rows",
	"aspect_ratio",
	"grow",
	"shrink",
	"align_self"
], Es = (e) => e !== "grow" && Ts.some((t) => t === e), Ds = (e) => Array.isArray(e) ? e.join(" ") : String(e), Os = (e) => e === "row" ? "w" : e === "column" ? "h" : void 0, ks = (e, t) => {
	let n = Os(t), r = ls(e);
	return n !== void 0 && typeof r[n] == "number" && r.shrink === 0;
}, As = (e, t) => {
	let n = ls(e), { columns: r, padding: i } = n, a = [];
	if (Array.isArray(r)) {
		let e = r.length;
		a.push({
			key: "columns",
			text: Ds(r),
			replacement: e
		});
	}
	if (Array.isArray(i)) {
		let [e] = i;
		a.push({
			key: "padding",
			text: Ds(i),
			replacement: e
		});
	}
	for (let r of Ts) {
		let i = n[r], o = r === "grow" && (i === 0 || i === 1), s = r === "shrink" && ks(e, t);
		i !== void 0 && !o && !s && a.push({
			key: r,
			text: Ds(i)
		});
	}
	return a;
}, js = (e, t) => {
	if (Se(t)) return xs[t];
	let n = ls(e), r = [...hs(), ...bs(us(n))].find((e) => e.key === t);
	return r?.required ? void 0 : r?.default;
}, Ms = (e, t, n) => {
	if (n != null && n !== js(e, t)) {
		e.layoutRules = {
			...e.layoutRules,
			[t]: n
		};
		return;
	}
	e.layoutRules && (Reflect.deleteProperty(e.layoutRules, t), Object.keys(e.layoutRules).length === 0 && delete e.layoutRules);
}, Ns = (e, t, n) => {
	t !== n && ks(e, t) && Ms(e, "shrink", null);
}, Ps = (e, t, n, r) => {
	let i = t === Os(r);
	i && Ns(e, r), Ms(e, t, n), i && typeof n == "number" && Ms(e, "shrink", 0);
}, Fs = (e, { columns: t = is }) => e === "masonry" && Array.isArray(t) ? t.length : t, Is = (e) => {
	let t = Object.entries(e.layoutRules ?? {}).filter(([e]) => Se(e));
	return t.length > 0 ? Object.fromEntries(t) : void 0;
}, Ls = (e, t) => {
	if (t === "absolute") return Is(e);
	let n = {
		...r(e) ? {} : as,
		...structuredClone(e.layoutRules)
	}, i = os[t] === "flex";
	for (let e of Object.keys(i ? cs : ss)) Reflect.deleteProperty(n, e);
	return Object.assign(n, { display: os[t] }), t === "row" && Reflect.deleteProperty(n, "direction"), t === "column" && Object.assign(n, { direction: "column" }), t === "masonry" && Reflect.deleteProperty(n, "rows"), (t === "grid" || t === "masonry") && Object.assign(n, { columns: Fs(t, ls(e)) }), n;
}, Rs = (e, t) => {
	let n = Ls(e, t), r = t === "absolute" ? void 0 : os[t], i = ({ key: e }) => !(n && e in n) || e === "columns" && t === "masonry", a = (e, t, n) => As(e, n).filter(t).map((t) => ({
		item: e.name,
		rule: t
	}));
	return {
		rules: n,
		discarded: [...a(e, i), ...e.children.flatMap((t) => a(t, ({ key: e }) => Ce(e, r), ds(ls(e))))]
	};
}, zs = [
	"min_w",
	"max_w",
	"min_h",
	"max_h"
], Bs = [
	"auto",
	"px",
	"%"
], Vs = 1e3, Hs = 100, Us = 100, Ws = (e) => zs.some((t) => t === e), Gs = (e) => e.endsWith("w"), Ks = (e) => Gs(e) ? "width" : "height", qs = (e) => e === void 0 || e === "auto" ? "auto" : typeof e == "number" ? "px" : "%", Js = (e) => e === void 0 || e === "auto" ? null : typeof e == "number" ? e : Number.parseFloat(e), Ys = (e, t, { limits: n }) => t === "%" ? Vs : n[Ks(e)], Xs = (e) => e < Vs ? Math.max(0, e) : 999, Zs = (e) => {
	let [t, n] = String(e).split("e-");
	if (n === void 0) return `${e}`;
	let [, r = ""] = t.split("."), i = r.length + Number(n);
	return e.toFixed(Math.min(i, Hs));
}, Qs = (e, t, n, r) => t === "%" ? `${Zs(Xs(n))}%` : S(n, 0, Ys(e, t, r)), $s = (e, { frame: t }) => t && Math.round(t[Ks(e)]), ec = (e, { layout: t }) => t === "grid" || t === "masonry" && Gs(e), tc = (e) => e === 0 ? 0 : Math.max(1, Math.round(e)), nc = (e, t, n) => {
	let r = n.whole[Ks(e)];
	if (!r || r < 0) return 100;
	if (typeof t == "number") return tc(100 * t / r);
	let i = n.frame?.[Ks(e)];
	return !i || !Ws(e) && ec(e, n) ? 100 : tc(100 * i / r);
}, rc = (e, t, n) => {
	let r = n.whole[Ks(e)], i = qs(t) === "%" ? Js(t) : null;
	return r && r > 0 && i !== null ? tc(r * i / 100) : $s(e, n) || Us;
}, ic = (e, t, { whole: n }) => {
	let r = Js(t);
	if (r === null || qs(t) === "px") return r ?? void 0;
	let i = n[Ks(e)];
	return i === void 0 ? void 0 : Math.max(0, i) * r / 100;
}, ac = (e, t, n, r) => t === "auto" ? null : Qs(e, t, (t === "%" ? nc : rc)(e, n, r), r), oc = ({ layoutRules: e }) => {
	let t = e && "padding" in e ? e.padding ?? 0 : 0;
	if (!Array.isArray(t)) return [2 * t, 2 * t];
	let [n, r, i = n, a = r] = t;
	return [a + r, n + i];
}, sc = (e, t, n) => {
	let { columns: r, gap: i = 0, column_gap: a = i } = t.layoutRules ?? {};
	if (typeof r != "number") return;
	let { span: o = 1 } = e.layoutRules ?? {}, s = Math.min(o, r);
	return s * (Math.max(0, n - a * (r - 1)) / r) + (s - 1) * a;
}, cc = (e, t, n, { width: r, height: i }) => {
	let [a, o] = oc(t), s = r - a;
	return {
		width: n === "grid" || n === "masonry" ? sc(e, t, s) : s,
		height: n === "grid" ? void 0 : i - o
	};
}, lc = (e) => e.kind === "widget" || e.kind === "primitive" && e.primitive.type === "dlimg", uc = (e, t) => lc(e) ? {
	width: qt(t.width),
	height: qt(t.height)
} : {
	width: ns,
	height: ns
}, dc = (e, t, n, r, i = {}) => {
	let a = i[t.id], o = i[e.id];
	return {
		layout: n,
		frame: o && a && {
			...o,
			x: o.x - a.x,
			y: o.y - a.y
		},
		whole: a ? cc(e, t, n, a) : {},
		limits: uc(e, r)
	};
}, fc = (e, t, n = !0) => {
	let r = n ? Ge : We;
	for (let n of e) {
		let e = r(n, t);
		if (!e) continue;
		let { field: i } = e, a = n.kind === "primitive" && Ro(n, t)?.fields, o = a && a.find((e) => e.key === i);
		return {
			name: n.name,
			label: o ? o.label : i,
			blocker: e
		};
	}
}, pc = (e, t) => e.box.x - t.box.x || e.box.y - t.box.y, mc = (e, t) => e.box.y - t.box.y || e.box.x - t.box.x, hc = (e, { box: t }) => t.y + t.height / 2 < e.box.y + e.box.height, gc = (e) => {
	let t = [];
	for (let n of e.toSorted(mc)) {
		let e = t.at(-1);
		e && hc(e[0], n) ? e.push(n) : t.push([n]);
	}
	return t.flatMap((e) => e.toSorted(pc));
}, _c = (e, t, n = {}) => {
	let r = n[e.id] ?? e, i = (e) => {
		let t = C(e);
		return {
			...t,
			x: t.x + r.x,
			y: t.y + r.y
		};
	}, a = e.children.map((e) => ({
		item: e,
		box: n[e.id] ?? i(e)
	}));
	return {
		row: () => a.toSorted(pc),
		column: () => a.toSorted(mc),
		grid: () => gc(a),
		masonry: () => gc(a),
		absolute: () => a
	}[t]().map(({ item: e }) => e);
}, vc = (e, t) => e.kind === "container" ? r(e) : e.kind === "widget" || Ro(e, t)?.geometry === "box", yc = (e, t, n, r) => {
	if (n === "absolute") return;
	let i = uc(e, r), a = Math.min(t.width, i.width), o = Math.min(t.height, i.height);
	e.layoutRules = {
		...n !== "grid" && n !== "masonry" && a > 0 && { w: a },
		...o > 0 && { h: o },
		...e.layoutRules
	};
}, bc = (e, t, n, r) => {
	vc(e, n) && yc(e, C(e), t, r);
}, xc = (e, t, n, r, i) => {
	e.children = _c(e, t, i);
	for (let i of e.children) bc(i, t, n, r);
}, Sc = (e) => e.kind === "widget" ? e.widget.type : e.kind === "container" ? "container" : e.primitive.type, Cc = (e, t) => {
	let n = new Set(e.map((e) => e.name)), r = e.filter((e) => Sc(e) === t).length + 1;
	for (; n.has(`${t}_${r}`);) r += 1;
	return `${t}_${r}`;
}, wc = () => Math.floor(Math.random() * 256), Tc = () => {
	let e = globalThis.crypto;
	if (typeof e?.randomUUID == "function") return e.randomUUID();
	let t = /* @__PURE__ */ new Uint8Array(16);
	typeof e?.getRandomValues == "function" ? e.getRandomValues(t) : t.forEach((e, n) => {
		t[n] = wc();
	}), t[6] = t[6] & 15 | 64, t[8] = t[8] & 63 | 128;
	let n = [...t].map((e) => e.toString(16).padStart(2, "0"));
	return `${n.slice(0, 4).join("")}-${n.slice(4, 6).join("")}-${n.slice(6, 8).join("")}-${n.slice(8, 10).join("")}-${n.slice(10).join("")}`;
}, Ec = "container", Dc = () => ({
	fill: "white",
	outline: "black",
	width: 1,
	radius: 0
}), Oc = (e, t, n) => ({
	id: Tc(),
	name: Cc(l(e.items), Ec),
	kind: "container",
	locked: !1,
	hidden: !1,
	x: Math.round(t - 50),
	y: Math.round(n - 50),
	width: 100,
	height: 100,
	grouped: !1,
	background: Dc(),
	children: []
}), kc = (e) => {
	let t = Math.min(...e.map((e) => e.x)), n = Math.min(...e.map((e) => e.y)), r = Math.max(...e.map((e) => e.x + e.width)), i = Math.max(...e.map((e) => e.y + e.height));
	return {
		x: t,
		y: n,
		width: r - t,
		height: i - n
	};
}, Ac = (e, n) => {
	if (!y(e.items, n)) return !1;
	let [i] = n, a = i ? s(e.items, i)?.item : void 0;
	return n.length === 1 && a && t(a) ? !a.grouped && !r(a) : n.every((t) => !s(e.items, t)?.item.locked);
}, jc = (e, n) => {
	let r = s(e.items, n)?.item;
	return r !== void 0 && t(r) && r.grouped;
}, Mc = (e, n, r = () => void 0) => {
	if (!Ac(e, n)) return;
	let [i] = n, a = i ? s(e.items, i)?.item : void 0;
	if (n.length === 1 && a && t(a)) return a.savedBackground = a.background, a.grouped = !0, a.background = null, a.id;
	let o = ee(e.items, n), c = o.flatMap((t) => s(e.items, t)?.item ?? []), u = kc(c.map((e) => C(e, r(e)))), d = s(e.items, o[0] ?? ""), f = s(e.items, o[o.length - 1] ?? "");
	if (!d || !f) return;
	let p = d.siblings, m = f.index - (c.length - 1), h = {
		id: Tc(),
		name: Cc(l(e.items), Ec),
		kind: "container",
		locked: !1,
		hidden: !1,
		x: u.x,
		y: u.y,
		width: u.width,
		height: u.height,
		grouped: !0,
		background: null,
		children: c
	};
	for (let e of c) {
		let t = p.indexOf(e);
		p.splice(t, 1), w(e, -u.x, -u.y);
	}
	return p.splice(m, 0, h), h.id;
}, Nc = (e, n) => {
	let r = s(e.items, n);
	if (!r || !t(r.item) || !r.item.grouped) return [];
	let i = r.item;
	if (i.savedBackground !== void 0) return i.background = i.savedBackground, i.grouped = !1, delete i.savedBackground, [i.id];
	for (let e of i.children) w(e, i.x, i.y);
	return r.siblings.splice(r.index, 1, ...i.children), i.children.map((e) => e.id);
}, Pc = w, Fc = (e, t, n, r = {}) => {
	let { x: i, y: a } = ae(e.items, n, r);
	Pc(t, -i, -a), v(e, t, n);
}, Ic = (e, t, n) => {
	let r = s(e.items, t);
	if (!r || r.parent?.id === n) return;
	let i = n === void 0 ? Lc(e, t) : Rc(e, t, n);
	if (g(e, t, n, Pc), !i) return;
	let a = s(e.items, t), o = s(e.items, i.id);
	if (!a || !o || a.siblings !== o.siblings) return;
	a.siblings.splice(a.index, 1);
	let c = s(e.items, i.id);
	c?.siblings.splice((c?.index ?? 0) + 1, 0, a.item);
}, Lc = (e, t) => {
	let n = d(e.items, t);
	return n[n.length - 1];
}, Rc = (e, t, n) => {
	let r = d(e.items, t), i = r.findIndex((e) => e.id === n);
	return i > 0 ? r[i - 1] : void 0;
}, zc = (e, n, r) => {
	let i = s(e.items, n)?.item;
	i && t(i) && !i.grouped && !i.locked && (i.background = r);
}, Bc = "opendisplay_color", Vc = "opendisplay_ranges", Hc = "opendisplay_font", Uc = (e, t) => Bc in e ? { select: { options: [..._o[t], yo] } } : e, Wc = (e) => typeof e == "object" && !!e, Gc = (e) => {
	let t = Array.isArray(e.options) ? e.options : [], n = {};
	return {
		options: t.flatMap((e) => typeof e == "string" ? [e] : !Wc(e) || typeof e.value != "string" ? [] : (typeof e.label == "string" && (n[e.value] = e.label), [e.value])),
		labels: n
	};
}, Kc = (e) => typeof e == "number" ? e : void 0, qc = (e) => {
	let t = {
		key: e.key,
		label: e.label,
		section: "appearance",
		default: e.default ?? void 0,
		optional: e.optional ? !0 : void 0,
		placeholder: e.optional ? A.common.auto : void 0
	}, { selector: n } = e;
	if ("boolean" in n) return {
		...t,
		shape: "boolean"
	};
	if (Bc in n) return e.optional ? {
		...t,
		shape: "color",
		nullable: !0,
		emptyLabel: A.common.auto
	} : {
		...t,
		shape: "color"
	};
	if (Hc in n) return {
		...t,
		shape: "font"
	};
	let r = n[Vc];
	if (Wc(r)) return {
		...t,
		shape: "ranges",
		max: Kc(r.max)
	};
	let i = n.number;
	if (Wc(i)) return {
		...t,
		shape: "number",
		min: Kc(i.min),
		max: Kc(i.max),
		decimal: i.step === "any" || void 0,
		unit: typeof i.unit_of_measurement == "string" ? i.unit_of_measurement : void 0
	};
	let a = n.select;
	if (Wc(a) && a.multiple !== !0) {
		let { options: e, labels: n } = Gc(a);
		return {
			...t,
			shape: "enum",
			options: e,
			optionLabels: n
		};
	}
	let o = n.text;
	if (Wc(o)) return {
		...t,
		shape: o.multiline === !0 ? "text" : "string"
	};
}, Jc = (e) => typeof e == "string" || typeof e == "number" || typeof e == "boolean" || Array.isArray(e), Yc = (e) => e.default === void 0 ? e.optional ? null : "boolean" in e.selector ? !1 : "number" in e.selector ? 0 : "" : e.default, Xc = (e) => Object.fromEntries(e.options.flatMap((e) => e.fields).map((e) => [e.key, Yc(e)])), Zc = (e, t) => {
	let n = new Set(t.options.flatMap((e) => e.fields.map((e) => e.key)));
	return Object.fromEntries(Object.entries(e).filter((e) => n.has(e[0]) && Jc(e[1])));
}, Qc = (e) => Object.values(e.selector).some((e) => typeof e == "object" && !!e && "multiple" in e), $c = (e, t) => {
	let n = t.map((e) => e.id);
	return Qc(e) ? n : n[0] ?? "";
}, el = (e, t) => (Array.isArray(t) ? t : [t]).filter((e) => typeof e == "string" && e !== "").map((t) => e.find((e) => e.id === t) ?? { id: t }), tl = (e, t, n, r) => {
	let i = new Set(r.perSource.map((e) => e.key));
	return e.map((e) => {
		if (e.id !== t) return e;
		let r = { id: e.id }, a = {
			...e,
			...n
		};
		for (let e of i) {
			let t = a[e];
			(typeof t == "string" && t !== "" || typeof t == "number" || typeof t == "boolean") && (r[e] = t);
		}
		return r;
	});
}, nl = (e, t) => t ? e.map((e) => ({
	...e,
	fields: e.fields.filter((e) => e.key !== "use24h")
})).filter((e) => e.fields.length) : e, rl = (e, t, n) => S(t, Xt(e.min, n, t), Xt(e.max, n, t)), il = (e, t, n, r, i, a) => {
	let o = e.primitive, s = a?.fields.find((e) => e.key === t);
	if (s?.shape === "coordinate") {
		let i = C(e), a = { ...o }, c = Number(Reflect.get(a, t)), l = s.axis === "x", u = (l ? i.x : i.y) - c, [d, f] = mn(l ? r.x : r.y, l ? r.width : r.height, l ? i.width : i.height);
		Object.assign(o, { [t]: S(n, d - u, f - u) });
		return;
	}
	s?.shape === "number" && s.section === "layout" && Object.assign(o, { [t]: rl(s, n, i) });
}, al = (e, t, n, r, i) => {
	t === "x" && (e.x = S(n, ...mn(r.x, r.width, e.width))), t === "y" && (e.y = S(n, ...mn(r.y, r.height, e.height))), t === "width" && (e.width = S(n, 1, qt(i.width))), t === "height" && (e.height = S(n, 1, qt(i.height)));
}, ol = (e, t, n, r, i) => {
	if (t === "x") {
		let t = e.x_end - e.x_start;
		e.x_start = S(n, ...mn(r.x, r.width, t + 1)), e.x_end = e.x_start + t;
	}
	if (t === "y") {
		let t = e.y_end - e.y_start;
		e.y_start = S(n, ...mn(r.y, r.height, t + 1)), e.y_end = e.y_start + t;
	}
	t === "width" && (e.x_end = S(e.x_start + Math.max(1, n) - 1, e.x_start + 1, e.x_start + qt(i.width) - 1)), t === "height" && (e.y_end = S(e.y_start + Math.max(1, n) - 1, e.y_start + 1, e.y_start + qt(i.height) - 1));
}, sl = (e, t, n, r, i) => {
	let a = un(r);
	if (e.kind === "widget") {
		t === "padding" && (e.layout.padding = S(n, 0, 128)), al(e.frame, t, n, a, r.display);
		return;
	}
	if (e.kind === "container") {
		let o = {
			width: e.width,
			height: e.height
		};
		al(e, t, n, a, r.display), e.grouped && Ne(t) === "size" && ln(e, e.width / Math.max(1, o.width), e.height / Math.max(1, o.height), i, r.display);
		return;
	}
	let o = e.primitive;
	at(o) ? ol(o, t, n, a, r.display) : il(e, t, n, a, r.display, Ro(e, i));
}, cl = (e, n, i, a, o) => {
	let c = s(e.items, n);
	if (!c || c.item.locked) return;
	let { item: l, offset: u } = c;
	if (t(l) && r(l) && (i === "x" || i === "y")) {
		l[i] = a, pn(l, e.display);
		return;
	}
	w(l, u.x, u.y), sl(l, i, ll(i, a, u), e, o), w(l, -u.x, -u.y), pn(l, e.display);
}, ll = (e, t, n) => e === "x" ? t + n.x : e === "y" ? t + n.y : t, ul = (e, t, n) => {
	t === "padding" && (e.display.padding = S(n, 0, Math.floor((Math.min(e.display.width, e.display.height) - 1) / 2))), t === "snapSize" && (e.display.snapSize = S(n, 1, 256));
	let r = Fe(e.items);
	for (let t of e.items) r.isAbsolute(t.id) && fn(t, e);
}, dl = (e, t) => {
	_o[e.display.palette].includes(t) && (e.display.background = t);
}, fl = (e, t, n) => {
	let r = c(e.items, t);
	r && (r[n] = !r[n]);
}, pl = (e, t) => {
	_(e, t);
}, ml = (e, t, n, r) => {
	if (r === "inside") {
		g(e, t, n || void 0, w);
		return;
	}
	te(e, t, n, r, w);
}, hl = (e, t, n) => {
	let r = c(e.items, t), i = n.trim();
	r && i && (r.name = i.slice(0, 100));
}, gl = (e, t, n) => {
	let r = c(e.items, t);
	r?.kind === "widget" && (r.widget.options = {
		...r.widget.options,
		...n
	});
}, _l = (e, t, n, r) => {
	let i = c(e.items, t);
	i?.kind === "widget" && (i.widget.sources = {
		...i.widget.sources,
		[n]: r
	});
}, vl = (e, t, n, i, a) => {
	let o = s(e.items, t);
	if (o?.item.kind !== "primitive" || o.item.locked) return;
	let c = o.item, l = ["x", "y"].some((e) => c.expressions?.[e]), u = o.parent !== void 0 && r(o.parent);
	if (n === "anchor" && typeof i == "string" && !l && !u) {
		Ot(c.primitive, i, a);
		return;
	}
	c.primitive = {
		...c.primitive,
		[n]: i
	};
}, yl = (e, t, n) => {
	let r = c(e.items, t);
	if (!(r?.kind !== "primitive" || r.locked) && (r.primitive = {
		...r.primitive,
		...n
	}, r.expressions)) {
		for (let e of Object.keys(n)) delete r.expressions[e];
		Object.keys(r.expressions).length === 0 && delete r.expressions;
	}
}, bl = (e, t, n, r) => {
	let i = c(e.items, t);
	if (i?.kind !== "primitive") return;
	let a = Ro(i, r), o = es(n, a);
	for (let t of a?.fields ?? []) {
		let n = o[t.key];
		t.shape === "number" && typeof n == "number" && (o[t.key] = rl(t, n, e.display));
	}
	i.primitive = {
		...i.primitive,
		...o
	};
}, xl = (e, t, n, r) => {
	let i = un(r), a = Math.min(e.layout.defaultSize?.width ?? 240, i.width), o = Math.min(e.layout.defaultSize?.height ?? 144, i.height);
	return {
		id: Tc(),
		name: Cc(l(r.items), e.id),
		kind: "widget",
		locked: !1,
		hidden: !1,
		widget: {
			type: e.id,
			version: e.version,
			sources: Object.fromEntries(e.sources.map((e) => [e.key, []])),
			options: Xc(e)
		},
		frame: {
			x: S(Math.round(t - a / 2), i.x, i.x + i.width - a),
			y: S(Math.round(n - o / 2), i.y, i.y + i.height - o),
			width: a,
			height: o
		},
		layout: { padding: 0 }
	};
}, Sl = (e, t, n, r, i) => {
	let { width: a, height: o } = i.display, s = tn(e.find((e) => e.type === t.trim()), {
		x: Math.round(a / 2),
		y: Math.round(o / 2),
		displayWidth: a,
		displayHeight: o
	});
	if (!s) return;
	let c = {
		id: Tc(),
		name: Cc(l(i.items), s.type),
		kind: "primitive",
		locked: !1,
		hidden: !1,
		primitive: s
	}, u = C(c);
	return w(c, Math.round(n - (u.x + u.width / 2)), Math.round(r - (u.y + u.height / 2))), fn(c, i), c;
}, Cl = (e, t) => {
	let n = un(e), r = l(e.items).length * Math.max(e.display.snapSize, 5) * 3 % Math.max(1, Math.min(n.width, n.height) / 3);
	return {
		x: dn(n.x + Math.min(24 + r, Math.max(0, n.width - 1)), e, t),
		y: dn(n.y + Math.min(24 + r, Math.max(0, n.height - 1)), e, t)
	};
}, wl = (e, n) => {
	let r = c(e.items, n);
	return r && t(r) && !r.locked ? r : void 0;
}, Tl = (e, t, n, r) => {
	let i = s(e.items, t);
	if (!i || i.item.locked) return;
	let a = ds(i.parent?.layoutRules ?? {});
	Ps(i.item, n, r, a);
}, El = (e, t) => {
	let n = ds(e.layoutRules ?? {});
	for (let r of e.children) Ns(r, n, t);
	let { rules: r } = Rs(e, t);
	r ? e.layoutRules = r : delete e.layoutRules;
}, Dl = (e, t, i, a, o) => {
	let c = wl(e, t);
	if (!c || n(c)) return;
	let { children: l } = c;
	if (!r(c)) {
		if (fc(l, a)) return;
		xc(c, i, a, e.display, o);
		let n = s(e.items, t)?.parent;
		n && r(n) && yc(c, o?.[t] ?? c, ds(n.layoutRules ?? {}), e.display);
	}
	El(c, i);
}, Ol = (e, t) => {
	let n = wl(e, t.id);
	if (!n) return;
	let { x: r, y: i, width: a, height: o, children: s } = t;
	Object.assign(n, {
		x: r,
		y: i,
		width: a,
		height: o,
		children: s
	}), El(n, "absolute");
}, kl = (e, t) => {
	if (t === "visible") return !e.hidden;
	if (e.kind === "primitive") return Object.entries(e.primitive).find(([e]) => e === t)?.[1];
}, Al = (e, t, n, r) => {
	let i = c(e.items, t);
	if (!i || i.locked) return;
	let a = { ...i.expressions };
	r === null ? delete a[n] : a[n] = r ?? He(kl(i, n)), Object.keys(a).length === 0 ? delete i.expressions : i.expressions = a;
}, jl = (e) => Array.isArray(e) && e.length === 2 && e.every((e) => typeof e == "number"), Ml = (e) => Array.isArray(e) ? e.filter(jl).map(([e, t]) => [e, t]) : [], Nl = (e) => e.length < 256, Pl = (e) => e.length > 3, Fl = (e) => {
	if (!Nl(e) || e.length === 0) return e;
	let [t, n] = e[e.length - 1], [r, i] = e[0];
	return [...e, [Math.round((t + r) / 2), Math.round((n + i) / 2)]];
}, Il = (e, t) => Pl(e) ? e.filter((e, n) => n !== t) : e, Ll = (e, t, n, r) => e.map((e, i) => i === t ? n === 0 ? [r, e[1]] : [e[0], r] : e), Rl = (e, t, n) => e.map((e, r) => r === t ? n : e), zl = (e, t, n) => Nl(e) ? [
	...e.slice(0, t + 1),
	n,
	...e.slice(t + 1)
] : e, Bl = (e, t) => [Math.round((e[0] + t[0]) / 2), Math.round((e[1] + t[1]) / 2)], Vl = (e) => {
	if (e.type === "polygon") return Ml(e.points);
	if (e.type === "line") return [[e.x_start, e.y_start], [e.x_end, e.y_end]];
}, Hl = (e, t) => {
	if (e.type === "polygon") return {
		...e,
		points: t
	};
	if (e.type === "line" && t.length === 2) {
		let [[n, r], [i, a]] = t;
		return {
			...e,
			x_start: n,
			y_start: r,
			x_end: i,
			y_end: a
		};
	}
	return e;
}, Ul = (e, n) => {
	let r = n ? s(e, n)?.item : void 0;
	return r && t(r) ? r : void 0;
}, Wl = (e) => t(e) ? 1 + Math.max(0, ...e.children.map(Wl)) : 0, Gl = (e, t, n) => {
	let r = fc(e, n, t !== "absolute");
	return r && {
		reason: "placement",
		element: r,
		layout: t
	};
}, Kl = (e, t, n, i) => {
	let { items: a } = e, o = Ul(a, n);
	if (!o) return;
	let s = r(o);
	if (s && o.locked) return {
		reason: "locked",
		container: o.name
	};
	let c = Gl(t, ds(o.layoutRules ?? {}), i);
	if (c || !s) return c;
	let l = d(a, o.id).length + 1, u = t.find((e) => l + Wl(e) > 8);
	return u && {
		reason: "depth",
		name: u.name
	};
}, ql = ({ items: e }, n, r) => {
	let i = n.flatMap((t) => s(e, t)?.item ?? []);
	if (!(i.length === 1 && t(i[0]))) return Gl(i, "absolute", r);
}, Jl = ({ label: e, blocker: { field: t } }, n) => {
	let { notSingle: r, refusedBecause: i } = A.layoutRules;
	return n === "absolute" && t !== "points" && t !== "visible" ? r(e) : i(t, e);
}, Yl = (e, t, n = !1) => {
	let r = A.layoutRules, { name: i, blocker: a } = e, o = n ? r.groupOutside : r.groupFirst;
	return [
		r.refused(i, t),
		Jl(e, t),
		...a.wrapperHelps ? [o] : []
	].join(" ");
}, Xl = (e, t = !1) => e.reason === "locked" ? A.layoutRules.lockedContainer(e.container) : e.reason === "depth" ? A.layoutRules.tooDeep(e.name, 8) : Yl(e.element, e.layout, t), Zl = (e, t, n, r, i) => {
	let a = t.map(({ item: e }) => e), o = Kl(e, a, n, i), s = Ul(e.items, n);
	if (o || !s) return o;
	let c = ds(s.layoutRules ?? {});
	for (let { item: n, hasSize: r, from: a } of t) Ns(n, a, c), r || bc(n, c, i, e.display), su(n, e.display, i);
	s.children.splice(r ?? s.children.length, 0, ...a);
}, Ql = (e, t) => {
	if (e.kind !== "widget") return {
		item: e,
		hasSize: !1
	};
	let n = t.find(({ id: t }) => t === e.widget.type)?.layout.defaultSize;
	return n && (e.widget.fallbackSize = { ...n }), {
		item: e,
		hasSize: !0
	};
}, $l = (e, t) => d(e, t).some(r), eu = (e, t) => {
	let n = s(e, t)?.parent;
	return n !== void 0 && r(n);
}, tu = (e, t) => {
	let n = s(e, t)?.parent;
	return n && ds(n.layoutRules ?? {});
}, nu = (e, t) => t.some((t) => $l(e, t)), ru = async ({ items: e }, t, n, i) => {
	let a = t.flatMap((t) => {
		let n = s(e, t)?.parent;
		return n && r(n) ? [n.id] : [];
	}), [o, c] = await Promise.all([n(), Promise.all([...new Set(a)].map(i))]);
	return o && {
		bounds: o.itemBounds,
		freed: c
	};
}, iu = (e, t, { bounds: n, freed: r }) => {
	let i = s(e, t);
	if (!i) return;
	let { parent: a } = i, o = r.find(({ container: e }) => e.id === a?.id)?.container.children.find((e) => e.id === t), c = structuredClone(o ?? i.item), l = ae(e, a?.id, n);
	return w(c, l.x, l.y), c;
}, au = (e, t, n) => {
	if (e.kind === "widget") return [e.frame[t]];
	if (e.kind === "container") return [e[t]];
	let { primitive: r } = e, i = { ...r }, { fields: a = [] } = n.find(({ type: e }) => e === r.type) ?? {};
	return a.flatMap((e) => {
		let n = i[e.key];
		return e.shape === "points" ? Ml(n).map(([e, n]) => t === "x" ? e : n) : e.shape === "coordinate" && e.axis === t && typeof n == "number" ? [n] : [];
	});
}, ou = (e, t) => {
	let [n, r] = Jt(t);
	return Math.max(0, n - Math.min(...e)) || Math.min(0, r - Math.max(...e));
}, su = (e, { width: t, height: n }, r) => w(e, ou(au(e, "x", r), t), ou(au(e, "y", r), n)), cu = (e, t, n, r) => {
	Ic(e, t, n);
	let i = s(e.items, t)?.item;
	i && su(i, e.display, r);
}, lu = (e, t, n) => ({
	item: n,
	hasSize: eu(e, t),
	from: tu(e, t)
}), uu = (e, { itemId: t, targetId: n, edge: r }) => {
	let i = s(e, t), a = Ul(e, Ie(e, n, r));
	if (!(!i || i.parent?.id === a?.id)) return {
		from: i.parent,
		to: a
	};
}, du = (e, t, n) => {
	let r = s(e.items, t.itemId)?.item, i = uu(e.items, t)?.to;
	if (!(!r || !i)) return Kl(e, [r], i.id, n);
}, fu = (e, t, n = []) => {
	let r = t && we(t);
	return e.flatMap((e) => As(e, tu(n, e.id)).filter(({ key: e }) => Ce(e, r)).map((t) => ({
		item: e.name,
		rule: t
	})));
}, pu = (e, t) => {
	let n = s(e, t.itemId)?.item, r = uu(e, t);
	return !n || !r?.from ? [] : fu([n], r.to, e);
}, mu = (e, t) => {
	let n = uu(e, t);
	return !n || n.to && r(n.to) ? !1 : nu(e, n.to ? [t.itemId, n.to.id] : [t.itemId]);
}, hu = (e, { targetId: t, edge: n }) => n === "inside" ? void 0 : x(e, t, n)?.index, gu = (e, t, n, r) => {
	let { items: i } = e, a = s(i, t.itemId)?.item;
	if (!a || du(e, t, r)) return;
	let o = lu(i, a.id, a);
	_(e, a.id);
	let c = hu(i, t);
	Zl(e, [o], n, c, r);
}, _u = (e, t, n, r, i) => {
	let { items: a } = e, o = iu(a, t.itemId, r);
	if (!o) return;
	let s = ae(a, n, r.bounds), { by: c = {
		x: 0,
		y: 0
	} } = t;
	w(o, c.x - s.x, c.y - s.y), su(o, e.display, i), _(e, o.id), v(e, o, n, hu(a, t));
}, vu = (e, t, n, i) => {
	let { items: a } = e;
	if (t.targetId && f(a, t.targetId, t.itemId) || du(e, t, n)) return;
	let o = uu(a, t);
	if (o?.to && r(o.to)) gu(e, t, o.to.id, n);
	else if (o && i) _u(e, t, o.to?.id, i, n);
	else if (!o && t.by) {
		let r = s(a, t.itemId)?.item;
		if (!r) return;
		w(r, t.by.x, t.by.y), su(r, e.display, n);
	} else {
		ml(e, t.itemId, t.targetId, t.edge);
		let r = o && s(a, t.itemId)?.item;
		r && su(r, e.display, n);
	}
}, yu = "partial-panel-resolver", bu = "lovelace", xu = async (e, t) => {
	if (!e.get("ha-form")) {
		await e.whenDefined(yu);
		try {
			let e = t(yu), n = {
				component_name: bu,
				url_path: bu
			};
			await e._getRoutes?.({ [bu]: n }).routes[bu].load?.();
		} catch {}
	}
}, Su = {
	common: {
		increase: "Erhöhen",
		decrease: "Verringern",
		cancel: "Abbrechen",
		close: "Schließen",
		apply: "Übernehmen",
		applying: "Wird übernommen…"
	},
	commands: {
		group: "Gruppieren",
		ungroup: "Gruppierung aufheben",
		enterGroup: "Gruppe betreten",
		exitGroup: "Gruppe verlassen",
		deselect: "Auswahl aufheben",
		copy: "Kopieren",
		cut: "Ausschneiden",
		paste: "Einfügen",
		pasteHere: "Hier einfügen",
		duplicate: "Duplizieren",
		rename: "Umbenennen",
		save: "Dashboard speichern",
		toggleCode: "Zwischen Entwurf und ODL wechseln",
		zoomIn: "Vergrößern",
		zoomOut: "Verkleinern",
		zoomReset: "Zoom zurücksetzen",
		showShortcuts: "Tastenkürzel",
		nudge: {
			left: "Nach links schieben",
			right: "Nach rechts schieben",
			up: "Nach oben schieben",
			down: "Nach unten schieben"
		},
		moveToRegion: {
			left: "In den Bereich links verschieben",
			right: "In den Bereich rechts verschieben",
			up: "In den Bereich darüber verschieben",
			down: "In den Bereich darunter verschieben"
		},
		undo: "Rückgängig",
		redo: "Wiederholen",
		delete: "Löschen",
		hide: "Ausblenden",
		show: "Einblenden",
		lock: "Sperren",
		unlock: "Entsperren",
		bringToFront: "In den Vordergrund",
		sendToBack: "In den Hintergrund",
		moveUp: "Eine Ebene nach vorn",
		moveDown: "Eine Ebene nach hinten",
		moveUpInOrder: "Nach oben verschieben",
		moveDownInOrder: "Nach unten verschieben",
		moveToStart: "An den Anfang verschieben",
		moveToEnd: "Ans Ende verschieben",
		align: {
			left: "Linksbündig ausrichten",
			center: "Horizontal zentrieren",
			right: "Rechtsbündig ausrichten",
			top: "Oben ausrichten",
			middle: "Vertikal zentrieren",
			bottom: "Unten ausrichten"
		},
		distribute: {
			horizontal: "Gleichmäßig verteilen, von links nach rechts",
			vertical: "Gleichmäßig verteilen, von oben nach unten"
		}
	},
	app: {
		deleteElementsTitle: (e) => `${e} Elemente löschen?`,
		deleteContainerBody: "Das entfernt den Container und alles darin. Mit „Rückgängig“ lässt es sich wiederherstellen.",
		exportFailed: "Das Dashboard konnte nicht exportiert werden",
		importFailed: "Die Datei konnte nicht gelesen werden",
		fileTooLarge: (e) => `Die Datei ist zu groß. Eine Dashboard-Datei darf höchstens ${e} groß sein.`,
		contentTooLarge: (e) => `Die Datei enthält zu viel. Das Dashboard darin darf höchstens ${e} groß sein.`,
		invalidFallbackSize: (e) => `${e}.widget.fallbackSize: Breite und Höhe müssen ganze Zahlen von 1 bis 4096 sein`,
		fileTooDeep: "Die Datei ist zu tief verschachtelt für ein Dashboard",
		notAJsonFile: "Die Datei ist keine JSON-Datei",
		notAYamlFile: "Die Datei ist keine YAML-Datei",
		numberNotFinite: "Die Datei enthält eine Zahl, die zu groß oder keine Zahl ist",
		fileIsBasic: "Die Datei enthält ein einfaches Dashboard, dieses ist ein erweitertes. Erstelle daraus ein neues Dashboard mit „Importieren“ in der Liste der Dashboards.",
		fileIsAdvanced: "Die Datei enthält ein erweitertes Dashboard, dieses ist ein einfaches. Erstelle daraus ein neues Dashboard mit „Importieren“ in der Liste der Dashboards.",
		fileHasNoMode: "Die Datei stammt aus einer älteren Version von Studio und sagt nicht, für welchen Editor sie ist. Sie kann daher kein einfaches Dashboard ersetzen. Erstelle daraus ein neues erweitertes Dashboard mit „Importieren“ in der Liste der Dashboards.",
		fileLostGrid: "Die Datei stammt aus einer älteren Version von Studio, die das Raster eines einfachen Dashboards nicht gespeichert hat. Erstelle daraus ein neues erweitertes Dashboard mit „Importieren“ in der Liste der Dashboards.",
		addressStays: "Ein Widget verwendet von sich aus eine Webadresse, daher lässt sie sich nicht weglassen. Importiere die Datei noch einmal und behalte die Adresse, oder brich ab.",
		entityDoesNotFit: "Eine gewählte Entität passt nicht zu allem, was sie verwendet. Es wurde nichts importiert. Importiere die Datei noch einmal und wähle eine andere.",
		entityNotHere: "Eine gewählte Entität gibt es nicht mehr in Home Assistant. Es wurde nichts importiert. Importiere die Datei noch einmal.",
		choiceNotInFile: "Die Auswahl passt nicht zur Datei. Importiere sie noch einmal.",
		tooManyAddresses: (e) => `Die Datei hat mehr als ${e} verschiedene Webadressen. So viele kann niemand prüfen, daher lässt sie sich nicht importieren.`,
		imported: (e) => `${e} Elemente importiert`,
		loading: "OpenDisplay Studio wird geladen…",
		loadFailed: "OpenDisplay Studio konnte nicht geladen werden",
		createFailed: "Das Dashboard konnte nicht erstellt werden",
		mayBeCreated: "Es kam keine Antwort. Das Dashboard ist vielleicht schon in der Liste. Schließe dies und sieh dort nach, bevor du es erneut versuchst.",
		mayBeCreatedListOld: "Es kam keine Antwort. Das Dashboard ist vielleicht schon gespeichert, und die Liste konnte nicht geladen werden. Lade die Seite neu und sieh dort nach, bevor du es erneut versuchst.",
		sendFailed: "Das Dashboard konnte nicht an das Gerät gesendet werden",
		saveUnconfirmed: "Speichern konnte nicht bestätigt werden. Deine Änderungen sind noch da. Versuche es erneut.",
		saveFailed: "Das Dashboard konnte nicht gespeichert werden",
		layoutDoesNotFit: "Das Layout passt nicht auf das Display. Mit diesen Abständen und diesem Rand läge ein Widget zu weit außerhalb oder ein Bereich hätte keinen Platz. Nimm weniger Spalten, Zeilen oder geteilte Bereiche oder verkleinere „Abstand“ oder „Äußerer Rand“.",
		modeIsFixed: "Ein Dashboard bleibt immer im einfachen oder im erweiterten Editor. Erstelle für den anderen Editor ein neues Dashboard.",
		dashboardChanged: "Dieses Dashboard wurde an anderer Stelle geändert oder gelöscht. Lade die Seite neu, um den aktuellen Stand zu sehen.",
		newerLoaded: "Dieses Dashboard wurde inzwischen an anderer Stelle gespeichert, daher wurde deine Änderung nicht gespeichert. Du siehst jetzt die neueste Version. Prüfe sie und mache deine Änderung noch einmal.",
		newerIsBroken: "Dieses Dashboard wurde inzwischen an anderer Stelle gespeichert, daher wurde deine Änderung nicht gespeichert. Die neueste Version lässt sich hier nicht öffnen. Wähle sie aus, um zu sehen, was du tun kannst.",
		deleteFailed: "Das Dashboard konnte nicht gelöscht werden",
		renameFailed: "Das Dashboard konnte nicht umbenannt werden",
		duplicateFailed: "Das Dashboard konnte nicht dupliziert werden",
		copyAsAdvancedFailed: "Das Dashboard konnte nicht als „Erweitert“ kopiert werden",
		settingsFailed: "Die Dashboard-Einstellungen konnten nicht aktualisiert werden",
		previewFailed: "Die Vorschau konnte nicht gerendert werden",
		renameEmpty: "Der Dashboard-Name darf nicht leer sein",
		discardChanges: "Ungespeicherte Änderungen am Dashboard verwerfen?",
		unsupportedPrimitive: (e) => `Nicht unterstützter Primitiv-Typ: ${e || "(leer)"}`,
		confirmRemoval: "Entfernen bestätigen",
		deleteElementTitle: (e) => `${e} löschen?`,
		deleteElementBody: "Das Element wird aus dem Dashboard entfernt. Mit Rückgängig kannst du es wiederherstellen.",
		deleteElement: "Element löschen"
	},
	conflict: {
		eyebrow: "Nicht gespeichert",
		newerTitle: "Es gibt eine neuere Version",
		newerBody: (e) => `Dieses Dashboard wurde an anderer Stelle gespeichert, nachdem du es geöffnet hast${e && ` (${e})`}. Was soll mit deinen Änderungen geschehen?`,
		brokenBody: (e, t) => `Dieses Dashboard wurde an anderer Stelle gespeichert, nachdem du es geöffnet hast${e && ` (${e})`}. Die neuere Version lässt sich hier nicht öffnen: ${t}`,
		deletedTitle: "Dieses Dashboard wurde gelöscht",
		deletedBody: "Es wurde an anderer Stelle gelöscht, nachdem du es geöffnet hast. Deine Version gibt es nur noch in diesem Fenster.",
		open: "Neuere Version öffnen",
		openHelp: "Deine ungespeicherten Änderungen hier gehen verloren.",
		copy: "Meine Version als Kopie speichern",
		copyHelp: "Beide Versionen bleiben erhalten. Du machst in der Kopie weiter.",
		copyDeletedHelp: "Deine Version wird zu einem neuen Dashboard.",
		overwrite: "Neuere Version überschreiben",
		overwriteHelp: "Was an anderer Stelle gespeichert wurde, bleibt in den früheren Versionen.",
		keepEditing: "Weiter bearbeiten",
		changedAgain: "Das Dashboard wurde noch einmal an anderer Stelle gespeichert, daher wurde nichts überschrieben.",
		savedAsCopy: (e) => `Als „${e}“ gespeichert`
	},
	delivery: {
		delivered: "Das Bild ist auf dem Display",
		unconfirmed: "Gesendet. OpenDisplay meldet nicht, ob es angekommen ist",
		asksForSources: (e) => `Das Display bittet um Quellen für: ${e}`,
		replacesNewer: "Danach ersetzt es das neuere Bild auf dem Display",
		reasons: {
			expired: "Das Display ist nicht rechtzeitig aufgewacht",
			not_delivered: "OpenDisplay konnte es nicht übertragen",
			replaced: "Ein neueres Bild hat seinen Platz eingenommen",
			lost: "OpenDisplay hat es nicht mehr, zum Beispiel nach einem Neuladen"
		},
		own: {
			replaced: "Nicht gesendet: Ein neuerer Sendevorgang dieses Dashboards hat diesen ersetzt",
			waiting: (e) => `Das Display schläft. Das Bild wartet und wird übertragen, sobald das Display aufwacht, spätestens ${e}`,
			arrived: (e) => `Das wartende Bild ist angekommen (${e})`,
			dropped: (e) => `Das wartende Bild hat das Display nicht erreicht: ${e}`,
			unknown: "OpenDisplay hat nicht gemeldet, ob das wartende Bild angekommen ist"
		},
		other: (e) => ({
			replaced: `Inzwischen wurde ein neueres Bild an dieses Display gesendet: Dashboard „${e}“`,
			waiting: (t) => `Das Dashboard „${e}“ wartet auf dieses Display. Es wird übertragen, sobald das Display aufwacht, spätestens ${t}`,
			arrived: (t) => `Das Dashboard „${e}“ ist auf diesem Display angekommen (${t})`,
			dropped: (t) => `Das Dashboard „${e}“ hat dieses Display nicht erreicht: ${t}`,
			unknown: `OpenDisplay hat nicht gemeldet, ob das Dashboard „${e}“ auf diesem Display angekommen ist`
		}),
		card: {
			replaced: "Inzwischen wurde ein neueres Bild an dieses Display gesendet",
			waiting: (e) => `Die Karte mit den Zahlen wartet auf dieses Display. Sie wird übertragen, sobald das Display aufwacht, spätestens ${e}`,
			arrived: (e) => `Die Karte mit den Zahlen ist angekommen (${e})`,
			dropped: (e) => `Die Karte mit den Zahlen hat das Display nicht erreicht: ${e}`,
			unknown: "OpenDisplay hat nicht gemeldet, ob die Karte mit den Zahlen angekommen ist"
		}
	},
	versions: {
		title: "Frühere Versionen",
		hint: "Studio behält die letzten 10 gespeicherten Versionen. Wenn du zurückkehrst, wird das als neue Version gespeichert, es geht also nichts verloren. Die Bilder zeigen die Daten von jetzt, nicht die von damals.",
		current: (e) => `Die aktuelle Version wurde am ${e} gespeichert.`,
		list: "Frühere Versionen, neueste zuerst",
		empty: "Es gibt noch keine früheren Versionen. Studio behält jedes Mal eine, wenn du eine Änderung speicherst.",
		loading: "Versionen werden geladen…",
		loadFailed: "Die früheren Versionen konnten nicht geladen werden",
		unreadable: "Die früheren Versionen lassen sich nicht lesen. Das Dashboard selbst ist nicht betroffen.",
		drawing: "Wird gezeichnet…",
		picture: (e) => `Bild der Version vom ${e}`,
		noPicture: "Kein Bild",
		noTime: "Zeit unbekannt",
		broken: "Lässt sich nicht mehr verwenden:",
		restore: "Zu dieser Version zurückkehren",
		restoreLabel: (e) => `Zu dieser Version zurückkehren, gespeichert am ${e}`,
		restored: (e) => `Das Dashboard ist jetzt wieder so, wie es am ${e} gespeichert wurde. Die Version davor steht oben in der Liste.`,
		sameAlready: (e) => `Das Dashboard war schon so, wie es am ${e} gespeichert wurde. Es wurde nichts geändert.`,
		restoreFailed: "Die Rückkehr zu dieser Version ist fehlgeschlagen",
		notKept: "Die Version, die ersetzt würde, konnte nicht als frühere Version aufbewahrt werden. Es wurde deshalb nichts geändert. Vielleicht ist der Speicher von Home Assistant voll. Mehr steht im Protokoll.",
		lost: (e) => `Gespeichert, aber die Version davor konnte nicht aufbewahrt werden: ${e.map((e) => `„${e}“`).join(", ")}. Es gibt keinen Weg zurück zum vorherigen Stand. Vielleicht ist der Speicher von Home Assistant voll. Mehr steht im Protokoll.`,
		changedMeanwhile: "Das Dashboard wurde inzwischen an anderer Stelle gespeichert, daher wurde nichts geändert. Du siehst jetzt die neueste Liste. Bitte wähle noch einmal.",
		discardChanges: "Dieses Dashboard ist mit Änderungen geöffnet, die du nicht gespeichert hast. Sie gehen verloren, wenn du zu einer früheren Version zurückkehrst. Trotzdem zurückkehren?",
		close: "Schließen"
	},
	gallery: {
		title: "Dashboards",
		count: (e) => `${e} ${e === 1 ? "Dashboard" : "Dashboards"}`,
		newDashboard: "Neues Dashboard",
		importDashboard: "Importieren",
		importTitle: "Ein neues Dashboard aus einer Dashboard-Datei erstellen",
		settings: "Einstellungen",
		addDashboard: "Dashboard hinzufügen",
		filters: "Dashboard-Filter",
		search: "Dashboards durchsuchen",
		searchPlaceholder: "Dashboards durchsuchen…",
		sort: "Sortieren",
		sortDashboards: "Dashboards sortieren",
		sortUpdated: "Zuletzt geändert",
		sortName: "Name A–Z",
		savedDashboards: "Gespeicherte Dashboards",
		noResults: "Keine Dashboards gefunden",
		noResultsHint: "Versuche eine andere Suche.",
		updated: (e) => `Geändert ${e}`,
		open: (e) => `Dashboard ${e} öffnen`,
		actionsFor: (e) => `Aktionen für Dashboard ${e}`,
		menuFor: (e) => `Aktionen für ${e}`,
		renameField: (e) => `Dashboard ${e} umbenennen`,
		menu: {
			rename: "Umbenennen",
			duplicate: "Duplizieren",
			copyAsAdvanced: "Als „Erweitert“ kopieren",
			versions: "Frühere Versionen",
			delete: "Löschen"
		},
		broken: {
			status: "Defekt",
			count: (e) => `${e} defekt`,
			unnamed: "Dashboard ohne Namen",
			open: (e) => `Was mit ${e} nicht stimmt`,
			hint: "Lässt sich nicht öffnen. Wähle es aus, um zu sehen, was du tun kannst.",
			title: "Dieses Dashboard lässt sich nicht öffnen",
			kept: "Es passt nicht mehr zu deinen Widgets oder zu dieser Version von OpenDisplay Studio. Nichts ist verloren: Es ist genau so gespeichert, wie du es gesichert hast, kann aber nicht angezeigt, bearbeitet oder gesendet werden.",
			reason: "Das passt nicht:",
			recover: "Wenn du ein Widget aktualisiert oder ersetzt hast, stelle die frühere Version wieder her. Öffne dann in den Einstellungen den Bereich Widgets und wähle „Widgets neu laden“. Das Dashboard kommt von selbst zurück.",
			versions: "Oder kehre zu einer früheren Version zurück, die noch funktioniert:",
			copy: "Du kannst auch eine genaue Kopie als Sicherung oder für eine Hilfeanfrage speichern oder das Dashboard löschen. Der Import kann diese Kopie nicht lesen.",
			export: "Genaue Kopie exportieren"
		},
		deleteTitle: "Dashboard löschen?",
		deleteBody: "und alle seine Elemente werden endgültig entfernt.",
		deleteWarning: "Auch die früheren Versionen werden gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.",
		deleteAction: "Dashboard löschen",
		deleting: "Wird gelöscht…"
	},
	newDashboard: {
		title: "Neues Dashboard",
		subtitle: "Eine eigene OpenDisplay-Fläche erstellen",
		startFrom: "Beginnen mit",
		sources: "Dashboard-Quelle",
		fromDevice: "Von Gerät",
		fromDeviceHint: "Größe und Farben",
		preset: "Vordefiniertes Display",
		presetHint: "Ein bekanntes Display wählen",
		customSize: "Eigene Größe",
		customSizeHint: "Größe und Farben festlegen",
		device: "Gerät",
		display: "Display",
		loadingDevices: "OpenDisplay-Geräte werden gesucht…",
		noDevices: "Keine OpenDisplay-Geräte gefunden. Richte die OpenDisplay-Integration ein oder beginne mit einem vordefinierten Display.",
		deviceDetails: "Größe und Farben des Dashboards",
		colors: "Farben",
		create: "Dashboard erstellen",
		previewLabel: "Vorschau des Displays",
		turnLeft: "Um 90° nach links drehen",
		turnRight: "Um 90° nach rechts drehen",
		creating: "Wird erstellt…"
	},
	starters: {
		title: "Inhalt",
		empty: "Leeres Dashboard",
		emptyHint: "Füge alles selbst hinzu.",
		loading: "Passende Dashboards werden gesucht…",
		nothingFits: "Für dieses Display gibt es kein fertiges Dashboard.",
		failed: "Die fertigen Dashboards konnten nicht geladen werden. Du kannst mit einem leeren beginnen.",
		gone: (e) => `„${e}“ passt nicht auf dieses Display.`,
		nameHint: (e) => `Ohne eigenen Namen heißt es „${e}“.`,
		chooseSources: "Wähle deine Quellen",
		sourceDoesNotFit: "Eine gewählte Entität passt nicht zu allem, was sie verwendet. Wähle eine andere.",
		sourceNotHere: "Eine gewählte Entität gibt es nicht mehr in Home Assistant. Wähle eine andere."
	},
	guide: {
		emptyTitle: "Noch keine Dashboards",
		emptyHint: "Wähle dein Display, wähle, was es zeigt, und sende es.",
		start: "Dein Display einrichten",
		guideMe: "Schritt für Schritt",
		step: (e, t) => `Schritt ${e} von ${t}`,
		pickDisplay: "Wähle dein Display",
		pickContent: "Wähle, was es zeigt",
		send: "Sende es",
		keep: "Speichere es",
		saved: "Dein Dashboard ist gespeichert",
		notSent: "Gespeichert, aber nicht gesendet",
		maybeSent: "Gespeichert und vielleicht gesendet",
		maybeSentHint: "Das Dashboard ist gespeichert, aber nach dem Senden kam keine Antwort. Das Bild ist vielleicht schon unterwegs. Sieh auf dem Display nach, bevor du es erneut sendest.",
		maybeStored: (e) => `Beim Speichern von „${e}“ kam keine Antwort, und es wurde nichts gesendet. Sieh in der Liste der Dashboards nach. Wenn es dort ist, öffne es und mach dort weiter. Wenn nicht, beginne neu.`,
		maybeStoredListOld: (e) => `Beim Speichern von „${e}“ kam keine Antwort, und es wurde nichts gesendet. Auch die Liste der Dashboards konnte nicht geladen werden. Lade die Seite neu und sieh dort nach, bevor du neu beginnst.`,
		notStored: (e) => `„${e}“ wurde nicht gespeichert. Öffne die Anleitung, um es erneut zu versuchen.`,
		reason: (e) => `Der Grund: ${e}`,
		noDisplay: "Studio hat kein Display gefunden. Füge deins in Home Assistant hinzu. Displays in der Nähe erscheinen dort von selbst. Suche danach erneut.",
		unavailable: (e) => `Home Assistant erreicht gerade nicht: ${e}. Wenn das Display schläft, wecke es und suche erneut. Hilft das nicht, sieh nach, was Home Assistant dazu meldet.`,
		openIntegrations: "Integrationen öffnen",
		lookAgain: "Erneut suchen",
		looking: "Wird gesucht…",
		nothingNew: "Kein neues Display gefunden.",
		found: (e) => `Gefunden: ${e}`,
		sizeHint: "Du kannst auch ohne Display weitermachen. Wähle eine Größe und später dein Display.",
		contentFor: (e) => `Für ${e}`,
		contentHint: "Die Bilder zeigen Beispieldaten. Deine eigenen wählst du gleich.",
		goesTo: (e) => `Geht an ${e}. Es ersetzt, was jetzt auf dem Display ist.`,
		noDestination: "Es wird dann als Entwurf gespeichert. Sobald du ein Display hast, öffne das Dashboard, wähle das Display in den Dashboard-Einstellungen und drücke „An Gerät senden“.",
		withoutSource: (e) => `Ohne Quelle, daher bitten sie auf dem Display darum: ${e}`,
		refreshing: "Studio sendet dieses Bild einmal. Um es zu aktualisieren, öffne das Dashboard und sende es erneut.",
		drawing: "Dein Dashboard wird mit deinen Daten gezeichnet…",
		storing: "Wird gespeichert…",
		sending: (e) => `Wird an ${e} gesendet. Das kann einige Minuten dauern.`,
		resultOf: (e, t) => `„${e}“: ${t}`,
		savedNotSent: (e, t) => `„${e}“ ist gespeichert, wurde aber nicht gesendet: ${t}`,
		actions: {
			withoutDisplay: "Ohne Display weiter",
			empty: "Mit leerem Dashboard beginnen",
			chooseSources: "Quellen wählen",
			keep: "Als Entwurf behalten",
			send: (e) => `An ${e} senden`,
			tryAgain: "Erneut versuchen",
			open: "Im Editor öffnen",
			done: "Fertig"
		}
	},
	dashboardSettings: {
		title: "Dashboard-Einstellungen",
		subtitle: "Übernehmen ändert das Dashboard in einem Schritt, den du rückgängig machen kannst. Speichern sichert es.",
		display: "Display",
		paddingTooLarge: (e) => `Der äußere Abstand lässt auf diesem Display keinen Platz. Wähle höchstens ${e} Pixel.`
	},
	sending: {
		title: "Senden",
		help: "Gilt, wenn Studio das Dashboard sendet. Eine Automation, die die Media Source hochlädt, hat eigene Einstellungen.",
		byDefault: "Standard von OpenDisplay",
		notOffered: (e) => `${e} (von deinem OpenDisplay nicht angeboten)`,
		ditherMode: "Dithering",
		ditherModeHelp: "Wie Farben, die das Display nicht hat, aus Punkten entstehen. „Keine“ nimmt die nächstliegende Farbe. Die Vorschau zeigt es nicht.",
		ditherModes: {
			none: "Keine",
			ordered: "Geordnet"
		},
		refreshMode: "Aktualisierungsmodus",
		refreshModeHelp: "„Vollständig“ entfernt alle Reste des alten Bildes. „Schnell“ und „Teilweise“ flackern weniger, können aber Reste hinterlassen, und nicht jedes Display unterstützt sie.",
		refreshModes: {
			full: "Vollständig",
			fast: "Schnell",
			partial: "Teilweise"
		}
	},
	displayReview: {
		title: "Auf dem neuen Display",
		subtitle: "Noch ist nichts geändert. Sieh dir das an und wähle dann Übernehmen oder Zurück.",
		colors: {
			title: "Das neue Display hat andere Farben",
			help: "Wähle für jede Farbe, die ihm fehlt, eine seiner Farben. Farben in Vorlagen bleiben."
		},
		outside: {
			title: "Diese Elemente sind abgeschnitten oder nicht mehr zu sehen",
			help: "Studio skaliert und verschiebt sie nicht. Das kannst du nach dem Übernehmen tun.",
			helpWithMoved: "Studio ändert nur die Elemente der nächsten Liste. Den Rest kannst du danach anpassen."
		},
		cannotTell: {
			title: "Studio weiß nicht, welche Elemente abgeschnitten oder nicht mehr zu sehen sind",
			help: "Die Vorschau konnte nicht gezeichnet werden. Prüfe nach dem Übernehmen die Ränder."
		},
		moved: {
			title: "Diese Elemente können Position oder Größe nicht behalten",
			help: "Sie liegen zu weit außerhalb oder sind zu groß und werden näher gerückt oder kleiner."
		},
		back: "Zurück"
	},
	displayPicker: {
		missingDevice: "Das jetzige Display, nicht verfügbar",
		otherSize: (e) => `${e} hat jetzt eine andere Größe, daher passt dieses Dashboard nicht mehr darauf.`,
		useSize: (e, t) => `${e} × ${t} verwenden`,
		misfit: "Dieses Dashboard passt nicht mehr auf sein Display",
		change: "Display ändern"
	},
	orientation: {
		title: "Wo beim Display oben ist",
		start: "Herausfinden, wo oben ist",
		offer: (e) => `Studio sendet eine Karte mit einer Zahl in jeder Ecke an ${e}.`,
		replaces: "Sie ersetzt das Bild auf dem Display und bleibt dort, bis du ein Dashboard sendest.",
		send: "Karte senden",
		sendAgain: "Erneut senden",
		sending: "Wird gesendet…",
		question: "Sieh auf dein Display. Welche Zahl steht oben links?",
		asleep: "Schläft das Display, kann es einige Minuten dauern, bis es die Karte zeigt.",
		answered: "Die Drehung ist eingestellt. Die Karte bleibt auf dem Display, bis du ein Dashboard sendest.",
		notAvailable: "Das Display ist nicht verfügbar. Studio kann daher keine Karte senden, um herauszufinden, wo oben ist.",
		failed: "Die Karte konnte nicht an das Display gesendet werden"
	},
	yamlFile: {
		invalid: (e) => `Das ist kein gültiges YAML. Sieh dir Zeile ${e} an.`,
		otherVersion: "Die Datei ist nicht für YAML 1.2 gemacht, die Version, die Studio liest",
		severalDocuments: "Die Datei enthält mehr als ein YAML-Dokument. Eine Datei darf nur ein Dashboard enthalten.",
		tooManyValues: "Die Datei hat zu viele Werte für ein Dashboard",
		templateWithoutQuotes: (e) => `Zeile ${e} hat eine Vorlage ohne Anführungszeichen. Setze Text mit {{ }} oder {% %} in Anführungszeichen.`,
		repeatedKey: (e) => `Zeile ${e} wiederholt einen Namen, den es an derselben Stelle schon gibt`,
		keyIsNotText: (e) => `Zeile ${e} hat einen Namen, der kein Text ist. Setze ihn in Anführungszeichen.`,
		tag: (e) => `Zeile ${e} hat ein YAML-Tag (!), das in einer Dashboard-Datei nicht erlaubt ist`,
		reference: (e) => `Zeile ${e} hat einen YAML-Verweis (*). Schreibe aus, wofür er steht.`
	},
	header: {
		settings: (e) => `Dashboard-Einstellungen: ${e}`,
		help: "Tastenkürzel",
		exportDashboard: "Exportieren",
		exportTitle: "Dieses Dashboard als Datei herunterladen",
		exportAs: "Exportieren als",
		formats: {
			json: "JSON-Datei",
			yaml: "YAML-Datei"
		},
		importDashboard: "Importieren",
		importTitle: "Die Elemente durch die einer Dashboard-Datei ersetzen",
		dashboards: "Dashboards",
		name: "Dashboard-Name",
		view: "Dashboard-Ansicht",
		design: "Entwurf",
		yaml: "YAML",
		code: "ODL",
		setDraft: "Als Entwurf markieren",
		setReady: "Als fertig markieren",
		sendToDevice: "An Gerät senden",
		sendingToDevice: "Wird gesendet…",
		save: "Speichern",
		saving: "Wird gespeichert…"
	},
	library: {
		containers: "Container",
		container: "Container",
		containerHint: "Enthält andere Elemente und bewegt sie gemeinsam.",
		sections: {
			text: "Text",
			shapes: "Formen",
			media: "Symbole & Medien",
			data: "Daten",
			debug: "Werkzeuge"
		},
		collapseSection: (e) => `Einklappen ${e}`,
		expandSection: (e) => `Ausklappen ${e}`,
		title: "Bibliothek",
		heading: "Elemente",
		expand: "Elementkatalog ausklappen",
		collapse: "Elementkatalog einklappen",
		search: "Widgets und Primitive durchsuchen",
		searchPlaceholder: "Elemente durchsuchen…",
		widgets: "Widgets",
		primitives: "Primitive",
		noWidgets: "Keine passenden Widgets",
		reloadWidgets: "Widgets neu laden",
		userWidget: "eigenes",
		widgetErrors: (e) => `${e} ${e === 1 ? "Widget-Paket konnte" : "Widget-Pakete konnten"} nicht geladen werden`,
		widgetsReloaded: (e, t) => t === 0 ? `Widgets neu geladen — ${e} geladen` : `Widgets neu geladen — ${e} geladen, ${t} fehlgeschlagen`,
		reloadFailed: "Die Widgets konnten nicht neu geladen werden",
		conversionFailed: "Die Widgets konnten nicht auf ihre neue Version gebracht werden. Nichts ist verloren: Lade die Widgets neu, um es noch einmal zu versuchen.",
		noMatches: "Keine passenden Elemente",
		entryHint: (e) => `${e} Zum Hinzufügen klicken oder ziehen.`
	},
	structure: {
		position: (e, t, n) => `${e}: ${t} von ${n}`,
		moveTitle: (e) => `${e} verschieben?`,
		moveBody: "Diese Einstellungen stammen aus YAML und haben am neuen Platz keine Bedeutung. Sie werden entfernt.",
		move: "Verschieben",
		pasteTitle: "Ohne diese Einstellungen einfügen?",
		pasteBody: "Sie stammen aus YAML und haben am neuen Platz keine Bedeutung. Die eingefügten Elemente haben sie nicht.",
		moveFailed: "Das Element konnte nicht verschoben werden",
		pictureLate: "Das Bild wird noch gezeichnet. Versuche es gleich noch einmal.",
		pictureMissing: "Wo die Elemente liegen, ist erst wieder bekannt, wenn das Bild gezeichnet werden kann.",
		pasteFailed: "Die Elemente konnten nicht eingefügt werden",
		root: (e) => `Stammebene (${e} ${e === 1 ? "Widget" : "Widgets"})`,
		rootName: "Stammebene",
		breadcrumb: "Gruppe in Bearbeitung",
		exit: "Verlassen",
		container: "Container",
		group: "Gruppe",
		groupBadge: "Gruppe",
		search: "Ebenen suchen",
		searchPlaceholder: "Ebenen suchen …",
		rename: "Elementname",
		collapseRow: (e) => `${e} einklappen`,
		expandRow: (e) => `${e} ausklappen`,
		title: "Struktur",
		heading: "Elemente",
		collapse: "Inspektor einklappen",
		empty: "Ziehe Widgets oder Primitive auf die Fläche.",
		widget: "Widget",
		reorderTitle: "Ebene neu anordnen",
		reorder: (e) => `${e} neu anordnen`
	},
	inspector: {
		background: "Hintergrund",
		backgroundEnabled: "Hintergrund",
		backgroundFill: "Füllung",
		backgroundOutline: "Umriss",
		backgroundWidth: "Umrissbreite",
		backgroundRadius: "Eckenradius",
		kindContainer: "Container",
		kindGroup: "Gruppe",
		groupedChip: "Gruppiert",
		selectedElements: (e) => `${e} Elemente`,
		selectionHint: "Gemeinsam verschieben, ausblenden, sperren oder löschen. Gruppieren Sie sie, damit sie ein Element bleiben.",
		boundingBox: "Begrenzungsrahmen",
		advanced: "Erweitert",
		reset: "zurücksetzen",
		resetTitle: (e) => `${e} auf Standard zurücksetzen`,
		changed: "Vom Standard abweichend",
		alignInParent: "Im Elternelement ausrichten",
		expand: "Inspektor ausklappen",
		rail: "Ebenen",
		resize: "Breite des Inspektors ändern",
		dashboard: "Dashboard",
		dashboardHint: "Einstellungen des Arbeitsbereichs",
		workingAreaHelp: "Der Rand legt den sicheren Bearbeitungsbereich fest. Das Einrasten richtet Bewegen und Skalieren an ganzen Pixeln aus.",
		automaticLayout: "Dieses Element ist in einer automatischen Anordnung. Zieh es auf der Arbeitsfläche, um es zu verschieben. Die Größe änderst du im Tab YAML.",
		automaticSelection: "Eine automatische Anordnung ist ausgewählt. Wähle ein einzelnes Element, um seine Anordnung zu ändern, oder nutze den Tab YAML.",
		automaticInGroup: "Die Größe dieser Gruppe lässt sich nicht ändern, weil eine automatische Anordnung in ihr ist.",
		unplaced: "Dieses Element ist ausgeblendet oder hat keinen Rahmen. Es lässt sich auf der Arbeitsfläche weder verschieben noch skalieren.",
		layout: "Layout",
		widgetSettings: "Widget-Einstellungen",
		exampleData: "Beispieldaten",
		exampleHint: "Beispieldaten. Wähle eigene Quellen aus. Bis dahin zeigt das Display einen Hinweis.",
		dataSources: "Datenquellen",
		widgetNotConverted: (e) => `Das Widget ${e} hat eine neue Version. Du kannst seine Einstellungen ändern, sobald es umgestellt ist.`,
		widgetMissing: (e) => `Das Widget ${e} ist nicht installiert. Es behält seine Einstellungen und wird wieder gezeichnet, sobald das Paket zurückkehrt.`,
		appearance: "Darstellung",
		diagnostics: "Render-Diagnose",
		locked: "Position ist gesperrt",
		unlock: "Entsperren",
		unlockElement: "Elementposition entsperren",
		kindWidget: "Widget",
		kindPrimitive: "ODL-Primitiv",
		subtitle: (e, t) => `${e} · ${t ? "Position gesperrt" : "bearbeitbar"}`,
		metrics: {
			queue: "Warteschlange",
			data: "Daten",
			compile: "Kompilieren",
			render: "Rendern",
			encode: "Kodieren",
			total: "Gesamt"
		}
	},
	layoutRules: {
		layout: "Anordnung",
		choices: {
			absolute: "Absolut",
			row: "Zeile",
			column: "Spalte",
			grid: "Raster",
			masonry: "Masonry"
		},
		help: {
			absolute: "Jedes Element bleibt, wo du es hinlegst.",
			row: "Elemente nebeneinander, von links nach rechts.",
			column: "Elemente untereinander, von oben nach unten.",
			grid: "Elemente in Spalten, Zeile für Zeile.",
			masonry: "Elemente in Spalten, jedes dort, wo zuerst Platz ist."
		},
		refused: (e, t) => `${e} kann nicht in ${{
			absolute: "einem Container",
			row: "einer Zeile",
			column: "einer Spalte",
			grid: "einem Raster",
			masonry: "einem Masonry-Layout"
		}[t] ?? t} sein.`,
		refusedBecause: (e, t) => e === "type" ? "Dieser Typ braucht einen festen Platz." : e === "rotation" ? "Das Element ist gedreht." : e === "visible" ? "Seine Sichtbarkeit ist kein einzelner Ausdruck." : `Ein Ausdruck bestimmt den Wert von ${t}.`,
		notSingle: (e) => `Der Wert von ${e} ist kein einzelner Ausdruck.`,
		groupFirst: "Gruppiere es zuerst.",
		groupOutside: "Füge es außerhalb des Containers hinzu und gruppiere es dort zuerst.",
		lockedContainer: (e) => `${e} ist gesperrt. Entsperre den Container, um etwas hineinzulegen.`,
		tooDeep: (e, t) => `${e} passt dort nicht hin. Container gehen höchstens ${t} Ebenen tief.`,
		changeFailed: "Die Anordnung konnte nicht geändert werden",
		looksDifferent: (e) => `Diese Elemente können jetzt anders aussehen: ${e}`,
		gap: "Abstand",
		padding: "Innenabstand",
		gaps: "Abstände einzeln",
		rowGap: "Zeilenabstand",
		columnGap: "Spaltenabstand",
		gapUnused: "Der Abstand hat keine Wirkung, weil beide Abstände einen eigenen Wert haben.",
		horizontal: "Horizontal",
		vertical: "Vertikal",
		left: "Links",
		center: "Mitte",
		right: "Rechts",
		top: "Oben",
		bottom: "Unten",
		spread: "Verteilen",
		stretch: "Strecken",
		wrap: "Umbrechen",
		columns: "Spalten",
		fill: "Rest füllen",
		span: "Spalten breit",
		rowSpan: "Zeilen hoch",
		placedByContainer: "Der Container bestimmt den Platz. Um die Reihenfolge zu ändern, zieh das Element auf der Arbeitsfläche oder in der Struktur, oder wähle es auf der Arbeitsfläche aus und drücke eine Pfeiltaste.",
		limits: "Kleinste und größte Größe",
		minWidth: "Kleinste Breite",
		maxWidth: "Größte Breite",
		minHeight: "Kleinste Höhe",
		maxHeight: "Größte Höhe",
		auto: "Auto",
		noLimit: "Keine Grenze",
		unitOf: (e) => `Einheit: ${e}`,
		resetSize: (e) => `${e} auf Auto zurücksetzen`,
		removeLimit: (e) => `${e} entfernen`,
		custom: (e) => `Eigene: ${e}`,
		replaceColumns: (e) => e === 1 ? "1 Spalte verwenden" : `${e} gleiche Spalten verwenden`,
		replacePadding: (e) => `Auf allen Seiten ${e} px verwenden`,
		fromYaml: "In YAML eingestellt",
		remove: "Entfernen",
		removeRule: (e) => `${e} entfernen`,
		changeTitle: (e) => `Anordnung von ${e} ändern?`,
		changeBody: "Diese Einstellungen stammen aus YAML und haben in der neuen Anordnung keine Bedeutung. Sie werden entfernt.",
		change: "Anordnung ändern",
		discarded: (e, t, n) => `${e}: ${t} ${n}`,
		rules: {
			columns: "Spalten",
			rows: "Zeilen",
			padding: "Innenabstand",
			aspect_ratio: "Seitenverhältnis",
			grow: "Wachsen",
			shrink: "Schrumpfen",
			align_self: "Eigene Ausrichtung"
		}
	},
	expression: {
		scalingLocked: (e) => `Die Gruppe kann nicht skaliert werden: Position oder Größe von ${e} wird von einem Ausdruck bestimmt`,
		toggleLabel: (e) => `Ausdruck für ${e}`,
		toggleTooltip: "Ausdruck (oder { eingeben)",
		visibleLabel: "Sichtbarkeit",
		alwaysVisible: "Immer sichtbar",
		positionLocked: (e) => `Die Position wird von einem Ausdruck bestimmt (${e})`,
		cornerFields: "Ecken bearbeiten",
		derivedFields: "Position und Größe bearbeiten"
	},
	canvas: {
		menuLabel: "Canvas-Aktionen",
		enterGroupHint: "Enter / Doppelklick zum Bearbeiten",
		rendering: "Wird gerendert…",
		previewAlt: "Vom Backend gerenderte Display-Vorschau",
		hidden: "Ausgeblendet",
		layers: (e) => `${e} ${e === 1 ? "Ebene" : "Ebenen"}`,
		padding: (e) => `Rand ${e}px`,
		snap: (e) => `Einrasten ${e}px`,
		arrangeLabel: "Auswahl anordnen",
		alignToSelection: "An der Auswahl ausrichten",
		alignToParent: "Am Container oder Arbeitsbereich ausrichten",
		grid: "Raster",
		gridTitle: "Punkte des Einrastrasters zeigen",
		pan: "Verschieben",
		panTitle: "Verschieben: Mausrad bewegt die Ansicht, Strg + Mausrad zoomt. Aus: Mausrad zoomt.",
		addPoint: (e, t) => `Punkt zu ${e} nach Punkt ${t} hinzufügen`,
		pointHandle: (e, t) => `Punkt ${t} von ${e} verschieben`,
		rotateHandle: (e) => `${e} drehen`,
		resizeHandle: (e, t) => `${e} von ${t} skalieren`,
		sides: {
			nw: "Nordwesten",
			n: "Norden",
			ne: "Nordosten",
			e: "Osten",
			se: "Südosten",
			s: "Süden",
			sw: "Südwesten",
			w: "Westen"
		}
	},
	zoom: {
		out: "Verkleinern",
		in: "Vergrößern",
		reset: "Zurücksetzen",
		fit: "Einpassen"
	},
	warnings: {
		contentOverflow: {
			width: (e, t) => `${e}: Der Inhalt braucht ${t} px mehr Breite`,
			height: (e, t) => `${e}: Der Inhalt braucht ${t} px mehr Höhe`
		},
		belowMinimumSize: {
			width: (e, t, n) => `${e}: Das Widget braucht ${t} px Breite und hat ${n} px`,
			height: (e, t, n) => `${e}: Das Widget braucht ${t} px Höhe und hat ${n} px`
		},
		textOverflow: {
			width: (e, t) => `${e}: Der Text braucht ${t} px mehr Breite`,
			height: (e, t) => `${e}: Der Text braucht ${t} px mehr Höhe`
		},
		withDroppedParts: (e) => `${e}. Einige Teile werden nicht gezeichnet.`,
		elementsDropped: (e) => `${e}: Teile außerhalb des Rahmens werden nicht gezeichnet`,
		frameEmpty: {
			width: (e) => `${e}: Die Breite ist 0 px, deshalb wird nichts gezeichnet`,
			height: (e) => `${e}: Die Höhe ist 0 px, deshalb wird nichts gezeichnet`
		},
		widgetNotInstalled: (e, t) => `${e}: Das Widget ${t} ist nicht installiert`,
		widgetSlow: (e, t) => `${e}: Das Zeichnen des Widgets hat länger als ${t} ms gedauert`,
		widgetFailed: (e, t) => `${e}: Das Widget konnte nicht gezeichnet werden. ${t}`,
		elementFailed: (e, t) => `${e}: weggelassen, weil es nicht gezeichnet werden kann. ${t}`,
		fontNotInstalled: (e, t, n) => `${e}: Die Schrift ${t} ist nicht installiert, daher wird ${n} verwendet`,
		sourceFailedWithOldData: (e, t, n) => `${e}: ${t}, es werden Daten von ${fo(n, "de")} gezeigt`,
		imageFailed: (e, t) => `Bild ${e}: ${t}`,
		recorderNotRunning: "Verlaufsdiagramm: Der Recorder läuft nicht",
		historyEmpty: (e) => `Verlaufsdiagramm: Kein Verlauf mit Zahlen für ${e}`,
		historyFailed: (e) => `Verlaufsdiagramme fehlen: ${e}`,
		unknown: (e, t) => e ? `${e}: Unbekannter Hinweis ${t}` : `Unbekannter Hinweis ${t}`,
		several: (e) => `${e} Hinweise zu diesem Dashboard. Die Code-Ansicht listet sie auf.`,
		count: (e) => e === 1 ? "1 Hinweis" : `${e} Hinweise`
	},
	code: {
		eyebrow: "Erzeugte Ausgabe",
		title: "Erzeugtes ODL-YAML",
		description: "Schreibgeschützte Ausgabe, erzeugt aus dem aktuellen Dashboard.",
		copyLabel: "Erzeugtes ODL-YAML kopieren",
		yaml: "Erzeugtes ODL-YAML",
		copy: {
			idle: "YAML kopieren",
			copied: "Kopiert",
			failed: "Kopieren fehlgeschlagen"
		},
		status: {
			copied: "YAML in die Zwischenablage kopiert",
			failed: "Kein Zugriff auf die Zwischenablage"
		},
		automaticLayout: "Die Positionen entsprechen dem aktuellen Layout. Verwende das Dashboard-YAML oder die Medienquelle, damit sich das Layout weiter automatisch anpasst."
	},
	yaml: {
		eyebrow: "Alle Einstellungen",
		title: "Dashboard-YAML",
		description: "Ändere alles an diesem Dashboard. „Übernehmen“ aktualisiert den Entwurf in einem Schritt, den du rückgängig machen kannst. Gespeichert wird getrennt davon. Kommentare bleiben nicht erhalten.",
		text: "Dashboard-YAML",
		pending: "Deine Änderungen sind noch nicht übernommen.",
		leaveTitle: "YAML-Änderungen übernehmen?",
		leaveBody: "Deine Änderungen am YAML sind noch nicht im Dashboard.",
		discard: "Änderungen verwerfen",
		reviewTitle: "Neue Webadressen prüfen",
		displayUnlinked: "Dieses Dashboard ist nicht mehr mit seinem Display verbunden, weil sich die Größe geändert hat.",
		addressStays: "Ein Widget verwendet von sich aus eine Webadresse, daher lässt sie sich nicht weglassen. Übernimm die Änderungen noch einmal und behalte die Adresse, oder ändere das Widget."
	},
	fields: {
		anchor: "Anker",
		name: "Dashboard-Name",
		language: "Sprache",
		timeFormat: "Zeitformat",
		hours24: "24 Stunden",
		hours12: "12 Stunden",
		timeFormatHelp: "Bis du dich entscheidest, verwendet jedes Widget seine eigene Einstellung.",
		resolution: "Auflösung",
		width: "Breite",
		height: "Höhe",
		palette: "Palette",
		background: "Hintergrund",
		advanced: "Erweiterte Display-Optionen",
		padding: "Äußerer Rand",
		mediaAsDesigned: "Bild der Media Source wie im Editor",
		mediaAsDesignedHelp: (e) => e === 0 ? "Das Bild der Media Source ist in beiden Fällen gleich: Dieses Dashboard ist nicht gedreht." : [
			"Das Bild der Media Source behält die Ausrichtung aus dem Editor,",
			"passend für eine Vorschau oder eine Karte. Es ist nicht für das Display gedreht;",
			`um es mit opendisplay.upload_image zu zeigen, setze rotation auf ${e}.`,
			"Ausgeschaltet wird das Bild für das Display gedreht.",
			"Was der Editor an ein Gerät sendet, ist immer für dieses gedreht."
		].join(" "),
		snapSize: "Rasterschritt",
		pictureWidth: "Bildbreite",
		pictureHeight: "Bildhöhe",
		innerPadding: "Innerer Rand"
	},
	customDisplay: {
		manufacturer: "Eigenes",
		name: "Eigenes Display"
	},
	anchors: {
		lt: "Oben links",
		mt: "Oben Mitte",
		rt: "Oben rechts",
		lm: "Mitte links",
		mm: "Mitte",
		rm: "Mitte rechts",
		lb: "Unten links",
		mb: "Unten Mitte",
		rb: "Unten rechts"
	},
	iconPicker: {
		noMatch: "Keine Symbole gefunden",
		search: "Symbole suchen…",
		none: "Keine Symbole gefunden",
		add: "Symbol hinzufügen",
		remove: "Symbol entfernen",
		left: "Nach links",
		right: "Nach rechts",
		empty: "Kein Symbol"
	},
	pointsField: {
		x: "X",
		y: "Y",
		add: "Punkt hinzufügen",
		remove: (e) => `Punkt ${e} entfernen`
	},
	fontField: {
		choose: "Schriftart wählen",
		loading: "Schriftarten werden geladen …",
		missing: (e) => `${e} (nicht installiert)`
	},
	settings: {
		title: "Einstellungen",
		subtitle: "Schriftarten, Widgets und ein Blick auf Ihre Dashboards",
		open: "Einstellungen öffnen",
		back: "Zurück zu den Dashboards",
		sections: "Bereiche der Einstellungen",
		tabs: {
			overview: "Übersicht",
			fonts: "Schriftarten",
			widgets: "Widgets"
		},
		soon: "Demnächst",
		about: {
			overview: "Ein Blick auf das, was Sie bisher gebaut haben.",
			fonts: "Schriftarten bestimmen, wie jeder Text gezeichnet wird. Installieren Sie eine Schriftart einmal und wählen Sie sie dann im Feld Schriftart eines Elements oder Widgets.",
			widgets: "Widgets lesen Ihre Entitäten, Kalender und Vorhersagen und zeichnen sie für Sie. Pakete im Widget-Ordner erscheinen hier."
		},
		abilities: {
			install: "Installieren",
			preview: "Vorschau",
			remove: "Entfernen",
			reload: "Neu laden",
			add: "Pakete hinzufügen",
			switch: "Ein- und ausschalten"
		},
		overview: {
			dashboards: "Dashboards",
			elements: "Platzierte Elemente",
			widgetsInstalled: "Installierte Widgets",
			fontsInstalled: "Installierte Schriftarten",
			mostUsed: "Widgets in Ihren Dashboards",
			noneUsed: "Noch kein Widget liegt auf einem Dashboard."
		},
		fonts: {
			install: "Schriftart installieren",
			installing: "Wird installiert …",
			dropHint: "Dateien .ttf oder .otf hier ablegen",
			limit: (e) => `Bis zu ${e} je Datei`,
			bundled: "Gehört zu OpenDisplay",
			unused: "Nicht verwendet",
			usedIn: (e) => `In ${e} ${e === 1 ? "Dashboard" : "Dashboards"} verwendet`,
			noPreview: "Keine Vorschau",
			list: "Installierte Schriftarten",
			remove: (e) => `${e} entfernen`,
			removeTitle: (e) => `${e} entfernen?`,
			removeUnusedBody: "Die Schriftdatei wird gelöscht. Sie können sie jederzeit erneut installieren.",
			removeUsedBody: (e, t) => `Sie wird in ${e} ${e === 1 ? "Dashboard" : "Dashboards"} verwendet: ${t}. Deren Text wird mit der Standardschrift gezeichnet, bis Sie sie erneut installieren.`,
			removeAction: "Schriftart entfernen",
			eyebrow: "Schriftarten",
			installFailed: "Die Schriftart konnte nicht installiert werden",
			removeFailed: "Die Schriftart konnte nicht entfernt werden",
			loadFailed: "Die Schriftarten konnten nicht geladen werden",
			notFontFile: (e) => `${e} ist keine .ttf- oder .otf-Datei`,
			errors: {
				invalid_font: "Diese Datei ist keine Schriftart, die der Renderer lesen kann",
				unsupported_type: "Nur .ttf- und .otf-Dateien können installiert werden",
				invalid_size: "Eine Schriftdatei darf nicht leer und nicht größer als 2 MB sein",
				invalid_name: "Dieser Dateiname kann für eine Schriftart nicht verwendet werden",
				font_exists: "Eine Schriftart mit diesem Namen ist bereits installiert",
				reserved_name: "Dieser Name gehört zu einer Schriftart von OpenDisplay",
				font_in_use: "Dashboards verwenden diese Schriftart noch",
				bundled_font: "Eine Schriftart von OpenDisplay kann nicht entfernt werden",
				not_found: "Diese Schriftart ist nicht installiert"
			}
		},
		widgets: {
			upload: "Paket hinzufügen",
			noPreview: "Noch kein Bild",
			reload: "Widgets neu laden",
			builtin: "Eingebaut",
			custom: "Eigenes",
			version: (e) => `Version ${e}`,
			defaultSize: "Standardgröße",
			errors: "Pakete, die nicht geladen wurden",
			list: "Installierte Widgets"
		}
	},
	shortcuts: {
		eyebrow: "Hilfe",
		title: "Tastenkürzel",
		open: "Tastenkürzel",
		groups: {
			edit: "Bearbeiten",
			arrange: "Anordnen",
			group: "Gruppen",
			view: "Ansicht",
			history: "Verlauf"
		}
	},
	dashboardStatus: {
		draft: "Entwurf",
		ready: "Bereit"
	},
	rangesField: {
		from: "Ab",
		color: "Farbe",
		add: "Bereich hinzufügen",
		remove: (e) => `Bereich ${e} entfernen`,
		hint: "Jeder Bereich dauert bis zum Beginn des nächsten. Der erste beginnt beim niedrigsten Wert."
	},
	seriesField: {
		entity: "Entität",
		settings: "Linieneinstellungen",
		add: "Reihe hinzufügen",
		remove: (e) => `Reihe ${e} entfernen`
	},
	importDialog: {
		eyebrow: "Import",
		heading: "Dashboard importieren",
		replaces: "Der Import ersetzt die Elemente dieses Dashboards. Er übernimmt auch Sprache und Zeitformat aus der Datei. Fehlende Einstellungen bleiben unverändert. Name, Status und Anzeigeeinstellungen bleiben.",
		replacesBasic: "Der Import ersetzt das Raster und alle Widgets dieses Dashboards. Er übernimmt auch Sprache und Zeitformat aus der Datei. Fehlende Einstellungen bleiben unverändert. Name, Status und Anzeigeeinstellungen bleiben.",
		gridLost: {
			title: "Das Raster lässt sich nicht wiederherstellen",
			help: "Die Datei stammt aus einer älteren Version von Studio, die das Raster eines einfachen Dashboards nicht gespeichert hat. Der Import erstellt ein erweitertes Dashboard, in dem jedes Widget an seinem Platz ist."
		},
		missingWidgets: {
			title: "Nicht installierte Widgets",
			help: "Sie bleiben im Dashboard und zeigen einen Platzhalter, bis du sie installierst."
		},
		missingFonts: {
			title: "Nicht installierte Schriften",
			help: "Text in diesen Schriften wird in einer anderen Schrift gezeichnet, bis du sie in den Einstellungen hinzufügst."
		},
		entities: {
			heading: "Wähle deine Entitäten",
			nothingToChoose: "Prüfe die Entitäten",
			help: "Die Datei enthält die Entitäten der Person, die sie erstellt hat. Wähle stattdessen deine. Ein leeres Feld behält die Entität der Datei, und du kannst sie später ändern.",
			slotsHelp: "Das braucht das Dashboard aus deinem Zuhause. Was du leer lässt, bleibt leer, und du kannst es später ausfüllen.",
			yours: "Deine Entität",
			missing: "Diese Entität gibt es in deinem Home Assistant nicht.",
			exists: (e) => `Diese hast du auch: ${e}`,
			usedBy: (e) => `Verwendet von: ${e}`,
			upTo: (e) => `Du kannst bis zu ${e} auswählen.`,
			nothingFits: "Du hast keine Entität, die zu allem passt, was diese verwendet. Es bleibt, wie es ist.",
			templatesTitle: "Vorlagen",
			templatesHelp: "Auch diese Vorlagen verwenden Entitäten. Wählst du oben eine andere, wird sie auch hier ersetzt.",
			inTemplate: (e) => `Entitäten darin: ${e}`,
			unclear: "Prüfe diese Vorlage nach dem Import selbst. Sie verwendet vielleicht Entitäten, Geräte oder Bereiche so, dass Studio sie nicht ändern kann. Dieser Teil bleibt unverändert.",
			unknownFilter: "Studio kennt einen der Filter nicht, die sagen, was hier passt, und kann dir daher nichts anbieten. Es bleibt, wie es ist. Prüfe es nach dem Import selbst.",
			unclearWidgets: (e) => `Prüfe diese Widgets nach dem Import selbst. Sie verwenden etwas anderes aus einem Zuhause, etwa ein Gerät oder einen Bereich, und behalten, was in der Datei steht: ${e}`,
			tooMany: "Es sind zu viele Entitäten oder Vorlagen, um dich nach jeder zu fragen. Das Dashboard wird mit den Entitäten der Datei importiert. Prüfe es nach dem Import selbst.",
			notInstalled: (e) => `Diese Widgets sind nicht installiert, daher weiß Studio nicht, welche Entitäten sie verwenden. Sie behalten, was in der Datei steht: ${e}`,
			next: "Weiter",
			back: "Zurück",
			skip: "Überspringen"
		},
		webAddresses: {
			title: "Bilder aus dem Internet",
			help: "Das Dashboard kann diese Adressen jedes Mal laden, wenn es gezeichnet wird. Ihre Server sehen das und auch die Internetadresse deines Zuhauses. Zu jeder steht der Server, der Studio an einen anderen weiterleiten kann. Lass jede Adresse weg, der du nicht vertraust. Bevor du bestätigst, wird nichts geladen.",
			usedBy: (e) => `Verwendet von: ${e}`,
			template: "Das ist eine Vorlage. Sie kann Werte aus deinem Home Assistant an den Server senden.",
			shortened: (e) => `Der Text ist noch ${e} Zeichen länger.`,
			leaveOut: "Weglassen:",
			serverUnknown: "Server nicht bekannt",
			otherServerUnknown: "Vielleicht ein weiterer Server, nicht bekannt",
			leaveAllOut: "Alle weglassen",
			keepAll: "Alle behalten",
			imagesLeftOut: (e) => `Diese Bilder fehlen dann im Dashboard: ${e}`,
			optionsLeftOut: (e) => `Diese Widgets bleiben, ohne die Einstellung mit der Adresse: ${e}`
		},
		adjusted: "Die Datei wurde für eine größere Anzeige erstellt, daher wurden einige Elemente verkleinert oder näher gerückt. Verschiebe sie nach dem Import, wohin du möchtest.",
		colorsTitle: "Die Datei wurde für andere Farben erstellt",
		colorsHelp: "Wähle für jede Farbe der Datei eine Farbe dieses Dashboards. Gemeinsame Farben bleiben.",
		confirm: "Importieren"
	},
	imagePicker: {
		address: "Adresse oder Pfad",
		media: "Aus Medien wählen",
		entity: "Kamera- oder Bild-Entität",
		hint: "Eine Datei des Medienbrowsers (lokale Medien, Image upload und andere Quellen, die eine Datei auf diesem Server sind), eine Kamera- oder Bild-Entität oder eine Webadresse. Streams und Online-Dienste lassen sich nicht zeichnen.",
		unsupported: "Keine Webadresse, Kamera- oder Bild-Entität, keine Medienquelle und keine Datei aus /local oder /media.",
		empty: "Kein Bild"
	},
	colors: {
		clear: "Farbe entfernen",
		none: "Keine",
		accent: "Akzent",
		gray: (e) => `Grau ${e}`,
		replacementFor: (e) => `Ersatz für ${e}`,
		names: {
			black: "Schwarz",
			white: "Weiß",
			red: "Rot",
			yellow: "Gelb",
			blue: "Blau",
			green: "Grün",
			orange: "Orange"
		}
	},
	palettes: {
		bw: "Schwarz / Weiß",
		bwr: "Schwarz / Weiß / Rot",
		bwy: "Schwarz / Weiß / Gelb",
		bwry: "Schwarz / Weiß / Rot / Gelb",
		spectra6: "Spectra 6 · Schwarz / Weiß / Rot / Gelb / Blau / Grün",
		seven_color: "Sieben Farben · Spectra 6 und Orange",
		grayscale4: "Graustufen · 4 Stufen",
		grayscale16: "Graustufen · 16 Stufen"
	},
	basic: {
		modeTitle: "Editor",
		basic: "Einfach",
		basicHint: "Ein Raster aus Bereichen, in jedem ein Widget.",
		advanced: "Erweitert",
		advancedHint: "Jedes Element frei platzieren.",
		badgeBasic: "Einfach",
		badgeAdvanced: "Erweitert",
		stepsLabel: "Schritte des Editors",
		stepLayout: "Layout",
		stepWidgets: "Widgets",
		widgetsHeading: "Widgets",
		layoutTitle: "Layout",
		layoutHeading: "Bereiche",
		readyMadeHeading: "Fertige Layouts",
		readyMade: {
			"one-region": "Ein Bereich",
			"two-columns": "Zwei Spalten",
			"two-rows": "Zwei Zeilen",
			"three-columns": "Drei Spalten",
			"three-rows": "Drei Zeilen",
			"two-by-two": "Zwei mal zwei",
			"large-top": "Groß oben",
			"large-bottom": "Groß unten",
			"large-left": "Groß links",
			"large-right": "Groß rechts"
		},
		leftOutTitle: (e) => e === 1 ? "Ein Widget passt nicht" : `${e} Widgets passen nicht`,
		leftOutBody: (e) => e === 1 ? "Das neue Layout hat zu wenige Bereiche. Dieses Widget wird entfernt. Mit „Rückgängig“ kannst du es wiederherstellen." : "Das neue Layout hat zu wenige Bereiche. Diese Widgets werden entfernt. Mit „Rückgängig“ kannst du sie wiederherstellen.",
		changeLayout: "Layout ändern",
		gridHeading: "Raster",
		columns: "Spalten",
		rows: "Zeilen",
		gap: "Abstand",
		regionsHeading: "Bereiche",
		regionsHint: "Klicke eine Zelle und dann eine zweite, um die Zellen dazwischen zu einem Bereich zu verbinden. Klicke einen Bereich doppelt an, um ihn zu entfernen.",
		joinStarted: "Klicke eine zweite Zelle, um den Bereich abzuschließen.",
		joinInvalid: "Das würde einen Bereich zerschneiden.",
		cancelJoin: "Abbrechen",
		regionCount: (e) => `${e} ${e === 1 ? "Bereich" : "Bereiche"}`,
		cell: (e, t) => `Zelle in Zeile ${e} und Spalte ${t}`,
		regionSize: (e, t) => `Bereich ${e}×${t}`,
		region: (e) => `Bereich ${e}`,
		emptyRegion: "Leerer Bereich",
		emptyRegionHint: "Wähle ein Widget aus der Liste.",
		moveHere: "Hierher verschieben",
		swapWith: (e) => `Mit ${e} tauschen`,
		movedTo: (e, t) => `${e} ist jetzt in Bereich ${t}`,
		swapped: (e, t, n, r) => `${e} ist jetzt in Bereich ${t}, ${n} in Bereich ${r}`,
		noEmptyRegion: "Jeder Bereich enthält schon ein Widget.",
		layoutStepHint: "Zeichne zuerst die Bereiche und fülle sie dann im Tab Widgets.",
		widgetsStepHint: "Ziehe ein Widget in einen Bereich oder klicke es an, um den gewählten Bereich zu füllen."
	}
}, Cu = (e, t, n, r) => {
	if (e === 1) return t;
	let i = e % 10, a = e % 100;
	return i >= 2 && i <= 4 && (a < 12 || a > 14) ? n : r;
}, wu = {
	common: {
		increase: "Zwiększ",
		decrease: "Zmniejsz",
		cancel: "Anuluj",
		close: "Zamknij",
		apply: "Zastosuj",
		applying: "Stosowanie…",
		auto: "Auto"
	},
	commands: {
		group: "Zgrupuj",
		ungroup: "Rozgrupuj",
		enterGroup: "Wejdź do grupy",
		exitGroup: "Wyjdź z grupy",
		deselect: "Odznacz",
		copy: "Kopiuj",
		cut: "Wytnij",
		paste: "Wklej",
		pasteHere: "Wklej tutaj",
		duplicate: "Duplikuj",
		rename: "Zmień nazwę",
		save: "Zapisz dashboard",
		toggleCode: "Przełącz między projektem a ODL",
		zoomIn: "Powiększ",
		zoomOut: "Pomniejsz",
		zoomReset: "Resetuj powiększenie",
		showShortcuts: "Skróty klawiszowe",
		nudge: {
			left: "Przesuń w lewo",
			right: "Przesuń w prawo",
			up: "Przesuń w górę",
			down: "Przesuń w dół"
		},
		moveToRegion: {
			left: "Przenieś do regionu po lewej",
			right: "Przenieś do regionu po prawej",
			up: "Przenieś do regionu powyżej",
			down: "Przenieś do regionu poniżej"
		},
		undo: "Cofnij",
		redo: "Ponów",
		delete: "Usuń",
		hide: "Ukryj",
		show: "Pokaż",
		lock: "Zablokuj",
		unlock: "Odblokuj",
		bringToFront: "Przenieś na wierzch",
		sendToBack: "Przenieś pod spód",
		moveUp: "Przenieś wyżej",
		moveDown: "Przenieś niżej",
		moveUpInOrder: "Przenieś wyżej",
		moveDownInOrder: "Przenieś niżej",
		moveToStart: "Przenieś na początek",
		moveToEnd: "Przenieś na koniec",
		align: {
			left: "Wyrównaj do lewej",
			center: "Wyśrodkuj w poziomie",
			right: "Wyrównaj do prawej",
			top: "Wyrównaj do góry",
			middle: "Wyśrodkuj w pionie",
			bottom: "Wyrównaj do dołu"
		},
		distribute: {
			horizontal: "Rozmieść równo w poziomie",
			vertical: "Rozmieść równo w pionie"
		}
	},
	app: {
		deleteElementsTitle: (e) => `Usunąć ${e} ${Cu(e, "element", "elementy", "elementów")}?`,
		deleteContainerBody: "To usuwa kontener i wszystko, co w nim jest. Możesz to cofnąć przyciskiem Cofnij.",
		exportFailed: "Nie udało się wyeksportować dashboardu",
		importFailed: "Nie udało się odczytać pliku",
		fileTooLarge: (e) => `Plik jest za duży. Plik dashboardu może mieć najwyżej ${e}.`,
		contentTooLarge: (e) => `Plik zawiera za dużo danych. Dashboard w pliku może mieć najwyżej ${e}.`,
		invalidFallbackSize: (e) => `${e}.widget.fallbackSize: szerokość i wysokość to liczby całkowite od 1 do 4096`,
		fileTooDeep: "Plik jest zbyt głęboko zagnieżdżony, aby był dashboardem",
		notAJsonFile: "To nie jest plik JSON",
		notAYamlFile: "To nie jest plik YAML",
		numberNotFinite: "Plik zawiera liczbę, która jest za duża lub nie jest liczbą",
		fileIsBasic: "Plik zawiera dashboard podstawowy, a ten jest zaawansowany. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard.",
		fileIsAdvanced: "Plik zawiera dashboard zaawansowany, a ten jest podstawowy. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard.",
		fileHasNoMode: "Plik pochodzi ze starszej wersji Studio i nie podaje, dla którego edytora jest, więc nie może zastąpić dashboardu podstawowego. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard zaawansowany.",
		fileLostGrid: "Plik pochodzi ze starszej wersji Studio, która nie zapisywała siatki dashboardu podstawowego. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard zaawansowany.",
		addressStays: "Widżet sam z siebie używa adresu internetowego, więc nie można go pominąć. Zaimportuj plik jeszcze raz i zostaw ten adres albo anuluj.",
		entityDoesNotFit: "Wybrana encja nie pasuje do wszystkiego, co jej używa. Nic nie zaimportowano. Zaimportuj plik jeszcze raz i wybierz inną.",
		entityNotHere: "Wybranej encji nie ma już w Home Assistant. Nic nie zaimportowano. Zaimportuj plik jeszcze raz.",
		choiceNotInFile: "Wybór nie pasuje do pliku. Zaimportuj go jeszcze raz.",
		tooManyAddresses: (e) => `Plik ma więcej różnych adresów internetowych niż ${e}. Nikt nie sprawdzi aż tylu, więc nie można go zaimportować.`,
		imported: (e) => `Zaimportowano elementy: ${e}`,
		loading: "Ładowanie OpenDisplay Studio…",
		loadFailed: "Nie udało się załadować OpenDisplay Studio",
		createFailed: "Nie udało się utworzyć dashboardu",
		mayBeCreated: "Nie było odpowiedzi, więc dashboard może już być na liście. Zamknij to okno i sprawdź listę, zanim spróbujesz ponownie.",
		mayBeCreatedListOld: "Nie było odpowiedzi, więc dashboard może już być zapisany, a listy nie udało się wczytać. Odśwież stronę i sprawdź listę, zanim spróbujesz ponownie.",
		sendFailed: "Nie udało się wysłać dashboardu na urządzenie",
		saveUnconfirmed: "Nie udało się potwierdzić zapisu. Twoje zmiany nadal są tutaj. Spróbuj ponownie.",
		saveFailed: "Nie udało się zapisać dashboardu",
		layoutDoesNotFit: "Układ nie mieści się na wyświetlaczu. Przy tych odstępach i marginesie regiony z widżetami leżałyby zbyt daleko poza nim albo dla regionu zabrakłoby miejsca. Użyj mniejszej liczby kolumn, wierszy lub podzielonych regionów albo zmniejsz „Odstęp” lub „Margines zewnętrzny”.",
		modeIsFixed: "Dashboard na zawsze pozostaje podstawowy lub zaawansowany. Utwórz nowy dashboard dla drugiego edytora.",
		dashboardChanged: "Ten dashboard został zmieniony lub usunięty w innym miejscu. Odśwież stronę, aby zobaczyć aktualny stan.",
		newerLoaded: "Ten dashboard zapisano w międzyczasie w innym miejscu, więc Twojej zmiany nie zapisano. Widzisz teraz najnowszą wersję. Sprawdź ją i wprowadź zmianę jeszcze raz.",
		newerIsBroken: "Ten dashboard zapisano w międzyczasie w innym miejscu, więc Twojej zmiany nie zapisano. Najnowszej wersji nie można tu otworzyć. Wybierz ją, aby zobaczyć, co możesz zrobić.",
		deleteFailed: "Nie udało się usunąć dashboardu",
		renameFailed: "Nie udało się zmienić nazwy dashboardu",
		duplicateFailed: "Nie udało się zduplikować dashboardu",
		copyAsAdvancedFailed: "Nie udało się skopiować dashboardu jako zaawansowanego",
		settingsFailed: "Nie udało się zaktualizować ustawień dashboardu",
		previewFailed: "Nie udało się wyrenderować podglądu",
		renameEmpty: "Nazwa dashboardu nie może być pusta",
		discardChanges: "Odrzucić niezapisane zmiany w dashboardzie?",
		unsupportedPrimitive: (e) => `Nieobsługiwany typ prymitywu: ${e || "(pusty)"}`,
		confirmRemoval: "Potwierdź usunięcie",
		deleteElementTitle: (e) => `Usunąć ${e}?`,
		deleteElementBody: "Element zostanie usunięty z dashboardu. Możesz go przywrócić przyciskiem Cofnij.",
		deleteElement: "Usuń element"
	},
	conflict: {
		eyebrow: "Nie zapisano",
		newerTitle: "Istnieje nowsza wersja",
		newerBody: (e) => `Ten dashboard zapisano w innym miejscu po tym, jak go otwarto${e && ` (${e})`}. Co zrobić z Twoimi zmianami?`,
		brokenBody: (e, t) => `Ten dashboard zapisano w innym miejscu po tym, jak go otwarto${e && ` (${e})`}. Nowszej wersji nie można tu otworzyć: ${t}`,
		deletedTitle: "Ten dashboard został usunięty",
		deletedBody: "Usunięto go w innym miejscu po tym, jak go otwarto. Twoja wersja jest teraz tylko w tym oknie.",
		open: "Otwórz nowszą wersję",
		openHelp: "Twoje niezapisane zmiany zostaną utracone.",
		copy: "Zapisz moją wersję jako kopię",
		copyHelp: "Obie wersje zostaną zachowane. Dalej pracujesz w kopii.",
		copyDeletedHelp: "Z Twojej wersji powstanie nowy dashboard.",
		overwrite: "Zastąp nowszą wersję",
		overwriteHelp: "To, co zapisano w innym miejscu, pozostanie we wcześniejszych wersjach.",
		keepEditing: "Edytuj dalej",
		changedAgain: "Dashboard znów zapisano w innym miejscu, więc niczego nie zastąpiono.",
		savedAsCopy: (e) => `Zapisano jako „${e}”`
	},
	delivery: {
		delivered: "Obraz jest na wyświetlaczu",
		unconfirmed: "Wysłano. OpenDisplay nie zgłasza, czy obraz dotarł",
		asksForSources: (e) => `Wyświetlacz prosi o źródła dla: ${e}`,
		replacesNewer: "Zastąpi wtedy nowszy obraz na wyświetlaczu",
		reasons: {
			expired: "wyświetlacz nie obudził się na czas",
			not_delivered: "dostarczenie przez OpenDisplay nie powiodło się",
			replaced: "jego miejsce zajął nowszy obraz",
			lost: "nie ma go już w OpenDisplay, na przykład po ponownym załadowaniu"
		},
		own: {
			replaced: "Nie wysłano: nowsza wysyłka tego dashboardu zastąpiła tę",
			waiting: (e) => `Wyświetlacz śpi. Obraz czeka i zostanie przesłany, gdy wyświetlacz się obudzi, najpóźniej ${e}`,
			arrived: (e) => `Oczekujący obraz dotarł na wyświetlacz (${e})`,
			dropped: (e) => `Oczekujący obraz nie dotarł na wyświetlacz: ${e}`,
			unknown: "OpenDisplay nie zgłosił, czy oczekujący obraz dotarł"
		},
		other: (e) => ({
			replaced: `W międzyczasie wysłano na ten wyświetlacz nowszy obraz: dashboard „${e}”`,
			waiting: (t) => `Dashboard „${e}” czeka na ten wyświetlacz. Zostanie przesłany, gdy wyświetlacz się obudzi, najpóźniej ${t}`,
			arrived: (t) => `Dashboard „${e}” dotarł na ten wyświetlacz (${t})`,
			dropped: (t) => `Dashboard „${e}” nie dotarł na ten wyświetlacz: ${t}`,
			unknown: `OpenDisplay nie zgłosił, czy dashboard „${e}” dotarł na ten wyświetlacz`
		}),
		card: {
			replaced: "W międzyczasie wysłano na ten wyświetlacz nowszy obraz",
			waiting: (e) => `Karta z cyframi czeka na ten wyświetlacz. Zostanie przesłana, gdy wyświetlacz się obudzi, najpóźniej ${e}`,
			arrived: (e) => `Karta z cyframi dotarła na wyświetlacz (${e})`,
			dropped: (e) => `Karta z cyframi nie dotarła na wyświetlacz: ${e}`,
			unknown: "OpenDisplay nie zgłosił, czy karta z cyframi dotarła"
		}
	},
	versions: {
		title: "Wcześniejsze wersje",
		hint: "Studio przechowuje 10 ostatnich zapisanych wersji. Powrót zapisuje się jako nowa wersja, więc nic nie przepada. Obrazy pokazują dane z tej chwili, a nie z tamtego czasu.",
		current: (e) => `Używaną wersję zapisano ${e}.`,
		list: "Wcześniejsze wersje, od najnowszej",
		empty: "Nie ma jeszcze wcześniejszych wersji. Studio zachowuje jedną za każdym razem, gdy zapisujesz zmianę.",
		loading: "Wczytywanie wersji…",
		loadFailed: "Nie udało się wczytać wcześniejszych wersji",
		unreadable: "Nie można odczytać wcześniejszych wersji. Samego dashboardu to nie dotyczy.",
		drawing: "Rysowanie…",
		picture: (e) => `Obraz wersji z ${e}`,
		noPicture: "Brak obrazu",
		noTime: "Czas nieznany",
		broken: "Nie można już jej użyć:",
		restore: "Wróć do tej wersji",
		restoreLabel: (e) => `Wróć do tej wersji, zapisanej ${e}`,
		restored: (e) => `Dashboard jest znów taki, jak zapisano go ${e}. Poprzednia wersja jest na górze listy.`,
		sameAlready: (e) => `Dashboard był już taki, jak zapisano go ${e}. Nic nie zmieniono.`,
		restoreFailed: "Nie udało się wrócić do tej wersji",
		notKept: "Nie udało się zachować wersji, która miała zostać zastąpiona, więc nic nie zmieniono. Być może w Home Assistant brakuje miejsca. Więcej informacji jest w dzienniku.",
		lost: (e) => `Zapisano, ale nie udało się zachować poprzedniej wersji: ${e.map((e) => `„${e}”`).join(", ")}. Nie można wrócić do poprzedniego stanu. Być może w Home Assistant brakuje miejsca. Więcej informacji jest w dzienniku.`,
		changedMeanwhile: "Dashboard zapisano w międzyczasie w innym miejscu, więc nic nie zmieniono. Widzisz teraz najnowszą listę. Wybierz jeszcze raz.",
		discardChanges: "Ten dashboard jest otwarty i ma niezapisane zmiany. Zostaną utracone, jeśli wrócisz do wcześniejszej wersji. Czy mimo to wrócić?",
		close: "Zamknij"
	},
	gallery: {
		title: "Dashboardy",
		count: (e) => `${e} ${Cu(e, "dashboard", "dashboardy", "dashboardów")}`,
		newDashboard: "Nowy dashboard",
		importDashboard: "Importuj",
		importTitle: "Utwórz nowy dashboard z pliku dashboardu",
		settings: "Ustawienia",
		addDashboard: "Dodaj dashboard",
		filters: "Filtry dashboardów",
		search: "Szukaj dashboardów",
		searchPlaceholder: "Szukaj dashboardów…",
		sort: "Sortuj",
		sortDashboards: "Sortuj dashboardy",
		sortUpdated: "Ostatnio zmieniane",
		sortName: "Nazwa A–Z",
		savedDashboards: "Zapisane dashboardy",
		noResults: "Nie znaleziono dashboardów",
		noResultsHint: "Spróbuj innego wyszukiwania.",
		updated: (e) => `Zmieniono ${e}`,
		open: (e) => `Otwórz dashboard ${e}`,
		actionsFor: (e) => `Akcje dashboardu ${e}`,
		menuFor: (e) => `Akcje dla ${e}`,
		renameField: (e) => `Zmień nazwę dashboardu ${e}`,
		menu: {
			rename: "Zmień nazwę",
			duplicate: "Duplikuj",
			copyAsAdvanced: "Kopiuj jako zaawansowany",
			versions: "Wcześniejsze wersje",
			delete: "Usuń"
		},
		broken: {
			status: "Uszkodzony",
			count: (e) => `${e} ${Cu(e, "uszkodzony", "uszkodzone", "uszkodzonych")}`,
			unnamed: "Dashboard bez nazwy",
			open: (e) => `Co jest nie tak z ${e}`,
			hint: "Nie można otworzyć. Wybierz, aby zobaczyć, co możesz zrobić.",
			title: "Nie można otworzyć tego dashboardu",
			kept: "Nie pasuje już do Twoich widgetów albo do tej wersji OpenDisplay Studio. Nic nie przepadło: jest zapisany dokładnie tak, jak go zostawiono, ale nie można go wyświetlić, edytować ani wysłać.",
			reason: "Co nie pasuje:",
			recover: "Jeśli widget został zaktualizowany lub podmieniony, przywróć jego wcześniejszą wersję. Następnie w Ustawieniach otwórz Widgety i wybierz „Przeładuj widgety”. Dashboard wróci sam.",
			versions: "Możesz też wrócić do wcześniejszej wersji, która nadal działa:",
			copy: "Możesz też zapisać dokładną kopię jako kopię zapasową lub do prośby o pomoc albo usunąć dashboard. Import nie odczyta tej kopii.",
			export: "Eksportuj dokładną kopię"
		},
		deleteTitle: "Usunąć dashboard?",
		deleteBody: "oraz wszystkie jego elementy zostaną trwale usunięte.",
		deleteWarning: "Wcześniejsze wersje też zostaną usunięte. Tej operacji nie można cofnąć.",
		deleteAction: "Usuń dashboard",
		deleting: "Usuwanie…"
	},
	newDashboard: {
		title: "Nowy dashboard",
		subtitle: "Utwórz własne płótno OpenDisplay",
		startFrom: "Zacznij od",
		sources: "Źródło dashboardu",
		fromDevice: "Z urządzenia",
		fromDeviceHint: "Rozmiar i kolory",
		preset: "Gotowy wyświetlacz",
		presetHint: "Wybierz znany wyświetlacz",
		customSize: "Własny rozmiar",
		customSizeHint: "Ustaw rozmiar i kolory",
		device: "Urządzenie",
		display: "Wyświetlacz",
		loadingDevices: "Szukanie urządzeń OpenDisplay…",
		noDevices: "Nie znaleziono urządzeń OpenDisplay. Skonfiguruj integrację OpenDisplay albo zacznij od gotowego wyświetlacza.",
		deviceDetails: "Rozmiar i kolory dashboardu",
		colors: "Kolory",
		create: "Utwórz dashboard",
		previewLabel: "Podgląd wyświetlacza",
		turnLeft: "Obróć o 90° w lewo",
		turnRight: "Obróć o 90° w prawo",
		creating: "Tworzenie…"
	},
	starters: {
		title: "Zawartość",
		empty: "Pusty dashboard",
		emptyHint: "Dodaj wszystko samodzielnie.",
		loading: "Szukanie pasujących dashboardów…",
		nothingFits: "Żaden gotowy dashboard nie pasuje do tego wyświetlacza.",
		failed: "Nie udało się wczytać gotowych dashboardów. Możesz zacząć od pustego.",
		gone: (e) => `„${e}” nie pasuje do tego wyświetlacza.`,
		nameHint: (e) => `Bez własnej nazwy będzie się nazywać „${e}”.`,
		chooseSources: "Wybierz swoje źródła",
		sourceDoesNotFit: "Wybrana encja nie pasuje do wszystkiego, co jej używa. Wybierz inną.",
		sourceNotHere: "Wybranej encji nie ma już w Home Assistant. Wybierz inną."
	},
	guide: {
		emptyTitle: "Nie ma jeszcze dashboardów",
		emptyHint: "Wybierz wyświetlacz i to, co ma pokazywać, a potem to wyślij.",
		start: "Skonfiguruj swój wyświetlacz",
		guideMe: "Krok po kroku",
		step: (e, t) => `Krok ${e} z ${t}`,
		pickDisplay: "Wybierz swój wyświetlacz",
		pickContent: "Wybierz, co ma pokazywać",
		send: "Wyślij",
		keep: "Zapisz",
		saved: "Twój dashboard jest zapisany",
		notSent: "Zapisano, ale nie wysłano",
		maybeSent: "Zapisano i być może wysłano",
		maybeSentHint: "Dashboard jest zapisany, ale po wysłaniu nie było odpowiedzi. Obraz może już być w drodze. Sprawdź wyświetlacz, zanim wyślesz go ponownie.",
		maybeStored: (e) => `Podczas zapisywania dashboardu „${e}” nie było odpowiedzi i nic nie zostało wysłane. Poszukaj go na liście dashboardów. Jeśli tam jest, otwórz go i kontynuuj. Jeśli go nie ma, zacznij od nowa.`,
		maybeStoredListOld: (e) => `Podczas zapisywania dashboardu „${e}” nie było odpowiedzi i nic nie zostało wysłane. Listy dashboardów też nie udało się wczytać. Odśwież stronę i sprawdź listę, zanim zaczniesz od nowa.`,
		notStored: (e) => `Dashboard „${e}” nie został zapisany. Otwórz przewodnik, aby spróbować ponownie.`,
		reason: (e) => `Powód: ${e}`,
		noDisplay: "Studio nie znalazło wyświetlacza. Dodaj swój w Home Assistant, gdzie wyświetlacze w pobliżu pojawiają się same. Potem poszukaj ponownie.",
		unavailable: (e) => `Home Assistant nie ma teraz połączenia z: ${e}. Jeśli wyświetlacz śpi, obudź go i poszukaj ponownie. Jeśli to nie pomoże, sprawdź, co zgłasza Home Assistant.`,
		openIntegrations: "Otwórz integracje",
		lookAgain: "Szukaj ponownie",
		looking: "Szukanie…",
		nothingNew: "Nie znaleziono nowego wyświetlacza.",
		found: (e) => `Znaleziono: ${e}`,
		sizeHint: "Możesz też kontynuować bez wyświetlacza. Wybierz rozmiar, a wyświetlacz później.",
		contentFor: (e) => `Dla: ${e}`,
		contentHint: "Obrazy pokazują przykładowe dane. Swoje wybierzesz za chwilę.",
		goesTo: (e) => `Trafi na ${e}. Zastąpi to, co jest teraz na wyświetlaczu.`,
		noDestination: "Zostanie zapisany jako szkic. Gdy będziesz mieć wyświetlacz, otwórz dashboard, wybierz wyświetlacz w ustawieniach dashboardu i naciśnij „Wyślij na urządzenie”.",
		withoutSource: (e) => `Nie mają jeszcze źródła i poproszą o nie na wyświetlaczu: ${e}`,
		refreshing: "Studio wysyła ten obraz jeden raz. Aby go zaktualizować, otwórz dashboard i wyślij go ponownie.",
		drawing: "Rysowanie dashboardu z Twoimi danymi…",
		storing: "Zapisywanie…",
		sending: (e) => `Wysyłanie na ${e}. Może to potrwać kilka minut.`,
		resultOf: (e, t) => `„${e}”: ${t}`,
		savedNotSent: (e, t) => `Dashboard „${e}” jest zapisany, ale nie został wysłany: ${t}`,
		actions: {
			withoutDisplay: "Kontynuuj bez wyświetlacza",
			empty: "Zacznij od pustego dashboardu",
			chooseSources: "Wybierz źródła",
			keep: "Zachowaj jako szkic",
			send: (e) => `Wyślij na ${e}`,
			tryAgain: "Spróbuj ponownie",
			open: "Otwórz w edytorze",
			done: "Gotowe"
		}
	},
	dashboardSettings: {
		title: "Ustawienia dashboardu",
		subtitle: "„Zastosuj” wprowadza wszystkie zmiany w jednym kroku, który możesz cofnąć. Aby zachować zmiany, wybierz „Zapisz”.",
		display: "Wyświetlacz",
		paddingTooLarge: (e) => `Za duży margines zewnętrzny dla tego wyświetlacza. Wybierz najwyżej ${e} px.`
	},
	sending: {
		title: "Wysyłanie",
		help: "Obowiązuje, gdy Studio wysyła dashboard. Automatyzacja, która przesyła Media Source, ma własne ustawienia.",
		byDefault: "Ustawienie domyślne OpenDisplay",
		notOffered: (e) => `${e} (nieoferowane przez Twój OpenDisplay)`,
		ditherMode: "Dithering",
		ditherModeHelp: "Jak z kropek powstają kolory, których wyświetlacz nie ma. „Brak” używa najbliższego koloru. Podgląd tego nie pokazuje.",
		ditherModes: {
			none: "Brak",
			ordered: "Uporządkowany"
		},
		refreshMode: "Tryb odświeżania",
		refreshModeHelp: "„Pełny” usuwa wszystkie ślady starego obrazu. „Szybki” i „Częściowy” mniej migają, ale mogą zostawiać ślady i nie każdy wyświetlacz je obsługuje.",
		refreshModes: {
			full: "Pełny",
			fast: "Szybki",
			partial: "Częściowy"
		}
	},
	displayReview: {
		title: "Na nowym wyświetlaczu",
		subtitle: "Nic się jeszcze nie zmieniło. Sprawdź to, a potem wybierz „Zastosuj” lub „Wstecz”.",
		colors: {
			title: "Nowy wyświetlacz ma inne kolory",
			help: "Wybierz jego kolor dla każdego, którego nie ma. Kolory w szablonach się nie zmienią."
		},
		outside: {
			title: "Te elementy są ucięte lub już niewidoczne",
			help: "Studio ich nie skaluje ani nie przesuwa. Możesz to zrobić po zastosowaniu zmian.",
			helpWithMoved: "Studio zmienia tylko elementy z następnej listy. Pozostałe możesz potem dostosować."
		},
		cannotTell: {
			title: "Studio nie wie, które elementy są ucięte lub już niewidoczne",
			help: "Nie udało się narysować podglądu. Po zastosowaniu zmian sprawdź krawędzie."
		},
		moved: {
			title: "Te elementy nie mogą zachować położenia lub rozmiaru",
			help: "Są za daleko poza nowym wyświetlaczem lub za duże: zostaną przysunięte lub zmniejszone."
		},
		back: "Wstecz"
	},
	displayPicker: {
		missingDevice: "Obecny wyświetlacz, niedostępny",
		otherSize: (e) => `${e} ma teraz inny rozmiar, więc ten dashboard już do niego nie pasuje.`,
		useSize: (e, t) => `Użyj ${e} × ${t}`,
		misfit: "Ten dashboard nie pasuje już do swojego wyświetlacza",
		change: "Zmień wyświetlacz"
	},
	orientation: {
		title: "Jak wisi wyświetlacz",
		start: "Sprawdź, gdzie jest góra",
		offer: (e) => `Studio wyśle na ${e} kartę z cyfrą w każdym rogu.`,
		replaces: "Karta zastąpi obraz na wyświetlaczu i pozostanie na nim, dopóki nie wyślesz dashboardu.",
		send: "Wyślij kartę",
		sendAgain: "Wyślij ponownie",
		sending: "Wysyłanie…",
		question: "Spójrz na wyświetlacz. Która cyfra jest w lewym górnym rogu?",
		asleep: "Jeśli wyświetlacz śpi, karta może pojawić się dopiero po kilku minutach.",
		answered: "Obrót jest ustawiony. Karta pozostanie na wyświetlaczu, dopóki nie wyślesz dashboardu.",
		notAvailable: "Wyświetlacz jest niedostępny, więc Studio nie może wysłać karty, aby sprawdzić, gdzie jest góra.",
		failed: "Nie udało się wysłać karty na wyświetlacz"
	},
	yamlFile: {
		invalid: (e) => `To nie jest poprawny YAML. Sprawdź wiersz ${e}.`,
		otherVersion: "Plik nie jest przeznaczony dla YAML 1.2, czyli wersji, którą odczytuje Studio",
		severalDocuments: "Plik zawiera więcej niż jeden dokument YAML. W pliku może być tylko jeden dashboard.",
		tooManyValues: "Plik zawiera zbyt wiele wartości, aby był dashboardem",
		templateWithoutQuotes: (e) => `Wiersz ${e} ma szablon bez cudzysłowu. Umieść tekst z {{ }} lub {% %} w cudzysłowie.`,
		repeatedKey: (e) => `Wiersz ${e} powtarza nazwę, która jest już użyta w tym samym miejscu`,
		keyIsNotText: (e) => `Wiersz ${e} ma nazwę, która nie jest tekstem. Umieść ją w cudzysłowie.`,
		tag: (e) => `Wiersz ${e} ma znacznik YAML (!), którego nie można użyć w pliku dashboardu`,
		reference: (e) => `Wiersz ${e} ma odwołanie YAML (*). Wpisz to, co ono oznacza.`
	},
	header: {
		settings: (e) => `Ustawienia dashboardu: ${e}`,
		help: "Skróty klawiszowe",
		exportDashboard: "Eksportuj",
		exportTitle: "Pobierz ten dashboard jako plik",
		exportAs: "Eksportuj jako",
		formats: {
			json: "Plik JSON",
			yaml: "Plik YAML"
		},
		importDashboard: "Importuj",
		importTitle: "Zastąp elementy elementami z pliku dashboardu",
		dashboards: "Dashboardy",
		name: "Nazwa dashboardu",
		view: "Widok dashboardu",
		design: "Projekt",
		yaml: "YAML",
		code: "ODL",
		setDraft: "Ustaw jako szkic",
		setReady: "Ustaw jako gotowy",
		sendToDevice: "Wyślij na urządzenie",
		sendingToDevice: "Wysyłanie…",
		save: "Zapisz",
		saving: "Zapisywanie…"
	},
	library: {
		containers: "Kontenery",
		container: "Kontener",
		containerHint: "Zawiera inne elementy i przesuwa je razem.",
		sections: {
			text: "Tekst",
			shapes: "Kształty",
			media: "Ikony i media",
			data: "Dane",
			debug: "Narzędzia"
		},
		collapseSection: (e) => `Zwiń ${e}`,
		expandSection: (e) => `Rozwiń ${e}`,
		title: "Biblioteka",
		heading: "Elementy",
		expand: "Rozwiń katalog elementów",
		collapse: "Zwiń katalog elementów",
		search: "Szukaj widżetów i prymitywów",
		searchPlaceholder: "Szukaj elementów…",
		widgets: "Widżety",
		primitives: "Prymitywy",
		noWidgets: "Brak pasujących widżetów",
		reloadWidgets: "Przeładuj widżety",
		userWidget: "własny",
		widgetErrors: (e) => `Nie udało się załadować ${e} ${Cu(e, "pakietu", "pakietów", "pakietów")} widżetów`,
		widgetsReloaded: (e, t) => t === 0 ? `Widżety przeładowane — załadowano: ${e}` : `Widżety przeładowane — załadowano: ${e}, błędy: ${t}`,
		reloadFailed: "Nie udało się przeładować widżetów",
		conversionFailed: "Nie udało się dostosować widżetów do ich nowej wersji. Nic nie przepadło: przeładuj widżety, aby spróbować ponownie.",
		noMatches: "Brak pasujących elementów",
		entryHint: (e) => `${e} Kliknij lub przeciągnij, aby dodać.`
	},
	structure: {
		position: (e, t, n) => `${e}: ${t} z ${n}`,
		moveTitle: (e) => `Przenieść: ${e}?`,
		moveBody: "Te ustawienia pochodzą z YAML i nie mają znaczenia w nowym miejscu. Zostaną usunięte.",
		move: "Przenieś",
		pasteTitle: "Wkleić bez tych ustawień?",
		pasteBody: "Pochodzą z YAML i nie mają znaczenia w nowym miejscu. Wklejone elementy nie będą ich miały.",
		moveFailed: "Nie udało się przenieść elementu",
		pictureLate: "Obraz jest jeszcze rysowany. Spróbuj ponownie za chwilę.",
		pictureMissing: "Położenie elementów będzie znane dopiero, gdy obraz da się znowu narysować.",
		pasteFailed: "Nie udało się wkleić elementów",
		root: (e) => `Główny poziom (${e} ${Cu(e, "widget", "widgety", "widgetów")})`,
		rootName: "Główny poziom",
		breadcrumb: "Edytowana grupa",
		exit: "Wyjdź",
		container: "Kontener",
		group: "Grupa",
		groupBadge: "Grupa",
		search: "Szukaj warstw",
		searchPlaceholder: "Szukaj warstw…",
		rename: "Nazwa elementu",
		collapseRow: (e) => `Zwiń ${e}`,
		expandRow: (e) => `Rozwiń ${e}`,
		title: "Struktura",
		heading: "Elementy",
		collapse: "Zwiń inspektor",
		empty: "Przeciągnij widżety lub prymitywy na płótno.",
		widget: "Widżet",
		reorderTitle: "Zmień kolejność warstwy",
		reorder: (e) => `Zmień kolejność: ${e}`
	},
	inspector: {
		background: "Tło",
		backgroundEnabled: "Tło",
		backgroundFill: "Wypełnienie",
		backgroundOutline: "Obrys",
		backgroundWidth: "Grubość obrysu",
		backgroundRadius: "Promień zaokrąglenia",
		kindContainer: "Kontener",
		kindGroup: "Grupa",
		groupedChip: "Zgrupowany",
		selectedElements: (e) => `${e} ${Cu(e, "element", "elementy", "elementów")}`,
		selectionHint: "Przesuwaj, ukrywaj, blokuj lub usuwaj je razem. Zgrupuj je, żeby zostały jednym elementem.",
		boundingBox: "Ramka obejmująca",
		advanced: "Zaawansowane",
		reset: "przywróć",
		resetTitle: (e) => `Przywróć domyślne: ${e}`,
		changed: "Zmienione względem domyślnych",
		alignInParent: "Wyrównaj w rodzicu",
		expand: "Rozwiń inspektor",
		rail: "Warstwy",
		resize: "Zmień szerokość inspektora",
		dashboard: "Dashboard",
		dashboardHint: "Ustawienia obszaru roboczego",
		workingAreaHelp: "Margines wyznacza bezpieczny obszar edycji. Przyciąganie wyrównuje ruch i zmianę rozmiaru do pełnych pikseli.",
		automaticLayout: "Ten element jest w automatycznym układzie. Przeciągnij go na obszarze roboczym, żeby go przenieść. Rozmiar zmienisz w karcie YAML.",
		automaticSelection: "Zaznaczono automatyczny układ. Zaznacz jeden element, żeby zmienić jego układ, albo użyj karty YAML.",
		automaticInGroup: "Nie można zmienić rozmiaru tej grupy, bo jest w niej automatyczny układ.",
		unplaced: "Element jest ukryty lub nie ma ramki, więc nie można go przesunąć ani zmienić jego rozmiaru na obszarze roboczym.",
		layout: "Układ",
		widgetSettings: "Ustawienia widżetu",
		exampleData: "Dane przykładowe",
		exampleHint: "Dane przykładowe. Wybierz własne źródła. Do tego czasu wyświetlacz pokazuje komunikat.",
		dataSources: "Źródła danych",
		widgetNotConverted: (e) => `Widżet ${e} ma nową wersję. Możesz zmienić jego ustawienia, gdy zostanie do niej dostosowany.`,
		widgetMissing: (e) => `Widżet ${e} nie jest zainstalowany. Zachowuje ustawienia i zostanie narysowany, gdy pakiet wróci.`,
		appearance: "Wygląd",
		diagnostics: "Diagnostyka renderowania",
		locked: "Pozycja jest zablokowana",
		unlock: "Odblokuj",
		unlockElement: "Odblokuj pozycję elementu",
		kindWidget: "Widżet",
		kindPrimitive: "Prymityw ODL",
		subtitle: (e, t) => `${e} · ${t ? "pozycja zablokowana" : "edytowalny"}`,
		metrics: {
			queue: "Kolejka",
			data: "Dane",
			compile: "Kompilacja",
			render: "Renderowanie",
			encode: "Kodowanie",
			total: "Razem"
		}
	},
	layoutRules: {
		layout: "Układ",
		choices: {
			absolute: "Bezwzględny",
			row: "Wiersz",
			column: "Kolumna",
			grid: "Siatka",
			masonry: "Masonry"
		},
		help: {
			absolute: "Każdy element zostaje tam, gdzie go położysz.",
			row: "Elementy obok siebie, od lewej do prawej.",
			column: "Elementy jeden pod drugim, od góry do dołu.",
			grid: "Elementy w kolumnach, wiersz po wierszu.",
			masonry: "Elementy w kolumnach, każdy tam, gdzie najpierw jest miejsce."
		},
		refused: (e, t) => `Element ${e} nie może być w ${{
			absolute: "kontenerze",
			row: "wierszu",
			column: "kolumnie",
			grid: "siatce",
			masonry: "układzie masonry"
		}[t] ?? t}.`,
		refusedBecause: (e, t) => e === "type" ? "Ten typ potrzebuje stałego miejsca." : e === "rotation" ? "Element jest obrócony." : e === "visible" ? "Jego widoczność nie jest pojedynczym wyrażeniem." : `Wyrażenie ustala wartość pola ${t}.`,
		notSingle: (e) => `Wartość pola ${e} nie jest pojedynczym wyrażeniem.`,
		groupFirst: "Najpierw go zgrupuj.",
		groupOutside: "Dodaj go poza kontenerem i tam najpierw go zgrupuj.",
		lockedContainer: (e) => `Kontener ${e} jest zablokowany. Odblokuj go, żeby coś do niego dodać.`,
		tooDeep: (e, t) => `Element ${e} nie może tam być. Kontenery mają najwyżej ${t} poziomów.`,
		changeFailed: "Nie udało się zmienić układu",
		looksDifferent: (e) => `Te elementy mogą teraz wyglądać inaczej: ${e}`,
		gap: "Odstęp",
		padding: "Margines wewnętrzny",
		gaps: "Osobne odstępy",
		rowGap: "Odstęp między wierszami",
		columnGap: "Odstęp między kolumnami",
		gapUnused: "Odstęp nie działa, bo oba odstępy mają własną wartość.",
		horizontal: "W poziomie",
		vertical: "W pionie",
		left: "Do lewej",
		center: "Środek",
		right: "Do prawej",
		top: "Do góry",
		bottom: "Do dołu",
		spread: "Rozłóż",
		stretch: "Rozciągnij",
		wrap: "Zawijaj",
		columns: "Kolumny",
		fill: "Wypełnij resztę",
		span: "Szerokość w kolumnach",
		rowSpan: "Wysokość w wierszach",
		placedByContainer: "O miejscu decyduje kontener. Żeby zmienić kolejność, przeciągnij element na obszarze roboczym lub w strukturze albo zaznacz go na obszarze roboczym i naciśnij klawisz strzałki.",
		limits: "Rozmiar minimalny i maksymalny",
		minWidth: "Szerokość minimalna",
		maxWidth: "Szerokość maksymalna",
		minHeight: "Wysokość minimalna",
		maxHeight: "Wysokość maksymalna",
		auto: "Auto",
		noLimit: "Bez limitu",
		unitOf: (e) => `Jednostka: ${e}`,
		resetSize: (e) => `Przywróć Auto: ${e}`,
		removeLimit: (e) => `Usuń: ${e}`,
		custom: (e) => `Własne: ${e}`,
		replaceColumns: (e) => `Użyj ${e} ${Cu(e, "kolumny", "równych kolumn", "równych kolumn")}`,
		replacePadding: (e) => `Użyj ${e} px z każdej strony`,
		fromYaml: "Ustawione w YAML",
		remove: "Usuń",
		removeRule: (e) => `Usuń: ${e}`,
		changeTitle: (e) => `Zmienić układ: ${e}?`,
		changeBody: "Te ustawienia pochodzą z YAML i nie mają znaczenia w nowym układzie. Zostaną usunięte.",
		change: "Zmień układ",
		discarded: (e, t, n) => `${e}: ${t} ${n}`,
		rules: {
			columns: "Kolumny",
			rows: "Wiersze",
			padding: "Margines wewnętrzny",
			aspect_ratio: "Proporcje",
			grow: "Rozszerzanie",
			shrink: "Zwężanie",
			align_self: "Własne wyrównanie"
		}
	},
	expression: {
		scalingLocked: (e) => `Nie można zmienić rozmiaru grupy: pozycja lub rozmiar elementu ${e} zależy od wyrażenia`,
		toggleLabel: (e) => `Wyrażenie dla pola: ${e}`,
		toggleTooltip: "Wyrażenie (lub wpisz {)",
		visibleLabel: "Widoczność",
		alwaysVisible: "Zawsze widoczny",
		positionLocked: (e) => `Pozycję wyznacza wyrażenie (${e})`,
		cornerFields: "Edytuj rogi",
		derivedFields: "Edytuj pozycję i rozmiar"
	},
	canvas: {
		menuLabel: "Akcje płótna",
		enterGroupHint: "Enter / dwuklik, aby edytować",
		rendering: "Renderowanie…",
		previewAlt: "Podgląd wyświetlacza wyrenderowany przez backend",
		hidden: "Ukryty",
		layers: (e) => `${e} ${Cu(e, "warstwa", "warstwy", "warstw")}`,
		padding: (e) => `Margines ${e}px`,
		snap: (e) => `Przyciąganie ${e}px`,
		arrangeLabel: "Układ zaznaczenia",
		alignToSelection: "Wyrównuj do zaznaczenia",
		alignToParent: "Wyrównuj do kontenera lub obszaru roboczego",
		grid: "Siatka",
		gridTitle: "Pokaż punkty siatki przyciągania",
		pan: "Przesuwanie",
		panTitle: "Przesuwanie: kółko przesuwa widok, Ctrl + kółko zmienia powiększenie. Wyłączone: kółko zmienia powiększenie.",
		addPoint: (e, t) => `Dodaj punkt: ${e}, po punkcie ${t}`,
		pointHandle: (e, t) => `Przesuń punkt ${t}: ${e}`,
		rotateHandle: (e) => `Obróć: ${e}`,
		resizeHandle: (e, t) => `Zmień rozmiar: ${e}, od strony ${t}`,
		sides: {
			nw: "północno-zachodniej",
			n: "północnej",
			ne: "północno-wschodniej",
			e: "wschodniej",
			se: "południowo-wschodniej",
			s: "południowej",
			sw: "południowo-zachodniej",
			w: "zachodniej"
		}
	},
	zoom: {
		out: "Pomniejsz",
		in: "Powiększ",
		reset: "Resetuj",
		fit: "Dopasuj"
	},
	warnings: {
		contentOverflow: {
			width: (e, t) => `${e}: zawartość potrzebuje o ${t} px więcej szerokości`,
			height: (e, t) => `${e}: zawartość potrzebuje o ${t} px więcej wysokości`
		},
		belowMinimumSize: {
			width: (e, t, n) => `${e}: widżet potrzebuje ${t} px szerokości, a ma ${n} px`,
			height: (e, t, n) => `${e}: widżet potrzebuje ${t} px wysokości, a ma ${n} px`
		},
		textOverflow: {
			width: (e, t) => `${e}: tekst potrzebuje o ${t} px więcej szerokości`,
			height: (e, t) => `${e}: tekst potrzebuje o ${t} px więcej wysokości`
		},
		withDroppedParts: (e) => `${e}. Niektóre części nie są rysowane.`,
		elementsDropped: (e) => `${e}: części poza ramką nie są rysowane`,
		frameEmpty: {
			width: (e) => `${e}: szerokość wynosi 0 px, więc nic nie jest rysowane`,
			height: (e) => `${e}: wysokość wynosi 0 px, więc nic nie jest rysowane`
		},
		widgetNotInstalled: (e, t) => `${e}: widżet ${t} nie jest zainstalowany`,
		widgetSlow: (e, t) => `${e}: rysowanie widżetu trwało dłużej niż ${t} ms`,
		widgetFailed: (e, t) => `${e}: nie udało się narysować widżetu. ${t}`,
		elementFailed: (e, t) => `${e}: pominięto, bo nie można tego narysować. ${t}`,
		fontNotInstalled: (e, t, n) => `${e}: czcionka ${t} nie jest zainstalowana, więc użyto ${n}`,
		sourceFailedWithOldData: (e, t, n) => `${e}: ${t}, pokazano dane odczytane ${fo(n, "pl")}`,
		imageFailed: (e, t) => `Obraz ${e}: ${t}`,
		recorderNotRunning: "Wykres historii: rejestrator nie działa",
		historyEmpty: (e) => `Wykres historii: brak historii liczbowej dla ${e}`,
		historyFailed: (e) => `Pominięto wykresy historii: ${e}`,
		unknown: (e, t) => e ? `${e}: nieznana wskazówka ${t}` : `Nieznana wskazówka ${t}`,
		several: (e) => `Wskazówki dotyczące tego dashboardu: ${e}. Lista jest w widoku kodu.`,
		count: (e) => `Wskazówki: ${e}`
	},
	code: {
		eyebrow: "Wygenerowany wynik",
		title: "Wygenerowany YAML ODL",
		description: "Wynik tylko do odczytu, wygenerowany z bieżącego dashboardu.",
		copyLabel: "Kopiuj wygenerowany YAML ODL",
		yaml: "Wygenerowany YAML ODL",
		copy: {
			idle: "Kopiuj YAML",
			copied: "Skopiowano",
			failed: "Nie udało się skopiować"
		},
		status: {
			copied: "YAML skopiowany do schowka",
			failed: "Brak dostępu do schowka"
		},
		automaticLayout: "Pozycje odpowiadają bieżącemu układowi. Aby układ nadal dopasowywał się automatycznie, użyj YAML dashboardu lub źródła multimediów."
	},
	yaml: {
		eyebrow: "Wszystkie ustawienia",
		title: "YAML dashboardu",
		description: "Zmień dowolne ustawienie tego dashboardu. „Zastosuj” aktualizuje projekt w jednym kroku, który możesz cofnąć. Zapis pozostaje osobną czynnością. Komentarze nie są zachowywane.",
		text: "YAML dashboardu",
		pending: "Twoje zmiany nie są jeszcze zastosowane.",
		leaveTitle: "Zastosować zmiany w YAML?",
		leaveBody: "Dashboard nie zawiera jeszcze zmian wprowadzonych w jego YAML.",
		discard: "Odrzuć zmiany",
		reviewTitle: "Sprawdź nowe adresy internetowe",
		displayUnlinked: "Ten dashboard nie jest już połączony ze swoim wyświetlaczem, ponieważ zmienił się rozmiar.",
		addressStays: "Widżet sam z siebie używa adresu internetowego, więc nie można go pominąć. Zastosuj zmiany jeszcze raz i zostaw ten adres albo zmień widżet."
	},
	fields: {
		anchor: "Kotwica",
		name: "Nazwa dashboardu",
		language: "Język",
		timeFormat: "Format czasu",
		hours24: "24 godziny",
		hours12: "12 godzin",
		timeFormatHelp: "Do czasu wyboru każdy widżet korzysta z własnego ustawienia.",
		resolution: "Rozdzielczość",
		width: "Szerokość",
		height: "Wysokość",
		palette: "Paleta",
		background: "Tło",
		advanced: "Zaawansowane ustawienia wyświetlacza",
		padding: "Margines zewnętrzny",
		mediaAsDesigned: "Obraz Media Source tak jak w edytorze",
		mediaAsDesignedHelp: (e) => e === 0 ? "Obraz Media Source jest taki sam w obu przypadkach: ten dashboard nie jest obrócony." : [
			"Obraz Media Source zachowuje orientację z edytora, co dobrze nadaje się",
			"do podglądu albo karty. Nie jest obrócony dla wyświetlacza, więc aby pokazać go",
			`przez opendisplay.upload_image, ustaw rotation na ${e}.`,
			"Gdy wyłączone, obraz jest obrócony dla wyświetlacza.",
			"To, co edytor wysyła na urządzenie, jest zawsze obrócone dla niego."
		].join(" "),
		snapSize: "Krok przyciągania",
		pictureWidth: "Szerokość obrazu",
		pictureHeight: "Wysokość obrazu",
		innerPadding: "Margines wewnętrzny"
	},
	customDisplay: {
		manufacturer: "Własny",
		name: "Własny wyświetlacz"
	},
	anchors: {
		lt: "Lewy górny",
		mt: "Górny środek",
		rt: "Prawy górny",
		lm: "Lewy środek",
		mm: "Środek",
		rm: "Prawy środek",
		lb: "Lewy dolny",
		mb: "Dolny środek",
		rb: "Prawy dolny"
	},
	iconPicker: {
		noMatch: "Nie znaleziono ikon",
		search: "Szukaj ikon…",
		none: "Nie znaleziono ikon",
		add: "Dodaj ikonę",
		remove: "Usuń ikonę",
		left: "Przesuń w lewo",
		right: "Przesuń w prawo",
		empty: "Brak ikony"
	},
	pointsField: {
		x: "X",
		y: "Y",
		add: "Dodaj punkt",
		remove: (e) => `Usuń punkt ${e}`
	},
	fontField: {
		choose: "Wybierz czcionkę",
		loading: "Wczytuję czcionki…",
		missing: (e) => `${e} (nie zainstalowana)`
	},
	settings: {
		title: "Ustawienia",
		subtitle: "Czcionki, widgety i przegląd Twoich dashboardów",
		open: "Otwórz ustawienia",
		back: "Wróć do dashboardów",
		sections: "Sekcje ustawień",
		tabs: {
			overview: "Przegląd",
			fonts: "Czcionki",
			widgets: "Widgety"
		},
		soon: "Wkrótce",
		about: {
			overview: "Rzut oka na to, co już zbudowano.",
			fonts: "Czcionki decydują, jak rysowany jest każdy tekst. Zainstaluj czcionkę raz, a potem wybierz ją w polu Czcionka dowolnego elementu lub widgetu.",
			widgets: "Widgety czytają Twoje encje, kalendarze i prognozy i rysują je za Ciebie. Paczki z folderu widgetów pojawiają się tutaj."
		},
		abilities: {
			install: "Instalowanie",
			preview: "Podgląd",
			remove: "Usuwanie",
			reload: "Przeładowanie",
			add: "Dodawanie paczek",
			switch: "Włączanie i wyłączanie"
		},
		overview: {
			dashboards: "Dashboardy",
			elements: "Elementy na dashboardach",
			widgetsInstalled: "Zainstalowane widgety",
			fontsInstalled: "Zainstalowane czcionki",
			mostUsed: "Widgety na Twoich dashboardach",
			noneUsed: "Żaden widget nie jest jeszcze na dashboardzie."
		},
		fonts: {
			install: "Zainstaluj czcionkę",
			installing: "Instaluję…",
			dropHint: "Upuść tu pliki .ttf lub .otf",
			limit: (e) => `Do ${e} każdy`,
			bundled: "Dołączona do OpenDisplay",
			unused: "Nieużywana",
			usedIn: (e) => `Używana w ${e} ${e === 1 ? "dashboardzie" : "dashboardach"}`,
			noPreview: "Brak podglądu",
			list: "Zainstalowane czcionki",
			remove: (e) => `Usuń ${e}`,
			removeTitle: (e) => `Usunąć ${e}?`,
			removeUnusedBody: "Plik czcionki zostanie usunięty. Możesz ją zainstalować ponownie w każdej chwili.",
			removeUsedBody: (e, t) => `Używa jej ${e} ${e === 1 ? "dashboard" : "dashboardów"}: ${t}. Ich tekst będzie rysowany czcionką domyślną, dopóki jej nie zainstalujesz ponownie.`,
			removeAction: "Usuń czcionkę",
			eyebrow: "Czcionki",
			installFailed: "Nie udało się zainstalować czcionki",
			removeFailed: "Nie udało się usunąć czcionki",
			loadFailed: "Nie udało się wczytać czcionek",
			notFontFile: (e) => `${e} nie jest plikiem .ttf ani .otf`,
			errors: {
				invalid_font: "Ten plik nie jest czcionką, którą renderer potrafi odczytać",
				unsupported_type: "Można zainstalować tylko pliki .ttf i .otf",
				invalid_size: "Plik czcionki nie może być pusty ani większy niż 2 MB",
				invalid_name: "Ta nazwa pliku nie nadaje się na czcionkę",
				font_exists: "Czcionka o tej nazwie jest już zainstalowana",
				reserved_name: "Ta nazwa należy do czcionki dołączonej do OpenDisplay",
				font_in_use: "Dashboardy nadal używają tej czcionki",
				bundled_font: "Czcionki dołączonej do OpenDisplay nie można usunąć",
				not_found: "Tej czcionki nie ma"
			}
		},
		widgets: {
			upload: "Dodaj paczkę",
			noPreview: "Jeszcze bez obrazka",
			reload: "Przeładuj widgety",
			builtin: "Wbudowany",
			custom: "Twój",
			version: (e) => `Wersja ${e}`,
			defaultSize: "Domyślny rozmiar",
			errors: "Paczki, które się nie wczytały",
			list: "Zainstalowane widgety"
		}
	},
	shortcuts: {
		eyebrow: "Pomoc",
		title: "Skróty klawiszowe",
		open: "Skróty klawiszowe",
		groups: {
			edit: "Edycja",
			arrange: "Układanie",
			group: "Grupy",
			view: "Widok",
			history: "Historia"
		}
	},
	dashboardStatus: {
		draft: "Szkic",
		ready: "Gotowy"
	},
	rangesField: {
		from: "Od",
		color: "Kolor",
		add: "Dodaj zakres",
		remove: (e) => `Usuń zakres ${e}`,
		hint: "Każdy zakres trwa do początku następnego. Pierwszy zaczyna się od najniższej wartości."
	},
	seriesField: {
		entity: "Encja",
		settings: "Ustawienia linii",
		add: "Dodaj serię",
		remove: (e) => `Usuń serię ${e}`
	},
	importDialog: {
		eyebrow: "Import",
		heading: "Importuj dashboard",
		replaces: "Import zastępuje elementy tego dashboardu. Przejmuje też język i format czasu z pliku. Brakujące ustawienia pozostają bez zmian. Nazwa, status i ustawienia wyświetlacza zostają.",
		replacesBasic: "Import zastępuje siatkę i wszystkie widżety tego dashboardu. Przejmuje też język i format czasu z pliku. Brakujące ustawienia pozostają bez zmian. Nazwa, status i ustawienia wyświetlacza zostają.",
		gridLost: {
			title: "Siatki nie da się odtworzyć",
			help: "Plik pochodzi ze starszej wersji Studio, która nie zapisywała siatki dashboardu podstawowego. Import utworzy dashboard zaawansowany, w którym każdy widżet jest na swoim miejscu."
		},
		missingWidgets: {
			title: "Niezainstalowane widżety",
			help: "Zostają w dashboardzie i pokazują symbol zastępczy, dopóki ich nie zainstalujesz."
		},
		missingFonts: {
			title: "Niezainstalowane czcionki",
			help: "Tekst w tych czcionkach jest rysowany inną czcionką, dopóki nie dodasz ich w ustawieniach."
		},
		entities: {
			heading: "Wybierz swoje encje",
			nothingToChoose: "Sprawdź encje",
			help: "Plik ma encje osoby, która go utworzyła. Wybierz zamiast nich swoje. Puste pole zostawia encję z pliku i możesz ją zmienić później.",
			slotsHelp: "Tego dashboard potrzebuje z Twojego domu. To, co zostawisz puste, pozostanie puste i możesz to uzupełnić później.",
			yours: "Twoja encja",
			missing: "Tej encji nie ma w Twoim Home Assistant.",
			exists: (e) => `Też ją masz: ${e}`,
			usedBy: (e) => `Używają jej: ${e}`,
			upTo: (e) => `Najwięcej możesz wybrać: ${e}.`,
			nothingFits: "Nie masz encji, która pasuje do wszystkiego, co jej używa. Nic się tu nie zmieni.",
			templatesTitle: "Szablony",
			templatesHelp: "Te szablony też używają encji. Jeśli wybierzesz wyżej inną, zostanie zamieniona także tutaj.",
			inTemplate: (e) => `Encje w szablonie: ${e}`,
			unclear: "Sprawdź ten szablon po imporcie. Może używać encji, urządzeń lub obszarów w sposób, którego Studio nie umie zmienić, więc ta część się nie zmieni.",
			unknownFilter: "Studio nie zna jednego z filtrów, które mówią, co tu pasuje, więc nie może nic zaproponować. Nic się tu nie zmieni. Sprawdź to po imporcie.",
			unclearWidgets: (e) => `Sprawdź te widżety po imporcie. Używają czegoś innego z domu, na przykład urządzenia lub obszaru, i zachowają to, co jest w pliku: ${e}`,
			tooMany: "Encji lub szablonów jest za dużo, żeby pytać o każdy z nich. Dashboard zostanie zaimportowany z encjami z pliku. Sprawdź go po imporcie.",
			notInstalled: (e) => `Te widżety nie są zainstalowane, więc Studio nie wie, jakich encji używają. Zachowają to, co jest w pliku: ${e}`,
			next: "Dalej",
			back: "Wstecz",
			skip: "Pomiń"
		},
		webAddresses: {
			title: "Obrazy z internetu",
			help: "Dashboard może wczytywać te adresy za każdym razem, gdy jest rysowany. Ich serwery to widzą, razem z adresem internetowym Twojego domu. Przy każdym jest jego serwer, który może skierować Studio do innego. Pomiń każdy adres, któremu nie ufasz. Dopóki nie potwierdzisz, nic nie jest wczytywane.",
			usedBy: (e) => `Używają go: ${e}`,
			template: "To jest szablon. Może wysłać wartości z Twojego Home Assistanta do serwera.",
			shortened: (e) => `Tekst jest dłuższy. Dalszych znaków: ${e}`,
			leaveOut: "Pomiń:",
			serverUnknown: "Serwer nieznany",
			otherServerUnknown: "Może też inny serwer, nieznany",
			leaveAllOut: "Pomiń wszystkie",
			keepAll: "Zostaw wszystkie",
			imagesLeftOut: (e) => `Te obrazy znikną z dashboardu: ${e}`,
			optionsLeftOut: (e) => `Te widżety zostaną, ale bez ustawienia z tym adresem: ${e}`
		},
		adjusted: "Plik powstał dla większego wyświetlacza, więc część elementów zmniejszono lub przysunięto. Po imporcie przesuń je, gdzie chcesz.",
		colorsTitle: "Plik powstał dla innego zestawu kolorów",
		colorsHelp: "Wybierz kolor tego dashboardu dla każdego koloru z pliku. Kolory wspólne zostają bez zmian.",
		confirm: "Importuj"
	},
	imagePicker: {
		address: "Adres lub ścieżka",
		media: "Wybierz z multimediów",
		entity: "Encja kamery lub obrazu",
		hint: "Plik z przeglądarki multimediów (multimedia lokalne, Image upload i inne źródła będące plikiem na tym serwerze), encja kamery lub obrazu albo adres internetowy. Strumieni i usług online nie można narysować.",
		unsupported: "To nie adres internetowy, encja kamery lub obrazu, źródło multimediów ani plik z /local lub /media.",
		empty: "Brak obrazu"
	},
	colors: {
		clear: "Wyczyść kolor",
		none: "Brak",
		accent: "Akcent",
		gray: (e) => `Szary ${e}`,
		replacementFor: (e) => `Zamiennik dla: ${e}`,
		names: {
			black: "Czarny",
			white: "Biały",
			red: "Czerwony",
			yellow: "Żółty",
			blue: "Niebieski",
			green: "Zielony",
			orange: "Pomarańczowy"
		}
	},
	palettes: {
		bw: "Czarny / biały",
		bwr: "Czarny / biały / czerwony",
		bwy: "Czarny / biały / żółty",
		bwry: "Czarny / biały / czerwony / żółty",
		spectra6: "Spectra 6 · czarny / biały / czerwony / żółty / niebieski / zielony",
		seven_color: "Siedem kolorów · Spectra 6 i pomarańczowy",
		grayscale4: "Skala szarości · 4 poziomy",
		grayscale16: "Skala szarości · 16 poziomów"
	},
	basic: {
		modeTitle: "Edytor",
		basic: "Podstawowy",
		basicHint: "Siatka regionów, w każdym widżet.",
		advanced: "Zaawansowany",
		advancedHint: "Każdy element ustawiasz swobodnie.",
		badgeBasic: "Podstawowy",
		badgeAdvanced: "Zaawansowany",
		stepsLabel: "Kroki edytora",
		stepLayout: "Układ",
		stepWidgets: "Widżety",
		widgetsHeading: "Widżety",
		layoutTitle: "Układ",
		layoutHeading: "Regiony",
		readyMadeHeading: "Gotowe układy",
		readyMade: {
			"one-region": "Jeden region",
			"two-columns": "Dwie kolumny",
			"two-rows": "Dwa wiersze",
			"three-columns": "Trzy kolumny",
			"three-rows": "Trzy wiersze",
			"two-by-two": "Dwa na dwa",
			"large-top": "Duży u góry",
			"large-bottom": "Duży na dole",
			"large-left": "Duży po lewej",
			"large-right": "Duży po prawej"
		},
		leftOutTitle: (e) => `${e} ${Cu(e, "widżet się nie mieści", "widżety się nie mieszczą", "widżetów się nie mieści")}`,
		leftOutBody: (e) => e === 1 ? "Nowy układ ma za mało regionów. Ten widżet zostanie usunięty. Możesz go przywrócić poleceniem Cofnij." : "Nowy układ ma za mało regionów. Te widżety zostaną usunięte. Możesz je przywrócić poleceniem Cofnij.",
		changeLayout: "Zmień układ",
		gridHeading: "Siatka",
		columns: "Kolumny",
		rows: "Wiersze",
		gap: "Odstęp",
		regionsHeading: "Regiony",
		regionsHint: "Kliknij jedną komórkę, potem drugą, aby połączyć komórki między nimi w region. Kliknij region dwukrotnie, aby go usunąć.",
		joinStarted: "Kliknij drugą komórkę, aby zakończyć region.",
		joinInvalid: "To przecięłoby region na pół.",
		cancelJoin: "Anuluj",
		regionCount: (e) => `${e} ${Cu(e, "region", "regiony", "regionów")}`,
		cell: (e, t) => `Komórka w wierszu ${e} i kolumnie ${t}`,
		regionSize: (e, t) => `region ${e}×${t}`,
		region: (e) => `Region ${e}`,
		emptyRegion: "Pusty region",
		emptyRegionHint: "Wybierz widżet z listy.",
		moveHere: "Przenieś tutaj",
		swapWith: (e) => `Zamień z: ${e}`,
		movedTo: (e, t) => `${e} jest teraz w regionie ${t}`,
		swapped: (e, t, n, r) => `${e} jest teraz w regionie ${t}, ${n} w regionie ${r}`,
		noEmptyRegion: "Każdy region ma już widżet.",
		layoutStepHint: "Najpierw narysuj regiony, potem wypełnij je na karcie Widżety.",
		widgetsStepHint: "Przeciągnij widżet do regionu albo kliknij go, aby wypełnić zaznaczony region."
	}
}, Tu = "en", Eu = {
	de: Su,
	pl: wu
}, Du = (e) => typeof e == "object" && !!e, Ou = (e, t) => {
	for (let [n, r] of Object.entries(t)) {
		let t = e[n];
		Du(r) && Du(t) ? Ou(t, r) : e[n] = r;
	}
}, ku = (e) => Object.fromEntries(Object.entries(e).map(([e, t]) => [e, Du(t) ? ku(t) : t])), Au = ku(A), ju = (e) => e.split("-", 1)[0]?.toLowerCase() || Tu, Mu = (e) => {
	Ou(A, Au);
	let t = Eu[ju(e)];
	t && Ou(A, t);
}, Nu = 32, Pu = 256, Fu = () => {
	let e = A.inspector;
	return [
		{
			key: "enabled",
			label: e.backgroundEnabled,
			shape: "boolean",
			section: "appearance",
			default: !1
		},
		{
			key: "fill",
			label: e.backgroundFill,
			shape: "color",
			section: "appearance",
			nullable: !0
		},
		{
			key: "outline",
			label: e.backgroundOutline,
			shape: "color",
			section: "appearance",
			default: "black"
		},
		{
			key: "width",
			label: e.backgroundWidth,
			shape: "number",
			section: "appearance",
			unit: "px",
			min: 0,
			max: Nu,
			default: 1
		},
		{
			key: "radius",
			label: e.backgroundRadius,
			shape: "number",
			section: "appearance",
			unit: "px",
			min: 0,
			max: Pu,
			default: 0
		}
	];
}, Iu = (e) => {
	let t = e.background ?? Dc();
	return {
		enabled: e.background !== null,
		fill: t.fill,
		outline: t.outline,
		width: t.width,
		radius: t.radius
	};
}, Lu = (e, t, n) => typeof e != "number" || !Number.isFinite(e) ? t : Math.min(n, Math.max(0, Math.round(e))), Ru = (e) => {
	if (e.enabled !== !0) return null;
	let t = Dc(), n = "fill" in e ? e.fill : t.fill;
	return {
		fill: typeof n == "string" ? n : null,
		outline: typeof e.outline == "string" ? e.outline : t.outline,
		width: Lu(e.width, t.width, Nu),
		radius: Lu(e.radius, t.radius, Pu)
	};
}, zu = (e, t) => ee(e.items, t).filter((n) => !d(e.items, n).some((e) => t.includes(e.id))), Bu = (e, t) => {
	let n = zu(e, t), r = n.flatMap((t) => {
		let n = s(e.items, t);
		if (!n) return [];
		let r = structuredClone(n.item);
		return eu(e.items, t) || w(r, n.offset.x, n.offset.y), [r];
	});
	return nu(e.items, n) ? {
		items: r,
		source: structuredClone(e)
	} : { items: r };
}, Vu = ({ items: e, source: t }, n) => ({ items: t ? e.flatMap(({ id: e }) => iu(t.items, e, n) ?? []) : e }), Hu = (e, n) => {
	if (e.id = Tc(), e.name = Cc(n, Sc(e)), n.push(e), t(e)) for (let t of e.children) Hu(t, n);
}, Uu = (e, t) => {
	let n = t.at(-1), r = n ? s(e.items, n) : void 0;
	return r ? r.item.kind === "container" && !r.item.grouped ? { parentId: r.item.id } : {
		parentId: r.parent?.id,
		afterId: r.item.id
	} : {};
}, Wu = (e, n) => {
	let r = n ? s(e.items, n)?.item : void 0;
	return r && t(r) ? r.children : e.items;
}, Gu = (e, { afterId: t }) => {
	let n = e.findIndex(({ id: e }) => e === t);
	return n >= 0 ? n + 1 : e.length;
}, Ku = (e, t, { parentId: n }) => {
	if (!n) return t.source !== void 0;
	let i = s(e.items, n)?.item;
	return i && r(i) ? !1 : t.source !== void 0 || nu(e.items, [n]);
}, qu = (e) => e.items.length > 0 ? kc(e.items.map((e) => C(e))) : void 0, Ju = (e, t, n, r, i, a = {}) => {
	let o = qu(t);
	if (!o) return [];
	let s = "anchor" in r ? {
		x: r.anchor.x - o.x,
		y: r.anchor.y - o.y
	} : r.delta, c = ae(e.items, n.parentId, a), u = l(e.items), d = t.items.map((t) => {
		let n = structuredClone(t);
		return w(n, s.x - c.x, s.y - c.y), su(n, e.display, i), Hu(n, u), n;
	}), f = Wu(e, n.parentId);
	return f.splice(Gu(f, n), 0, ...d), d.map(({ id: e }) => e);
}, Yu = (e, { items: t, source: n }, r, i) => {
	if (!r.parentId) return [];
	let a = l(e.items), o = t.map((e) => {
		let t = structuredClone(e);
		return Hu(t, a), lu(n?.items ?? [], e.id, t);
	}), s = Gu(Wu(e, r.parentId), r);
	return Zl(e, o, r.parentId, s, i) ? [] : o.map(({ item: e }) => e.id);
}, Xu = (e, t, n) => {
	let r = l(e.items);
	return zu(e, t).flatMap((t) => {
		let i = s(e.items, t);
		if (!i) return [];
		let a = structuredClone(i.item);
		return eu(e.items, t) || (w(a, 8, 8), su(a, e.display, n)), Hu(a, r), i.siblings.splice(i.siblings.indexOf(i.item) + 1, 0, a), [a.id];
	});
}, Zu = (e, t, n, r, i, a) => {
	let o = t.flatMap((t) => {
		let n = s(e.items, t);
		return n && !n.item.locked && a(n.item) ? [n] : [];
	});
	if (o.length === 0) return !1;
	let c = o.map((e) => ({
		x: C(e.item).x + e.offset.x,
		y: C(e.item).y + e.offset.y,
		width: C(e.item).width,
		height: C(e.item).height
	})), l = Math.min(...c.map((e) => e.x)), u = Math.min(...c.map((e) => e.y)), d = Math.max(...c.map((e) => e.x + e.width)), f = Math.max(...c.map((e) => e.y + e.height)), p = Math.min(Math.max(n, i.x - (d - l) - l), i.x + i.width - l), m = Math.min(Math.max(r, i.y - (f - u) - u), i.y + i.height - u);
	if (p === 0 && m === 0) return !1;
	for (let { item: e } of o) w(e, p, m);
	return !0;
}, Qu = 180, $u = 360, ed = (e) => e.type !== "debug_grid", td = (e) => e.kind !== "primitive" || !ed(e.primitive) ? 0 : e.primitive.rotation ?? 0, nd = (e) => ({
	x: e.x + e.width / 2,
	y: e.y + e.height / 2
}), rd = (e, t) => {
	let n = nd(e);
	if (!t) return n;
	let r = nd(t.box);
	return {
		x: n.x + t.pivot.x - r.x,
		y: n.y + t.pivot.y - r.y
	};
}, id = (e, t) => ({
	x: e.width > 0 ? (t.x - e.x) / e.width * 100 : 50,
	y: e.height > 0 ? (t.y - e.y) / e.height * 100 : 50
}), ad = (e) => {
	let t = ((e + Qu) % $u + $u) % $u - Qu;
	return t === -180 ? Qu : t;
}, od = (e, t) => Math.atan2(t.y - e.y, t.x - e.x) * Qu / Math.PI, sd = (e, t, n, r, i) => {
	let a = e + od(t, r) - od(t, n);
	return ad(i ? Math.round(a / 15) * 15 : Math.round(a));
}, cd = (e) => e === 0 ? null : e, ld = (e, t) => ed(e.primitive) ? {
	...e,
	primitive: {
		...e.primitive,
		rotation: cd(t)
	}
} : e, ud = {
	position: [],
	handles: [],
	scalingBlockedBy: []
}, dd = (e, t, n) => {
	let r = e.primitive;
	if (!at(r)) return t;
	let i = t === "x" ? r.x_start > r.x_end : r.y_start > r.y_end;
	return `${t}_${(n === "start" ? !i : i) ? "start" : "end"}`;
}, fd = (e, t) => [
	...t.includes("w") ? [dd(e, "x", "start")] : [],
	...t.includes("e") ? [dd(e, "x", "end")] : [],
	...t.includes("n") ? [dd(e, "y", "start")] : [],
	...t.includes("s") ? [dd(e, "y", "end")] : []
], pd = (e) => e.geometry === "box" || e.geometry === "line", md = (e, t) => {
	let n = new Set(Object.keys(e.expressions ?? {}));
	n.delete(Le);
	let r = t.fields.filter((e) => e.section === "layout" && e.key !== "rotation" && n.has(e.key)), i = t.fields.filter((e) => e.shape === "points" && n.has(e.key)), a = [...r.filter((e) => e.shape === "coordinate"), ...i].map((e) => e.key);
	return pd(t) ? {
		position: a,
		handles: qe.filter((t) => fd(e, t).some((e) => n.has(e))),
		scalingBlockedBy: []
	} : {
		position: a,
		handles: r.some((e) => e.shape !== "coordinate") || i.length > 0 ? [...qe] : [],
		scalingBlockedBy: []
	};
}, hd = (e, t) => {
	let n = vd(e, t);
	return n.position.length > 0 || n.handles.length > 0;
}, gd = (e) => e.flatMap((e) => t(e) ? r(e) ? [] : gd(e.children) : [e]), _d = (e, t) => {
	let n = gd(e.children).filter((e) => hd(e, t));
	return {
		position: [],
		handles: n.length > 0 ? [...qe] : [],
		scalingBlockedBy: n.map((e) => e.name)
	};
}, vd = (e, t) => {
	if (e.kind === "container") return e.grouped ? _d(e, t) : ud;
	if (e.kind !== "primitive") return ud;
	let n = Ro(e, t);
	return n ? md(e, n) : ud;
}, yd = .25, bd = .95, xd = 32, Sd = 1.2, Cd = {
	zoom: 1,
	panX: 0,
	panY: 0
}, wd = (e, t) => ({
	...e,
	zoom: S(t, yd, 5)
}), Td = (e, t, n) => {
	let r = S(e.zoom * t, yd, 5), i = r / e.zoom;
	return {
		zoom: r,
		panX: n.x - i * (n.x - e.panX),
		panY: n.y - i * (n.y - e.panY)
	};
}, Ed = (e, t) => Td(e, t === 1 ? Sd : 1 / Sd, {
	x: 0,
	y: 0
}), Dd = (e, t, n) => ({
	...e,
	panX: e.panX + t,
	panY: e.panY + n
}), Od = (e, t) => ({
	zoom: S(bd * Math.min((e.width - xd) / t.width, (e.height - xd) / t.height), yd, 5),
	panX: 0,
	panY: 0
}), kd = (e, t) => Math.abs(e.zoom - t.zoom) < .005 && Math.abs(e.panX - t.panX) < 1 && Math.abs(e.panY - t.panY) < 1, Ad = (e, t, n) => {
	let r = Od(t, n);
	return kd(e, r) ? Cd : r;
}, jd = 16, Md = 800, Nd = (e, t) => t === 1 ? e * jd : t === 2 ? e * Md : e, Pd = .0032, Fd = 120, Id = 1.2, Ld = (e) => Math.exp(-e * Pd * (1 + Math.min(Id, Math.abs(e) / Fd))), Rd = (e, t, n, r = !0) => {
	let i = Nd(t.deltaY, t.deltaMode ?? 0);
	return t.ctrlKey || t.metaKey || !r ? Td(e, Ld(i), n) : Dd(e, -Nd(t.deltaX, t.deltaMode ?? 0), -i);
}, zd = 6e4, Bd = (e) => e.split(".", 1)[0] ?? "", Vd = (e, t) => [.../* @__PURE__ */ new Set([...Object.keys(e), ...Object.keys(t)])].filter((n) => e[n] !== t[n]), Hd = (e, t, n) => {
	if (!t || !n || t === n) return !1;
	let r = Vd(t, n);
	return e.allStates ? r.length > 0 : r.some((t) => e.entities.includes(t) || e.domains.includes(Bd(t)));
}, Ud = globalThis, Wd = Ud.ShadowRoot && (Ud.ShadyCSS === void 0 || Ud.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, Gd = Symbol(), Kd = /* @__PURE__ */ new WeakMap(), qd = class {
	constructor(e, t, n) {
		if (this._$cssResult$ = !0, n !== Gd) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, t = this.t;
		if (Wd && e === void 0) {
			let n = t !== void 0 && t.length === 1;
			n && (e = Kd.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), n && Kd.set(t, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, Jd = (e) => new qd(typeof e == "string" ? e : e + "", void 0, Gd), N = (e, ...t) => new qd(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, Gd), Yd = (e, t) => {
	if (Wd) e.adoptedStyleSheets = t.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let n of t) {
		let t = document.createElement("style"), r = Ud.litNonce;
		r !== void 0 && t.setAttribute("nonce", r), t.textContent = n.cssText, e.appendChild(t);
	}
}, Xd = Wd ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return Jd(t);
})(e) : e, { is: Zd, defineProperty: Qd, getOwnPropertyDescriptor: $d, getOwnPropertyNames: ef, getOwnPropertySymbols: tf, getPrototypeOf: nf } = Object, rf = globalThis, af = rf.trustedTypes, of = af ? af.emptyScript : "", sf = rf.reactiveElementPolyfillSupport, cf = (e, t) => e, lf = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? of : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, uf = (e, t) => !Zd(e, t), df = {
	attribute: !0,
	type: String,
	converter: lf,
	reflect: !1,
	useDefault: !1,
	hasChanged: uf
};
Symbol.metadata ??= Symbol("metadata"), rf.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var ff = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = df) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && Qd(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = $d(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? df;
	}
	static _$Ei() {
		if (this.hasOwnProperty(cf("elementProperties"))) return;
		let e = nf(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(cf("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(cf("properties"))) {
			let e = this.properties, t = [...ef(e), ...tf(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(Xd(e));
		} else e !== void 0 && t.push(Xd(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
	}
	addController(e) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this._$EO?.delete(e);
	}
	_$E_() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return Yd(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? lf : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? lf : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? uf)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
ff.elementStyles = [], ff.shadowRootOptions = { mode: "open" }, ff[cf("elementProperties")] = /* @__PURE__ */ new Map(), ff[cf("finalized")] = /* @__PURE__ */ new Map(), sf?.({ ReactiveElement: ff }), (rf.reactiveElementVersions ??= []).push("2.1.2");
//#endregion
//#region node_modules/lit-html/lit-html.js
var pf = globalThis, mf = (e) => e, hf = pf.trustedTypes, gf = hf ? hf.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, _f = "$lit$", vf = `lit$${Math.random().toFixed(9).slice(2)}$`, yf = "?" + vf, bf = `<${yf}>`, xf = document, Sf = () => xf.createComment(""), Cf = (e) => e === null || typeof e != "object" && typeof e != "function", wf = Array.isArray, Tf = (e) => wf(e) || typeof e?.[Symbol.iterator] == "function", Ef = "[ 	\n\f\r]", Df = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Of = /-->/g, kf = />/g, Af = RegExp(`>|${Ef}(?:([^\\s"'>=/]+)(${Ef}*=${Ef}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), jf = /'/g, Mf = /"/g, Nf = /^(?:script|style|textarea|title)$/i, Pf = (e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}), P = Pf(1), Ff = Pf(2), If = Symbol.for("lit-noChange"), F = Symbol.for("lit-nothing"), Lf = /* @__PURE__ */ new WeakMap(), Rf = xf.createTreeWalker(xf, 129);
function zf(e, t) {
	if (!wf(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return gf === void 0 ? t : gf.createHTML(t);
}
var Bf = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = Df;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === Df ? c[1] === "!--" ? o = Of : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = Af) : (Nf.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = Af) : o = kf : o === Af ? c[0] === ">" ? (o = i ?? Df, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? Af : c[3] === "\"" ? Mf : jf) : o === Mf || o === jf ? o = Af : o === Of || o === kf ? o = Df : (o = Af, i = void 0);
		let d = o === Af && e[t + 1].startsWith("/>") ? " " : "";
		a += o === Df ? n + bf : l >= 0 ? (r.push(s), n.slice(0, l) + _f + n.slice(l) + vf + d) : n + vf + (l === -2 ? t : d);
	}
	return [zf(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, Vf = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = Bf(t, n);
		if (this.el = e.createElement(l, r), Rf.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = Rf.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(_f)) {
					let t = u[o++], n = i.getAttribute(e).split(vf), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? Kf : r[1] === "?" ? qf : r[1] === "@" ? Jf : Gf
					}), i.removeAttribute(e);
				} else e.startsWith(vf) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (Nf.test(i.tagName)) {
					let e = i.textContent.split(vf), t = e.length - 1;
					if (t > 0) {
						i.textContent = hf ? hf.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], Sf()), Rf.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], Sf());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === yf) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(vf, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += vf.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = xf.createElement("template");
		return n.innerHTML = e, n;
	}
};
function Hf(e, t, n = e, r) {
	if (t === If) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = Cf(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = Hf(e, i._$AS(e, t.values), i, r)), t;
}
var Uf = class {
	constructor(e, t) {
		this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(e) {
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? xf).importNode(t, !0);
		Rf.currentNode = r;
		let i = Rf.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new Wf(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new Yf(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = Rf.nextNode(), a++);
		}
		return Rf.currentNode = xf, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, Wf = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = F, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = Hf(this, e, t), Cf(e) ? e === F || e == null || e === "" ? (this._$AH !== F && this._$AR(), this._$AH = F) : e !== this._$AH && e !== If && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? Tf(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== F && Cf(this._$AH) ? this._$AA.nextSibling.data = e : this.T(xf.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = Vf.createElement(zf(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new Uf(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = Lf.get(e.strings);
		return t === void 0 && Lf.set(e.strings, t = new Vf(e)), t;
	}
	k(t) {
		wf(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(Sf()), this.O(Sf()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = mf(e).nextSibling;
			mf(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, Gf = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = F, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = F;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = Hf(this, e, t, 0), a = !Cf(e) || e !== this._$AH && e !== If, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = Hf(this, r[n + o], t, o), s === If && (s = this._$AH[o]), a ||= !Cf(s) || s !== this._$AH[o], s === F ? e = F : e !== F && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === F ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, Kf = class extends Gf {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === F ? void 0 : e;
	}
}, qf = class extends Gf {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== F);
	}
}, Jf = class extends Gf {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = Hf(this, e, t, 0) ?? F) === If) return;
		let n = this._$AH, r = e === F && n !== F || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== F && (n === F || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, Yf = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		Hf(this, e);
	}
}, Xf = {
	M: _f,
	P: vf,
	A: yf,
	C: 1,
	L: Bf,
	R: Uf,
	D: Tf,
	V: Hf,
	I: Wf,
	H: Gf,
	N: qf,
	U: Jf,
	B: Kf,
	F: Yf
}, Zf = pf.litHtmlPolyfillSupport;
Zf?.(Vf, Wf), (pf.litHtmlVersions ??= []).push("3.3.3");
var Qf = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new Wf(t.insertBefore(Sf(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, $f = globalThis, I = class extends ff {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Qf(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return If;
	}
};
I._$litElement$ = !0, I.finalized = !0, $f.litElementHydrateSupport?.({ LitElement: I });
var ep = $f.litElementPolyfillSupport;
ep?.({ LitElement: I }), ($f.litElementVersions ??= []).push("4.2.2");
//#endregion
//#region node_modules/@lit/reactive-element/decorators/custom-element.js
var L = (e) => (t, n) => {
	n === void 0 ? customElements.define(e, t) : n.addInitializer(() => {
		customElements.define(e, t);
	});
}, tp = {
	attribute: !0,
	type: String,
	converter: lf,
	reflect: !1,
	hasChanged: uf
}, np = (e = tp, t, n) => {
	let { kind: r, metadata: i } = n, a = globalThis.litPropertyMetadata.get(i);
	if (a === void 0 && globalThis.litPropertyMetadata.set(i, a = /* @__PURE__ */ new Map()), r === "setter" && ((e = Object.create(e)).wrapped = !0), a.set(n.name, e), r === "accessor") {
		let { name: r } = n;
		return {
			set(n) {
				let i = t.get.call(this);
				t.set.call(this, n), this.requestUpdate(r, i, e, !0, n);
			},
			init(t) {
				return t !== void 0 && this.C(r, void 0, e, t), t;
			}
		};
	}
	if (r === "setter") {
		let { name: r } = n;
		return function(n) {
			let i = this[r];
			t.call(this, n), this.requestUpdate(r, i, e, !0, n);
		};
	}
	throw Error("Unsupported decorator location: " + r);
};
function R(e) {
	return (t, n) => typeof n == "object" ? np(e, t, n) : ((e, t, n) => {
		let r = t.hasOwnProperty(n);
		return t.constructor.createProperty(n, e), r ? Object.getOwnPropertyDescriptor(t, n) : void 0;
	})(e, t, n);
}
//#endregion
//#region node_modules/@lit/reactive-element/decorators/state.js
function z(e) {
	return R({
		...e,
		state: !0,
		attribute: !1
	});
}
//#endregion
//#region node_modules/@lit/reactive-element/decorators/base.js
var rp = (e, t, n) => (n.configurable = !0, n.enumerable = !0, Reflect.decorate && typeof t != "object" && Object.defineProperty(e, t, n), n);
//#endregion
//#region node_modules/@lit/reactive-element/decorators/query.js
function B(e, t) {
	return (n, r, i) => {
		let a = (t) => t.renderRoot?.querySelector(e) ?? null;
		if (t) {
			let { get: e, set: t } = typeof r == "object" ? n : i ?? (() => {
				let e = Symbol();
				return {
					get() {
						return this[e];
					},
					set(t) {
						this[e] = t;
					}
				};
			})();
			return rp(n, r, { get() {
				let n = e.call(this);
				return n === void 0 && (n = a(this), (n !== null || this.hasUpdated) && t.call(this, n)), n;
			} });
		}
		return rp(n, r, { get() {
			return a(this);
		} });
	};
}
//#endregion
//#region node_modules/@lit/reactive-element/decorators/query-all.js
var ip;
function ap(e) {
	return (t, n) => rp(t, n, { get() {
		return (this.renderRoot ?? (ip ??= document.createDocumentFragment())).querySelectorAll(e);
	} });
}
//#endregion
//#region node_modules/lit-html/directive.js
var op = {
	ATTRIBUTE: 1,
	CHILD: 2,
	PROPERTY: 3,
	BOOLEAN_ATTRIBUTE: 4,
	EVENT: 5,
	ELEMENT: 6
}, sp = (e) => (...t) => ({
	_$litDirective$: e,
	values: t
}), cp = class {
	constructor(e) {}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AT(e, t, n) {
		this._$Ct = e, this._$AM = t, this._$Ci = n;
	}
	_$AS(e, t) {
		return this.update(e, t);
	}
	update(e, t) {
		return this.render(...t);
	}
}, lp = "important", up = " !" + lp, V = sp(class extends cp {
	constructor(e) {
		if (super(e), e.type !== op.ATTRIBUTE || e.name !== "style" || e.strings?.length > 2) throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.");
	}
	render(e) {
		return Object.keys(e).reduce((t, n) => {
			let r = e[n];
			return r == null ? t : t + `${n = n.includes("-") ? n : n.replace(/(?:^(webkit|moz|ms|o)|)(?=[A-Z])/g, "-$&").toLowerCase()}:${r};`;
		}, "");
	}
	update(e, [t]) {
		let { style: n } = e.element;
		if (this.ft === void 0) return this.ft = new Set(Object.keys(t)), this.render(t);
		for (let e of this.ft) t[e] ?? (this.ft.delete(e), e.includes("-") ? n.removeProperty(e) : n[e] = null);
		for (let e in t) {
			let r = t[e];
			if (r != null) {
				this.ft.add(e);
				let t = typeof r == "string" && r.endsWith(up);
				e.includes("-") || t ? n.setProperty(e, t ? r.slice(0, -11) : r, t ? lp : "") : n[e] = r;
			}
		}
		return If;
	}
}), dp = {
	align: {
		selection: 2,
		parent: 1
	},
	distribute: {
		selection: 3,
		parent: 2
	}
}, fp = (e, t) => t === 1 ? "parent" : e, pp = {
	left: {
		axis: "x",
		fraction: 0
	},
	center: {
		axis: "x",
		fraction: .5
	},
	right: {
		axis: "x",
		fraction: 1
	},
	top: {
		axis: "y",
		fraction: 0
	},
	middle: {
		axis: "y",
		fraction: .5
	},
	bottom: {
		axis: "y",
		fraction: 1
	}
}, mp = (e, t) => t === "x" ? e.x : e.y, hp = (e, t) => t === "x" ? e.width : e.height, gp = (e, t) => mp(e, t) + hp(e, t), _p = (e, t, n) => ({
	id: e,
	dx: t === "x" ? n : 0,
	dy: t === "y" ? n : 0
}), vp = (e, t) => {
	let { parent: n, offset: r } = t;
	return n ? {
		x: r.x,
		y: r.y,
		width: n.width,
		height: n.height
	} : un(e);
}, yp = (e, t, n) => {
	let r = new Set(t);
	return [...r].flatMap((t) => {
		let i = s(e.items, t);
		return !i || i.item.locked || !n.movable(i.item) || bp(e, t, r) ? [] : [{
			id: t,
			box: p(C(i.item, n.measure(i.item)), i.offset),
			area: vp(e, i)
		}];
	});
}, bp = (e, t, n) => {
	let r = s(e.items, t)?.parent;
	for (; r;) {
		if (n.has(r.id)) return !0;
		r = s(e.items, r.id)?.parent;
	}
	return !1;
}, xp = (e) => e.filter((e) => e.dx !== 0 || e.dy !== 0), Sp = (e, t, n, r) => {
	let i = yp(e, t, r), a = fp(r.target, i.length);
	if (i.length < dp.align[a]) return [];
	let { axis: o, fraction: s } = pp[n], c = kc(i.map((e) => e.box));
	return xp(i.map((e) => {
		let t = a === "parent" ? e.area : c, n = hp(t, o) - hp(e.box, o), r = mp(t, o) + n * s;
		return _p(e.id, o, Math.round(r - mp(e.box, o)));
	}));
}, Cp = (e, t) => {
	let [n, ...r] = t.map((e) => e.area);
	return r.every((e) => e.x === n.x && e.y === n.y && e.width === n.width && e.height === n.height) ? n : un(e);
}, wp = (e, t, n, r) => {
	let i = yp(e, t, r);
	if (i.length < dp.distribute[r.target]) return [];
	let a = n === "horizontal" ? "x" : "y", o = [...i].sort((e, t) => mp(e.box, a) - mp(t.box, a) || gp(e.box, a) - gp(t.box, a)), s = r.target === "parent" ? Cp(e, i) : kc(i.map((e) => e.box)), c = o.reduce((e, t) => e + hp(t.box, a), 0), l = (hp(s, a) - c) / (o.length - 1), u = 0;
	return xp(o.map((e, t) => {
		let n = Math.round(mp(s, a) + u + l * t);
		return u += hp(e.box, a), _p(e.id, a, n - mp(e.box, a));
	}));
}, Tp = (e, t) => {
	for (let n of t) {
		let t = s(e.items, n.id);
		t && w(t.item, n.dx, n.dy);
	}
}, Ep = (e) => ({
	canUndo: !1,
	canRedo: !1,
	item: e,
	targets: [e],
	canGroup: e.kind === "container" && !e.grouped,
	canUngroup: e.kind === "container" && e.grouped,
	canEnter: e.kind === "container" && e.grouped
}), Dp = (e) => e.targets ?? (e.item ? [e.item] : []), Op = (e) => Dp(e).length > 0, kp = ({ item: e, policy: t }) => e !== void 0 && !!t?.isInOrder(e.id), Ap = (e) => Dp(e).filter((e) => !e.locked).length, jp = (e) => {
	let t = Ap(e), n = fp(e.alignTo ?? "selection", t);
	return t >= dp.align[n];
}, Mp = (e) => Ap(e) >= dp.distribute[e.alignTo ?? "selection"], Np = (e, t) => {
	let n = Dp(e).map((e) => e.id);
	n.length > 0 && t(n);
}, Pp = {
	left: {
		key: "ArrowLeft",
		icon: "mdi:arrow-left"
	},
	right: {
		key: "ArrowRight",
		icon: "mdi:arrow-right"
	},
	up: {
		key: "ArrowUp",
		icon: "mdi:arrow-up"
	},
	down: {
		key: "ArrowDown",
		icon: "mdi:arrow-down"
	}
}, Fp = () => Object.keys(Pp).flatMap((e) => [!1, !0].map((t) => ({
	id: t ? `nudge-${e}-snap` : `nudge-${e}`,
	group: "arrange",
	label: ({ basic: n }) => n && !t ? A.commands.moveToRegion[e] : A.commands.nudge[e],
	icon: () => Pp[e].icon,
	shortcuts: [{
		key: Pp[e].key,
		shift: t
	}],
	isEnabled: (e) => Op(e) && (!e.basic || !!e.fillingRegions),
	ignoresRepeat: ({ basic: e }) => !!e,
	isRelevant: () => !1,
	run: (n, r) => Np(n, (n) => r.nudge(n, e, t))
}))), Ip = {
	left: "mdi:align-horizontal-left",
	center: "mdi:align-horizontal-center",
	right: "mdi:align-horizontal-right",
	top: "mdi:align-vertical-top",
	middle: "mdi:align-vertical-center",
	bottom: "mdi:align-vertical-bottom"
}, Lp = {
	horizontal: "mdi:arrow-expand-horizontal",
	vertical: "mdi:arrow-expand-vertical"
}, Rp = () => Object.keys(Ip).map((e) => ({
	id: `align-${e}`,
	group: "arrange",
	label: () => A.commands.align[e],
	icon: () => Ip[e],
	shortcuts: [],
	isEnabled: jp,
	run: (t, n) => Np(t, (t) => n.align(t, e))
})), zp = () => Object.keys(Lp).map((e) => ({
	id: `distribute-${e}`,
	group: "arrange",
	label: () => A.commands.distribute[e],
	icon: () => Lp[e],
	shortcuts: [],
	isEnabled: Mp,
	run: (t, n) => Np(t, (t) => n.distribute(t, e))
})), Bp = [
	{
		id: "undo",
		group: "history",
		label: () => A.commands.undo,
		icon: () => "mdi:undo",
		shortcuts: [{
			key: "z",
			mod: !0
		}],
		isEnabled: (e) => e.canUndo,
		run: (e, t) => t.undo()
	},
	{
		id: "redo",
		group: "history",
		label: () => A.commands.redo,
		icon: () => "mdi:redo",
		shortcuts: [{
			key: "z",
			mod: !0,
			shift: !0
		}, {
			key: "y",
			mod: !0
		}],
		isEnabled: (e) => e.canRedo,
		run: (e, t) => t.redo()
	},
	{
		id: "delete-item",
		group: "edit",
		label: () => A.commands.delete,
		icon: () => "mdi:delete-outline",
		shortcuts: [{ key: "Delete" }, { key: "Backspace" }],
		isEnabled: Op,
		run: (e, t) => Np(e, (e) => t.requestDelete(e))
	},
	{
		id: "toggle-hidden",
		group: "edit",
		label: ({ item: e }) => e?.hidden ? A.commands.show : A.commands.hide,
		icon: ({ item: e }) => e?.hidden ? "mdi:eye-off-outline" : "mdi:eye-outline",
		shortcuts: [],
		isEnabled: Op,
		run: (e, t) => Np(e, (e) => t.toggleFlag(e, "hidden"))
	},
	{
		id: "toggle-locked",
		group: "edit",
		label: ({ item: e }) => e?.locked ? A.commands.unlock : A.commands.lock,
		icon: ({ item: e }) => e?.locked ? "mdi:lock" : "mdi:lock-open-variant-outline",
		shortcuts: [],
		isEnabled: Op,
		run: (e, t) => Np(e, (e) => t.toggleFlag(e, "locked"))
	},
	{
		id: "copy",
		group: "edit",
		label: () => A.commands.copy,
		icon: () => "mdi:content-copy",
		shortcuts: [{
			key: "c",
			mod: !0
		}],
		isEnabled: Op,
		run: (e, t) => Np(e, (e) => t.copy(e))
	},
	{
		id: "cut",
		group: "edit",
		label: () => A.commands.cut,
		icon: () => "mdi:content-cut",
		shortcuts: [{
			key: "x",
			mod: !0
		}],
		isEnabled: Op,
		run: (e, t) => Np(e, (e) => t.cut(e))
	},
	{
		id: "paste",
		group: "edit",
		label: () => A.commands.paste,
		icon: () => "mdi:content-paste",
		shortcuts: [{
			key: "v",
			mod: !0
		}],
		isEnabled: (e) => !!e.canPaste,
		run: (e, t) => t.paste()
	},
	{
		id: "paste-here",
		group: "edit",
		label: () => A.commands.pasteHere,
		icon: () => "mdi:content-paste",
		shortcuts: [],
		isEnabled: (e) => !!e.canPaste,
		run: (e, t) => t.pasteHere()
	},
	{
		id: "duplicate",
		group: "edit",
		label: () => A.commands.duplicate,
		icon: () => "mdi:content-duplicate",
		shortcuts: [{
			key: "d",
			mod: !0
		}],
		isEnabled: Op,
		run: (e, t) => Np(e, (e) => t.duplicate(e))
	},
	{
		id: "rename",
		group: "edit",
		label: () => A.commands.rename,
		icon: () => "mdi:pencil-outline",
		shortcuts: [{ key: "F2" }],
		isEnabled: (e) => e.item !== void 0,
		run: ({ item: e }, t) => {
			e && t.rename(e.id);
		}
	},
	{
		id: "bring-to-front",
		group: "arrange",
		label: (e) => kp(e) ? A.commands.moveToEnd : A.commands.bringToFront,
		icon: (e) => kp(e) ? "mdi:page-last" : "mdi:arrange-bring-to-front",
		shortcuts: [],
		isEnabled: Op,
		run: (e, t) => Np(e, (e) => t.arrange(e, "front"))
	},
	{
		id: "send-to-back",
		group: "arrange",
		label: (e) => kp(e) ? A.commands.moveToStart : A.commands.sendToBack,
		icon: (e) => kp(e) ? "mdi:page-first" : "mdi:arrange-send-to-back",
		shortcuts: [],
		isEnabled: Op,
		run: (e, t) => Np(e, (e) => t.arrange(e, "back"))
	},
	{
		id: "move-up",
		group: "arrange",
		label: (e) => kp(e) ? A.commands.moveUpInOrder : A.commands.moveUp,
		icon: () => "mdi:arrow-up",
		shortcuts: [{
			key: "ArrowUp",
			alt: !0
		}],
		isEnabled: Op,
		run: (e, t) => Np(e, (e) => t.arrange(e, "up"))
	},
	{
		id: "move-down",
		group: "arrange",
		label: (e) => kp(e) ? A.commands.moveDownInOrder : A.commands.moveDown,
		icon: () => "mdi:arrow-down",
		shortcuts: [{
			key: "ArrowDown",
			alt: !0
		}],
		isEnabled: Op,
		run: (e, t) => Np(e, (e) => t.arrange(e, "down"))
	},
	...Rp(),
	...zp(),
	...Fp(),
	{
		id: "group",
		group: "group",
		label: () => A.commands.group,
		icon: () => "mdi:group",
		shortcuts: [{
			key: "g",
			mod: !0
		}],
		isEnabled: (e) => !!e.canGroup,
		isRelevant: (e) => !!e.canGroup,
		run: (e, t) => Np(e, (e) => t.group(e))
	},
	{
		id: "ungroup",
		group: "group",
		label: () => A.commands.ungroup,
		icon: () => "mdi:ungroup",
		shortcuts: [{
			key: "g",
			mod: !0,
			shift: !0
		}],
		isEnabled: (e) => !!e.canUngroup,
		isRelevant: (e) => !!e.canUngroup,
		run: ({ item: e }, t) => {
			e && t.ungroup(e.id);
		}
	},
	{
		id: "enter-group",
		group: "group",
		label: () => A.commands.enterGroup,
		icon: () => "mdi:login-variant",
		shortcuts: [{ key: "Enter" }],
		isEnabled: (e) => !!e.canEnter,
		isRelevant: (e) => !!e.canEnter,
		run: ({ item: e }, t) => {
			e && t.enterGroup(e.id);
		}
	},
	{
		id: "exit-group",
		group: "group",
		label: () => A.commands.exitGroup,
		icon: () => "mdi:logout-variant",
		shortcuts: [{ key: "Escape" }],
		isEnabled: (e) => !!e.entered,
		isRelevant: (e) => !!e.entered,
		run: (e, t) => t.exitGroup()
	},
	{
		id: "deselect",
		group: "edit",
		label: () => A.commands.deselect,
		icon: () => "mdi:selection-off",
		shortcuts: [{ key: "Escape" }],
		isEnabled: Op,
		isRelevant: () => !1,
		run: (e, t) => t.deselect()
	},
	{
		id: "save",
		group: "view",
		label: () => A.commands.save,
		icon: () => "mdi:content-save-outline",
		shortcuts: [{
			key: "s",
			mod: !0
		}],
		anywhere: !0,
		isEnabled: (e) => !!e.dirty,
		run: (e, t) => t.save()
	},
	{
		id: "toggle-code",
		group: "view",
		label: () => A.commands.toggleCode,
		icon: () => "mdi:code-tags",
		shortcuts: [{
			key: "e",
			mod: !0
		}],
		anywhere: !0,
		isEnabled: () => !0,
		run: (e, t) => t.toggleCode()
	},
	{
		id: "zoom-in",
		group: "view",
		label: () => A.commands.zoomIn,
		icon: () => "mdi:magnify-plus-outline",
		shortcuts: [{
			key: "=",
			mod: !0
		}, {
			key: "+",
			mod: !0
		}],
		isEnabled: () => !0,
		run: (e, t) => t.zoom("in")
	},
	{
		id: "zoom-out",
		group: "view",
		label: () => A.commands.zoomOut,
		icon: () => "mdi:magnify-minus-outline",
		shortcuts: [{
			key: "-",
			mod: !0
		}],
		isEnabled: () => !0,
		run: (e, t) => t.zoom("out")
	},
	{
		id: "zoom-reset",
		group: "view",
		label: () => A.commands.zoomReset,
		icon: () => "mdi:magnify-scan",
		shortcuts: [{
			key: "0",
			mod: !0
		}],
		isEnabled: () => !0,
		run: (e, t) => t.zoom("reset")
	},
	{
		id: "show-shortcuts",
		group: "view",
		label: () => A.commands.showShortcuts,
		icon: () => "mdi:keyboard-outline",
		shortcuts: [{ key: "?" }],
		anywhere: !0,
		isEnabled: () => !0,
		run: (e, t) => t.showShortcuts()
	}
], Vp = /* @__PURE__ */ new Set([
	"undo",
	"redo",
	"delete-item",
	"deselect",
	"save",
	"toggle-code",
	"zoom-in",
	"zoom-out",
	"zoom-reset",
	"show-shortcuts",
	"nudge-left",
	"nudge-right",
	"nudge-up",
	"nudge-down"
]), Hp = (e, t) => t.basic ? Vp.has(e) : t.policy?.allows(e, Dp(t).map((e) => e.id)) ?? !0, Up = Bp.map((e) => ({
	...e,
	isEnabled: (t) => Hp(e.id, t) && e.isEnabled(t),
	run: (t, n) => {
		Hp(e.id, t) && e.run(t, n);
	}
})), Wp = (e) => Up.some((t) => t.id === e), Gp = (e) => {
	let t = Up.find((t) => t.id === e);
	if (!t) throw Error(`Unknown command ${e}`);
	return t;
}, Kp = (e, t) => {
	let n = t.ctrlKey || t.metaKey;
	return t.key.toLowerCase() === e.key.toLowerCase() && n === !!e.mod && (t.shiftKey === !!e.shift || qp(e)) && t.altKey === !!e.alt;
}, qp = (e) => e.key === "?" || e.key === "+", Jp = (e, t) => {
	let n = Up.filter((t) => t.shortcuts.some((t) => Kp(t, e)));
	return t ? n.find((e) => e.isEnabled(t)) : n[0];
}, Yp = {
	Delete: "Del",
	Backspace: "⌫",
	Escape: "Esc",
	ArrowLeft: "←",
	ArrowRight: "→",
	ArrowUp: "↑",
	ArrowDown: "↓"
}, Xp = (e, t) => {
	let n = Yp[e.key] ?? e.key.toUpperCase();
	return t ? `${e.alt ? "⌥" : ""}${e.mod ? "⌘" : ""}${e.shift ? "⇧" : ""}${n}` : [
		e.mod ? "Ctrl" : "",
		e.alt ? "Alt" : "",
		e.shift ? "Shift" : "",
		n
	].filter(Boolean).join("+");
}, Zp = (e, t, n = !1) => {
	let r = e.label(t), [i] = e.shortcuts, a = i ? Xp(i, n) : "";
	return {
		label: r,
		icon: e.icon(t),
		title: a ? `${r} (${a})` : r,
		shortcut: a,
		enabled: e.isEnabled(t)
	};
}, Qp = [
	[
		"copy",
		"cut",
		"paste",
		"duplicate"
	],
	["delete-item"],
	["bring-to-front", "send-to-back"],
	[
		"group",
		"ungroup",
		"enter-group",
		"exit-group"
	]
], $p = [
	[
		"copy",
		"cut",
		"paste"
	],
	["move-up", "move-down"],
	["toggle-hidden", "toggle-locked"],
	["delete-item"],
	["rename"],
	[
		"group",
		"ungroup",
		"enter-group",
		"exit-group"
	]
], em = [["paste", "paste-here"]], tm = (e, t, n) => e.flatMap((e, r) => e.map((e) => Gp(e)).filter((e) => e.isRelevant?.(t) ?? !0).map((e, i) => {
	let a = Zp(e, t, n);
	return {
		id: e.id,
		label: a.label,
		icon: a.icon,
		shortcut: a.shortcut,
		disabled: !a.enabled,
		danger: e.id === "delete-item",
		separatorBefore: i === 0 && r > 0
	};
})), nm = "default", rm = "sending", im = (e) => ({
	ditherMode: e.ditherMode ?? nm,
	refreshMode: e.refreshMode ?? nm
}), am = (e = "") => Object.hasOwn(A.sending.ditherModes, e), om = (e = "") => Object.hasOwn(A.sending.refreshModes, e), sm = (e, { ditherMode: t, refreshMode: n }) => {
	let r = { ...e };
	return delete r.ditherMode, delete r.refreshMode, am(t) && (r.ditherMode = t), om(n) && (r.refreshMode = n), r;
}, cm = (e, t, n, r, i = Object.keys(n)) => {
	let { byDefault: a, notOffered: o } = A.sending, s = Object.entries(n).filter(([e]) => i.includes(e) || e === r).map(([e, t]) => ({
		value: e,
		label: i.includes(e) ? t : o(t)
	}));
	return {
		name: e,
		label: t,
		required: !0,
		selector: { select: {
			mode: "dropdown",
			options: [{
				value: nm,
				label: a
			}, ...s]
		} }
	};
}, lm = (e, t) => {
	let n = A.sending;
	return [{
		name: rm,
		type: "expandable",
		flatten: !0,
		title: n.title,
		expanded: !1,
		schema: [cm("ditherMode", n.ditherMode, n.ditherModes, e.ditherMode, t?.ditherMode), cm("refreshMode", n.refreshMode, n.refreshModes, e.refreshMode, t?.refreshMode)]
	}];
}, um = (e) => {
	let { help: t, ditherModeHelp: n, refreshModeHelp: r } = A.sending;
	return {
		[rm]: t,
		ditherMode: n,
		refreshMode: r
	}[e] ?? "";
}, dm = [
	0,
	90,
	180,
	270
], fm = (e, t) => dm[(dm.indexOf(e) + t + dm.length) % dm.length], pm = [
	1,
	2,
	3,
	4
], mm = (e) => dm[e - 1], hm = (e) => dm.some((t) => t === e), gm = (e) => e === 90 || e === 270, _m = (e, t) => gm(t) ? {
	width: e.height,
	height: e.width
} : {
	width: e.width,
	height: e.height
}, vm = (e, t) => e.width === t.width && e.height === t.height, ym = (e, t, n) => gm(t) === gm(n) ? e : {
	width: e.height,
	height: e.width
}, bm = (e, t) => {
	let n = Number(e);
	return hm(n) ? n : t;
}, xm = (e) => {
	if (!e) return "24";
	if (e.time_format === "12" || e.time_format === "24") return e.time_format;
	let t = e.time_format === "language" ? e.language : void 0;
	return new Intl.DateTimeFormat(t, { hour: "numeric" }).resolvedOptions().hour12 ? "12" : "24";
}, Sm = (e) => e.locale?.time_zone === "server" ? e.config?.time_zone : void 0, Cm = (e, t = "custom", n) => {
	let r = Eo(t);
	return {
		id: "",
		schemaVersion: 1,
		name: "",
		mode: "advanced",
		status: "draft",
		language: e || "en",
		...n ? { timeFormat: n } : {},
		display: {
			profileId: r.id,
			width: r.width,
			height: r.height,
			palette: r.defaultPalette,
			background: "white",
			padding: 0,
			snapSize: 5,
			rotation: 0,
			deviceId: null,
			mediaAsDesigned: !1
		},
		items: [],
		createdAt: "",
		updatedAt: ""
	};
}, wm = (e) => ({
	width: e.width,
	height: e.height,
	palette: e.palette,
	background: e.background,
	rotation: String(e.rotation),
	padding: e.padding,
	snapSize: e.snapSize,
	mediaAsDesigned: e.mediaAsDesigned,
	...im(e)
}), Tm = (e) => ({
	name: e.name,
	language: e.language,
	timeFormat: e.timeFormat,
	...wm(e.display)
}), Em = (e, t) => t === "accent" || _o[e].includes(t) ? t : "white", Dm = (e, t) => {
	let n = {
		...wm(e),
		...t
	}, r = {
		width: Math.round(Number(n.width) || 0),
		height: Math.round(Number(n.height) || 0)
	}, i = !vm(r, e), a = bm(n.rotation, e.rotation), o = i ? r : ym(r, e.rotation, a), s = n.palette in go ? n.palette : "bw", c = s === e.palette && n.background === e.background;
	return {
		...sm(e, n),
		...i ? {
			profileId: "custom",
			deviceId: null
		} : {},
		...o,
		rotation: a,
		palette: s,
		background: c ? e.background : Em(s, n.background),
		padding: Math.round(Number(n.padding) || 0),
		snapSize: Math.round(Number(n.snapSize) || 0),
		mediaAsDesigned: n.mediaAsDesigned === !0
	};
}, Om = (e, t) => {
	let n = {
		...Tm(e),
		...t
	}, r = structuredClone(e);
	return r.name = String(n.name), n.language && (r.language = n.language), (n.timeFormat === "12" || n.timeFormat === "24") && (r.timeFormat = n.timeFormat), r.display = Dm(e.display, t), r;
}, km = (e) => {
	let { name: t, language: n, timeFormat: r, display: i } = e;
	return {
		name: t,
		language: n,
		...r ? { timeFormat: r } : {},
		display: i
	};
}, Am = ({ width: e, height: t }, n) => n * 2 < Math.min(e, t), jm = ({ width: e, height: t }) => Math.ceil(Math.min(e, t) / 2) - 1, Mm = (e) => {
	let { width: t, height: n, padding: r, snapSize: i } = e;
	return t >= 64 && t <= 4096 && n >= 64 && n <= 4096 && r >= 0 && Am(e, r) && i >= 1 && i <= 256;
}, Nm = (e) => {
	let t = jm(e);
	return t < 0 || Am(e, e.padding) ? "" : A.dashboardSettings.paddingTooLarge(t);
}, Pm = (e) => !Mm(e) && Mm({
	...e,
	padding: 0,
	snapSize: 1
}), Fm = (e) => !!e.name.trim() && Mm(e.display), Im = (e, t, n, r) => {
	let i = t.trim().toLocaleLowerCase(r);
	return e.filter((e) => !i || e.name.toLocaleLowerCase(r).includes(i)).sort((e, t) => n === "name" ? e.name.localeCompare(t.name, r) : t.updatedAt.localeCompare(e.updatedAt) || e.name.localeCompare(t.name, r));
}, Lm = (e, t) => new Set(e.map(({ name: e }) => e.toLocaleLowerCase(t))), Rm = (e, t) => `${Array.from(e).slice(0, 100 - t.length).join("").trimEnd()}${t}`, zm = (e, t, n) => {
	let r = Lm(t, n), i = Rm(e.name, " copy"), a = 2;
	for (; r.has(i.toLocaleLowerCase(n));) i = Rm(e.name, ` copy ${a++}`);
	return i;
}, Bm = (e, t, n) => Lm(t, n).has(e.name.toLocaleLowerCase(n)) ? zm(e, t, n) : e.name, Vm = (e, t) => ({
	...structuredClone(e),
	id: "",
	name: t,
	status: "draft",
	createdAt: "",
	updatedAt: ""
}), Hm = (e, t) => JSON.stringify({
	...e,
	updatedAt: ""
}) === JSON.stringify({
	...t,
	updatedAt: ""
}), Um = (e, t) => {
	let { name: n, status: r } = t;
	return Hm({
		...e,
		name: n,
		status: r
	}, t);
}, Wm = (e, t, n) => ({
	...Cm(n),
	...e,
	name: Bm(e, t, n)
}), Gm = Object.keys(go).filter(Do), Km = To.filter((e) => e.id !== "custom"), qm = (e, t) => [.../* @__PURE__ */ new Set([...e, t])].map((e) => {
	try {
		return {
			value: e,
			label: new Intl.DisplayNames([e], { type: "language" }).of(e) ?? e
		};
	} catch {
		return {
			value: e,
			label: e
		};
	}
}), Jm = (e, t) => ({
	name: e,
	label: t,
	required: !0,
	selector: { number: {
		mode: "box",
		min: 64,
		max: 4096,
		unit_of_measurement: "px"
	} }
}), Ym = () => [{
	name: "dimensions",
	type: "grid",
	flatten: !0,
	schema: [Jm("width", A.fields.width), Jm("height", A.fields.height)]
}], Xm = (e) => [{
	name: "palette",
	label: A.fields.palette,
	required: !0,
	selector: { select: {
		mode: "dropdown",
		options: e.map((e) => ({
			value: e,
			label: go[e]
		}))
	} }
}], Zm = (e) => [{
	name: "background",
	label: A.fields.background,
	required: !0,
	selector: { select: {
		mode: "dropdown",
		options: e.map((e) => ({
			value: e,
			label: Co(e)
		}))
	} }
}], Qm = "mediaAsDesigned", $m = () => [{
	name: Qm,
	label: A.fields.mediaAsDesigned,
	selector: { boolean: {} }
}], eh = (e, t) => (n) => n.name === "timeFormat" && !t ? A.fields.timeFormatHelp : n.name === "mediaAsDesigned" ? A.fields.mediaAsDesignedHelp(e) : um(n.name), th = (e = !1) => [{
	name: "advanced",
	type: "expandable",
	flatten: !0,
	title: A.fields.advanced,
	expanded: e,
	schema: [{
		name: "padding",
		label: A.fields.padding,
		selector: { number: {
			mode: "box",
			min: 0,
			max: 1024,
			unit_of_measurement: "px"
		} }
	}, {
		name: "snapSize",
		label: A.fields.snapSize,
		selector: { number: {
			mode: "box",
			min: 1,
			max: 256,
			unit_of_measurement: "px"
		} }
	}]
}], nh = (e = !0) => [{
	name: "name",
	label: A.fields.name,
	required: e,
	selector: { text: {} }
}], rh = (e) => [{
	name: "language",
	label: A.fields.language,
	required: !0,
	selector: { select: {
		mode: "dropdown",
		options: e
	} }
}, {
	name: "timeFormat",
	label: A.fields.timeFormat,
	selector: { select: {
		mode: "dropdown",
		options: [{
			value: "24",
			label: A.fields.hours24
		}, {
			value: "12",
			label: A.fields.hours12
		}]
	} }
}], ih = (e, t) => [...nh(), ...rh(qm(e, t))], ah = (e) => [
	...Zm(_o[e.palette]),
	...$m(),
	...th(!Am(e, e.padding))
], oh = (e) => "label" in e ? e.label : e.title ?? "", sh = {
	bwr: "#d32f2f",
	bwry: "#d32f2f",
	bwy: "#d6a800",
	spectra6: "#246bfd",
	seven_color: "#ff8000"
}, ch = (e) => sh[e] ?? "#202124", lh = (e, t, n) => {
	let r = new Date(e.updatedAt);
	return Number.isNaN(r.getTime()) ? "" : new Intl.DateTimeFormat(t, n).format(r);
}, uh = (e, t) => lh(e, t, { dateStyle: "medium" }), dh = (e, t) => lh(e, t, {
	dateStyle: "medium",
	timeStyle: "short"
}), fh = (e, t) => lh(e, t, {
	dateStyle: "medium",
	timeStyle: "medium"
}) || A.versions.noTime, ph = {
	profileId: "custom",
	deviceId: null
}, mh = (e, t) => ({
	...e,
	...t,
	background: Em(t.palette, e.background)
}), hh = (e, t) => mh(e, {
	...ph,
	deviceId: t.id,
	..._m(t, e.rotation),
	palette: t.palette
}), gh = (e, t) => ({
	...e,
	...ph,
	deviceId: t.id,
	..._m(t, e.rotation)
}), _h = (e, t, n = t.defaultPalette) => mh(e, {
	profileId: t.id,
	deviceId: null,
	..._m(t, e.rotation),
	palette: t.palettes.includes(n) ? n : t.defaultPalette
}), vh = (e, t) => {
	let [n] = t;
	return n ? hh(e, n) : _h(e, Km[0]);
}, yh = (e) => ({
	...e,
	...ph
}), bh = (e, t) => mh(t, {
	profileId: e.profileId,
	deviceId: e.deviceId,
	...ym({
		width: e.width,
		height: e.height
	}, e.rotation, t.rotation),
	palette: e.palette
}), xh = (e) => Km.find(({ id: t }) => t === e), Sh = (e) => e.deviceId ? "device" : xh(e.profileId) ? "preset" : "custom", Ch = (e, t, n) => {
	if (t === "custom") return Gm;
	if (t === "device") return n ? Gm : [];
	let { palettes: r } = Eo(e.profileId);
	return !n || r.includes(n.palette) ? r : [...r, n.palette];
}, wh = (e, t) => {
	let n = t.find(({ id: t }) => t === e.deviceId);
	if (n) return vm(_m(n, e.rotation), e) ? void 0 : n;
}, Th = (e, t) => !vm(e, t) || e.palette !== t.palette || e.padding !== t.padding, Eh = (e) => e.target.value, Dh = (e) => e.composedPath().some((e) => e instanceof HTMLElement && (e.matches("input, textarea, select") || e.isContentEditable)), Oh = [
	"dialog",
	"[role='dialog']",
	"[role='alertdialog']",
	"[role='listbox']",
	"[role='menu']"
].join(), kh = (e) => e.composedPath().some((e) => e instanceof HTMLElement && e.matches(Oh)), Ah = [
	"button",
	"summary",
	"[role='button']"
], jh = [
	...Ah,
	"[role='checkbox']",
	"[role='menuitem']",
	"[role='menuitemcheckbox']",
	"[role='menuitemradio']",
	"[role='option']",
	"[role='radio']",
	"[role='switch']",
	"[role='tab']",
	"[role='treeitem']"
], Mh = (e, t) => {
	let [n] = e.composedPath();
	return n instanceof HTMLElement && n.matches(t.join());
}, Nh = (e, t) => e.key === "Enter" && !t && Mh(e, Ah), Ph = (e, t) => e.defaultPrevented || Dh(e) || kh(e) ? !0 : !t && Mh(e, jh), Fh = () => /Mac|iPhone|iPad/.test(navigator.platform), Ih = (e) => e.shiftKey || e.ctrlKey || e.metaKey, Lh = (e, t, n) => {
	let r = URL.createObjectURL(new Blob([t], { type: n })), i = document.createElement("a");
	i.href = r, i.download = e, i.click(), URL.revokeObjectURL(r);
}, Rh = (e) => new Promise((t) => {
	let n = document.createElement("input");
	n.type = "file", n.accept = e, n.addEventListener("change", () => t(n.files?.[0])), n.addEventListener("cancel", () => t(void 0)), n.click();
}), zh = (e) => {
	e.tabIndex = -1, e.addEventListener("blur", () => e.removeAttribute("tabindex"), { once: !0 }), e.focus({ preventScroll: !0 });
}, Bh = (e, t) => {
	let n = document.elementFromPoint(e, t), r = n?.shadowRoot?.elementFromPoint(e, t);
	for (; r && r !== n;) n = r, r = n.shadowRoot?.elementFromPoint(e, t);
	return n ?? void 0;
}, Vh = () => {
	let e = document.activeElement;
	for (; e?.shadowRoot?.activeElement;) e = e.shadowRoot.activeElement;
	return e instanceof HTMLElement ? e : void 0;
}, Hh = () => {
	let e = Vh(), t = "[role='treeitem']";
	e?.matches(`${t}, ${t} button`) && e.blur();
}, Uh = "1.2", Wh = 2e6, Gh = /^Missing closing ['"]quote/, Kh = /^[^'"]*[-:,[] *\{[{%]/, qh = /^\S(?:.*\S)?(?:\n+ *\S(?:.*\S)?)+\n?$/, Jh = /[\u007f-\u009f\u2028\u2029\ufeff\ufffe\uffff]/g, Yh = [
	/^(?:on|off|yes|no|=|<<)$/i,
	/^[-+]?\.?\d[\d_.:]*(?:e[-+]?\d+)?$/i,
	/^[-+]?0[bx][\da-f_]+$/i,
	/^\d{4}-\d/
], Xh = (e) => {
	let t = e.charCodeAt(0).toString(16);
	return t.length > 2 ? `\\u${t.padStart(4, "0")}` : `\\x${t.padStart(2, "0")}`;
}, Zh = (e) => qh.test(e) && e.search(Jh) < 0 ? k.BLOCK_LITERAL : /[\t\n\r]/.test(e) || e.search(Jh) >= 0 || Yh.some((t) => t.test(e)) ? k.QUOTE_DOUBLE : void 0, Qh = (e) => {
	let t = new Xi(e, {
		aliasDuplicateObjects: !1,
		version: Uh
	});
	return Rn(t, { Scalar: (e, t) => {
		typeof t.value == "string" && (t.type = Zh(t.value));
	} }), t.toString({
		doubleQuotedMinMultiLineLength: Infinity,
		lineWidth: 0
	}).replace(Jh, Xh);
}, $h = class extends Error {
	constructor(e, t) {
		super(e), this.line = t;
	}
}, eg = (e, t) => {
	let n = /* @__PURE__ */ new Map();
	for (let { key: r, value: i } of e.items) {
		let a = tg(r, t), o = E(r) ? r : e;
		if (typeof a != "string") return t(A.yamlFile.keyIsNotText, o);
		n.has(a) && t(A.yamlFile.repeatedKey, o), n.set(a, tg(i, t));
	}
	return Object.fromEntries(n);
}, tg = (e, t) => An(e) ? t(A.yamlFile.reference, e) : O(e) && e.tag ? t(A.yamlFile.tag, e) : Mn(e) ? eg(e, t) : Nn(e) ? e.items.map((e) => tg(e, t)) : E(e) ? e.value : null, ng = (e) => {
	let t = 0, n = "";
	for (let r of new Xa().lex(e)) {
		if (t += 1, t > Wh) throw Error(A.yamlFile.tooManyValues);
		/^['"]/.test(r) && (n = r);
	}
	return e.length - n.length;
}, rg = (e, t, n) => {
	switch (e) {
		case "MULTIPLE_DOCS": return A.yamlFile.severalDocuments;
		case "RESOURCE_EXHAUSTION": return A.app.fileTooDeep;
		default: return n ? A.yamlFile.templateWithoutQuotes(t) : A.yamlFile.invalid(t);
	}
}, ig = (e) => {
	let t = ng(e), n = new Za(), r = so(e, {
		lineCounter: n,
		prettyErrors: !1,
		schema: "core",
		uniqueKeys: !1,
		version: Uh
	}), i = (e) => n.linePos(e).line, a = (t) => {
		let [r, i] = n.lineStarts.slice(t - 1, t + 1);
		return Kh.test(e.slice(r, i));
	}, [o] = r.errors;
	if (o) {
		let e = Gh.test(o.message), n = i(e ? t : o.pos[0]), r = !e && a(n);
		throw new $h(rg(o.code, n, r), n);
	}
	if (r.directives.yaml.version !== Uh) throw Error(A.yamlFile.otherVersion);
	return tg(r.contents, (e, t) => {
		let n = i(t.range?.[0] ?? 0);
		throw new $h(e === A.yamlFile.keyIsNotText && a(n) ? A.yamlFile.templateWithoutQuotes(n) : e(n), n);
	});
}, ag = (e) => typeof e == "string" && e !== "" ? e : void 0, og = (e) => {
	if (typeof e == "object" && e && "code" in e) return ag(e.code);
}, sg = /* @__PURE__ */ new Map([
	["layout_does_not_fit", () => A.app.layoutDoesNotFit],
	["mode_is_fixed", () => A.app.modeIsFixed],
	["save_unconfirmed", () => A.app.saveUnconfirmed]
]), H = (e, t) => {
	let n = sg.get(og(e) ?? "");
	return n ? n() : e instanceof Error || typeof e == "object" && e && "message" in e ? ag(e.message) ?? t : ag(e) ?? t;
}, cg = (e) => og(e) === void 0, lg = class extends Error {
	constructor(e) {
		let { mayBeCreated: t, mayBeCreatedListOld: n } = A.app;
		super(e ? n : t), this.isListOld = e;
	}
}, ug = (e) => og(e) === "save_unconfirmed", dg = [".ttf", ".otf"], fg = dg.join(","), pg = 2097152, mg = (e) => dg.some((t) => e.toLowerCase().endsWith(t)), hg = async (e) => {
	let t = new Uint8Array(await e.arrayBuffer()), n = 32768, r = "";
	for (let e = 0; e < t.length; e += n) r += String.fromCharCode(...t.subarray(e, e + n));
	return btoa(r);
}, gg = (e) => e < 1048576 ? `${Math.max(1, Math.round(e / 1024))} KB` : `${(e / 1048576).toFixed(1)} MB`, _g = "dashboard", vg = /\.ya?ml$/i, yg = [
	"application/yaml",
	"application/x-yaml",
	"text/yaml",
	"text/x-yaml"
], bg = [
	".json",
	"application/json",
	".yaml",
	".yml",
	...yg
].join(","), xg = 16777216, Sg = 3670016, Cg = 201, wg = /(?<!\\)(?:\\\\)*\\ud[89a-f]/, Tg = (e, t) => `${e.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || _g}.${t}`, Eg = (e, t) => t === "yaml" ? {
	text: Qh(e),
	type: "application/yaml"
} : {
	text: JSON.stringify(e, null, 2),
	type: "application/json"
}, Dg = (e) => Object.fromEntries(e.map((e) => [e.source, e.suggestion])), Og = (e) => {
	try {
		return JSON.parse(e);
	} catch {
		return;
	}
}, kg = (e) => {
	let t = [e];
	for (let e = 0; e < Cg; e += 1) if (t = t.flatMap((e) => typeof e == "object" && e ? Object.values(e) : []), t.length === 0) return !1;
	return !0;
}, Ag = (e) => typeof e == "number" ? !Number.isFinite(e) : typeof e == "object" && !!e && Object.values(e).some(Ag), jg = (e) => typeof e == "number" && Number.isInteger(e) && e >= 1 && e <= 4096, Mg = (e) => Wc(e) && Object.keys(e).length === 2 && jg(e.width) && jg(e.height), Ng = (e, t) => [e.name, e.id].filter((e) => typeof e == "string").map((e) => e.trim()).find((e) => e !== "" && [...e].length <= 100) ?? t, Pg = (e, t) => {
	if (Array.isArray(e)) for (let [n, r] of e.entries()) {
		if (!Wc(r)) continue;
		let e = Ng(r, `${t}[${n}]`);
		if (r.kind === "container" && Pg(r.children, `${e}.children`), r.kind !== "widget") continue;
		let { widget: i } = r;
		if (Wc(i) && "fallbackSize" in i && !Mg(i.fallbackSize)) throw Error(A.app.invalidFallbackSize(e));
	}
}, Fg = ({ name: e = "", type: t }) => vg.test(e) || yg.includes(t), Ig = (e) => {
	let t = Og(e);
	if (t === void 0) throw Error(A.app.notAJsonFile);
	return t;
}, Lg = async (e) => {
	if (e.size > 16777216) throw Error(A.app.fileTooLarge(gg(xg)));
	let t = Fg(e), n = await e.text(), r = t ? ig(n) : Ig(n);
	if (kg(r)) throw Error(A.app.fileTooDeep);
	if (Ag(r)) throw Error(A.app.numberNotFinite);
	Wc(r) && Wc(r.dashboard) && Pg(r.dashboard.items, "items");
	let i = JSON.stringify(r);
	if (new TextEncoder().encode(i).length > 3670016) throw Error(A.app.contentTooLarge(gg(Sg)));
	if (wg.test(i)) throw Error(t ? A.app.notAYamlFile : A.app.notAJsonFile);
	return r;
}, Rg = (e) => {
	switch (og(e)) {
		case "file_is_basic": return A.app.fileIsBasic;
		case "file_is_advanced": return A.app.fileIsAdvanced;
		case "mode_unknown": return A.app.fileHasNoMode;
		case "grid_lost": return A.app.fileLostGrid;
		case "address_stays": return A.app.addressStays;
		case "too_many_addresses": return A.app.tooManyAddresses(100);
		case "entity_does_not_fit":
		case "too_many_choices": return A.app.entityDoesNotFit;
		case "entity_not_here": return A.app.entityNotHere;
		case "choice_not_in_file": return A.app.choiceNotInFile;
		default: return H(e, A.app.importFailed);
	}
}, zg = (e) => e.callWS({
	type: "opendisplay_studio/bootstrap",
	language: e.language
}), Bg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/layout_frames",
	width: t.width,
	height: t.height,
	padding: t.padding,
	layout: n
}), Vg = (e) => e.callWS({
	type: "opendisplay_studio/reload_widgets",
	language: e.language
}), Hg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/migrate_widgets",
	widgets: t
})).widgets, Ug = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/create_dashboard",
	dashboard: t
})).dashboard, Wg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/create_dashboard",
	dashboard: t,
	as_advanced: !0
})).dashboard, Gg = (e, t, n = !1) => e.callWS({
	type: "opendisplay_studio/update_dashboard",
	dashboard_id: t.id,
	dashboard: t,
	overwrite: n
}), Kg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/change_display",
	dashboard: t,
	display: t.display,
	...n && { colorMap: n }
}), qg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/free_container",
	dashboard: t,
	container_id: n
}), Jg = (e, t) => e.callWS({
	type: "opendisplay_studio/get_dashboard",
	dashboard_id: t
}), Yg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/list_versions",
	dashboard_id: t
})).versions, Xg = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/preview_version",
	dashboard_id: t,
	version: n
})).imageUrl, Zg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/dashboard_picture",
	dashboard_id: t,
	draw: n
}), Qg = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/restore_version",
	dashboard_id: t.id,
	version: n,
	updated_at: t.updatedAt
})).dashboard, $g = async (e, t) => {
	await e.callWS({
		type: "opendisplay_studio/delete_dashboard",
		dashboard_id: t
	});
}, e_ = (e, t) => e.callWS({
	type: "opendisplay_studio/compose_preview",
	dashboard: structuredClone(t)
}), t_ = (e, t) => e.callWS({
	type: "opendisplay_studio/preview_sending",
	dashboard: structuredClone(t)
}), n_ = (e) => e.callWS({ type: "opendisplay_studio/list_devices" }), r_ = async (e, t) => {
	await e.callWS({
		type: "opendisplay_studio/send_orientation_card",
		device_id: t
	});
}, i_ = (e, t) => e.callWS({
	type: "opendisplay_studio/send_to_device",
	dashboard: structuredClone(t)
}), a_ = (e, t, n) => e.subscribeMessage(n, {
	type: "opendisplay_studio/subscribe_delivery",
	device_id: t
}, { resubscribe: !1 }), o_ = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/export_dashboard",
	dashboard: structuredClone(t)
})).file, s_ = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/export_broken_dashboard",
	dashboard_id: t
})).record, c_ = (e, t, n, r) => e.callWS({
	type: "opendisplay_studio/prepare_import",
	file: t,
	mode: n.mode,
	display: n.display,
	...r && { choices: r }
}), l_ = (e, t, n, r) => {
	let i = n && {
		leaveOut: n.leaveOut,
		entities: n.entities,
		slots: n.slots
	};
	return e.callWS({
		type: "opendisplay_studio/read_dashboard_file",
		file: t,
		...r && { mode: r },
		...i && { choices: i }
	});
}, u_ = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/list_starters",
	...t
})).starters, d_, f_ = (e) => (d_ ??= e.callWS({ type: "opendisplay_studio/list_icons" }).then((e) => ({
	names: e.icons,
	glyphs: Object.fromEntries(Object.entries(e.glyphs).map(([e, t]) => [e, String.fromCodePoint(t)]))
})), d_), p_ = async (e) => (await e.callWS({ type: "opendisplay_studio/list_fonts" })).fonts, m_ = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/install_font",
	filename: t,
	data: n
})).fonts, h_ = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/delete_font",
	name: t,
	force: n
})).fonts, g_, __ = (e) => (g_ ??= p_(e).catch((e) => {
	throw g_ = void 0, e;
}), g_), v_ = (e) => {
	g_ = Promise.resolve(e);
}, y_ = (e) => [e.family, e.style].filter((e) => e !== "" && e !== "Regular").join(" "), b_ = (e, t) => e.find((e) => e.name === t), U = (e, t, ...n) => {
	e.dispatchEvent(new CustomEvent(t, {
		detail: n[0],
		bubbles: !0,
		composed: !0
	}));
}, x_ = .01, S_ = (e) => e.splits ?? [], C_ = (e) => [...e.regions.map(({ id: e }) => e), ...S_(e).map(({ newRegion: e }) => e)], w_ = (e, t) => {
	let n = new Set(e);
	for (let { region: e, newRegion: r } of t) n.has(e) && n.add(r);
	return n;
}, T_ = (e, t) => w_(t.map(({ id: e }) => e), S_(e)), E_ = (e, t) => e.regions.find((n) => T_(e, [n]).has(t)), D_ = (e, t) => S_(e).some(({ region: e }) => e === t.id), O_ = (e) => e.columnSizes !== void 0 || e.rowSizes !== void 0 || S_(e).length > 0, k_ = (e, t) => {
	let n = {
		...e,
		splits: t
	};
	return t.length === 0 && delete n.splits, n;
}, A_ = (e) => {
	let t = T_(e, e.regions);
	return k_(e, S_(e).filter(({ region: e }) => t.has(e)));
}, j_ = (e, t) => (t === "columns" ? e.columnSizes : e.rowSizes) ?? Array.from({ length: e[t] }, () => 1), M_ = (e) => {
	let t = e.reduce((e, t) => e + t, 0), n = 0;
	return [0, ...e.map((e) => (n += e) / t)];
}, N_ = (e, { direction: t, sizes: [n, r] }) => {
	let i = n / (n + r);
	if (t === "columns") {
		let t = e.left + (e.right - e.left) * i;
		return [{
			...e,
			right: t
		}, {
			...e,
			left: t
		}];
	}
	let a = e.top + (e.bottom - e.top) * i;
	return [{
		...e,
		bottom: a
	}, {
		...e,
		top: a
	}];
}, P_ = (e) => {
	let t = M_(j_(e, "columns")), n = M_(j_(e, "rows")), r = new Map(e.regions.map(({ id: e, row: r, column: i, rowSpan: a, columnSpan: o }) => [e, {
		left: t[i],
		top: n[r],
		right: t[i + o],
		bottom: n[r + a]
	}]));
	for (let t of S_(e)) {
		let e = r.get(t.region);
		if (!e) continue;
		let [n, i] = N_(e, t);
		r.set(t.region, n).set(t.newRegion, i);
	}
	return r;
}, F_ = (e) => {
	let t = [...new Set(e.flat())].sort((e, t) => e - t), n = t.map((e) => [e]), r = (e) => t[e + 1] - t[e], i = t.slice(1).map((e, t) => t).sort((e, t) => r(e) - r(t));
	for (let r of i) {
		let i = n.findIndex((e) => e.includes(t[r])), a = [...n[i], ...n[i + 1]], o = a[a.length - 1] - a[0] < x_, s = e.some(([e, t]) => a.includes(e) && a.includes(t));
		o && !s && (n = [
			...n.slice(0, i),
			a,
			...n.slice(i + 2)
		]);
	}
	return new Map(n.flatMap((e, t) => e.map((e) => [e, t])));
}, I_ = (e) => {
	let t = [...P_(e)], n = F_(t.map(([, { left: e, right: t }]) => [e, t])), r = F_(t.map(([, { top: e, bottom: t }]) => [e, t])), i = (e, t) => e.get(t) ?? 0;
	return new Map(t.map(([e, { left: t, top: a, right: o, bottom: s }]) => [e, {
		left: i(n, t),
		top: i(r, a),
		right: i(n, o),
		bottom: i(r, s)
	}]));
}, L_ = (e, t) => e.top - t.top || e.left - t.left, R_ = (e) => [...I_(e)].sort(([, e], [, t]) => L_(e, t)).map(([e]) => e), z_ = (e, t, n) => {
	let r = I_(e), i = r.get(t);
	if (!i) return;
	let { left: a, top: o, right: s, bottom: c } = i, [l, u] = {
		left: [a - .5, o + .5],
		right: [s + .5, o + .5],
		up: [a + .5, o - .5],
		down: [a + .5, c + .5]
	}[n];
	return [...r].find(([, e]) => l > e.left && l < e.right && u > e.top && u < e.bottom)?.[0];
}, B_ = (e, t, n) => {
	let r = R_(e).filter((e) => t.has(e));
	return r.find((e) => n.has(e)) ?? r[0];
}, V_ = (e, t, n) => {
	let r = S_(e), i = r.findLastIndex(({ region: e, newRegion: n }) => e === t || n === t);
	if (i < 0) return;
	let { region: a, newRegion: o } = r[i], s = r.slice(i + 1), c = w_([a, o], s), l = B_(e, c, n), u = (e) => e === a ? l : e, d = r.slice(0, i).map((e) => ({
		...e,
		region: u(e.region),
		newRegion: u(e.newRegion)
	})), f = s.filter(({ region: e }) => !c.has(e)), p = e.regions.map((e) => ({
		...e,
		id: u(e.id)
	}));
	return k_({
		...e,
		regions: p
	}, [...d, ...f]);
}, H_ = 26, U_ = (e) => {
	let t = String.fromCharCode(65 + e % H_);
	return e < H_ ? t : U_(Math.floor(e / H_) - 1) + t;
}, W_ = "region-", G_ = (e) => {
	let t = 1;
	for (; e.has(`${W_}${t}`);) t += 1;
	let n = `${W_}${t}`;
	return e.add(n), n;
}, K_ = (e) => e.rowSpan > 1 || e.columnSpan > 1, q_ = (e, t) => e.row - t.row || e.column - t.column, J_ = (e) => {
	let t = [];
	for (let n = e.row; n < e.row + e.rowSpan; n += 1) for (let r = e.column; r < e.column + e.columnSpan; r += 1) t.push({
		row: n,
		column: r
	});
	return t;
}, Y_ = (e, t) => e.regions.find((e) => J_(e).some((e) => e.row === t.row && e.column === t.column)), X_ = (e, t) => ({
	row: Math.min(e.row, t.row),
	column: Math.min(e.column, t.column),
	rowSpan: Math.abs(e.row - t.row) + 1,
	columnSpan: Math.abs(e.column - t.column) + 1
}), Z_ = (e, t = new Set(C_(e))) => {
	let n = [...e.regions];
	for (let r = 0; r < e.rows; r += 1) for (let i = 0; i < e.columns; i += 1) Y_({
		...e,
		regions: n
	}, {
		row: r,
		column: i
	}) || n.push({
		id: G_(t),
		row: r,
		column: i,
		rowSpan: 1,
		columnSpan: 1
	});
	return Q_(n);
}, Q_ = (e) => [...e.filter(K_), ...e.filter((e) => !K_(e)).sort(q_)], $_ = (e, t, n) => ({
	columns: e,
	rows: t,
	gap: n,
	regions: Z_({
		columns: e,
		rows: t,
		gap: n,
		regions: []
	})
}), ev = (e, t) => e.row >= t.row && e.column >= t.column && e.row + e.rowSpan <= t.row + t.rowSpan && e.column + e.columnSpan <= t.column + t.columnSpan, tv = (e, t) => e.row < t.row + t.rowSpan && e.row + e.rowSpan > t.row && e.column < t.column + t.columnSpan && e.column + e.columnSpan > t.column, nv = (e, t) => e.regions.filter((e) => tv(e, t)).sort(q_), rv = (e, t) => {
	let n = {
		row: 0,
		column: 0,
		rowSpan: e.rows,
		columnSpan: e.columns
	}, r = nv(e, t);
	return ev(t, n) && T_(e, r).size > 1 && r.every((e) => ev(e, t));
}, iv = (e, t, n) => {
	let r = nv(e, t), i = B_(e, T_(e, r), n), a = e.regions.filter((e) => !r.includes(e)), o = A_({
		...e,
		regions: a
	}), s = Q_([...a, {
		id: i,
		...t
	}]);
	return {
		...o,
		regions: s
	};
}, av = (e, t) => D_(e, t) || K_(t), ov = (e, t, n) => V_(e, t, n) ?? sv(e, t), sv = (e, t) => {
	let n = e.regions.find((e) => e.id === t);
	if (!n) return e;
	let r = e.regions.filter((e) => e !== n), i = {
		id: n.id,
		row: n.row,
		column: n.column,
		rowSpan: 1,
		columnSpan: 1
	}, a = Z_({
		...e,
		regions: [...r, i]
	});
	return {
		...e,
		regions: a
	};
}, cv = (e, t, n) => {
	let r = {
		row: 0,
		column: 0,
		rowSpan: n,
		columnSpan: t
	}, i = e.regions.filter((e) => ev(e, r)), a = A_({
		...e,
		columns: t,
		rows: n,
		regions: i
	});
	t !== e.columns && delete a.columnSizes, n !== e.rows && delete a.rowSizes;
	let o = new Set(C_(e));
	return {
		...a,
		regions: Z_(a, o)
	};
}, lv = (e, { columns: t, rows: n, regions: r }) => {
	let i = new Set(C_(e)), a = r.map((e) => ({
		id: G_(i),
		...e
	}));
	return {
		columns: t,
		rows: n,
		gap: e.gap,
		regions: Q_(a)
	};
}, uv = (e, t) => e.regions.find((e) => t.x >= e.x && t.x < e.x + e.width && t.y >= e.y && t.y < e.y + e.height)?.id, dv = (e, t, n, r) => {
	let i = structuredClone(e);
	return i.mode = t, t === "basic" ? i.layout ??= r ?? $_(2, 2, n) : delete i.layout, i;
}, fv = (e) => e.items.filter((e) => e.kind === "widget"), pv = (e, t) => fv(e).find((e) => e.region === t), mv = (e) => new Set(fv(e).flatMap((e) => e.region ?? [])), hv = (e, t, n) => {
	let r = mv(e), i = C_(t).filter((e) => !r.has(e));
	return i.includes(n) ? n : i[0];
}, gv = (e, t, n, r) => {
	let i = xl(t, 0, 0, e);
	return i.region = n, r && (i.frame = { ...r }), e.items.push(i), i;
}, _v = (e, t, n) => {
	let r = fv(e).find((e) => e.id === t), { layout: i } = e;
	if (!r || !i || !C_(i).includes(n)) return;
	let a = pv(e, n);
	a && (a.region = r.region), r.region = n;
}, vv = (e, t) => R_(t).flatMap((t) => pv(e, t) ?? []), yv = (e, t, n) => {
	let r = new Set(C_(n)), i = mv(e), a = R_(n).filter((e) => !i.has(e)), o = vv(e, t).filter((e) => !r.has(e.region ?? "")), s = o.slice(a.length);
	return o.slice(0, a.length).forEach((e, t) => {
		e.region = a[t];
	}), e.items = e.items.filter((e) => e.kind !== "widget" || !s.includes(e)), e.layout = n, s;
}, bv = (e, t) => {
	let { layout: n } = e;
	return n ? yv(e, n, iv(n, t, mv(e))) : [];
}, xv = (e, t) => {
	let { layout: n } = e;
	return n ? yv(e, n, ov(n, t, mv(e))) : [];
}, Sv = (e, t) => {
	let { layout: n } = e;
	return n ? yv(e, n, cv(n, t.columns, t.rows)) : [];
}, Cv = (e, t) => {
	let { layout: n } = e;
	return n ? yv(e, n, lv(n, t)) : [];
}, wv = (e, t) => {
	e.layout &&= {
		...e.layout,
		gap: t
	};
}, Tv = [
	{
		id: "one-region",
		columns: 1,
		rows: 1,
		regions: [{
			row: 0,
			column: 0,
			rowSpan: 1,
			columnSpan: 1
		}]
	},
	{
		id: "two-columns",
		columns: 2,
		rows: 1,
		regions: [{
			row: 0,
			column: 0,
			rowSpan: 1,
			columnSpan: 1
		}, {
			row: 0,
			column: 1,
			rowSpan: 1,
			columnSpan: 1
		}]
	},
	{
		id: "two-rows",
		columns: 1,
		rows: 2,
		regions: [{
			row: 0,
			column: 0,
			rowSpan: 1,
			columnSpan: 1
		}, {
			row: 1,
			column: 0,
			rowSpan: 1,
			columnSpan: 1
		}]
	},
	{
		id: "three-columns",
		columns: 3,
		rows: 1,
		regions: [
			{
				row: 0,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 0,
				column: 1,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 0,
				column: 2,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "three-rows",
		columns: 1,
		rows: 3,
		regions: [
			{
				row: 0,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 1,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 2,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "two-by-two",
		columns: 2,
		rows: 2,
		regions: [
			{
				row: 0,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 0,
				column: 1,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 1,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 1,
				column: 1,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "large-top",
		columns: 2,
		rows: 3,
		regions: [
			{
				row: 0,
				column: 0,
				rowSpan: 2,
				columnSpan: 2
			},
			{
				row: 2,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 2,
				column: 1,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "large-bottom",
		columns: 2,
		rows: 3,
		regions: [
			{
				row: 1,
				column: 0,
				rowSpan: 2,
				columnSpan: 2
			},
			{
				row: 0,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 0,
				column: 1,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "large-left",
		columns: 3,
		rows: 2,
		regions: [
			{
				row: 0,
				column: 0,
				rowSpan: 2,
				columnSpan: 2
			},
			{
				row: 0,
				column: 2,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 1,
				column: 2,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "large-right",
		columns: 3,
		rows: 2,
		regions: [
			{
				row: 0,
				column: 1,
				rowSpan: 2,
				columnSpan: 2
			},
			{
				row: 0,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 1,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	}
], Ev = "two-by-two", Dv = "one-region", Ov = {
	width: 72,
	height: 64
}, kv = 8, Av = 4, jv = (e) => A.basic.readyMade[e], Mv = (e) => e.map(({ row: e, column: t, rowSpan: n, columnSpan: r }) => [
	e,
	t,
	n,
	r
].join()).sort().join(";"), Nv = (e) => Tv.find((t) => !O_(e) && t.columns === e.columns && t.rows === e.rows && Mv(t.regions) === Mv(e.regions)), Pv = (e, t, n, r) => (e + n) / t * r - n, Fv = (e, { width: t, height: n, padding: r }, i) => e.regions.every((a) => {
	let o = Pv(t - 2 * r, e.columns, i, a.columnSpan), s = Pv(n - 2 * r, e.rows, i, a.rowSpan);
	return o >= Ov.width && s >= Ov.height && o <= kv * s && s <= Av * o;
}), Iv = (e, t, n) => {
	let r = n && Nv(n)?.id;
	return Tv.filter((n) => n.id === Dv || n.id === r || Fv(n, e, t));
}, Lv = (e) => {
	let { layout: t, display: n } = e;
	if (!t) return e;
	let r = Iv(n, t.gap), i = Nv(t);
	if (!i || r.includes(i)) return e;
	let a = r.find(({ id: e }) => e === Ev) ?? r[0], o = structuredClone(e);
	return Cv(o, a), o;
}, Rv = (e, n) => {
	let i = { ...n }, a = {
		x: 0,
		y: 0
	};
	for (let { item: o, offset: s, arranged: c } of ne(e)) {
		let e = n[o.id];
		if (c) {
			if (e) {
				let { x: t, y: n } = e;
				i[o.id] = {
					...e,
					x: t + a.x,
					y: n + a.y
				};
			}
		} else if (t(o) && r(o)) {
			let [t, n] = [s.x + o.x, s.y + o.y];
			a = e ? {
				x: t - e.x,
				y: n - e.y
			} : {
				x: 0,
				y: 0
			}, i[o.id] = {
				x: t,
				y: n,
				width: o.width,
				height: o.height
			};
		}
	}
	return i;
}, zv = /* @__PURE__ */ new WeakMap(), Bv = (e, t) => {
	let n = zv.get(t);
	if (n?.items === e) return n.frames;
	let r = Rv(e, t);
	return zv.set(t, {
		items: e,
		frames: r
	}), r;
}, Vv = ({ x: e, width: t }) => ({
	start: e,
	end: e + t
}), Hv = ({ y: e, height: t }) => ({
	start: e,
	end: e + t
}), Uv = ({ start: e, end: t }) => (e + t) / 2, Wv = ({ start: e, end: t }) => t - e, Gv = (e) => ({
	start: Math.min(...e.map(({ start: e }) => e)),
	end: Math.max(...e.map(({ end: e }) => e))
}), Kv = (e, t, n) => {
	let r = Wv(n);
	return e ? {
		x: t,
		y: n.start,
		length: r,
		isVertical: e
	} : {
		x: n.start,
		y: t,
		length: r,
		isVertical: e
	};
}, qv = ({ start: e }, t, n) => Math.max(e - t / 2, Math.min(n.start, e)), Jv = ({ end: e }, t, n) => Math.min(e + t / 2, Math.max(n.end, e)), Yv = ({ placed: e, arriving: t }, n) => e.toSpliced(n, 0, t), Xv = (e) => e.own === void 0 ? e.placed : Yv(e, e.own), Zv = ({ own: e }, t) => e !== void 0 && t > e, Qv = (e, t, n) => {
	let r = 0, i = 0;
	return e.map((e, a) => {
		let o = a > 0 && i + n + e > t;
		return o && (r += 1), i = a === 0 || o ? e : i + n + e, r;
	});
}, $v = (e) => {
	let t = 0;
	return e.map(({ start: n }, r) => {
		let i = e[r - 1];
		return i && n < i.end - 1 && (t += 1), t;
	});
}, ey = (e) => {
	let { rules: t, box: n, inside: r, gaps: i, placed: a } = e, o = t.direction !== "column", s = o ? Vv : Hv, c = o ? Hv : Vv, l = o ? i.width : i.height, u = o ? i.height : i.width, d = o ? r.width : r.height, f = Xv(e), p = $v(f.map(({ frame: e }) => s(e))), m = (e) => p[f.indexOf(e)], h = (e) => t.wrap ? Gv(f.filter((t) => m(t) === m(e)).map(({ frame: e }) => c(e))) : c(r), g = ({ item: e, frame: t }) => {
		let { w: n, h: r, grow: i } = e.layoutRules ?? {}, a = o ? n : r;
		return i && typeof a == "number" ? a : o ? t.width : t.height;
	}, _ = (n) => t.wrap ? Qv(Yv(e, n).map(g), d, l) : a.map(() => 0).concat(0), v = () => {
		let { start: e, end: n } = s(r), { justify: i } = t;
		return i === "center" ? Kv(o, Uv({
			start: e,
			end: n
		}), c(r)) : Kv(o, i === "end" ? n : e, c(r));
	};
	return (t) => {
		let i = t > 0 ? a[t - 1] : void 0, d = a.at(t), f = _(t), p = i && d && m(i) === m(d);
		if (i && f[t - 1] === f[t]) {
			let { end: e } = s(i.frame), t = p ? Uv({
				start: e,
				end: s(d.frame).start
			}) : Jv(s(i.frame), l, s(n));
			return Kv(o, t, h(i));
		}
		let g = !p || Zv(e, t);
		if (d && g && f[t + 1] === f[t]) {
			let e = qv(s(d.frame), l, s(n));
			return Kv(o, e, h(d));
		}
		if (i) {
			let e = Jv(h(i), u, c(n));
			return Kv(!o, e, s(r));
		}
		if (d) {
			let e = qv(h(d), u, c(n));
			return Kv(!o, e, s(r));
		}
		return v();
	};
}, ty = (e = 1, t, n) => {
	let r = Array.isArray(e) ? e.map((e) => Number.parseFloat(e)) : Array.from({ length: e }, () => 1), i = r.reduce((e, t) => e + t, 0), a = t.end - t.start - n * (r.length - 1), o = Math.max(0, a) / Math.max(1, i), s = t.start;
	return r.map((e) => {
		let t = {
			start: s,
			end: s + e * o
		};
		return s = t.end + n, t;
	});
}, ny = (e, t) => {
	let n = /* @__PURE__ */ new Set(), [r, i] = [0, 0], a = (e) => Array.from({ length: e.span * e.rowSpan }, (t, n) => `${e.column + n % e.span}/${e.row + Math.floor(n / e.span)}`);
	return e.map((e) => {
		let o = e.layoutRules ?? {}, s = Math.min(o.span ?? 1, t), c = {
			column: r,
			row: i,
			span: s,
			rowSpan: o.row_span ?? 1
		};
		for (; c.column + s > t || a(c).some((e) => n.has(e));) c.column += 1, c.column + s > t && (c.column = 0, c.row += 1);
		for (let e of a(c)) n.add(e);
		return {column: r, row: i} = c, c;
	});
}, ry = ({ rules: e, inside: t, gaps: n }, r, i) => {
	let a = e.rows ? ty(e.rows, Hv(t), n.height) : [], o = Math.max(a.length, ...i.map(({ row: e, rowSpan: t }) => e + t)), s = (e) => r.filter((t, n) => e(i[n])).map(({ frame: e }) => Hv(e)), c = (e) => {
		let t = s((t) => t.row === e);
		return t.length > 0 ? Gv(t).start : void 0;
	};
	return Array.from({ length: o }, (e, r) => {
		let i = c(r);
		if (i === void 0) return a[r];
		let o = c(r + 1);
		if (o !== void 0) return {
			start: i,
			end: o - n.height
		};
		let l = s((e) => e.row + e.rowSpan === r + 1), u = a.length > 0 ? i : Hv(t).end, d = a[r] ? i + Wv(a[r]) : u;
		return {
			start: i,
			end: Math.max(d, ...l.map(({ end: e }) => e))
		};
	});
}, iy = (e) => {
	let { rules: t, box: n, inside: r, gaps: i, placed: a } = e, o = ty(t.columns, Vv(r), i.width), s = (e) => ny(e.map(({ item: e }) => e), o.length), c = Xv(e), l = s(c), u = ry(e, c, l), d = ({ column: e, span: t }) => Gv(o.slice(e, e + t)), f = (e, t) => e.span === o.length ? Kv(!1, qv(t, i.height, Hv(n)), d(e)) : Kv(!0, qv(d(e), i.width, Vv(n)), t), p = (e, t) => Kv(!1, e ? Jv(e, i.height, Hv(n)) : r.y, d(t)), m = (t) => {
		let [r, o, m] = s(Yv(e, t)).slice(t - 1), h = l[c.indexOf(a[t - 1])], g = u[h.row];
		if (g && r.row === o.row) return Kv(!0, Jv(d(h), i.width, Vv(n)), g);
		if (m && m.row === o.row) {
			let e = l[c.indexOf(a[t])], n = u[e.row];
			if (n) return f(e, n);
		}
		return p(g, o);
	};
	return (t) => {
		if (Zv(e, t)) return m(t);
		let n = s(Yv(e, t))[t], i = a.length > 0 ? u[n.row] : Hv(r);
		return i ? f(n, i) : p(u.findLast((e) => e !== void 0), n);
	};
}, ay = (e) => {
	let { rules: t, box: n, inside: r, gaps: i, placed: a, arriving: o } = e, s = e.own ?? a.length, c = ty(t.columns, Vv(r), i.width), l = ({ frame: e }) => {
		let t = c.map(({ start: t }) => Math.abs(t - e.x));
		return t.indexOf(Math.min(...t));
	}, u = (e) => {
		let t = c.map(() => void 0), n = c.map(() => r.y), o = () => n.indexOf(Math.min(...n));
		a.slice(0, e).forEach((e, r) => {
			let a = r < s ? l(e) : o(), c = r < s ? e.frame.y : n[a];
			n[a] = c + e.frame.height + i.height, t[a] = e;
		});
		let u = o();
		return {
			column: u,
			last: t[u],
			start: n[u]
		};
	}, d = e.own === void 0 ? void 0 : u(s);
	return (e) => {
		let { column: t, last: a, start: s } = u(e);
		if (d && d.column === t && d.last === a) return;
		let f = a ? Hv(a.frame).end + i.height : r.y;
		return Kv(!1, a !== void 0 && (l(a) !== t || Math.abs(f - s) > 1) ? s + o.frame.height + i.height / 2 : Math.max(n.y, s - i.height / 2), c[t]);
	};
}, oy = (e, { padding: t = 0 }) => {
	let [n, r, i = n, a = r] = Array.isArray(t) ? t : [t, t];
	return {
		x: e.x + a,
		y: e.y + n,
		width: Math.max(0, e.width - a - r),
		height: Math.max(0, e.height - n - i)
	};
}, sy = (e, t, n) => {
	let r = n[e.id];
	if (!r) return;
	let i = e.layoutRules ?? {}, { gap: a = 0, column_gap: o = a, row_gap: s = a } = i, c = e.children.filter(({ id: e, hidden: t }) => !t && n[e]), { item: l, size: u } = t, d = c.findIndex(({ id: e }) => e === l.id), f = d >= 0;
	return {
		rules: i,
		box: r,
		inside: oy(r, i),
		gaps: {
			width: o,
			height: s
		},
		placed: c.filter(({ id: e }) => e !== l.id).map((e) => ({
			item: e,
			frame: n[e.id]
		})),
		arriving: {
			item: l,
			frame: f ? n[l.id] : {
				x: 0,
				y: 0,
				...u
			}
		},
		own: f ? d : void 0
	};
}, cy = (e) => {
	let t = us(e.rules);
	return t === "grid" ? iy(e) : t === "masonry" ? ay(e) : ey(e);
}, ly = (e, { start: t, end: n }) => Math.max(t - e, e - n, 0), uy = ({ x: e, y: t }, n) => Math.hypot(ly(e, Vv(n)), ly(t, Hv(n))), dy = ({ x: e, y: t, length: n, isVertical: r }) => ({
	x: e,
	y: t,
	width: r ? 0 : n,
	height: r ? n : 0
}), fy = ({ placed: e, arriving: t }, n, { children: r }) => {
	if (n > 0) return {
		id: e[n - 1].item.id,
		edge: "after"
	};
	let i = r.find(({ id: e }) => e !== t.item.id);
	return i && {
		id: i.id,
		edge: "before"
	};
}, py = (e, t, n, r) => {
	let i = sy(e, t, n);
	if (!i) return;
	let { own: a, placed: o } = i, s = cy(i), c = a === void 0 ? Infinity : uy(r, i.arriving.frame), l;
	for (let t = 0; t <= o.length; t += 1) {
		let n = t === a ? void 0 : s(t), o = n ? uy(r, dy(n)) : Infinity;
		n && (o < c || l && o === c) && (c = o, l = {
			beside: fy(i, t, e),
			marker: n
		});
	}
	return l;
}, my = (e, t) => [...d(e, t).toReversed(), s(e, t)?.item].find((e) => e !== void 0 && r(e)), hy = ({ dashboard: e, preview: t }, n) => {
	let r = n && my(e.items, n);
	if (!r) return !0;
	let i = s(t?.composedFrom.items ?? [], r.id)?.item, a = JSON.stringify({
		...r,
		x: 0,
		y: 0
	});
	return JSON.stringify({
		...i,
		x: 0,
		y: 0
	}) === a;
}, gy = (e, t, n) => {
	let { w: r, h: i } = e.layoutRules ?? {}, a = C(e, n), o = t && e.kind === "widget" ? e.widget.fallbackSize ?? a : a;
	return {
		width: typeof r == "number" ? r : o.width,
		height: typeof i == "number" ? i : o.height
	};
}, _y = (e, t, n, i) => {
	let { dashboard: a, preview: o } = e;
	if (!o || !hy(e, n.id)) return {
		kind: "unknown",
		containerId: n.id
	};
	let c = Bv(a.items, o.itemBounds), l = s(a.items, t.id)?.parent, u = py(n, {
		item: t,
		size: gy(t, l ? r(l) : !1, c[t.id])
	}, c, i);
	return u ? {
		kind: "layout",
		containerId: n.id,
		slot: u
	} : {
		kind: "nothing",
		containerId: n.id
	};
}, vy = (e, t, n) => {
	let { dashboard: i, definitions: a } = e, { items: o } = i, c = ce(o, n.x, n.y, [t.id], e.enteredGroupId, e.measure, e.edge), l = s(o, t.id)?.parent, u = c && c.id !== l?.id ? Kl(i, [t], c.id, a) : void 0;
	return u ? {
		kind: "refused",
		refusal: u
	} : c && r(c) ? _y(e, t, c, n) : {
		kind: hy(e, l?.id) && hy(e, c?.id) ? "absolute" : "unknown",
		containerId: c?.id
	};
}, yy = (e, t, { beside: n }) => n ? {
	itemId: e,
	targetId: n.id,
	edge: n.edge
} : {
	itemId: e,
	targetId: t,
	edge: "inside"
}, by = (e, t, n, r) => {
	let i = d(e, t).find(({ id: t }) => s(e, t)?.parent?.id === n);
	return i ? {
		itemId: t,
		targetId: i.id,
		edge: "before",
		by: r
	} : {
		itemId: t,
		targetId: n ?? "",
		edge: "inside",
		by: r
	};
}, xy = (e, t, n) => {
	let r = s(e, n)?.item, i = s(t, n)?.item;
	if (!r || !i) return {
		x: 0,
		y: 0
	};
	let a = C(r), o = C(i);
	return {
		x: o.x - a.x,
		y: o.y - a.y
	};
}, Sy = ({ display: e, language: t }) => {
	if (!Mm(e)) return;
	let { width: n, height: r, padding: i, palette: a } = e;
	return {
		width: n,
		height: r,
		padding: i,
		palette: a,
		language: t
	};
}, Cy = (e, t) => {
	let { display: n, language: r } = e.file.dashboard, i = Sy(t);
	return i !== void 0 && r === i.language && n.width === i.width && n.height === i.height && n.padding === i.padding && n.palette === i.palette;
}, wy = class {
	constructor(e, t) {
		this.failed = !1, this.asked = "", this.round = 0, this.ask = e, this.onAnswer = t;
	}
	update(e) {
		let t = e ? JSON.stringify(e) : "";
		if (t !== this.asked && (this.leave(), this.asked = t, e)) {
			if (!this.starters) {
				this.fetch(e);
				return;
			}
			this.timer = setTimeout(() => void this.fetch(e), 250);
		}
	}
	clear() {
		this.leave(), this.starters = void 0, this.failed = !1, this.onAnswer();
	}
	leave() {
		this.round += 1, this.asked = "", clearTimeout(this.timer);
	}
	async fetch(e) {
		let { round: t } = this, n = [], r = !1;
		try {
			n = await this.ask(e);
		} catch {
			r = !0;
		}
		t === this.round && (this.starters = n, this.failed = r, this.onAnswer());
	}
}, Ty = (e, t, n) => e.find(({ id: e }) => e === t?.id) ?? (n ? e[0] : void 0), Ey = (e, t, n) => t.name.trim() ? t.name : Bm(e, n, t.language), Dy = (e, t, n) => ({
	...Cm(t.language),
	...e,
	...km(t),
	name: Ey(e, t, n)
}), Oy = async (e, t, n, r, i) => {
	let { design: a } = await l_(e, t.file, n);
	return Dy(a, r, i);
}, ky = (e) => {
	switch (og(e)) {
		case "entity_does_not_fit":
		case "too_many_choices": return A.starters.sourceDoesNotFit;
		case "entity_not_here": return A.starters.sourceNotHere;
		default: return H(e, A.app.createFailed);
	}
}, Ay = ({ width: e, height: t, rotation: n }) => `${e}x${t}, ${n}°`, jy = class {
	constructor(e, t) {
		this.dashboards = [], this.seen = [], this.requests = /* @__PURE__ */ new Map(), this.kept = /* @__PURE__ */ new Map(), this.isDrawing = !1, this.ask = e, this.onChange = t;
	}
	get shown() {
		return new Map([...this.kept].map(([e, { url: t }]) => [e, t]));
	}
	update(e) {
		if (e !== this.dashboards) {
			this.dashboards = e;
			for (let [e, t] of this.kept) {
				let n = this.find(e);
				(!n || Ay(n.display) !== t.shape) && this.kept.delete(e);
			}
			for (let [e, t] of this.requests) this.find(e)?.updatedAt !== t.updatedAt && this.requests.delete(e);
			this.goOn();
		}
	}
	see(e) {
		this.seen = e, this.goOn();
	}
	askAgain() {
		this.requests.clear(), this.goOn();
	}
	leave() {
		this.seen = [], this.requests.clear();
	}
	find(e) {
		return this.dashboards.find(({ id: t }) => t === e);
	}
	goOn() {
		for (let e of this.seen) {
			let t = this.find(e);
			t && !this.requests.has(e) && this.lookUp(t);
		}
		this.drawNext();
	}
	async lookUp(e) {
		let t = {
			updatedAt: e.updatedAt,
			step: "looking-up"
		};
		this.requests.set(e.id, t);
		let n = await this.answerTo(e, t, !1);
		t.step = n && !n.isCurrent ? "outdated" : "settled", this.drawNext();
	}
	async drawNext() {
		if (this.isDrawing) return;
		let e = this.nextToDraw(), t = e && this.requests.get(e.id);
		t && (t.step = "settled", this.isDrawing = !0, await this.answerTo(e, t, !0), this.isDrawing = !1, this.drawNext());
	}
	nextToDraw() {
		let e = this.seen.map((e) => this.requests.get(e)?.step);
		if (e.includes("looking-up")) return;
		let t = e.indexOf("outdated");
		return t < 0 ? void 0 : this.find(this.seen[t]);
	}
	async answerTo(e, t, n) {
		let r;
		try {
			r = await this.ask(e.id, n);
		} catch {
			return;
		}
		return this.requests.get(e.id) === t && this.keep(e, r), r;
	}
	keep({ id: e, display: t }, { picture: n, display: r }) {
		let i = Ay(t);
		n === null || !r || Ay(r) !== i || this.kept.get(e)?.url !== n && (this.kept.set(e, {
			url: n,
			shape: i
		}), this.onChange());
	}
}, My = (e, t) => ({
	dashboardId: t,
	language: e.language,
	locale: e.locale,
	timeZone: Sm(e),
	now: /* @__PURE__ */ new Date()
}), Ny = (e, t) => !!(e && t) && e?.uploadId === t?.uploadId && e?.expiresAt === t?.expiresAt, Py = ({ news: e, isListening: t }) => t ? e : void 0, Fy = ({ delivery: e, isReplaced: t }, n) => t ? !0 : e.status === "sending" ? !1 : !n || e.status !== "queued" && ![n.latest, n.ended].some((t) => t?.status === "delivered" && !Ny(t, e)), Iy = (e) => {
	let { answer: t } = e;
	return t && !Fy(t, Py(e)) ? {
		...e,
		answer: void 0
	} : e;
}, Ly = (e = [], t) => {
	let n = e.some((e) => Ny(e, t));
	return t && n && t.status !== "queued" ? t : void 0;
}, Ry = (e, t) => {
	let { latest: n, waiting: r } = t, i = t.ended ?? Ly(e.seenWaiting, n) ?? (Ny(n, e.news?.latest) ? e.ended : void 0);
	return Iy({
		...e,
		news: t,
		isListening: !0,
		seenWaiting: r,
		ended: i
	});
}, zy = (e) => ({
	...e,
	isListening: !1
}), By = (e) => ({
	...e,
	answer: void 0,
	ended: void 0,
	closed: void 0
}), Vy = (e, t) => {
	let { delivery: n } = t, r = n.status === "queued" && !Py(e);
	return Iy({
		...e,
		answer: t,
		seenWaiting: r ? [n] : e.seenWaiting,
		sent: t
	});
}, Hy = (e) => {
	if (e.answer) return e.answer.delivery;
	let [t] = (Py(e)?.waiting ?? []).toSorted((e, t) => t.uploadId - e.uploadId);
	return Ny(t, e.closed) ? void 0 : t ?? e.ended;
}, Uy = (e) => {
	let t = Hy(e), n = t?.status === "queued" && !e.answer?.isReplaced ? t : e.closed;
	return e.answer ? {
		...e,
		answer: void 0,
		closed: n
	} : {
		...e,
		ended: void 0,
		closed: n
	};
}, Wy = (e, t) => {
	let n = new Intl.DateTimeFormat("en", {
		timeZone: t,
		year: "numeric",
		month: "numeric",
		day: "numeric"
	}).formatToParts(e), r = (e) => Number(n.find(({ type: t }) => t === e)?.value);
	return Date.UTC(r("year"), r("month") - 1, r("day")) / 864e5;
}, Gy = (e, { language: t, locale: n, timeZone: r, now: i }) => {
	let a = new Date(e ?? "");
	if (Number.isNaN(a.getTime())) return "";
	let o = Math.abs(Wy(a, r) - Wy(i, r)), s = o > 6;
	return new Intl.DateTimeFormat(t, {
		timeZone: r,
		...o > 0 && { weekday: "short" },
		...s && {
			day: "numeric",
			month: "short"
		},
		hour: "numeric",
		minute: "2-digit",
		hourCycle: xm(n) === "12" ? "h12" : "h23"
	}).format(a);
}, Ky = (e, t) => {
	let n = A.delivery;
	return e.dashboardName ? e.dashboardId === t ? n.own : n.other(e.dashboardName) : n.card;
}, qy = (e, t) => {
	let n = Ky(e, t.dashboardId);
	switch (e.status) {
		case "delivered": {
			let r = Gy(e.settledAt, t);
			return {
				type: "success",
				text: n.arrived(r)
			};
		}
		case "dropped": {
			let t = A.delivery.reasons[e.reason ?? "not_delivered"];
			return {
				type: "warning",
				text: n.dropped(t)
			};
		}
		default: return {
			type: "info",
			text: n.unknown
		};
	}
}, Jy = (e, t, n) => {
	let r = A.delivery;
	if (t.answer?.isReplaced) {
		let { replaced: t } = Ky(e, n.dashboardId);
		return {
			type: "info",
			text: t
		};
	}
	if (e.status === "queued") {
		let t = Gy(e.expiresAt, n), { waiting: r } = Ky(e, n.dashboardId);
		return {
			type: "info",
			text: r(t)
		};
	}
	return t.answer ? e.status === "delivered" ? {
		type: "success",
		text: r.delivered
	} : {
		type: "info",
		text: r.unconfirmed
	} : qy(e, n);
}, Yy = (e, t) => {
	let n = Hy(e);
	if (!n) return;
	let { type: r, text: i } = Jy(n, e, t), a = Py(e)?.latest, o = Ny(e.sent?.delivery, n) ? e.sent?.sourcePrompts ?? [] : [], s = [i];
	return n.status === "queued" && !e.answer?.isReplaced && a?.status === "delivered" && s.push(A.delivery.replacesNewer), o.length > 0 && n.status !== "dropped" && s.push(A.delivery.asksForSources(o.join(", "))), {
		type: r,
		text: s.join(". ")
	};
}, Xy = (e, t, n) => Yy(Vy({}, n), My(e, t)) ?? {
	type: "info",
	text: A.delivery.unconfirmed
}, Zy = 5e3, Qy = class {
	constructor(e) {
		this.state = {}, this.forgetSubscription = () => {
			this.subscription && (this.subscription.isWanted = !1), this.subscription = void 0, this.change(zy(this.state));
		}, this.subscribe = () => {
			if (!this.connection || !this.subject) return;
			this.stopListening();
			let e = { isWanted: !0 };
			this.subscription = e, a_(this.connection, this.subject.deviceId, (t) => {
				e.isWanted && this.change(Ry(this.state, t));
			}).then((t) => {
				let n = () => void t().catch(() => void 0);
				e.isWanted ? e.end = n : n();
			}).catch(() => {
				e.isWanted && this.forgetSubscription();
			});
		}, this.onChange = e;
	}
	follow(e, t) {
		let n = t?.display.deviceId, r = t && n ? {
			dashboardId: t.id,
			deviceId: n
		} : void 0;
		this.isAbout(r) || this.leave(), !(!e || !r || this.connection) && (this.subject = r, this.connection = e.connection, this.connection.addEventListener("disconnected", this.forgetSubscription), this.connection.addEventListener("ready", this.subscribe), this.subscribe());
	}
	pause() {
		this.connection && (this.connection.removeEventListener("disconnected", this.forgetSubscription), this.connection.removeEventListener("ready", this.subscribe), this.connection = void 0, this.stopListening(), this.hideAnswer());
	}
	beginSend() {
		let { subject: e } = this, t = () => this.isAbout(e);
		return this.subscription || this.subscribe(), this.change(By(this.state)), {
			isWanted: t,
			answer: (e) => {
				t() && this.showAnswer(e);
			}
		};
	}
	close() {
		this.change(Uy(this.state));
	}
	message(e) {
		if (!e || !this.subject) return;
		let t = My(e, this.subject.dashboardId);
		return Yy(this.state, t);
	}
	isAbout(e) {
		return this.subject?.dashboardId === e?.dashboardId && this.subject?.deviceId === e?.deviceId;
	}
	leave() {
		this.pause(), this.subject = void 0, this.state = {};
	}
	stopListening() {
		let { subscription: e } = this;
		this.forgetSubscription(), e?.end?.();
	}
	showAnswer(e) {
		this.hideAnswer(), this.change(Vy(this.state, e)), this.answerTimer = setTimeout(() => this.hideAnswer(), Zy);
	}
	hideAnswer() {
		this.answerTimer && clearTimeout(this.answerTimer), this.state.answer && this.change({
			...this.state,
			answer: void 0
		});
	}
	change(e) {
		this.state = e, this.onChange();
	}
}, $y = {}, eb = () => {
	let e = Vh(), t = $y.source?.isPointer;
	return () => {
		e && ($y.source ? $y.source.moveTo(e, t) : e.focus({ preventScroll: !0 }));
	};
}, tb = class {
	constructor(e) {
		this.fromPointer = !1, this.lastInput = "key", this.onPointerDown = () => {
			this.fromPointer = !0, this.lastInput = "pointer";
		}, this.onKeyDown = () => {
			let e = Vh();
			this.lastInput === "key" && e !== this.focusBeforeKey && (this.fromPointer = !1), this.lastInput = "key", this.focusBeforeKey = e;
		}, e.addController(this);
	}
	hostConnected() {
		$y.source = this, window.addEventListener("pointerdown", this.onPointerDown, !0), window.addEventListener("keydown", this.onKeyDown, !0);
	}
	hostDisconnected() {
		$y.source === this && ($y.source = void 0), window.removeEventListener("pointerdown", this.onPointerDown, !0), window.removeEventListener("keydown", this.onKeyDown, !0);
	}
	get isPointer() {
		return this.fromPointer;
	}
	moveTo(e, t = this.fromPointer) {
		e.focus({ preventScroll: !0 }), this.focusBeforeKey = e, this.fromPointer = t;
	}
}, nb = (e) => e.entities.length > 0 || e.slots.length > 0, rb = (e) => nb(e) || e.templates.length > 0 || e.unclearWidgets.length > 0 || e.tooMany, ib = ({ offers: e }, t) => {
	if (t.length === 0) return;
	let [n, ...r] = t.map((t) => new Set(e[t]));
	return [...n].filter((e) => r.every((t) => t.has(e)));
}, ab = (e) => [...new Set(e.map(({ name: e }) => e))], ob = (e, t) => {
	if (t.size === 0) return e;
	let n = (e) => e.map((e) => ({
		...e,
		usedBy: e.usedBy.filter(({ leftOutWith: e }) => !e.some((e) => t.has(e)))
	})).filter(({ usedBy: e }) => e.length > 0);
	return {
		...e,
		entities: n(e.entities),
		templates: n(e.templates)
	};
}, sb = (e, { id: t, chosen: n }) => {
	let r = { ...e.entities };
	return n === void 0 || n === t ? delete r[t] : r[t] = n, {
		...e,
		entities: r
	};
}, cb = (e, { id: t, chosen: n }) => {
	let r = { ...e.slots };
	return n.length === 0 ? delete r[t] : r[t] = n, {
		...e,
		slots: r
	};
}, lb = {
	entities: {},
	slots: {}
}, ub = (e, t, n, r = vh(t.display, n)) => ({
	id: e,
	step: "display",
	draft: {
		...t,
		display: r
	},
	displayRound: 0,
	choices: lb,
	choicesFor: "",
	error: ""
}), db = ({ step: e }) => e === "display" ? 1 : e === "send" ? 3 : 2, fb = ({ work: e }) => e === "storing" || e === "sending", pb = ({ questions: e }) => e !== void 0 && rb(e.entities), mb = ({ questions: e }) => e !== void 0 && nb(e.entities), hb = (e) => e.step === "sources" ? "starter" : e.step === "send" ? pb(e) ? "sources" : "starter" : "display", gb = ({ starter: e, draft: t }) => e !== void 0 && Cy(e, t), _b = (e, t) => ({
	...e,
	draft: {
		...e.draft,
		display: t
	}
}), vb = (e) => {
	let { display: t } = e.draft;
	return t.deviceId ? _b(e, vh(t, [])) : e;
}, yb = (e, t) => !wh(e, [t]) && e.palette === t.palette, bb = (e, t, n) => {
	let { display: r } = e.draft, i = t.find(({ id: e }) => e === r.deviceId), a = !n && t.length > 0;
	return (r.deviceId ? i !== void 0 && yb(r, i) : !a) ? e : {
		..._b(e, i ? hh(r, i) : vh(r, t)),
		step: "display",
		displayRound: e.displayRound + 1
	};
}, xb = (e, t) => {
	if (!t) return {
		...e,
		starter: t
	};
	let n = t.id === e.choicesFor;
	return {
		...e,
		starter: t,
		choices: n ? e.choices : lb,
		choicesFor: t.id
	};
}, Sb = ({ step: e, picture: t, work: n, stored: r }) => e === "send" && !t && !n && !r, Cb = (e) => e.step === "send" && !e.stored && !fb(e) && mb(e), wb = ({ draft: e }) => {
	let { display: t } = e, n = !Mm(t);
	return t.deviceId ? [{ action: "without-display" }, {
		action: "next",
		isMain: !0
	}] : [{
		action: "without-display",
		isMain: !0,
		isDisabled: n
	}];
}, Tb = (e) => {
	let { draft: t, stored: n, result: r, picture: i, isSendUnsure: a } = e;
	if (r) return [
		...a ? [{ action: "try-again" }] : [],
		{ action: "open" },
		{
			action: "done",
			isMain: !0
		}
	];
	let o = fb(e);
	if (n && !o) return [{ action: "open" }, {
		action: "try-again",
		isMain: !0
	}];
	let s = {
		action: "back",
		isDisabled: o
	};
	return t.display.deviceId ? [
		s,
		{
			action: "keep",
			isDisabled: o
		},
		{
			action: "send",
			isMain: !0,
			isDisabled: o || !i
		}
	] : [s, {
		action: "keep",
		isMain: !0,
		isDisabled: o
	}];
}, Eb = (e) => {
	switch (e.step) {
		case "display": return wb(e);
		case "starter": return [
			{ action: "back" },
			{ action: "empty" },
			{
				action: "next",
				isMain: !0,
				isDisabled: !gb(e)
			}
		];
		case "sources": return [
			{ action: "back" },
			...mb(e) ? [{ action: "skip-sources" }] : [],
			{
				action: "next",
				isMain: !0
			}
		];
		case "send": return Tb(e);
	}
}, Db = (e, t) => t === "redraw" ? Sb(e) : t === "look-again" ? e.step === "display" : t === "choose-sources" ? Cb(e) : Eb(e).some((e) => e.action === t && !e.isDisabled), Ob = (e) => cg(e) ? {
	result: {
		type: "warning",
		text: A.guide.maybeSentHint
	},
	error: "",
	isSendUnsure: !0
} : { error: H(e, A.app.sendFailed) }, kb = ({ name: e }, { isListOld: t }) => {
	let { maybeStored: n, maybeStoredListOld: r } = A.guide;
	return {
		type: "warning",
		text: (t ? r : n)(e)
	};
}, Ab = ({ name: e }, t) => {
	let n = A.guide, r = H(t, A.app.createFailed), i = [n.notStored(e)];
	return ug(t) || i.push(n.reason(r)), {
		type: "error",
		text: i.join(" ")
	};
}, jb = ({ name: e }, { result: t, error: n }) => {
	let r = A.guide;
	return t ? {
		type: t.type,
		text: r.resultOf(e, t.text)
	} : {
		type: "error",
		text: r.savedNotSent(e, n)
	};
}, Mb = "opendisplay_studio.guide_closed", Nb = () => {
	try {
		return window.localStorage.getItem(Mb) !== null;
	} catch {
		return !1;
	}
}, Pb = () => {
	try {
		window.localStorage.setItem(Mb, "1");
	} catch {}
}, Fb = class {
	constructor(e) {
		this.isOpen = !1, this.hadDevices = !1, this.lastId = 0, this.round = 0, this.owner = e;
	}
	get shown() {
		return this.isOpen ? this.guide : void 0;
	}
	open(e) {
		let t = this.owner.devices(), { guide: n } = this;
		if (!n || e) {
			this.lastId += 1;
			let n = this.owner.freshDashboard();
			this.guide = ub(this.lastId, n, t, e);
		} else fb(n) || (this.guide = bb(n, t, this.hadDevices));
		this.hadDevices = t.length > 0, this.isOpen = !0, this.owner.changed(), this.drawAgain();
	}
	close() {
		Pb(), this.isOpen = !1;
		let { guide: e } = this;
		e?.stored ? this.guide = void 0 : e && !fb(e) && this.go({}), this.owner.changed(), this.owner.closed();
	}
	act(e) {
		let { guide: t } = this;
		if (!(!t || !Db(t, e))) switch (e) {
			case "without-display":
				this.guide = vb(t), this.go({ step: "starter" });
				break;
			case "back":
				this.go({ step: hb(t) });
				break;
			case "next":
				this.goOn(t);
				break;
			case "empty":
				this.end(), this.owner.startEmpty(t.draft.display);
				break;
			case "skip-sources":
				this.change({ choices: lb }), this.prepare();
				break;
			case "keep":
				this.keepAsDraft(t);
				break;
			case "send":
			case "try-again":
				this.sendFirstDashboard(t);
				break;
			case "open":
				t.stored && this.owner.edit(t.stored) && this.end();
				break;
			case "done":
				this.close();
				break;
			case "look-again":
				this.lookAgain();
				break;
			case "choose-sources":
				this.go({ step: "sources" });
				break;
			case "redraw": this.draw();
		}
	}
	useDisplay(e) {
		this.guide &&= _b(this.guide, e), this.go({});
	}
	useStarter(e) {
		let { guide: t } = this;
		t && (this.guide = xb(t, e), gb(t) && e?.id === t.starter?.id ? this.owner.changed() : this.go({}));
	}
	chooseEntity(e) {
		let { guide: t } = this;
		if (!t) return;
		let { id: n, chosen: r } = e;
		this.change({ choices: sb(t.choices, {
			id: n,
			chosen: r
		}) });
	}
	chooseForSlot(e) {
		let { guide: t } = this;
		t && this.change({ choices: cb(t.choices, e) });
	}
	change(e) {
		this.guide && (this.guide = {
			...this.guide,
			...e
		}, this.owner.changed());
	}
	go(e) {
		this.round += 1, this.change({
			work: void 0,
			error: "",
			found: void 0,
			...e
		});
	}
	end() {
		this.close(), this.guide = void 0;
	}
	async ask(e, t, n) {
		let r = this.owner.hass();
		if (!r) return;
		this.go({ work: e });
		let { round: i } = this, a, o = "";
		try {
			a = await t(r);
		} catch (e) {
			o = n(e);
		}
		if (i === this.round) return this.change({
			work: void 0,
			error: o
		}), a;
	}
	async lookAgain() {
		let e = new Set(this.owner.devices().map(({ id: e }) => e));
		await this.ask("looking", () => this.owner.loadDevices(), () => "");
		let { guide: t } = this;
		if (!this.isOpen || t?.step !== "display") return;
		let n = this.owner.devices();
		this.guide = bb(t, n, this.hadDevices), this.hadDevices = n.length > 0;
		let r = n.filter(({ id: t }) => !e.has(t));
		this.change({ found: r.map(({ name: e }) => e) });
	}
	async goOn(e) {
		e.work !== "reading" && (e.step === "display" ? this.go({ step: "starter" }) : e.step === "sources" ? await this.prepare() : gb(e) && await this.askForSources(e.starter));
	}
	async askForSources(e) {
		if (!e) return;
		let t = await this.ask("reading", (t) => l_(t, e.file), ky);
		t && (this.change({ questions: t }), rb(t.entities) ? this.go({ step: "sources" }) : await this.prepare());
	}
	async prepare() {
		let { starter: e, choices: t, draft: n } = this.guide ?? {};
		if (!e || !t || !n) return;
		let r = await this.ask("reading", (r) => Oy(r, e, {
			colorMap: {},
			leaveOut: [],
			...t
		}, n, this.owner.dashboards()), ky);
		r && (this.go({
			step: "send",
			prepared: r
		}), await this.draw());
	}
	async draw(e = "") {
		let { prepared: t } = this.guide ?? {};
		if (!t) return;
		this.change({ picture: void 0 });
		let n = this.ask("drawing", (e) => t_(e, t), (e) => H(e, A.app.previewFailed));
		e && this.change({ error: e });
		let r = await n;
		r && this.change({
			picture: r,
			error: e
		});
	}
	drawAgain() {
		let { guide: e } = this;
		if (e?.step !== "send" || !e.prepared || fb(e)) return;
		let { prepared: t, error: n } = e, r = Bm(t, this.owner.dashboards(), t.language);
		this.change({ prepared: {
			...t,
			name: r
		} }), this.draw(n);
	}
	async sendFirstDashboard(e) {
		let t = e.stored ?? await this.store(e, "ready");
		t && await this.send(e.id, t);
	}
	async keepAsDraft(e) {
		let t = await this.store(e, "draft");
		!t || !this.isShown(e.id) || (this.end(), this.owner.edit(t));
	}
	isShown(e) {
		return this.isOpen && this.guide?.id === e;
	}
	async store({ id: e, prepared: t }, n) {
		if (t) {
			this.go({ work: "storing" });
			try {
				let r = await this.owner.store({
					...t,
					status: n
				});
				return this.guide?.id === e && (this.guide = this.isOpen ? {
					...this.guide,
					stored: r
				} : void 0), r;
			} catch (n) {
				if (n instanceof lg) {
					this.endUnsure(e), this.owner.tell(kb(t, n));
					return;
				}
				let r = H(n, A.app.createFailed), i = this.guide?.id === e;
				if (i && this.change({
					work: void 0,
					error: r
				}), !this.isShown(e)) {
					let e = Ab(t, n);
					this.owner.tell({
						...e,
						isUntilGuideOpens: i
					});
				}
				return;
			}
		}
	}
	endUnsure(e) {
		this.isShown(e) ? this.end() : this.guide?.id === e && (this.guide = void 0);
	}
	async send(e, t) {
		let n = this.owner.hass();
		if (!n) return;
		this.isShown(e) && this.change({
			work: "sending",
			result: void 0,
			isSendUnsure: !1,
			error: ""
		});
		let r;
		try {
			let e = await i_(n, t);
			r = {
				result: Xy(n, t.id, e),
				error: ""
			};
		} catch (e) {
			r = Ob(e);
		}
		this.isShown(e) ? this.change({
			work: void 0,
			...r
		}) : this.owner.tell(jb(t, r));
	}
}, Ib = 100, Lb = class {
	constructor() {
		this.undoStack = [], this.redoStack = [];
	}
	get undoCount() {
		return this.undoStack.length;
	}
	get redoCount() {
		return this.redoStack.length;
	}
	get steps() {
		return [...this.undoStack, ...this.redoStack];
	}
	record(e) {
		this.undoStack.push(structuredClone(e)), this.undoStack.length > Ib && this.undoStack.shift(), this.redoStack = [];
	}
	undo(e) {
		let t = this.undoStack.pop();
		if (t !== void 0) return this.redoStack.push(structuredClone(e)), t;
	}
	redo(e) {
		let t = this.redoStack.pop();
		if (t !== void 0) return this.undoStack.push(structuredClone(e)), t;
	}
	update(e) {
		this.undoStack = this.undoStack.map(e), this.redoStack = this.redoStack.map(e);
	}
	clear() {
		this.undoStack = [], this.redoStack = [];
	}
}, Rb = (e) => A.warnings.unknown(e.itemName, e.code), zb = (e) => {
	let t = A.warnings, { itemName: n, axis: r, excess: i, required: a, available: o } = e;
	if (r !== "width" && r !== "height") return Rb(e);
	switch (e.code) {
		case "content_overflow": return t.contentOverflow[r](n, i);
		case "below_minimum_size": return t.belowMinimumSize[r](n, a, o);
		case "text_overflow": return t.textOverflow[r](n, i);
	}
}, Bb = (e) => {
	let t = A.warnings;
	switch (e.code) {
		case "content_overflow":
		case "below_minimum_size":
		case "text_overflow": return e.partsDropped ? t.withDroppedParts(zb(e)) : zb(e);
		case "elements_dropped": return t.elementsDropped(e.itemName);
		case "frame_empty": return t.frameEmpty[e.axis]?.(e.itemName) ?? Rb(e);
		case "widget_not_installed": return t.widgetNotInstalled(e.itemName, e.widget);
		case "widget_slow": return t.widgetSlow(e.itemName, e.budget);
		case "widget_failed": return t.widgetFailed(e.itemName, e.message);
		case "element_failed": return t.elementFailed(e.itemName, e.message);
		case "font_not_installed": return t.fontNotInstalled(e.itemName, e.font, e.replacement);
		case "expression_failed": return `${e.itemName}.${e.field}: ${e.message}`;
		case "source_failed": return e.age === void 0 ? `${e.source}: ${e.message}` : t.sourceFailedWithOldData(e.source, e.message, e.age);
		case "image_failed": return t.imageFailed(e.url, e.message);
		case "recorder_not_running": return t.recorderNotRunning;
		case "history_empty": return t.historyEmpty(e.entities);
		case "history_failed": return t.historyFailed(e.message);
		default: return Rb(e);
	}
}, Vb = (e) => JSON.stringify(e, [
	"code",
	"itemId",
	"axis",
	"field",
	"source",
	"url",
	"font"
]), Hb = (e, t) => {
	let n = s(e.items, t);
	if (!n) return;
	let { parent: r } = n;
	return r ? {
		x: 0,
		y: 0,
		width: r.width,
		height: r.height
	} : un(e);
}, Ub = (e, t, n, r) => {
	let i = s(e.items, t), a = Hb(e, t);
	if (!i || !a || i.item.locked) return;
	let o = C(i.item, r), c = rt(n, "lt"), l = a.x + (a.width - o.width) * c.x, u = a.y + (a.height - o.height) * c.y;
	w(i.item, Math.round(l - o.x), Math.round(u - o.y)), pn(i.item, e.display);
}, Wb = .5, Gb = (e, t) => e.x >= -.5 && e.y >= -.5 && e.x + e.width <= t.width + Wb && e.y + e.height <= t.height + Wb, Kb = (e, t) => e.x >= t.width || e.y >= t.height || e.x + e.width <= 0 || e.y + e.height <= 0, qb = (e, t) => e.width >= t.width && e.height >= t.height, Jb = (e, t, n) => {
	let r = n * Math.PI / 180, [i, a] = [Math.cos(r), Math.sin(r)], o = [e.x, e.x + e.width].flatMap((n) => [e.y, e.y + e.height].map((e) => ({
		x: t.x + (n - t.x) * i - (e - t.y) * a,
		y: t.y + (n - t.x) * a + (e - t.y) * i
	}))), s = Math.min(...o.map((e) => e.x)), c = Math.min(...o.map((e) => e.y)), l = Math.max(...o.map((e) => e.x)), u = Math.max(...o.map((e) => e.y));
	return {
		x: s,
		y: c,
		width: l - s,
		height: u - c
	};
}, Yb = (e, t) => {
	let n = t.itemBounds[e.id];
	if (!n || n.width <= 0 || n.height <= 0) return;
	let r = td(e);
	if (r === 0) return n;
	let i = t.itemPivots?.[e.id];
	return Jb(n, rd(n, i && {
		pivot: i,
		box: n
	}), r);
}, Xb = (e) => e.kind === "primitive" && e.primitive.type === "debug_grid", Zb = (e, t) => r(e) && t?.kind === "container" && (e.width !== t.width || e.height !== t.height), Qb = (e, n, r, i) => {
	let a = (t) => Gb(t, e.display) ? !Gb(t, n) : !Kb(t, e.display) && Kb(t, n), o = (e, r) => e.flatMap((e, s) => {
		if (Xb(e)) return [];
		let c = Yb(e, i), l = c !== void 0 && a(c), u = l ? [e.name.trim() || e.id] : [], d = r[s];
		if (!t(e) || Zb(e, d) || l && Kb(c, n)) return u;
		let f = d?.kind === "container" ? d.children : [];
		return [...u, ...o(e.children, f)];
	});
	return o(e.items, r);
}, $b = (e, t, n) => {
	let r = vo[n].map(({ value: e }) => e), i = e.map(({ source: e }) => [e, t[e]]).filter(([, e]) => r.includes(e));
	return {
		...Dg(e),
		...Object.fromEntries(i)
	};
}, ex = ({ outside: e, moved: t }) => {
	let n = A.displayReview, r = [];
	if (!e) r.push({
		...n.cannotTell,
		names: []
	});
	else if (e.length > 0) {
		let { title: i, help: a, helpWithMoved: o } = n.outside;
		r.push({
			title: i,
			help: t.length > 0 ? o : a,
			names: e
		});
	}
	return t.length > 0 && r.push({
		...n.moved,
		names: t
	}), r;
}, tx = (e) => e.colors.length > 0 || ex(e).length > 0, nx = async (e, { display: t }, { content: n, colorsToMap: r, moved: i }, a) => {
	let o = {
		of: e,
		colors: e.display.palette === t.palette ? [] : r,
		outside: [],
		moved: i
	};
	if (e.mode === "basic" || qb(t, e.display)) return o;
	let s = await a(e), c = s && Qb(e, t, n.items, s);
	return {
		...o,
		outside: c
	};
}, rx = async (e, t, n) => {
	let { now: r, draw: i, agreed: a } = n, o = r();
	if (!o) return;
	if (!Th(o.display, t.display)) return { content: {} };
	let s = a !== void 0 && Hm(a.of, o), c = await Kg(e, {
		...o,
		...t
	}, s ? a.colorMap : void 0);
	if (!r()) return;
	let l = s ? void 0 : await nx(o, t, c, i), u = r();
	if (!u) return;
	if (!Hm(o, u)) return rx(e, t, n);
	let { content: d } = c;
	return l && tx(l) ? {
		content: d,
		review: l
	} : { content: d };
}, ix = (e) => {
	let t = A.importDialog, n = [];
	return e.gridLost && n.push({
		...t.gridLost,
		names: []
	}), e.missingWidgets.length > 0 && n.push({
		...t.missingWidgets,
		names: e.missingWidgets
	}), e.missingFonts.length > 0 && n.push({
		...t.missingFonts,
		names: e.missingFonts
	}), n;
}, ax = (e) => ix(e).length > 0 || e.webAddresses.length > 0, ox = /* @__PURE__ */ new Set([
	"dashboard_changed",
	"not_found",
	"version_not_found"
]), sx = async (e, t, n) => {
	if (ox.has(og(n) ?? "")) try {
		let n = await Jg(e, t);
		return "dashboard" in n ? {
			kind: "newer",
			dashboard: n.dashboard
		} : {
			kind: "broken",
			dashboard: n.brokenDashboard
		};
	} catch (e) {
		if (og(e) === "not_found") return { kind: "deleted" };
		throw e;
	}
}, cx = (e, t) => og(e) === "version_not_kept" ? A.versions.notKept : H(e, t), lx = (e, t) => e.some(({ id: e }) => e === t.id) ? e.map((e) => e.id === t.id ? t : e) : [...e, t], ux = (e, t) => e.filter(({ id: e }) => e !== t), dx = ({ dashboards: e, brokenDashboards: t }, n) => ({
	dashboards: lx(e, n),
	brokenDashboards: ux(t, n.id)
}), fx = (e, t, n) => {
	if (n.kind === "newer") return dx(e, n.dashboard);
	let { dashboards: r, brokenDashboards: i } = e;
	return {
		dashboards: ux(r, t),
		brokenDashboards: n.kind === "broken" ? lx(i, n.dashboard) : ux(i, t)
	};
}, px = (e, { id: t, createdAt: n, updatedAt: r }) => ({
	...e,
	id: t,
	createdAt: n,
	updatedAt: r
}), mx = (e, t, n) => ({
	...px(e, n),
	name: n.name === t.name ? e.name : n.name
}), hx = (e, t, n) => e.updatedAt === t.updatedAt ? px(mx(n, t, e), n) : e, W = N`
  * {
    box-sizing: border-box;
  }
  button,
  input,
  select {
    font: inherit;
    color: inherit;
  }
  button {
    cursor: pointer;
  }
  ha-icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    color: currentColor;
    line-height: 1;
  }
  /* A message for screen readers; the picture shows the same. */
  .only-spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`, G = N`
  .status {
    padding: 5px 10px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .status.ready {
    color: #197438;
    background: #dff5e6;
  }
  .status.draft {
    color: #635b00;
    background: #f7efc3;
  }
  .status.broken {
    color: var(--studio-text);
    background: color-mix(
      in srgb,
      var(--error-color, #db4437) 22%,
      transparent
    );
  }
  .eyebrow {
    display: block;
    color: var(--studio-muted);
    font: 700 9px/1.2 var(--code-font-family, monospace);
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .icon-button {
    border: 0;
    border-radius: 7px;
    width: 34px;
    height: 34px;
    display: inline-grid;
    place-items: center;
    background: transparent;
    color: var(--studio-muted);
  }
  .icon-button:hover {
    background: var(--studio-accent-soft);
    color: var(--studio-accent);
  }
  .count {
    min-width: 22px;
    padding: 2px 6px;
    border-radius: 999px;
    text-align: center;
    background: var(--secondary-background-color, #eef1f2);
  }
  ha-dialog {
    --dialog-content-padding: 0;
  }
`, gx = N`
  .hint {
    pointer-events: auto;
    border-radius: 8px;
    background: var(--studio-surface);
    box-shadow: 0 8px 24px rgba(28, 38, 48, 0.14);
  }
  ha-alert.hint {
    max-width: 560px;
  }
  .hint-text {
    max-height: 4.5em;
    overflow-y: auto;
    overflow-wrap: anywhere;
  }
`, _x = N`
  .dashboard-card,
  .dashboard-add-card {
    min-width: 0;
    padding: 0;
    border: 1px solid var(--studio-border);
    border-radius: 13px;
    text-align: start;
    background: var(--studio-surface);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  }
  /* A card is as tall as its picture and its two lines; the add card matches it. */
  .dashboard-add-card {
    min-height: 200px;
  }
  .dashboard-card:hover,
  .dashboard-card:focus-within,
  .dashboard-add-card:hover,
  .dashboard-add-card:focus-visible {
    border-color: color-mix(
      in srgb,
      var(--studio-accent) 55%,
      var(--studio-border)
    );
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.09);
    outline: 0;
    transform: translateY(-1px);
  }
`, vx = N`
  .dashboard-card {
    position: relative;
    display: grid;
    grid-template-rows: 150px auto;
  }
  .dashboard-card-open {
    position: absolute;
    inset: 0;
    z-index: 1;
    padding: 0;
    border: 0;
    border-radius: inherit;
    background: transparent;
  }
  .dashboard-card-open:focus-visible {
    outline: 2px solid var(--studio-accent);
    outline-offset: 2px;
  }
  .dashboard-card-preview {
    position: relative;
    display: grid;
    place-items: center;
    overflow: hidden;
    padding: 35px 23px 23px;
    border-radius: 12px 12px 0 0;
    background: color-mix(
      in srgb,
      var(--primary-background-color, #f5f7f8) 70%,
      var(--studio-surface)
    );
    pointer-events: none;
  }
  .dashboard-card-copy {
    min-width: 0;
    display: grid;
    align-content: start;
    gap: 7px;
    padding: 13px 15px 15px;
    border-radius: 0 0 12px 12px;
    pointer-events: none;
  }
  .dashboard-card-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .dashboard-card-title strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
  }
  .dashboard-card-title .status {
    flex: none;
    padding: 3px 7px;
    font-size: 8px;
  }
  .dashboard-card-copy small {
    color: var(--studio-muted);
    font-size: 10px;
  }
`, yx = N`
  .box {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    height: 28px;
    padding: 0 8px;
    border: 1px solid var(--studio-border);
    border-radius: 7px;
    background: var(--secondary-background-color, #f3f5f6);
    color: var(--studio-text);
  }
  .box:hover {
    border-color: color-mix(
      in srgb,
      var(--studio-text) 25%,
      var(--studio-border)
    );
  }
  .box:focus-within {
    border-color: var(--primary-color);
  }
  .box.disabled {
    opacity: 0.55;
  }
  .box .inner-label,
  .box .unit {
    flex: none;
    color: var(--studio-muted);
    font-size: 10px;
  }
  .box input,
  .box select {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: 0;
    outline: 0;
    background: transparent;
    font-size: 12px;
  }
  .box input.mono {
    font-family: var(--code-font-family, monospace);
  }
  .field-label {
    display: block;
    margin-bottom: 4px;
    color: var(--studio-muted);
    font-size: 11px;
    font-weight: 500;
  }
  textarea.compact {
    display: block;
    width: 100%;
    min-height: 56px;
    padding: 8px;
    border: 1px solid var(--studio-border);
    border-radius: 7px;
    background: var(--secondary-background-color, #f3f5f6);
    color: var(--studio-text);
    font-size: 12px;
    resize: vertical;
  }
  textarea.compact.mono {
    font-family: var(--code-font-family, monospace);
  }
  textarea.compact:focus {
    border-color: var(--primary-color);
    outline: 0;
  }
  .segmented {
    display: flex;
    height: 28px;
    padding: 2px;
    border: 1px solid var(--studio-border);
    border-radius: 7px;
    background: var(--secondary-background-color, #f3f5f6);
  }
  .segmented button {
    flex: 1;
    min-width: 0;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: var(--studio-muted);
    font-size: 11px;
    font-weight: 500;
  }
  .segmented button[aria-pressed="true"] {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }
`, bx = N`
  .disclosure {
    margin-top: 10px;
  }
  .disclosure > summary {
    display: flex;
    align-items: center;
    gap: 7px;
    list-style: none;
    color: var(--studio-muted);
    font-size: 11px;
    cursor: pointer;
  }
  .disclosure > summary::-webkit-details-marker {
    display: none;
  }
  .disclosure > summary::before {
    content: "";
    flex: none;
    border: 4px solid transparent;
    border-left: 5px solid currentColor;
    border-right: 0;
    transition: transform 0.12s;
  }
  .disclosure[open] > summary::before {
    transform: rotate(90deg);
  }
  .value-fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 8px;
    margin-top: 10px;
  }
  .value-fields:first-child {
    margin-top: 0;
  }
  .value-field {
    min-width: 0;
  }
  .value-field.wide {
    grid-column: span 2;
  }
  .text-button {
    padding: 0;
    border: 0;
    background: none;
    color: var(--primary-color);
    font-size: 11px;
  }
  .field-help {
    color: var(--studio-muted);
    font-size: 10px;
    line-height: 1.45;
  }
`, xx = N`
  .code-workspace {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: clamp(18px, 3vw, 36px);
    background: var(--primary-background-color, #f5f7f8);
  }
  .code-panel {
    width: min(1080px, 100%);
    min-height: 100%;
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-inline: auto;
    padding: clamp(16px, 2vw, 24px);
    border: 1px solid var(--studio-border);
    border-radius: 12px;
    background: var(--studio-surface);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  }
  .code-panel > header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }
  .code-panel h1 {
    margin: 4px 0 0;
    font-size: 20px;
  }
  .code-panel p {
    margin: 5px 0 0;
    color: var(--studio-muted);
    font-size: 12px;
  }
  .code-panel textarea {
    flex: 1;
    min-height: 420px;
    width: 100%;
    resize: none;
    padding: 15px;
    border: 1px solid var(--studio-border);
    border-radius: 9px;
    outline: 0;
    color: #d9e4ee;
    background: #121a24;
    font: 12px/1.55 var(--code-font-family, monospace);
    white-space: pre;
    tab-size: 2;
  }
  .code-panel textarea:focus {
    border-color: var(--studio-accent);
    box-shadow: 0 0 0 1px var(--studio-accent);
  }
  .code-status {
    min-height: 16px;
    color: var(--studio-muted);
    font-size: 11px;
    text-align: end;
  }
  @media (max-width: 600px) {
    .code-workspace {
      padding: 10px;
    }
    .code-panel {
      padding: 13px;
    }
    .code-panel > header {
      align-items: stretch;
      flex-direction: column;
    }
  }
`, Sx = (e, t) => typeof t == "object" && t && !Array.isArray(t) ? Object.fromEntries(Object.entries(t).sort(([e], [t]) => e < t ? -1 : 1)) : t, Cx = (e) => JSON.stringify(e, Sx), wx = "opendisplay-studio-dashboard", Tx = 2, Ex = (e) => {
	let { name: t, mode: n, language: r, timeFormat: i, layout: a, items: o } = e;
	return {
		format: wx,
		version: Tx,
		dashboard: {
			name: t,
			mode: n,
			language: r,
			timeFormat: i,
			display: {
				...e.display,
				deviceId: void 0
			},
			layout: a,
			items: o
		}
	};
}, Dx = (e) => Qh(Ex(e)), Ox = (e) => new File([e], "dashboard.yaml", { type: "application/yaml" }), kx = (e, t, n) => {
	let { dashboard: r } = Ex({
		...t,
		name: n
	});
	return Wc(e) && Cx(e.dashboard) === Cx(r);
}, Ax = (e, t) => vm(_m(e, e.rotation), _m(t, t.rotation)), jx = (e, t, n) => {
	let { deviceId: r, profileId: i } = e.display, a = Ax(e.display, t.display);
	return e.display = {
		...t.display,
		deviceId: r
	}, a || (e.display.deviceId = null, t.display.profileId === i && (e.display.profileId = "custom")), t.name !== n.trim() && (e.name = t.name), e.language = t.language ?? e.language, e.items = t.items, t.timeFormat ? e.timeFormat = t.timeFormat : delete e.timeFormat, t.layout ? e.layout = t.layout : delete e.layout, e;
}, Mx = (e, t) => {
	let n = new Map(t.map(({ id: e, uses: t }) => [e, t]));
	return e.filter(({ id: e, uses: t }) => !t.every((t) => n.get(e)?.includes(t)));
}, Nx = (e) => ({
	missingWidgets: [],
	missingFonts: [],
	webAddresses: e,
	gridLost: !1
}), Px = (e) => {
	switch (og(e)) {
		case "file_is_basic":
		case "file_is_advanced": return A.app.modeIsFixed;
		case "address_stays": return A.yaml.addressStays;
		default: return Rg(e);
	}
}, Fx = (e) => ({
	message: Px(e),
	line: e instanceof $h ? e.line : void 0
}), Ix = (e) => Cx(e) ?? "", Lx = (e, t) => `${e}@${t}`, Rx = (e, t) => e.length === 0 ? [] : [e.slice(0, t), ...Rx(e.slice(t), t)], zx = class {
	constructor() {
		this.catalog = [], this.seen = /* @__PURE__ */ new Map(), this.answers = /* @__PURE__ */ new Map();
	}
	useCatalog(e) {
		this.catalog = e, this.answers = /* @__PURE__ */ new Map();
		for (let t of e) this.seen.set(Lx(t.id, t.version), t);
	}
	definitionOf({ type: e, version: t }) {
		return this.catalog.find(({ id: t }) => t === e) && this.seen.get(Lx(e, t));
	}
	outdated(e) {
		let t = /* @__PURE__ */ new Map();
		for (let { items: n } of e) for (let e of l(n)) {
			if (e.kind !== "widget" || !this.isOutdated(e.widget)) continue;
			let n = Ix(e.widget);
			this.answerFor(n) || t.set(n, e.widget);
		}
		return [...t.values()];
	}
	unasked(e) {
		return this.outdated(e).filter((e) => !this.answers.has(Ix(e)));
	}
	async ask(e, t) {
		let { answers: n } = this;
		for (let t of e) n.set(Ix(t), void 0);
		let r = Rx(e, 256);
		return (await Promise.allSettled(r.map(async (e) => {
			let r = await t(e);
			e.forEach((e, t) => n.set(Ix(e), r[t]));
		}))).every(({ status: e }) => e === "fulfilled");
	}
	convert(e) {
		let t = this.convertItems(e.items);
		return t === e.items ? e : {
			...e,
			items: t
		};
	}
	failure(e) {
		return this.outdated([e]).map((e) => this.answers.get(Ix(e))?.error).find((e) => e !== void 0);
	}
	isOutdated({ type: e, version: t }) {
		let n = this.catalog.find(({ id: t }) => t === e);
		return n !== void 0 && n.version !== t;
	}
	answerFor(e) {
		let t = this.answers.get(e);
		if (!(!t || t.error !== void 0)) return this.isOutdated(t.widget) ? void 0 : t.widget;
	}
	convertItems(e) {
		let t = e.map((e) => this.convertItem(e));
		return t.some((t, n) => t !== e[n]) ? t : e;
	}
	convertItem(e) {
		if (t(e)) {
			let t = this.convertItems(e.children);
			return t === e.children ? e : {
				...e,
				children: t
			};
		}
		return e.kind === "widget" ? this.convertWidget(e) : e;
	}
	convertWidget(e) {
		if (!this.isOutdated(e.widget)) return e;
		let t = this.answerFor(Ix(e.widget));
		return t ? {
			...e,
			widget: structuredClone(t)
		} : e;
	}
}, Bx = sp(class extends cp {
	constructor(e) {
		if (super(e), e.type !== op.ATTRIBUTE || e.name !== "class" || e.strings?.length > 2) throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.");
	}
	render(e) {
		return " " + Object.keys(e).filter((t) => e[t]).join(" ") + " ";
	}
	update(e, [t]) {
		if (this.st === void 0) {
			this.st = /* @__PURE__ */ new Set(), e.strings !== void 0 && (this.nt = new Set(e.strings.join(" ").split(/\s/).filter((e) => e !== "")));
			for (let e in t) t[e] && !this.nt?.has(e) && this.st.add(e);
			return this.render(t);
		}
		let n = e.element.classList;
		for (let e of this.st) e in t || (n.remove(e), this.st.delete(e));
		for (let e in t) {
			let r = !!t[e];
			r === this.st.has(e) || this.nt?.has(e) || (r ? (n.add(e), this.st.add(e)) : (n.remove(e), this.st.delete(e)));
		}
		return If;
	}
}), { I: Vx } = Xf, Hx = (e) => e, Ux = (e) => e.strings === void 0, Wx = () => document.createComment(""), Gx = (e, t, n) => {
	let r = e._$AA.parentNode, i = t === void 0 ? e._$AB : t._$AA;
	if (n === void 0) n = new Vx(r.insertBefore(Wx(), i), r.insertBefore(Wx(), i), e, e.options);
	else {
		let t = n._$AB.nextSibling, a = n._$AM, o = a !== e;
		if (o) {
			let t;
			n._$AQ?.(e), n._$AM = e, n._$AP !== void 0 && (t = e._$AU) !== a._$AU && n._$AP(t);
		}
		if (t !== i || o) {
			let e = n._$AA;
			for (; e !== t;) {
				let t = Hx(e).nextSibling;
				Hx(r).insertBefore(e, i), e = t;
			}
		}
	}
	return n;
}, Kx = (e, t, n = e) => (e._$AI(t, n), e), qx = {}, Jx = (e, t = qx) => e._$AH = t, Yx = (e) => e._$AH, Xx = (e) => {
	e._$AR(), e._$AA.remove();
}, Zx = sp(class extends cp {
	constructor() {
		super(...arguments), this.key = F;
	}
	render(e, t) {
		return this.key = e, t;
	}
	update(e, [t, n]) {
		return t !== this.key && (Jx(e), this.key = t), n;
	}
}), Qx = /* @__PURE__ */ new Set([
	"text",
	"multiline",
	"icon",
	"icon_sequence",
	"qrcode",
	"line",
	"polygon"
]), $x = (e) => e.kind === "primitive" && Qx.has(e.primitive.type), eS = (e, t) => {
	if (e.locked || $x(e)) return [];
	let n = us(t.layoutRules ?? {});
	if (n === "masonry") return ["s"];
	let { grow: r = 0 } = e.layoutRules ?? {};
	return r > 0 && n === "row" ? ["s"] : r > 0 && n === "column" ? ["e"] : ["e", "s"];
}, tS = ({ item: e, frame: t, minimum: n, context: r }, i, a) => {
	let o = e.layoutRules ?? {}, [s, c] = [`min_${a}`, `max_${a}`], l = ic(s, o[s], r) ?? 0, u = ic(c, o[c], r) ?? Infinity, d = Math.min(Math.max(n[i], Math.round(l)), t[i]), f = Math.min(r.limits[i], Math.round(u));
	return [d, Math.max(d, f)];
}, nS = (e, t, n, r) => {
	let [i, a, o] = t === "e" ? [
		"width",
		"w",
		n
	] : [
		"height",
		"h",
		r
	], { frame: s } = e, c = s[i], l = S(Math.round(c + o), ...tS(e, i, a));
	return l === c ? { frame: s } : {
		frame: {
			...s,
			[i]: l
		},
		size: {
			key: a,
			value: l
		}
	};
}, rS = 2, K = (e, t) => t === "x" ? e.x : e.y, iS = (e, t) => t === "x" ? e.width : e.height, aS = (e, t) => {
	let n = K(e, t), r = iS(e, t);
	return [
		n,
		n + r / 2,
		n + r
	];
}, oS = (e, t, n) => {
	let r = [], i = (t, i, a) => {
		for (let o of aS(t, n)) aS(e, n).forEach((e, t) => {
			let n = Math.abs(o - e);
			n <= i && r.push({
				offset: Math.round(o - e),
				distance: n,
				source: a,
				own: t,
				line: o
			});
		});
	};
	return t.siblings.forEach((e) => i(e, 5, "sibling")), i(t.parent, 8, "parent"), r.push(...cS(e, t.siblings, n)), r.sort(uS)[0];
}, sS = (e, t, n) => K(e, n) < K(t, n) + iS(t, n) && K(t, n) < K(e, n) + iS(e, n), cS = (e, t, n) => {
	let r = n === "x" ? "y" : "x", i = t.filter((t) => sS(t, e, r)), a = [];
	for (let t of i) for (let r of i) {
		let i = K(r, n) - (K(t, n) + iS(t, n)) - iS(e, n);
		if (i < 0) continue;
		let o = K(t, n) + iS(t, n) + i / 2, s = Math.abs(o - K(e, n));
		s <= 8 && a.push({
			offset: Math.round(o - K(e, n)),
			distance: s,
			source: "spacing"
		});
	}
	return a;
}, lS = (e) => e.distance - (e.source === "parent" ? rS : 0), uS = (e, t) => lS(e) - lS(t) || Number(t.source === "parent") - Number(e.source === "parent"), dS = (e, t, n) => ({
	dx: fS(e, t, "x", n),
	dy: fS(e, t, "y", n)
}), fS = (e, t, n, r) => {
	let i = oS(e, t, n), a = r?.[n];
	if (a) {
		let t = aS(e, n)[a.own], r = Math.abs(a.line - t);
		if (r <= 12 && (!i || i.distance >= r)) return Math.round(a.line - t);
	}
	return r && (i?.source === "parent" && i.own !== void 0 && i.line !== void 0 ? r[n] = {
		own: i.own,
		line: i.line
	} : delete r[n]), i?.offset ?? 0;
}, pS = (e, t, n) => {
	let r = [], i = (t, i, a) => {
		for (let o of aS(t, n)) {
			let t = Math.abs(o - e);
			t <= i && r.push({
				offset: Math.round(o - e),
				distance: t,
				source: a
			});
		}
	};
	return t.siblings.forEach((e) => i(e, 5, "sibling")), i(t.parent, 8, "parent"), r;
}, mS = (e, t, n) => {
	let [r, i] = n === "x" ? ["w", "e"] : ["n", "s"];
	if (t.includes(r)) return K(e, n);
	if (t.includes(i)) return K(e, n) + iS(e, n);
}, hS = (e, t, n) => {
	let r = (r) => {
		let i = mS(e, t, r);
		return i === void 0 ? 0 : pS(i, n, r).sort(uS)[0]?.offset ?? 0;
	};
	return {
		dx: r("x"),
		dy: r("y")
	};
}, gS = .5, _S = (e, t) => {
	let n = [], r = [...t.siblings, t.parent];
	for (let t of ["x", "y"]) {
		let i = t === "x" ? "y" : "x";
		for (let a of aS(e, t)) {
			let o = r.filter((e) => aS(e, t).some((e) => Math.abs(e - a) <= gS));
			if (o.length === 0) continue;
			let s = [e, ...o].map((e) => [K(e, i), K(e, i) + iS(e, i)]);
			n.push({
				axis: t,
				position: a,
				from: Math.min(...s.map(([e]) => e)),
				to: Math.max(...s.map(([, e]) => e))
			});
		}
	}
	return bS(n);
}, vS = (e, t, n) => {
	let r = n === "x" ? "y" : "x", i = t.filter((t) => sS(t, e, r)), a = (e) => K(e, n) + iS(e, n);
	return {
		before: i.filter((t) => a(t) <= K(e, n)).sort((e, t) => a(t) - a(e))[0],
		after: i.filter((t) => K(t, n) >= K(e, n) + iS(e, n)).sort((e, t) => K(e, n) - K(t, n))[0]
	};
}, yS = (e, t) => {
	let n = [];
	for (let r of ["x", "y"]) {
		let { before: i, after: a } = vS(e, t, r);
		if (!i || !a) continue;
		let o = K(i, r) + iS(i, r), s = K(a, r), c = K(e, r) - o, l = s - (K(e, r) + iS(e, r));
		if (Math.abs(c - l) > 3) continue;
		let u = r === "x" ? "y" : "x", d = K(e, u) + iS(e, u) / 2;
		n.push({
			axis: r,
			from: o,
			to: K(e, r),
			across: d
		}, {
			axis: r,
			from: K(e, r) + iS(e, r),
			to: s,
			across: d
		});
	}
	return n;
}, bS = (e) => e.filter((t, n) => e.findIndex((e) => e.axis === t.axis && Math.abs(e.position - t.position) <= gS) === n), xS = (e, t, n) => n?.absolute ? {
	x: n.x,
	y: n.y,
	width: n.width,
	height: n.height
} : p(C(e, n), t), SS = (e, t) => e.arranged ? ie(e, t) : xS(e.item, e.offset, t(e.item)), CS = (e, t) => e.arranged && (t.width <= 0 || t.height <= 0), wS = (e, t, n) => t.flatMap((t) => {
	let r = s(e.items, t);
	return r ? [{
		original: structuredClone(r.item),
		offset: r.offset,
		measured: n(r.item)
	}] : [];
}), TS = (e) => kc(e.map((e) => p(C(e.original, e.measured), e.offset))), ES = (e, t, n, r) => p(C(t, n && e.kind === "primitive" && t.kind === "primitive" ? Et(e.primitive, t.primitive, n) : n), r), DS = (e, t, n, r, i, a, o) => {
	let s = a.offset ?? {
		x: 0,
		y: 0
	}, c = (r, o, s) => bn(e, {
		mode: "resize",
		handle: t,
		shiftKey: n
	}, r, o, i, {
		...a,
		snapEnabled: s
	}), l = (t) => ES(e, t, a.measured, s), u = c(r.dx, r.dy, a.snapEnabled);
	if (!o || !a.snapEnabled) return {
		item: u,
		guides: []
	};
	let d = l(u), f = hS(d, t, o);
	if (f.dx === 0 && f.dy === 0) return {
		item: u,
		guides: _S(d, o)
	};
	let p = l(e), m = (e) => (mS(d, t, e) ?? 0) - (mS(p, t, e) ?? 0), h = c(m("x") + f.dx, m("y") + f.dy, !1);
	return {
		item: h,
		guides: _S(l(h), o)
	};
}, OS = (e, t, n, r) => {
	let i = s(e.items, n);
	if (!i) return;
	let a = i.parent?.id, o = ne(e.items).filter((e) => e.parent?.id === a).filter((e) => !e.item.hidden).filter((e) => !t.includes(e.item.id)).map((e) => p(C(e.item, r(e.item)), e.offset)), c = i.parent ? kS(e, i.parent.id) : un(e);
	return c ? {
		siblings: o,
		parent: c
	} : void 0;
}, kS = (e, n) => {
	let r = s(e.items, n);
	return r && t(r.item) ? p(C(r.item), r.offset) : void 0;
}, AS = (e, t, n, r, i, a, o, s) => {
	let c = e.find((e) => e.original.id === t);
	if (!c) return [];
	let l = bn(c.original, { mode: "move" }, n, r, i, {
		snapEnabled: a,
		offset: c.offset,
		measured: c.measured
	}), u = C(c.original, c.measured), d = C(l, c.measured), f = d.x - u.x, p = d.y - u.y;
	if (o && a && !c.original.locked) {
		let t = TS(e), i = dS({
			...t,
			x: t.x + n,
			y: t.y + r
		}, o, s);
		i.dx !== 0 && (f = n + i.dx), i.dy !== 0 && (p = r + i.dy);
	}
	return e.map((e) => {
		if (e.original.id === t && f === d.x - u.x && p === d.y - u.y) return l;
		let n = structuredClone(e.original);
		return n.locked || w(n, f, p), n;
	});
}, jS = (e, t, n) => {
	let r = e.flatMap((e) => {
		let n = t.find((t) => t.id === e.original.id);
		return n ? [p(C(n, e.measured), e.offset)] : [];
	});
	return r.length > 0 ? _S(kc(r), n) : [];
}, MS = (e, t, n) => {
	let r = e.flatMap((e) => {
		let n = t.find((t) => t.id === e.original.id);
		return n ? [p(C(n, e.measured), e.offset)] : [];
	});
	return r.length > 0 ? yS(kc(r), n.siblings) : [];
}, NS = (e, t, n) => {
	let r = ne(e.items).find((e) => e.item.id === t);
	return r && SS(r, n);
}, PS = (e, t, n) => {
	let r = t.flatMap((t) => NS(e, t, n) ?? []);
	return r.length > 0 ? kc(r) : void 0;
}, FS = (e, n, r, i) => {
	let a = r ? s(e.items, r)?.item : void 0, o = a && t(a) ? a.id : void 0;
	return ne(e.items).filter((e) => (e.parent?.id ?? void 0) === o).filter((e) => !e.item.hidden).filter((e) => {
		let t = SS(e, i);
		return !t || CS(e, t) ? !1 : h(t, n);
	}).map((e) => e.item.id);
}, IS = (e, t) => ({
	x: Math.min(e.x, t.x),
	y: Math.min(e.y, t.y),
	width: Math.abs(t.x - e.x),
	height: Math.abs(t.y - e.y)
}), LS = (e) => {
	let { origin: t, threshold: n = 0, target: r = window, onActivate: i, onMove: a, onEnd: o, onCancel: s } = e, c = !1, l = () => {
		r.removeEventListener("pointermove", u), r.removeEventListener("pointerup", d), r.removeEventListener("pointercancel", f);
	}, u = (e) => {
		if (!c) {
			if (Math.hypot(e.clientX - t.clientX, e.clientY - t.clientY) < n) return;
			c = !0, i?.(e);
		}
		a?.(e);
	}, d = (e) => {
		l(), o?.(e, c);
	}, f = () => {
		l(), s?.();
	};
	return r.addEventListener("pointermove", u), r.addEventListener("pointerup", d), r.addEventListener("pointercancel", f), l;
};
//#endregion
//#region \0@oxc-project+runtime@0.146.0/helpers/esm/decorate.js
function q(e, t, n, r) {
	var i = arguments.length, a = i < 3 ? t : r === null ? r = Object.getOwnPropertyDescriptor(t, n) : r, o;
	if (typeof Reflect == "object" && typeof Reflect.decorate == "function") a = Reflect.decorate(e, t, n, r);
	else for (var s = e.length - 1; s >= 0; s--) (o = e[s]) && (a = (i < 3 ? o(a) : i > 3 ? o(t, n, a) : o(t, n)) || a);
	return i > 3 && a && Object.defineProperty(t, n, a), a;
}
//#endregion
//#region src/ods-region-layer.ts
var RS = 4, zS = (e) => ({
	left: `${e.x}px`,
	top: `${e.y}px`,
	width: `${e.width}px`,
	height: `${e.height}px`
}), BS = class extends I {
	constructor(...e) {
		super(...e), this.step = "layout", this.selectedRegionId = "", this.moveMessage = "", this.suppressClick = !1, this.onKeyDown = (e) => {
			e.key === "Escape" && this.corner && this.stopJoining();
		}, this.cancelDragOnEscape = (e) => {
			e.key !== "Escape" || !this.drag || (e.preventDefault(), this.cancelDrag());
		};
	}
	static {
		this.styles = [W, N`
      :host {
        position: absolute;
        inset: 0;
        pointer-events: none;
      }
      button {
        position: absolute;
        box-sizing: border-box;
        padding: 0;
        pointer-events: auto;
        cursor: pointer;
        background: transparent;
        color: var(--studio-text);
      }
      .cell {
        border: calc(1px * var(--ui, 1)) dashed var(--studio-accent);
      }
      .cell.joined {
        border-color: transparent;
      }
      .cell:hover,
      .cell.in-rectangle {
        background: var(--studio-accent-soft);
      }
      .cell.corner {
        background: var(--studio-accent-soft);
        border-style: solid;
      }
      .cell.in-rectangle.invalid {
        background: color-mix(
          in srgb,
          var(--error-color, #db4437) 18%,
          transparent
        );
        border-color: var(--error-color, #db4437);
      }
      .outline {
        position: absolute;
        box-sizing: border-box;
        border: calc(2px * var(--ui, 1)) solid var(--studio-accent);
        pointer-events: none;
      }
      .outline {
        display: grid;
        place-content: center;
        justify-items: center;
        gap: calc(2px * var(--ui, 1));
        color: var(--studio-text);
      }
      .letter {
        font-size: calc(26px * var(--ui, 1));
        font-weight: 700;
      }
      .size {
        color: var(--studio-muted);
        font: calc(10px * var(--ui, 1)) var(--code-font-family, monospace);
      }
      .outline.selected {
        background: var(--studio-accent-soft);
        box-shadow: 0 0 0 calc(2px * var(--ui, 1)) var(--studio-accent);
      }
      /* A region with a widget draws nothing of its own, so the picture is what will be
         rendered; only an empty region is marked, and the selected one is outlined. */
      .slot {
        border: 0;
      }
      .slot:hover {
        box-shadow: inset 0 0 0 calc(1px * var(--ui, 1)) var(--studio-accent);
      }
      .slot.empty {
        border: calc(1px * var(--ui, 1)) dashed var(--studio-accent);
        background: color-mix(in srgb, var(--studio-surface) 70%, transparent);
      }
      .slot.empty:hover {
        background: var(--studio-accent-soft);
        box-shadow: none;
      }
      .slot.selected {
        border: calc(2px * var(--ui, 1)) solid var(--studio-accent);
        box-shadow: none;
      }
      .slot.empty.selected {
        background: var(--studio-accent-soft);
      }
      .slot:not(.empty) {
        touch-action: none;
        cursor: grab;
      }
      .slot.dragged {
        background: color-mix(in srgb, var(--studio-surface) 70%, transparent);
      }
      .slot.target,
      .slot.target:hover {
        border: calc(2px * var(--ui, 1)) solid var(--studio-accent);
        background: color-mix(in srgb, var(--studio-accent) 30%, transparent);
      }
      .drop-hint {
        display: inline-block;
        box-sizing: border-box;
        max-width: 100%;
        padding: calc(4px * var(--ui, 1)) calc(10px * var(--ui, 1));
        overflow: hidden;
        border-radius: calc(14px * var(--ui, 1));
        background: var(--studio-accent);
        color: var(--studio-on-accent, #fff);
        font-size: calc(12px * var(--ui, 1));
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ghost {
        position: absolute;
        box-sizing: border-box;
        border: calc(1px * var(--ui, 1)) solid var(--studio-accent);
        opacity: 0.85;
        box-shadow: 0 calc(6px * var(--ui, 1)) calc(18px * var(--ui, 1))
          rgba(0, 0, 0, 0.25);
        pointer-events: none;
      }
      .slot-label {
        position: absolute;
        top: 0;
        left: 0;
        max-width: 100%;
        padding: calc(2px * var(--ui, 1)) calc(6px * var(--ui, 1));
        overflow: hidden;
        background: var(--studio-accent);
        color: var(--studio-on-accent, #fff);
        font-size: calc(11px * var(--ui, 1));
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .slot-empty {
        display: grid;
        gap: calc(4px * var(--ui, 1));
        place-items: center;
        font-size: calc(12px * var(--ui, 1));
      }
      .slot-empty ha-icon {
        --mdc-icon-size: calc(28px * var(--ui, 1));
        color: var(--studio-accent);
      }
      .status {
        position: absolute;
        bottom: calc(8px * var(--ui, 1));
        left: 50%;
        padding: calc(4px * var(--ui, 1)) calc(10px * var(--ui, 1));
        border-radius: 999px;
        background: var(--studio-text);
        color: var(--studio-surface);
        font-size: calc(12px * var(--ui, 1));
        transform: translateX(-50%);
        white-space: nowrap;
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("keydown", this.onKeyDown), window.addEventListener("keydown", this.cancelDragOnEscape, !0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), window.removeEventListener("keydown", this.onKeyDown), window.removeEventListener("keydown", this.cancelDragOnEscape, !0), this.stopGesture?.(), this.drag = void 0;
	}
	willUpdate(e) {
		(e.has("step") || this.gridChanged(e.get("dashboard"))) && this.stopJoining(), e.has("step") && this.cancelDrag(), this.framesMatchLayout() && (this.placed = this.dashboard);
	}
	updated(e) {
		if (this.refreshTarget(), !e.has("selectedRegionId")) return;
		let t = this.shadowRoot?.activeElement, n = this.renderRoot.querySelector(".slot.selected");
		t?.matches(".slot") && n && t !== n && this.focusSource.moveTo(n);
	}
	framesMatchLayout() {
		let { frames: e, layout: t } = this;
		if (!e || !t) return !1;
		let n = new Set(e.regions.map((e) => e.id)), r = C_(t);
		return e.cells.length === t.columns * t.rows && n.size === r.length && r.every((e) => n.has(e));
	}
	gridChanged(e) {
		return e ? JSON.stringify(e.layout) !== JSON.stringify(this.layout) : !1;
	}
	get layout() {
		return this.dashboard.layout;
	}
	hoverCell(e) {
		this.hover = e;
	}
	stopJoining() {
		this.corner = void 0, this.hover = void 0;
	}
	cellAt(e, t) {
		return {
			row: Math.floor(e / t.columns),
			column: e % t.columns
		};
	}
	isCorner(e) {
		return this.corner?.row === e.row && this.corner.column === e.column;
	}
	get joining() {
		if (!(!this.corner || !this.hover)) return X_(this.corner, this.hover);
	}
	isInJoin(e) {
		let t = this.joining;
		return t ? e.row >= t.row && e.row < t.row + t.rowSpan && e.column >= t.column && e.column < t.column + t.columnSpan : !1;
	}
	isInJoinedRegion(e, t) {
		let n = Y_(t, e);
		return n !== void 0 && (n.rowSpan > 1 || n.columnSpan > 1);
	}
	joinIsInvalid(e) {
		let t = this.joining;
		return !t || !this.hover || this.isCorner(this.hover) ? !1 : !rv(e, t);
	}
	onCellClick(e, t) {
		if (!this.framesMatchLayout()) return;
		let n = Y_(t, e);
		if (!this.corner) {
			this.corner = e, n && U(this, "region-select", { regionId: n.id });
			return;
		}
		let r = X_(this.corner, e);
		if (r.rowSpan === 1 && r.columnSpan === 1) {
			this.stopJoining();
			return;
		}
		rv(t, r) && (this.stopJoining(), U(this, "regions-merge", { rectangle: r }));
	}
	onCellDoubleClick(e, t) {
		if (!this.framesMatchLayout()) return;
		let n = Y_(t, e);
		n && av(t, n) && (this.stopJoining(), U(this, "region-break-up", { regionId: n.id }));
	}
	cancelDrag() {
		this.drag || this.stopGesture?.(), this.drag = void 0;
	}
	onSlotPointerDown(e, t) {
		e.button !== 0 || this.movesView(e) || (this.stopGesture?.(), this.stopGesture = LS({
			origin: e,
			threshold: RS,
			onActivate: (e) => {
				this.drag = {
					itemId: t,
					dx: 0,
					dy: 0,
					pointer: e
				};
			},
			onMove: (t) => this.moveDrag(e, t),
			onEnd: (e, t) => {
				t && this.endDrag(e);
			},
			onCancel: () => {
				this.drag = void 0;
			}
		}));
	}
	moveDrag(e, t) {
		if (!this.drag) return;
		let n = this.getBoundingClientRect().width / this.offsetWidth;
		this.drag = {
			itemId: this.drag.itemId,
			dx: (t.clientX - e.clientX) / n,
			dy: (t.clientY - e.clientY) / n,
			pointer: t,
			targetId: this.targetAt(t, this.drag.itemId)
		};
	}
	refreshTarget() {
		let { drag: e } = this;
		if (!e) return;
		let t = this.targetAt(e.pointer, e.itemId);
		t !== e.targetId && (this.drag = {
			...e,
			targetId: t
		});
	}
	targetAt(e, t) {
		if (!this.framesMatchLayout()) return;
		let n = Bh(e.clientX, e.clientY);
		if (n?.getRootNode() !== this.renderRoot) return;
		let r = n.closest(".slot")?.dataset.regionId;
		if (!(!r || this.placedWidget(r)?.id === t)) return r;
	}
	endDrag(e) {
		let { drag: t } = this;
		this.drag = void 0, this.suppressClick = !0, window.setTimeout(() => {
			this.suppressClick = !1;
		}, 0);
		let n = t && this.targetAt(e, t.itemId);
		n && U(this, "region-move", {
			itemId: t.itemId,
			regionId: n
		});
	}
	onSlotClick(e) {
		if (this.suppressClick) return;
		let { layout: t } = this;
		!t || !C_(t).includes(e) || U(this, "region-select", { regionId: e });
	}
	renderCell(e, t, n) {
		let r = this.cellAt(t, n), i = this.isInJoin(r);
		return P`
      <button
        type="button"
        class=${[
			"cell",
			this.isCorner(r) ? "corner" : "",
			i ? "in-rectangle" : "",
			this.isInJoinedRegion(r, n) ? "joined" : "",
			i && this.joinIsInvalid(n) ? "invalid" : ""
		].join(" ")}
        style=${V(zS(e))}
        aria-label=${A.basic.cell(r.row + 1, r.column + 1)}
        @pointerenter=${() => this.hoverCell(r)}
        @click=${() => this.onCellClick(r, n)}
        @dblclick=${() => this.onCellDoubleClick(r, n)}
      ></button>
    `;
	}
	renderRegionSize(e, t) {
		let n = e.regions.find(({ id: e }) => e === t);
		return !n || D_(e, n) ? F : P`
      <span class="size">
        ${A.basic.regionSize(n.columnSpan, n.rowSpan)}
      </span>
    `;
	}
	renderOutline(e, t, n, r) {
		let i = e.regions.find(({ id: e }) => e === n);
		return i ? P`
      <div
        class="outline ${n === this.selectedRegionId ? "selected" : ""}"
        style=${V(zS(i))}
      >
        <span class="letter">${U_(r)}</span>
        ${this.renderRegionSize(t, n)}
      </div>
    ` : F;
	}
	renderLayoutStep(e, t) {
		let n = this.placed?.layout;
		return P`
      ${n && C_(n).map((t, r) => this.renderOutline(e, n, t, r))}
      ${e.cells.map((e, n) => this.renderCell(e, n, t))}
      ${this.renderStatus(t)}
    `;
	}
	statusMessage(e) {
		if (this.corner) return this.joinIsInvalid(e) ? A.basic.joinInvalid : A.basic.joinStarted;
	}
	renderStatus(e) {
		let t = this.statusMessage(e);
		return t ? P`
      <div class="status" role="status">${t}</div>
    ` : F;
	}
	placedWidget(e) {
		return pv(this.placed ?? this.dashboard, e);
	}
	renderSlotContent(e, t) {
		let n = this.placedWidget(e);
		return n ? e === this.selectedRegionId ? P`
      <span class="slot-label">${n.name}</span>
    ` : F : P`
        <span class="slot-empty">
          <span class="letter">${t}</span>
          <span>${A.basic.emptyRegion}</span>
        </span>
      `;
	}
	renderDropHint(e) {
		let { moveHere: t, swapWith: n } = A.basic;
		return P`
      <span class="drop-hint">
        ${e ? n(e.name) : t}
      </span>
    `;
	}
	renderGhost(e) {
		let { drag: t } = this;
		if (!t) return F;
		let n = e.regions.find(({ id: e }) => this.placedWidget(e)?.id === t.itemId);
		return n ? P`
      <div class="ghost" style=${V(zS({
			...n,
			x: n.x + t.dx,
			y: n.y + t.dy
		}))}>
        <span class="slot-label">${this.placedWidget(n.id)?.name}</span>
      </div>
    ` : F;
	}
	renderSlot(e, t, n) {
		let r = this.placedWidget(t), i = !r, a = t === this.selectedRegionId, o = t === this.drag?.targetId;
		return P`
      <button
        type="button"
        class=${[
			"slot",
			o ? "target" : "",
			r && r.id === this.drag?.itemId ? "dragged" : "",
			i ? "empty" : "",
			a ? "selected" : ""
		].join(" ")}
        data-region-id=${t}
        style=${V(zS(e))}
        aria-label=${A.basic.region(n)}
        aria-pressed=${a ? "true" : "false"}
        @click=${() => this.onSlotClick(t)}
        @pointerdown=${(e) => {
			r && this.onSlotPointerDown(e, r.id);
		}}
      >
        ${o ? this.renderDropHint(r) : this.renderSlotContent(t, n)}
      </button>
    `;
	}
	renderWidgetsStep(e) {
		return P`
      ${e.regions.map((e, t) => this.renderSlot(e, e.id, U_(t)))}
      ${this.renderGhost(e)}
      <div class="only-spoken" role="status">${this.moveMessage}</div>
    `;
	}
	render() {
		let e = this.layout, t = this.frames;
		return !e || !t ? F : this.step === "layout" ? this.renderLayoutStep(t, e) : this.renderWidgetsStep(t);
	}
};
q([R({ attribute: !1 })], BS.prototype, "dashboard", void 0), q([R({ attribute: !1 })], BS.prototype, "frames", void 0), q([R()], BS.prototype, "step", void 0), q([R()], BS.prototype, "selectedRegionId", void 0), q([R()], BS.prototype, "moveMessage", void 0), q([R({ attribute: !1 })], BS.prototype, "focusSource", void 0), q([R({ attribute: !1 })], BS.prototype, "movesView", void 0), q([z()], BS.prototype, "corner", void 0), q([z()], BS.prototype, "hover", void 0), q([z()], BS.prototype, "drag", void 0), BS = q([L("ods-region-layer")], BS);
//#endregion
//#region src/ods-example-badge.ts
var VS = class extends I {
	static {
		this.styles = N`
    :host {
      position: absolute;
      z-index: 2;
      pointer-events: none;
      transform: translateY(-100%) scale(var(--ui, 1));
      transform-origin: left bottom;
      border-radius: 3px;
      padding: 2px 5px;
      font-size: 11px;
      line-height: 14px;
      font-weight: 500;
      background: var(--studio-accent);
      color: var(--text-primary-color);
      white-space: nowrap;
    }
  `;
	}
	render() {
		return P`
      ${A.inspector.exampleData}
    `;
	}
};
VS = q([L("ods-example-badge")], VS);
//#endregion
//#region src/ods-zoom-bar.ts
var HS = [
	.5,
	1,
	2,
	3
], US = class extends I {
	constructor(...e) {
		super(...e), this.zoom = 1;
	}
	static {
		this.styles = [W, N`
      :host {
        display: contents;
      }
      .zoom-controls {
        position: absolute;
        right: 16px;
        bottom: 14px;
        display: flex;
        align-items: center;
        padding: 4px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        background: var(--studio-surface);
        box-shadow: 0 8px 24px rgba(28, 38, 48, 0.14);
      }
      .zoom-controls button {
        min-width: 34px;
        height: 30px;
        padding: 0 8px;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
        font-size: 11px;
      }
      .zoom-controls button:hover {
        color: var(--studio-text);
        background: var(--secondary-background-color, #eef1f4);
      }
      .zoom-controls button.active {
        color: #fff;
        background: var(--studio-accent);
      }
      @media (max-width: 900px) {
        .zoom-controls {
          right: 8px;
          bottom: 8px;
        }
        .zoom-controls button:nth-of-type(2),
        .zoom-controls button:nth-of-type(4) {
          display: none;
        }
      }
    `];
	}
	zoomTo(e) {
		U(this, "zoom-change", { zoom: e });
	}
	step(e) {
		U(this, "zoom-step", { direction: e });
	}
	render() {
		return P`
      <div class="zoom-controls">
        <button aria-label=${A.zoom.out} @click=${() => this.step(-1)}>
          −
        </button>
        ${HS.map((e) => P`
            <button
              class=${this.zoom === e ? "active" : ""}
              aria-label=${A.zoom.preset(e)}
              @click=${() => this.zoomTo(e)}
            >
              ${A.zoom.preset(e)}
            </button>
          `)}
        <button aria-label=${A.zoom.in} @click=${() => this.step(1)}>
          +
        </button>
        <button
          aria-label=${A.zoom.reset}
          @click=${() => U(this, "zoom-reset")}
        >
          ${A.zoom.reset}
        </button>
        <button
          aria-label=${A.zoom.fit}
          @click=${() => U(this, "zoom-fit")}
        >
          ${A.zoom.fit}
        </button>
      </div>
    `;
	}
};
q([R({ type: Number })], US.prototype, "zoom", void 0), US = q([L("ods-zoom-bar")], US);
//#endregion
//#region src/ods-canvas.ts
var WS = 3, GS = 1, KS = 8, qS = (e, t) => ({
	left: `${e.x / t.width * 100}%`,
	top: `${e.y / t.height * 100}%`,
	width: `${e.width / t.width * 100}%`,
	height: `${e.height / t.height * 100}%`
}), JS = [
	"align-left",
	"align-center",
	"align-right",
	"align-top",
	"align-middle",
	"align-bottom"
], YS = ["distribute-horizontal", "distribute-vertical"], XS = [
	"bring-to-front",
	"move-up",
	"move-down",
	"send-to-back"
], J = class extends I {
	constructor(...e) {
		super(...e), this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.snapEnabled = !0, this.alignTo = "selection", this.acceptingDrop = !1, this.canUndo = !1, this.canRedo = !1, this.basicStep = "layout", this.selectedRegionId = "", this.moveMessage = "", this.viewport = Cd, this.dropContainerId = "", this.guides = [], this.spacing = [], this.panMode = !0, this.gridVisible = !0, this.spaceHeld = !1, this.changeEnded = Promise.resolve(), this.onSpaceDown = (e) => {
			e.key !== " " || Ph(e, this.focusSource.isPointer) || (e.preventDefault(), this.spaceHeld = !0);
		}, this.onSpaceUp = (e) => {
			e.key === " " && this.releaseSpace();
		}, this.releaseSpace = () => {
			this.spaceHeld = !1;
		}, this.movesViewOnStage = (e) => this.startsViewDrag(e, !0), this.measure = (e, t = !1) => {
			if (t) {
				let { itemBounds: t } = this.preview ?? {};
				return t && Bv(this.dashboard.items, t)[e.id];
			}
			let n = this.measureSize(e);
			return n && this.isPlacedByExpression(e) ? {
				...n,
				absolute: !0
			} : n;
		}, this.measureSize = (e) => {
			let t = this.resizing;
			if (t?.original.id === e.id) return this.remeasure(t.original, e, t.measured);
			let n = this.preview?.itemBounds[e.id];
			if (!n || e.kind !== "primitive") return n;
			let r = c(this.preview?.composedFrom.items ?? [], e.id);
			return this.remeasure(r, e, n);
		};
	}
	static {
		this.styles = [W, N`
      :host {
        display: contents;
      }
      .workspace {
        min-width: 0;
        min-height: 0;
        display: grid;
        grid-template-rows: 42px 40px minmax(0, 1fr);
        background: var(--primary-background-color, #f4f6f8);
        color: var(--studio-text);
        overflow: hidden;
      }
      .workspace.basic {
        grid-template-rows: 42px minmax(0, 1fr);
      }
      .history-controls {
        flex: none;
        display: flex;
        align-items: center;
        gap: 2px;
        margin-inline-start: auto;
      }
      .history-controls button,
      .arrange-bar button {
        width: 30px;
        height: 30px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
      }
      .history-controls button:hover:not(:disabled),
      .arrange-bar button:hover:not(:disabled) {
        color: var(--studio-text);
        background: var(--secondary-background-color, #eef1f4);
      }
      .history-controls button:disabled,
      .arrange-bar button:disabled {
        cursor: default;
        opacity: 0.32;
      }
      .history-controls ha-icon,
      .arrange-bar ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
      .workspace-meta {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 0 16px;
        border-bottom: 1px solid var(--studio-border);
        color: var(--studio-muted);
        background: var(--studio-surface);
        font: 11px var(--code-font-family, monospace);
      }
      .tool-toggle {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 6px;
        min-height: 28px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 7px;
        background: var(--studio-surface);
        color: var(--studio-muted);
        font-size: 10px;
        line-height: 1;
        white-space: nowrap;
      }
      .arrange-bar {
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 0 16px;
        overflow-x: auto;
        border-bottom: 1px solid var(--studio-border);
        background: var(--studio-surface);
      }
      .arrange-bar .separator {
        flex: none;
        width: 1px;
        height: 18px;
        margin: 0 8px;
        background: var(--studio-border);
      }
      .arrange-bar button[aria-pressed="true"] {
        color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .tool-toggle ha-icon {
        width: 14px;
        height: 14px;
        --mdc-icon-size: 14px;
      }
      .tool-toggle.active {
        color: var(--studio-accent);
        border-color: color-mix(
          in srgb,
          var(--studio-accent) 65%,
          var(--studio-border)
        );
        background: var(--studio-accent-soft);
      }
      .zoom-readout {
        min-width: 42px;
        text-align: right;
        color: var(--studio-text);
      }
      .canvas-stage {
        position: relative;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        overflow-anchor: none;
        overscroll-behavior: contain;
        contain: layout paint;
        background-color: var(--secondary-background-color, #eef1f4);
        background-image: radial-gradient(
          circle,
          color-mix(in srgb, var(--studio-muted) 27%, transparent) 0.8px,
          transparent 0.9px
        );
        background-size: 18px 18px;
      }
      .canvas-stage.accepting-drop {
        box-shadow: inset 0 0 0 3px var(--studio-accent);
      }
      .canvas-viewport {
        position: absolute;
        left: 50%;
        top: 50%;
        transform-origin: center;
        overflow-anchor: none;
      }
      .view-drag,
      .view-drag .selection {
        cursor: grab;
      }
      .canvas {
        --line: calc(1px * var(--ui, 1));
        --line-strong: calc(2px * var(--ui, 1));
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        background: #fff;
        box-shadow: 0 14px 38px rgba(28, 38, 48, 0.18);
        user-select: none;
        touch-action: none;
        overflow-anchor: none;
      }
      .canvas > img,
      .canvas-placeholder {
        position: absolute;
        inset: 0;
        display: block;
        width: 100%;
        height: 100%;
      }
      .canvas-placeholder {
        display: grid;
        place-items: center;
        color: #59636b;
        background: #fff;
      }
      .clip-frame {
        position: absolute;
        z-index: 2;
        inset: 0;
        box-shadow: 0 0 0 var(--line) rgba(8, 15, 24, 0.7);
        pointer-events: none;
      }
      .working-area {
        position: absolute;
        pointer-events: none;
        z-index: 2;
        border: var(--line) dashed rgba(3, 169, 244, 0.72);
        background-image: radial-gradient(
          circle,
          rgba(3, 169, 244, 0.22) 0.7px,
          transparent 0.8px
        );
        background-size: max(12px, var(--snap-size)) max(12px, var(--snap-size));
      }
      .working-area.no-grid {
        background-image: none;
      }
      .selection {
        position: absolute;
        z-index: 3;
        min-width: calc(3px * var(--ui, 1));
        min-height: calc(3px * var(--ui, 1));
        /* Badges are placed from the border box, which this width must not move. */
        --border: var(--line);
        border: var(--border) solid transparent;
        cursor: move;
        touch-action: none;
      }
      /* A dashed outline just outside the element, so hovering never moves its border. */
      .selection:hover {
        outline: var(--line) dashed rgba(3, 169, 244, 0.65);
        outline-offset: calc(2px * var(--ui, 1));
      }
      .selection.selected {
        --border: var(--line-strong);
        border: var(--border) solid #00aef0;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.9);
      }
      .selection.container {
        z-index: 2;
        border-color: transparent;
      }
      .selection.container:hover {
        border-color: rgba(3, 169, 244, 0.5);
      }
      .selection.holds-selection {
        --border: var(--line);
        border: var(--border) solid rgba(3, 169, 244, 0.7);
      }
      .selection.group {
        border-style: dashed;
      }
      .selection.entered {
        --border: var(--line-strong);
        border: var(--border) dashed #00aef0;
        background: rgba(3, 169, 244, 0.05);
      }
      .selection.drop-target {
        --border: var(--line-strong);
        border: var(--border) solid #00aef0;
        background: rgba(3, 169, 244, 0.14);
      }
      /* Two colors, so that it shows on every picture. */
      .insertion-marker {
        position: absolute;
        z-index: 8;
        border-radius: calc(2px * var(--ui, 1));
        background: var(--studio-accent);
        box-shadow: 0 0 0 calc(1.5px * var(--ui, 1)) var(--studio-surface);
        pointer-events: none;
      }
      .insertion-marker.vertical {
        width: calc(4px * var(--ui, 1));
        min-height: calc(12px * var(--ui, 1));
        transform: translateX(-50%);
      }
      .insertion-marker.horizontal {
        height: calc(4px * var(--ui, 1));
        min-width: calc(12px * var(--ui, 1));
        transform: translateY(-50%);
      }
      .layout-handles {
        position: absolute;
        z-index: 7;
        pointer-events: none;
      }
      .layout-handles .resize-handle {
        pointer-events: auto;
      }
      .drag-ghost {
        position: absolute;
        z-index: 7;
        border: var(--line-strong) dashed var(--studio-accent);
        background: color-mix(in srgb, var(--studio-accent) 18%, transparent);
        box-shadow: 0 0 0 var(--line) var(--studio-surface);
        pointer-events: none;
      }
      .group-hint {
        position: absolute;
        left: 0;
        bottom: calc(100% + 6px * var(--ui, 1));
        min-width: max-content;
        transform: scale(var(--ui, 1));
        transform-origin: left bottom;
        padding: 2px 7px;
        border-radius: 4px;
        color: #fff;
        background: #283746;
        font-size: 10px;
        pointer-events: none;
      }
      .multi-selection {
        position: absolute;
        z-index: 5;
        border: var(--line-strong) dashed #00aef0;
        pointer-events: none;
      }
      .guide {
        position: absolute;
        z-index: 7;
        border: 0 dashed #e91e8c;
        pointer-events: none;
      }
      .spacing {
        position: absolute;
        z-index: 7;
        border: 0 solid #e91e8c;
        pointer-events: none;
      }
      .spacing.horizontal {
        height: 0;
        border-top-width: var(--line);
      }
      .spacing.vertical {
        width: 0;
        border-left-width: var(--line);
      }
      .spacing span {
        position: absolute;
        padding: 1px 4px;
        border-radius: 3px;
        color: #fff;
        background: #e91e8c;
        font: 700 9px/1.2 var(--code-font-family, monospace);
        transform: translate(-50%, -50%) scale(var(--ui, 1));
      }
      .spacing.horizontal span {
        left: 50%;
        top: 0;
      }
      .spacing.vertical span {
        left: 0;
        top: 50%;
      }
      .guide.vertical {
        width: 0;
        border-left-width: var(--line);
      }
      .guide.horizontal {
        height: 0;
        border-top-width: var(--line);
      }
      .marquee {
        position: absolute;
        z-index: 6;
        border: var(--line) solid #00aef0;
        background: rgba(0, 174, 240, 0.12);
        pointer-events: none;
      }
      .selection.locked {
        cursor: default;
        border-style: dashed;
      }
      .selection.hidden {
        background: rgba(3, 169, 244, 0.09);
        --border: var(--line);
        border: var(--border) dashed rgba(3, 169, 244, 0.75);
      }
      .selection.zero-sized {
        pointer-events: none;
      }
      .hidden-label {
        position: absolute;
        left: calc(3px - var(--border));
        top: calc(3px - var(--border));
        transform: scale(var(--ui, 1));
        transform-origin: left top;
        color: #006d99;
        background: rgba(255, 255, 255, 0.9);
        padding: 1px 4px;
        font-size: 8px;
      }
      .lock-badge {
        position: absolute;
        right: calc(2px - var(--border));
        top: calc(2px - var(--border));
        width: 15px;
        height: 15px;
        padding: 2px;
        color: #fff;
        background: #283746;
        border-radius: 3px;
      }
      .resize-handle {
        position: absolute;
        z-index: 7;
        width: calc(8px * var(--ui, 1));
        height: calc(8px * var(--ui, 1));
        padding: 0;
        border: var(--line) solid #00aef0;
        border-radius: 1px;
        background: #fff;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.85);
        touch-action: none;
      }
      .resize-handle::after,
      .point-handle::after {
        content: "";
        position: absolute;
        inset: calc(-6px * var(--ui, 1));
      }
      .rotate-handle {
        position: absolute;
        z-index: 7;
        left: 50%;
        top: calc(-22px * var(--ui, 1));
        width: calc(10px * var(--ui, 1));
        height: calc(10px * var(--ui, 1));
        padding: 0;
        border: var(--line) solid #00aef0;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.85);
        transform: translate(-50%, -50%);
        cursor: grab;
        touch-action: none;
      }
      /* The stem that joins the handle to the frame. */
      .rotate-handle::before {
        content: "";
        position: absolute;
        left: 50%;
        top: 100%;
        height: calc(17px * var(--ui, 1));
        border-left: var(--line) solid #00aef0;
        transform: translateX(-50%);
      }
      .rotate-handle::after {
        content: "";
        position: absolute;
        inset: calc(-6px * var(--ui, 1));
      }
      .edge-add {
        position: absolute;
        z-index: 7;
        display: grid;
        place-items: center;
        width: calc(12px * var(--ui, 1));
        height: calc(12px * var(--ui, 1));
        padding: 0;
        border: var(--line) dashed #00aef0;
        border-radius: 50%;
        color: #00aef0;
        background: rgba(255, 255, 255, 0.92);
        transform: translate(-50%, -50%);
        cursor: crosshair;
        touch-action: none;
      }
      .edge-add::before {
        content: "+";
        font: 700 calc(11px * var(--ui, 1)) / 1 sans-serif;
      }
      .edge-add::after {
        content: "";
        position: absolute;
        inset: calc(-4px * var(--ui, 1));
      }
      .point-handle {
        position: absolute;
        z-index: 8;
        width: calc(11px * var(--ui, 1));
        height: calc(11px * var(--ui, 1));
        padding: 0;
        border: var(--line-strong) solid #00aef0;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.85);
        transform: translate(-50%, -50%);
        /* A cross, not the arrows that move a whole element: this edits one point. */
        cursor: crosshair;
        touch-action: none;
      }
      .resize-nw {
        left: 0;
        top: 0;
        transform: translate(-50%, -50%);
        cursor: nwse-resize;
      }
      .resize-n {
        left: 50%;
        top: 0;
        transform: translate(-50%, -50%);
        cursor: ns-resize;
      }
      .resize-ne {
        right: 0;
        top: 0;
        transform: translate(50%, -50%);
        cursor: nesw-resize;
      }
      .resize-e {
        right: 0;
        top: 50%;
        transform: translate(50%, -50%);
        cursor: ew-resize;
      }
      .resize-se {
        right: 0;
        bottom: 0;
        transform: translate(50%, 50%);
        cursor: nwse-resize;
      }
      .resize-s {
        left: 50%;
        bottom: 0;
        transform: translate(-50%, 50%);
        cursor: ns-resize;
      }
      .resize-sw {
        left: 0;
        bottom: 0;
        transform: translate(-50%, 50%);
        cursor: nesw-resize;
      }
      .resize-w {
        left: 0;
        top: 50%;
        transform: translate(-50%, -50%);
        cursor: ew-resize;
      }
      .selection-size {
        position: absolute;
        z-index: 6;
        left: 50%;
        top: calc(100% + 9px * var(--ui, 1));
        transform: translateX(-50%) scale(var(--ui, 1));
        transform-origin: top center;
        min-width: max-content;
        padding: 2px 7px;
        border: var(--line) solid #2788b8;
        border-radius: 999px;
        color: #9cddff;
        background: #102033;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
        font: 700 10px/1.2 var(--code-font-family, monospace);
        white-space: nowrap;
        pointer-events: none;
      }
      /* The frame of a turned item is turned too; its label stays upright. */
      .selection.turned .selection-size {
        transform: translateX(-50%) scale(var(--ui, 1))
          rotate(calc(-1 * var(--turn)));
      }
      @media (max-width: 900px) {
        .workspace-meta {
          gap: 8px;
          padding: 0 8px;
        }
        .workspace-meta > span:nth-child(2),
        .workspace-meta > span:nth-child(3) {
          display: none;
        }
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), this.addEventListener("pointerdown", Hh, !0), window.addEventListener("keydown", this.onSpaceDown), window.addEventListener("keyup", this.onSpaceUp), window.addEventListener("blur", this.releaseSpace);
	}
	willUpdate(e) {
		this.layoutDragStart && e.has("dashboard") && (Um(this.layoutDragStart, this.dashboard) || this.cancelDrag()), e.has("preview") && this.refreshDrag?.();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.removeEventListener("pointerdown", Hh, !0), window.removeEventListener("keydown", this.onSpaceDown), window.removeEventListener("keyup", this.onSpaceUp), window.removeEventListener("blur", this.releaseSpace), this.stopGesture?.();
	}
	cancelDrag() {
		let e = this.cancelChange !== void 0;
		return this.cancelChange?.(), this.regionLayer?.cancelDrag(), e;
	}
	dropPlaceAt(e, t) {
		let n = (this.canvas?.getBoundingClientRect().width ?? 0) || 1;
		return vy({
			dashboard: this.dashboard,
			preview: this.preview,
			definitions: this.primitives,
			enteredGroupId: this.enteredGroupId || void 0,
			measure: this.measure,
			edge: KS * this.dashboard.display.width / n
		}, e, t);
	}
	showDropPlace(e, t = "") {
		this.marker = e?.kind === "layout" ? e.slot.marker : void 0;
		let n = s(this.dashboard.items, t)?.parent, r = e?.kind === "layout" || e?.kind === "absolute" && e.containerId !== n?.id;
		this.dropContainerId = r ? e.containerId ?? "" : "";
	}
	displayPointAt(e, t) {
		let n = this.canvas;
		if (!n) return;
		let r = n.getBoundingClientRect();
		if (e < r.left || e > r.right || t < r.top || t > r.bottom) return;
		let { width: i, height: a } = this.dashboard.display;
		return {
			x: (e - r.left) / r.width * i,
			y: (t - r.top) / r.height * a
		};
	}
	get isBasic() {
		return this.dashboard.mode === "basic";
	}
	setViewport(e) {
		U(this, "viewport-change", e);
	}
	resetView() {
		this.setViewport(Cd);
	}
	get stageSize() {
		let e = this.stage;
		if (e) return {
			width: e.clientWidth,
			height: e.clientHeight
		};
	}
	fitView() {
		let e = this.stageSize;
		e && this.setViewport(Od(e, this.dashboard.display));
	}
	toggleFitView() {
		let e = this.stageSize;
		e && this.setViewport(Ad(this.viewport, e, this.dashboard.display));
	}
	stagePoint(e, t) {
		let n = this.stage?.getBoundingClientRect();
		return n ? {
			x: e - n.left - n.width / 2,
			y: t - n.top - n.height / 2
		} : {
			x: 0,
			y: 0
		};
	}
	onWheel(e) {
		e.preventDefault();
		let t = this.stagePoint(e.clientX, e.clientY);
		this.setViewport(Rd(this.viewport, e, t, this.panMode));
	}
	startsViewDrag(e, t = !1) {
		return e.button === GS ? !0 : e.button === 0 ? this.spaceHeld || t && (e.ctrlKey || e.metaKey) : !1;
	}
	onStagePointerDown(e) {
		if (!this.movesViewOnStage(e)) {
			this.releaseRegion(e);
			return;
		}
		e.preventDefault();
		let t = e;
		this.stopGesture?.(), this.stopGesture = LS({
			origin: e,
			onMove: (e) => {
				this.setViewport(Dd(this.viewport, e.clientX - t.clientX, e.clientY - t.clientY)), t = e;
			}
		});
	}
	releaseRegion(e) {
		if (!this.isBasic || e.button !== 0) return;
		let t = e.target;
		t instanceof Element && t.closest("ods-region-layer, ods-zoom-bar") || U(this, "region-select", { regionId: "" });
	}
	toggleGrid() {
		this.gridVisible = !this.gridVisible;
	}
	togglePan() {
		this.panMode = !this.panMode;
	}
	isPlacedByExpression(e) {
		let t = vd(e, this.primitives);
		return t.position.length > 0 || t.handles.length > 0;
	}
	remeasure(e, t, n) {
		return !n || e?.kind !== "primitive" || t.kind !== "primitive" ? n : Et(e.primitive, t.primitive, n);
	}
	clampedPointAt(e, t) {
		let n = this.canvas;
		if (!n) return;
		let r = n.getBoundingClientRect(), { width: i, height: a } = this.dashboard.display, o = (e - r.left) / r.width * i, s = (t - r.top) / r.height * a;
		return {
			x: Math.min(i, Math.max(0, o)),
			y: Math.min(a, Math.max(0, s))
		};
	}
	targetOf(e) {
		let t = b(this.dashboard.items, e.id, this.enteredGroupId || void 0);
		return c(this.dashboard.items, t) ?? e;
	}
	onItemPointerDown(e, t) {
		if (this.startsViewDrag(e)) return;
		e.stopPropagation(), e.preventDefault();
		let n = this.targetOf(t);
		if (Ih(e)) {
			U(this, "item-select", {
				itemId: n.id,
				additive: !0
			});
			return;
		}
		let r = this.selectedItemIds.includes(n.id);
		r || U(this, "item-select", { itemId: n.id });
		let i = r && this.selectedItemIds.length > 1 ? this.selectedItemIds : [n.id];
		this.beginMove(e, n, i);
	}
	onHandlePointerDown(e, t, n) {
		if (this.startsViewDrag(e)) return;
		e.stopPropagation(), e.preventDefault(), U(this, "item-select", { itemId: t.id });
		let r = vd(t, this.primitives);
		t.locked || r.handles.includes(n) || this.beginResize(e, t, n);
	}
	onLayoutHandlePointerDown(e, t, n) {
		this.startsViewDrag(e) || (e.stopPropagation(), e.preventDefault(), U(this, "item-select", { itemId: t.id }), this.beginResizeInLayout(e, t, n));
	}
	beginMove(e, t, n) {
		let r = vd(t, this.primitives);
		if (!this.policy.allows("drag", n) || t.locked || r.position.length > 0) return;
		if (this.policy.isArranged(t.id)) {
			this.beginDragInLayout(e, t);
			return;
		}
		this.stopGesture?.();
		let i = structuredClone(this.dashboard), a = () => {
			this.refreshDrag = void 0, this.showDropPlace(), this.guides = [], this.spacing = [];
		}, o = this.watchEscape(a, i), s = {}, c = wS(this.dashboard, n, this.measure), l = OS(this.dashboard, n, t.id, this.measure), u = e, d = LS({
			origin: e,
			threshold: WS,
			onMove: (r) => {
				u = r;
				let { dx: i, dy: a } = this.displayDelta(e, r), o = this.snapEnabled && !r.ctrlKey && !r.metaKey, d = AS(c, t.id, i, a, this.dashboard, o, l, s);
				this.guides = o && l ? jS(c, d, l) : [], this.spacing = o && l ? MS(c, d, l) : [], U(this, "items-transform", { items: d }), n.length === 1 && (this.refreshDrag = () => this.showPlaceOfMoved(u, t), this.refreshDrag());
			},
			onEnd: (e, r) => {
				if (o(), a(), !r) return;
				let s = n.length === 1 ? this.dropPlaceUnder(u, t) : void 0, c = s && {
					itemId: t.id,
					place: s
				};
				U(this, "item-transform-end", {
					before: i,
					drop: c
				});
			},
			onCancel: this.cancelChange
		});
		this.stopGesture = () => {
			d(), o();
		};
	}
	beginDragInLayout(e, t) {
		this.stopGesture?.(), this.layoutDragStart = this.dashboard;
		let n = () => {
			this.layoutDragStart = void 0, this.ghost = void 0, this.refreshDrag = void 0, this.showDropPlace();
		}, r = this.watchEscape(n), i = LS({
			origin: e,
			threshold: WS,
			onMove: (n) => {
				this.ghost = {
					itemId: t.id,
					by: this.reachBy(e, n, t)
				}, this.refreshDrag = () => this.showDropPlace(this.dropPlaceUnder(n, t, !0), t.id), this.refreshDrag();
			},
			onEnd: (i, a) => {
				if (r(), n(), !a) return;
				let o = this.dropPlaceUnder(i, t, !0), s = this.reachBy(e, i, t);
				U(this, "item-drop", {
					itemId: t.id,
					place: o,
					by: s
				});
			},
			onCancel: this.cancelChange
		});
		this.stopGesture = () => {
			i(), r(), n();
		};
	}
	reachBy(e, t, n) {
		let { dx: r, dy: i } = this.displayDelta(e, t), a = this.measure(n, !0);
		if (!a) return {
			x: r,
			y: i
		};
		let o = un(this.dashboard), { x: s, y: c, width: l, height: u } = a;
		return {
			x: S(s + r, ...mn(o.x, o.width, l)) - s,
			y: S(c + i, ...mn(o.y, o.height, u)) - c
		};
	}
	dropPlaceUnder(e, t, n = !1) {
		let { clientX: r, clientY: i } = e, a = this.clampedPointAt(r, i);
		if (!a) return { kind: "nothing" };
		let o = this.dropPlaceAt(t, a);
		return o.kind === "absolute" && !n || this.isUncoveredAt(r, i) ? o : { kind: "nothing" };
	}
	isUncoveredAt(e, t) {
		let n = this.shadowRoot?.elementFromPoint(e, t);
		return !!(n && this.stage?.contains(n));
	}
	watchEscape(e, t) {
		let n = () => {
			this.stopGesture?.(), e(), t && U(this, "gesture-cancel", { before: t });
		}, r = (e) => {
			e.key === "Escape" && (e.preventDefault(), n());
		}, i = () => void 0;
		return this.changeEnded = new Promise((e) => {
			i = e;
		}), this.cancelChange = n, window.addEventListener("keydown", r, !0), () => {
			i(), this.cancelChange = void 0, window.removeEventListener("keydown", r, !0);
		};
	}
	beginResizeInLayout(e, t, n) {
		this.stopGesture?.(), this.layoutDragStart = this.dashboard;
		let r = (r) => {
			let i = this.layoutResizeStart(t), { dx: a, dy: o } = this.displayDelta(e, r);
			return i && nS(i, n, a, o);
		}, i = () => {
			this.layoutDragStart = void 0, this.layoutSize = void 0, this.refreshDrag = void 0;
		}, a = this.watchEscape(i), o = LS({
			origin: e,
			threshold: WS,
			onMove: (e) => {
				this.refreshDrag = () => {
					let n = r(e)?.frame;
					this.layoutSize = n && {
						itemId: t.id,
						frame: n
					};
				}, this.refreshDrag();
			},
			onEnd: (e, n) => {
				if (a(), i(), !n) return;
				let o = r(e);
				o && !o.size || U(this, "layout-resize", {
					itemId: t.id,
					size: o?.size
				});
			},
			onCancel: this.cancelChange
		});
		this.stopGesture = () => {
			o(), a(), i();
		};
	}
	layoutResizeStart(e) {
		let t = this.measure(e, !0), n = s(this.dashboard.items, e.id)?.parent;
		if (!t || !n || !hy(this, e.id)) return;
		let { minimumWidth: r, minimumHeight: i } = _n(e, this.packageMinSize(e));
		return {
			item: e,
			frame: t,
			minimum: {
				width: r,
				height: i
			},
			context: dc(e, n, us(n.layoutRules ?? {}), this.dashboard.display, this.preview?.itemBounds)
		};
	}
	packageMinSize(e) {
		if (e.kind === "widget") return this.widgets.find(({ id: t }) => t === e.widget.type)?.layout.minSize;
	}
	beginResize(e, t, n) {
		this.stopGesture?.();
		let r = structuredClone(this.dashboard), i = this.watchEscape(() => {
			this.resizing = void 0, this.guides = [];
		}, r), a = structuredClone(t), o = s(this.dashboard.items, t.id), c = this.measure(t);
		this.resizing = {
			original: a,
			measured: c
		};
		let l = OS(this.dashboard, [t.id], t.id, this.measure), u = this.packageMinSize(t), d = LS({
			origin: e,
			threshold: WS,
			onMove: (t) => {
				let r = this.snapEnabled && !t.altKey && !t.ctrlKey && !t.metaKey, i = DS(a, n, t.shiftKey, this.displayDelta(e, t), this.dashboard, {
					snapEnabled: r,
					minSize: u,
					measured: c,
					definitions: this.primitives,
					offset: o?.offset
				}, l);
				this.guides = i.guides, U(this, "items-transform", { items: [i.item] });
			},
			onEnd: (e, t) => {
				i(), this.resizing = void 0, this.guides = [], t && U(this, "item-transform-end", { before: r });
			},
			onCancel: this.cancelChange
		});
		this.stopGesture = () => {
			d(), i();
		};
	}
	onRotateHandlePointerDown(e, t) {
		if (this.startsViewDrag(e)) return;
		e.stopPropagation(), e.preventDefault(), U(this, "item-select", { itemId: t.id });
		let n = this.measure(t);
		if (t.locked || !n) return;
		let r = this.screenPositionOf(this.pivotFor(t, n));
		this.beginRotate(e, t, r);
	}
	screenPositionOf(e) {
		let t = this.canvas?.getBoundingClientRect();
		if (!t) return e;
		let { width: n, height: r } = this.dashboard.display;
		return {
			x: t.left + e.x / n * t.width,
			y: t.top + e.y / r * t.height
		};
	}
	beginRotate(e, t, n) {
		this.stopGesture?.();
		let r = structuredClone(this.dashboard), i = this.watchEscape(() => void 0, r), a = {
			x: e.clientX,
			y: e.clientY
		}, o = td(t), s = LS({
			origin: e,
			threshold: WS,
			onMove: (e) => {
				let r = {
					x: e.clientX,
					y: e.clientY
				}, i = sd(o, n, a, r, e.shiftKey);
				U(this, "items-transform", { items: [ld(t, i)] });
			},
			onEnd: (e, t) => {
				i(), t && U(this, "item-transform-end", { before: r });
			},
			onCancel: this.cancelChange
		});
		this.stopGesture = () => {
			s(), i();
		};
	}
	displayDelta(e, t) {
		let n = this.canvas;
		if (!n) return {
			dx: 0,
			dy: 0
		};
		let r = n.getBoundingClientRect(), { width: i, height: a } = this.dashboard.display;
		return {
			dx: Math.round((t.clientX - e.clientX) / r.width * i),
			dy: Math.round((t.clientY - e.clientY) / r.height * a)
		};
	}
	showPlaceOfMoved(e, t) {
		let n = this.dropPlaceUnder(e, t);
		this.showDropPlace(n, t.id), n.kind === "layout" && (this.guides = [], this.spacing = []);
	}
	onCanvasPointerDown(e) {
		if (this.startsViewDrag(e, !0) || this.isBasic) return;
		let t = this.clampedPointAt(e.clientX, e.clientY);
		if (!t) return;
		let n = e.shiftKey, r = n ? this.selectedItemIds : [];
		this.stopGesture?.(), this.stopGesture = LS({
			origin: e,
			threshold: WS,
			onMove: (e) => {
				let n = this.clampedPointAt(e.clientX, e.clientY);
				if (!n) return;
				let i = IS(t, n);
				this.marquee = i;
				let a = FS(this.dashboard, i, this.enteredGroupId || void 0, this.measure);
				U(this, "selection-change", { itemIds: [.../* @__PURE__ */ new Set([...r, ...a])] });
			},
			onEnd: (e, t) => {
				this.marquee = void 0, !t && !n && this.deselect();
			},
			onCancel: () => {
				this.marquee = void 0;
			}
		});
	}
	onItemContextMenu(e, t) {
		e.preventDefault(), e.stopPropagation(), U(this, "context-menu", {
			source: "canvas",
			itemId: this.targetOf(t).id,
			clientX: e.clientX,
			clientY: e.clientY
		});
	}
	onCanvasContextMenu(e) {
		e.preventDefault(), !this.isBasic && U(this, "context-menu", {
			source: "empty",
			clientX: e.clientX,
			clientY: e.clientY,
			point: this.clampedPointAt(e.clientX, e.clientY)
		});
	}
	onItemDoubleClick(e, n) {
		e.stopPropagation();
		let r = this.targetOf(n);
		t(r) && r.grouped && U(this, "group-enter", { groupId: r.id });
	}
	runCommand(e) {
		U(this, "command", { id: e });
	}
	toggleSnap() {
		U(this, "snap-toggle");
	}
	deselect() {
		U(this, "item-select", { itemId: "" });
	}
	onStageDragOver(e) {
		this.acceptingDrop && e.preventDefault();
	}
	onStageDrop(e) {
		e.preventDefault();
	}
	onZoomChange(e) {
		e.stopPropagation(), this.setViewport(wd(this.viewport, e.detail.zoom));
	}
	onZoomReset(e) {
		e.stopPropagation(), this.resetView();
	}
	onZoomStep(e) {
		e.stopPropagation(), this.setViewport(Ed(this.viewport, e.detail.direction));
	}
	onZoomFit(e) {
		e.stopPropagation(), this.toggleFitView();
	}
	resizeHandleLabel(e, t) {
		return A.canvas.resizeHandle(e.name, A.canvas.sides[t]);
	}
	renderBadges(e) {
		return P`
      ${e.hidden ? P`
              <span class="hidden-label">${A.canvas.hidden}</span>
            ` : F}
      ${e.locked ? P`
              <ha-icon class="lock-badge" icon="mdi:lock"></ha-icon>
            ` : this.renderExpressionLock(e)}
    `;
	}
	renderExpressionLock(e) {
		let { position: t, scalingBlockedBy: n } = vd(e, this.primitives), r = this.lockReason(t, n);
		return r ? P`
      <ha-icon
        class="lock-badge expression-lock"
        icon="mdi:function-variant"
        title=${r}
        aria-label=${r}
      ></ha-icon>
    ` : F;
	}
	lockReason(e, t) {
		return e.length > 0 ? A.expression.positionLocked(e.join(", ")) : t.length > 0 ? A.expression.scalingLocked(t.join(", ")) : "";
	}
	renderSelectionSize(e, t = 0) {
		let n = Math.round(e.width), r = Math.round(e.height), i = t === 0 ? "" : ` · ${t}°`;
		return P`
      <output class="selection-size" aria-live="off">
        ${A.common.size(n, r)}${i}
      </output>
    `;
	}
	renderHandles(e) {
		if (td(e) !== 0 || e.kind === "primitive" && !It(e.primitive) || e.kind === "primitive" && e.primitive.type === "line") return [];
		let t = vd(e, this.primitives).handles;
		return qe.filter((e) => !t.includes(e)).map((t) => this.renderResizeHandle(e, t, (n) => this.onHandlePointerDown(n, e, t)));
	}
	renderLayoutHandles(e) {
		let { item: t, parent: n } = e;
		if (!n || !r(n)) return F;
		let i = this.boxOf(e);
		return !this.showsHandles(t) || !i || CS(e, i) ? F : P`
      <div
        class="layout-handles"
        style=${V(qS(i, this.dashboard.display))}
        @contextmenu=${(e) => this.onItemContextMenu(e, t)}
      >
        ${eS(t, n).map((e) => this.renderResizeHandle(t, e, (n) => this.onLayoutHandlePointerDown(n, t, e)))}
      </div>
    `;
	}
	renderResizeHandle(e, t, n) {
		return P`
      <button
        data-resize-handle=${t}
        class=${`resize-handle resize-${t}`}
        tabindex="-1"
        aria-label=${this.resizeHandleLabel(e, t)}
        @pointerdown=${n}
      ></button>
    `;
	}
	renderControls(e, t) {
		let { item: n, parent: i } = e;
		return !this.showsHandles(n) || i && r(i) ? F : P`
      ${this.renderHandles(n)} ${this.renderRotateHandle(n)}
      ${this.renderPointHandles(e, t)}
    `;
	}
	isTurnableByHand(e) {
		return e.kind === "primitive" && ed(e.primitive) && e.expressions?.rotation === void 0;
	}
	renderRotateHandle(e) {
		return this.isTurnableByHand(e) ? P`
      <button
        data-rotate-handle
        class="rotate-handle"
        tabindex="-1"
        aria-label=${A.canvas.rotateHandle(e.name)}
        title=${A.canvas.rotateHandle(e.name)}
        @pointerdown=${(t) => this.onRotateHandlePointerDown(t, e)}
      ></button>
    ` : F;
	}
	pivotFor(e, t) {
		let n = this.preview?.itemPivots?.[e.id], r = this.preview?.itemBounds[e.id];
		return rd(t, n && r ? {
			pivot: n,
			box: r
		} : void 0);
	}
	turnStyle(e, t) {
		let n = td(e);
		if (n === 0) return {};
		let r = id(t, this.pivotFor(e, t));
		return {
			transform: `rotate(${n}deg)`,
			"transform-origin": `${r.x}% ${r.y}%`,
			"--turn": `${n}deg`
		};
	}
	pointPosition(e, t, n) {
		let r = (e[0] + t.x - n.x + .5) / Math.max(n.width, 1) * 100, i = (e[1] + t.y - n.y + .5) / Math.max(n.height, 1) * 100;
		return {
			left: `${r}%`,
			top: `${i}%`
		};
	}
	renderPointHandles(e, t) {
		let { item: n, offset: r } = e;
		if (e.arranged || n.kind !== "primitive" || td(n) !== 0) return [];
		let i = Vl(n.primitive);
		return !i || vd(n, this.primitives).position.length > 0 ? [] : [...i.map((e, i) => P`
        <button
          data-point-handle=${i}
          class="point-handle"
          tabindex="-1"
          aria-label=${A.canvas.pointHandle(n.name, i + 1)}
          style=${V(this.pointPosition(e, r, t))}
          @pointerdown=${(e) => this.onPointHandlePointerDown(e, n, i)}
          @dblclick=${(e) => this.onPointHandleDoubleClick(e, n, i)}
        ></button>
      `), ...this.renderEdgeAdders(n, i, r, t)];
	}
	renderEdgeAdders(e, t, n, r) {
		return e.primitive.type !== "polygon" || !Nl(t) ? [] : t.map((i, a) => P`
        <button
          data-edge-add=${a}
          class="edge-add"
          tabindex="-1"
          aria-label=${A.canvas.addPoint(e.name, a + 1)}
          style=${V(this.pointPosition(Bl(i, t[(a + 1) % t.length]), n, r))}
          @pointerdown=${this.stopHandlePress}
          @click=${() => this.addPointAfter(e, t, a)}
        ></button>
      `);
	}
	stopHandlePress(e) {
		this.startsViewDrag(e) || (e.stopPropagation(), e.preventDefault());
	}
	changePoints(e, t) {
		U(this, "item-select", { itemId: e.id }), U(this, "primitive-field-change", {
			key: "points",
			value: t
		});
	}
	addPointAfter(e, t, n) {
		let r = t[(n + 1) % t.length];
		this.changePoints(e, zl(t, n, Bl(t[n], r)));
	}
	onPointHandleDoubleClick(e, t, n) {
		if (e.stopPropagation(), t.kind !== "primitive" || t.locked) return;
		let r = Vl(t.primitive);
		!r || t.primitive.type !== "polygon" || this.changePoints(t, Il(r, n));
	}
	onPointHandlePointerDown(e, t, n) {
		this.startsViewDrag(e) || (e.stopPropagation(), e.preventDefault(), U(this, "item-select", { itemId: t.id }), !(t.kind !== "primitive" || t.locked) && this.beginPointDrag(e, t, n));
	}
	beginPointDrag(e, t, n) {
		let r = Vl(t.primitive);
		if (!r) return;
		this.stopGesture?.();
		let i = structuredClone(this.dashboard), a = this.watchEscape(() => void 0, i), o = s(this.dashboard.items, t.id)?.offset ?? {
			x: 0,
			y: 0
		}, { width: c, height: l } = this.dashboard.display, u = LS({
			origin: e,
			threshold: WS,
			onMove: (i) => {
				let { dx: a, dy: s } = this.displayDelta(e, i), u = this.snapEnabled && !i.ctrlKey && !i.metaKey, d = (e, t, n) => S(dn(e + t, this.dashboard, u) - t, -n, 2 * n), f = [d(r[n][0] + a, o.x, c), d(r[n][1] + s, o.y, l)], p = {
					...t,
					primitive: Hl(t.primitive, Rl(r, n, f))
				};
				U(this, "items-transform", { items: [p] });
			},
			onEnd: (e, t) => {
				a(), t && U(this, "item-transform-end", { before: i });
			},
			onCancel: this.cancelChange
		});
		this.stopGesture = () => {
			u(), a();
		};
	}
	showsHandles(e) {
		let [t, ...n] = this.selectedItemIds;
		return t !== e.id || e.locked || n.length > 0 ? !1 : this.policy.allows("resize", [e.id]);
	}
	showsGroupHint(e, n) {
		return n && this.selectedItemIds.length === 1 && t(e) && e.grouped && this.enteredGroupId !== e.id;
	}
	renderGroupHint() {
		return P`
      <span class="group-hint">${A.canvas.enterGroupHint}</span>
    `;
	}
	itemClasses(e) {
		let { item: n } = e, r = this.selectedItemIds.includes(n.id), i = t(n) && this.selectedItemIds.some((e) => e !== n.id && s(n.children, e) !== void 0);
		return {
			selection: !0,
			selected: r,
			container: t(n),
			group: t(n) && n.grouped,
			entered: n.id === this.enteredGroupId,
			"holds-selection": i,
			"drop-target": n.id === this.dropContainerId,
			locked: n.locked || !this.policy.allows("drag", [n.id]),
			hidden: n.hidden,
			turned: td(n) !== 0
		};
	}
	boxOf(e) {
		let { layoutSize: t } = this;
		return t?.itemId === e.item.id ? t.frame : SS(e, this.measure);
	}
	renderPlaced(e) {
		let { item: t } = e, n = this.boxOf(e);
		if (!n) return F;
		let r = this.selectedItemIds.includes(t.id);
		if (CS(e, n)) return r ? this.renderZeroSized(t, n) : F;
		let i = this.selectedItemIds.length === 1;
		return P`
      <div
        data-item-id=${t.id}
        class=${Bx(this.itemClasses(e))}
        style=${V({
			...qS(n, this.dashboard.display),
			...this.turnStyle(t, n)
		})}
        @pointerdown=${(e) => this.onItemPointerDown(e, t)}
        @dblclick=${(e) => this.onItemDoubleClick(e, t)}
        @contextmenu=${(e) => this.onItemContextMenu(e, t)}
      >
        ${this.renderBadges(t)}
        ${r && i ? this.renderSelectionSize(n, td(t)) : F}
        ${this.showsGroupHint(t, r) ? this.renderGroupHint() : F}
        ${this.renderControls(e, n)}
      </div>
    `;
	}
	renderZeroSized(e, t) {
		let n = this.selectedItemIds.length === 1;
		return P`
      <div
        data-item-id=${e.id}
        class="selection selected zero-sized"
        style=${V(qS(t, this.dashboard.display))}
      >
        ${n ? this.renderSelectionSize(t) : F}
      </div>
    `;
	}
	renderSelectionBox() {
		if (this.selectedItemIds.length < 2) return F;
		let e = PS(this.dashboard, this.selectedItemIds, this.measure);
		return e ? P`
      <div
        class="multi-selection"
        style=${V(qS(e, this.dashboard.display))}
      >
        ${this.renderSelectionSize(e)}
      </div>
    ` : F;
	}
	renderSpacing(e) {
		let { width: t, height: n } = this.dashboard.display, r = e.axis === "x", i = r ? {
			left: `${e.from / t * 100}%`,
			width: `${(e.to - e.from) / t * 100}%`,
			top: `${e.across / n * 100}%`
		} : {
			top: `${e.from / n * 100}%`,
			height: `${(e.to - e.from) / n * 100}%`,
			left: `${e.across / t * 100}%`
		};
		return P`
      <div
        class="spacing ${r ? "horizontal" : "vertical"}"
        style=${V(i)}
      >
        <span>${Math.round(e.to - e.from)}</span>
      </div>
    `;
	}
	renderGuide(e) {
		let { width: t, height: n } = this.dashboard.display, r = e.axis === "x", i = r ? {
			left: `${e.position / t * 100}%`,
			top: `${e.from / n * 100}%`,
			height: `${(e.to - e.from) / n * 100}%`
		} : {
			top: `${e.position / n * 100}%`,
			left: `${e.from / t * 100}%`,
			width: `${(e.to - e.from) / t * 100}%`
		};
		return P`
      <div
        class="guide ${r ? "vertical" : "horizontal"}"
        style=${V(i)}
      ></div>
    `;
	}
	renderGhost() {
		let { ghost: e } = this, t = ne(this.dashboard.items).find(({ item: t }) => t.id === e?.itemId), n = t && SS(t, this.measure);
		if (!e || !n) return F;
		let { x: r, y: i } = e.by;
		return P`
      <div
        class="drag-ghost"
        aria-hidden="true"
        style=${V({
			...qS({
				...n,
				x: n.x + r,
				y: n.y + i
			}, this.dashboard.display),
			...this.turnStyle(t.item, n)
		})}
      ></div>
    `;
	}
	renderMarker() {
		let { marker: e } = this;
		if (!e) return F;
		let { width: t, height: n } = this.dashboard.display, { x: r, y: i, length: a, isVertical: o } = e, s = o ? { height: `${a / n * 100}%` } : { width: `${a / t * 100}%` };
		return P`
      <div
        class="insertion-marker ${o ? "vertical" : "horizontal"}"
        aria-hidden="true"
        style=${V({
			left: `${r / t * 100}%`,
			top: `${i / n * 100}%`,
			...s
		})}
      ></div>
    `;
	}
	renderMarquee() {
		return this.marquee ? P`
      <div
        class="marquee"
        style=${V(qS(this.marquee, this.dashboard.display))}
      ></div>
    ` : F;
	}
	renderCommandButton(e, t) {
		let n = Zp(Gp(e), t, Fh());
		return P`
      <button
        aria-label=${n.label}
        title=${n.title}
        ?disabled=${!n.enabled}
        @click=${() => this.runCommand(e)}
      >
        <ha-icon icon=${n.icon}></ha-icon>
      </button>
    `;
	}
	get historyContext() {
		return {
			canUndo: this.canUndo,
			canRedo: this.canRedo
		};
	}
	get arrangeContext() {
		return {
			canUndo: !1,
			canRedo: !1,
			targets: this.selectedItemIds.flatMap((e) => c(this.dashboard.items, e) ?? []),
			policy: this.policy,
			alignTo: this.alignTo
		};
	}
	renderAlignTargetButton(e, t, n) {
		return P`
      <button
        aria-label=${n}
        title=${n}
        aria-pressed=${this.alignTo === e}
        @click=${() => U(this, "align-target-change", { target: e })}
      >
        <ha-icon icon=${t}></ha-icon>
      </button>
    `;
	}
	renderArrangeGroup(e) {
		let t = this.arrangeContext;
		return P`
      ${e.map((e) => this.renderCommandButton(e, t))}
    `;
	}
	renderArrangeBar() {
		return P`
      <div
        class="arrange-bar"
        role="toolbar"
        aria-label=${A.canvas.arrangeLabel}
      >
        ${this.renderArrangeGroup(JS)}
        <span class="separator"></span>
        ${this.renderArrangeGroup(YS)}
        <span class="separator"></span>
        ${this.renderAlignTargetButton("selection", "mdi:selection", A.canvas.alignToSelection)}
        ${this.renderAlignTargetButton("parent", "mdi:crop-free", A.canvas.alignToParent)}
        <span class="separator"></span>
        ${this.renderArrangeGroup(XS)}
      </div>
    `;
	}
	renderPanToggle() {
		return P`
      <button
        class=${Bx({
			"tool-toggle": !0,
			active: this.panMode
		})}
        aria-pressed=${this.panMode}
        title=${A.canvas.panTitle}
        @click=${this.togglePan}
      >
        <ha-icon icon="mdi:pan"></ha-icon>
        <span>${A.canvas.pan}</span>
      </button>
    `;
	}
	renderGridToggle() {
		return P`
      <button
        class=${Bx({
			"tool-toggle": !0,
			active: this.gridVisible
		})}
        aria-pressed=${this.gridVisible}
        title=${A.canvas.gridTitle}
        @click=${this.toggleGrid}
      >
        <ha-icon icon="mdi:grid"></ha-icon>
        <span>${A.canvas.grid}</span>
      </button>
    `;
	}
	renderSnapToggle() {
		return P`
      <button
        class=${Bx({
			"tool-toggle": !0,
			active: this.snapEnabled
		})}
        aria-pressed=${this.snapEnabled}
        @click=${this.toggleSnap}
      >
        <ha-icon icon="mdi:magnet"></ha-icon>
        <span>${A.canvas.snap(this.dashboard.display.snapSize)}</span>
      </button>
    `;
	}
	renderHistoryControls() {
		return P`
      <div class="history-controls">
        ${this.renderCommandButton("undo", this.historyContext)}
        ${this.renderCommandButton("redo", this.historyContext)}
      </div>
    `;
	}
	renderZoomReadout() {
		return P`
      <span class="zoom-readout">${Math.round(this.viewport.zoom * 100)}%</span>
    `;
	}
	renderToolbar() {
		let e = this.dashboard, { width: t, height: n, padding: r } = e.display;
		return P`
      <div class="workspace-meta">
        <span>${A.common.sizeInPixels(t, n)}</span>
        <span>${A.canvas.layers(u(e.items))}</span>
        <span>${A.canvas.padding(r)}</span>
        ${this.renderHistoryControls()} ${this.renderPanToggle()}
        ${this.renderGridToggle()} ${this.renderSnapToggle()}
        ${this.renderZoomReadout()}
      </div>
    `;
	}
	renderBasicToolbar() {
		let { width: e, height: t, padding: n } = this.dashboard.display;
		return P`
      <div class="workspace-meta">
        <span>${A.common.sizeInPixels(e, t)}</span>
        <span>${A.canvas.padding(n)}</span>
        ${this.renderHistoryControls()} ${this.renderPanToggle()}
        ${this.renderZoomReadout()}
      </div>
    `;
	}
	renderPreview() {
		if (!this.preview) return P`
        <div class="canvas-placeholder">${A.canvas.rendering}</div>
      `;
		let e = this.preview, t = e.margin ?? 0;
		return P`
      ${Zx(e.imageUrl, P`
          <img
            draggable="false"
            src=${e.imageUrl}
            alt=${A.canvas.previewAlt}
            style=${V(this.pictureBox(t))}
          />
        `)}
      ${e.exampleItems.map((t) => {
			let n = e.itemBounds[t];
			return n ? P`
          <ods-example-badge style=${V({
				left: `${n.x}px`,
				top: `${n.y + n.height}px`
			})}></ods-example-badge>
        ` : F;
		})}
      ${this.renderClipFrame(t)}
    `;
	}
	pictureBox(e) {
		return {
			left: `${-e}px`,
			top: `${-e}px`,
			width: `calc(100% + ${2 * e}px)`,
			height: `calc(100% + ${2 * e}px)`
		};
	}
	renderClipFrame(e) {
		return e === 0 ? F : P`
      <div class="clip-frame" aria-hidden="true"></div>
    `;
	}
	renderRegions() {
		return P`
      <ods-region-layer
        .dashboard=${this.dashboard}
        .frames=${this.layoutFrames}
        .step=${this.basicStep}
        .selectedRegionId=${this.selectedRegionId}
        .moveMessage=${this.moveMessage}
        .focusSource=${this.focusSource}
        .movesView=${this.movesViewOnStage}
      ></ods-region-layer>
    `;
	}
	renderItems() {
		let e = this.dashboard, t = ne(e.items), n = V({
			...qS(un(e), e.display),
			"--snap-size": `${e.display.snapSize * this.viewport.zoom}px`
		});
		return P`
      <div
        class="working-area ${this.gridVisible ? "" : "no-grid"}"
        aria-hidden="true"
        style=${n}
      ></div>
      ${t.map((e) => this.renderPlaced(e))}
      ${this.renderSelectionBox()} ${this.renderMarquee()}
      ${this.guides.map((e) => this.renderGuide(e))}
      ${this.spacing.map((e) => this.renderSpacing(e))}
      ${t.map((e) => this.renderLayoutHandles(e))}
      ${this.renderGhost()} ${this.renderMarker()}
    `;
	}
	renderMoveMessage() {
		return P`
      <div class="only-spoken" role="status">${this.moveMessage}</div>
    `;
	}
	renderStage() {
		let { width: e, height: t } = this.dashboard.display, { zoom: n, panX: r, panY: i } = this.viewport, a = V({ transform: `translate(${r}px, ${i}px) scale(${n})` }), o = V({
			width: `${e}px`,
			height: `${t}px`,
			"--ui": String(1 / n)
		});
		return P`
      <section
        class=${Bx({
			"canvas-stage": !0,
			"view-drag": this.spaceHeld,
			"accepting-drop": this.acceptingDrop
		})}
        @wheel=${this.onWheel}
        @pointerdown=${this.onStagePointerDown}
        @dragover=${this.onStageDragOver}
        @drop=${this.onStageDrop}
      >
        <div class="canvas-viewport" style=${a}>
          <div
            class="canvas"
            style=${o}
            @pointerdown=${this.onCanvasPointerDown}
            @contextmenu=${this.onCanvasContextMenu}
          >
            ${this.renderPreview()}
            ${this.isBasic ? this.renderRegions() : this.renderItems()}
          </div>
        </div>
        <ods-zoom-bar
          .zoom=${n}
          @zoom-change=${this.onZoomChange}
          @zoom-step=${this.onZoomStep}
          @zoom-reset=${this.onZoomReset}
          @zoom-fit=${this.onZoomFit}
        ></ods-zoom-bar>
      </section>
    `;
	}
	render() {
		return P`
      <main class="workspace ${this.isBasic ? "basic" : ""}">
        ${this.isBasic ? this.renderBasicToolbar() : this.renderToolbar()}
        ${this.isBasic ? F : this.renderArrangeBar()}
        ${this.renderStage()}
        ${this.isBasic ? F : this.renderMoveMessage()}
      </main>
    `;
	}
};
q([R({ attribute: !1 })], J.prototype, "policy", void 0), q([R({ attribute: !1 })], J.prototype, "dashboard", void 0), q([R({ attribute: !1 })], J.prototype, "preview", void 0), q([R({ attribute: !1 })], J.prototype, "widgets", void 0), q([R({ attribute: !1 })], J.prototype, "primitives", void 0), q([R()], J.prototype, "selectedItemId", void 0), q([R({ attribute: !1 })], J.prototype, "selectedItemIds", void 0), q([R()], J.prototype, "enteredGroupId", void 0), q([R({ type: Boolean })], J.prototype, "snapEnabled", void 0), q([R()], J.prototype, "alignTo", void 0), q([R({ type: Boolean })], J.prototype, "acceptingDrop", void 0), q([R({ type: Boolean })], J.prototype, "canUndo", void 0), q([R({ type: Boolean })], J.prototype, "canRedo", void 0), q([R({ attribute: !1 })], J.prototype, "layoutFrames", void 0), q([R()], J.prototype, "basicStep", void 0), q([R()], J.prototype, "selectedRegionId", void 0), q([R()], J.prototype, "moveMessage", void 0), q([R({ attribute: !1 })], J.prototype, "focusSource", void 0), q([R({ attribute: !1 })], J.prototype, "viewport", void 0), q([B(".canvas")], J.prototype, "canvas", void 0), q([B(".canvas-stage")], J.prototype, "stage", void 0), q([B("ods-region-layer")], J.prototype, "regionLayer", void 0), q([z()], J.prototype, "dropContainerId", void 0), q([z()], J.prototype, "marker", void 0), q([z()], J.prototype, "ghost", void 0), q([z()], J.prototype, "layoutSize", void 0), q([z()], J.prototype, "marquee", void 0), q([z()], J.prototype, "guides", void 0), q([z()], J.prototype, "spacing", void 0), q([z()], J.prototype, "panMode", void 0), q([z()], J.prototype, "gridVisible", void 0), q([z()], J.prototype, "spaceHeld", void 0), J = q([L("ods-canvas")], J);
//#endregion
//#region src/ods-code-view.ts
var ZS = {
	idle: "mdi:content-copy",
	copied: "mdi:check",
	failed: "mdi:alert-circle-outline"
}, QS = 2200, $S = class extends I {
	constructor(...e) {
		super(...e), this.automatic = !1, this.copyState = "idle";
	}
	static {
		this.styles = [
			W,
			G,
			xx,
			N`
      :host {
        display: contents;
      }
    `
		];
	}
	willUpdate(e) {
		e.has("preview") && (this.copyState = "idle");
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.copyTimer && window.clearTimeout(this.copyTimer);
	}
	async copy() {
		if (this.preview?.yaml) {
			this.copyTimer && window.clearTimeout(this.copyTimer);
			try {
				await navigator.clipboard.writeText(this.preview.yaml), this.copyState = "copied";
			} catch {
				this.copyState = "failed";
			}
			this.copyTimer = window.setTimeout(() => {
				this.copyState = "idle";
			}, QS);
		}
	}
	renderAutomaticNotice() {
		return this.automatic ? P`
      <ha-alert alert-type="info">${A.code.automaticLayout}</ha-alert>
    ` : F;
	}
	render() {
		return P`
      <main class="code-workspace">
        <section class="code-panel" aria-labelledby="generated-code-title">
          <header>
            <div>
              <span class="eyebrow">${A.code.eyebrow}</span>
              <h1 id="generated-code-title">${A.code.title}</h1>
              <p>${A.code.description}</p>
            </div>
            <ha-button
              appearance="plain"
              aria-label=${A.code.copyLabel}
              .disabled=${!this.preview?.yaml}
              @click=${this.copy}
            >
              <ha-icon
                slot="start"
                .icon=${ZS[this.copyState]}
              ></ha-icon>
              ${A.code.copy[this.copyState]}
            </ha-button>
          </header>
          ${this.renderAutomaticNotice()}
          ${this.preview?.warnings.map((e) => P`
                <ha-alert alert-type="warning">
                  ${Bb(e)}
                </ha-alert>
              `) ?? F}
          <textarea
            aria-label=${A.code.yaml}
            readonly
            spellcheck="false"
            dir="ltr"
            .value=${this.preview?.yaml ?? ""}
          ></textarea>
          <output class="code-status" aria-live="polite">
            ${A.code.status[this.copyState]}
          </output>
        </section>
      </main>
    `;
	}
};
q([R({ type: Boolean })], $S.prototype, "automatic", void 0), q([R({ attribute: !1 })], $S.prototype, "preview", void 0), q([z()], $S.prototype, "copyState", void 0), $S = q([L("ods-code-view")], $S);
//#endregion
//#region node_modules/lit-html/directives/live.js
var eC = sp(class extends cp {
	constructor(e) {
		if (super(e), e.type !== op.PROPERTY && e.type !== op.ATTRIBUTE && e.type !== op.BOOLEAN_ATTRIBUTE) throw Error("The `live` directive is not allowed on child or event bindings");
		if (!Ux(e)) throw Error("`live` bindings can only contain a single expression");
	}
	render(e) {
		return e;
	}
	update(e, [t]) {
		if (t === If || t === F) return t;
		let n = e.element, r = e.name;
		if (e.type === op.PROPERTY) {
			if (t === n[r]) return If;
		} else if (e.type === op.BOOLEAN_ATTRIBUTE) {
			if (!!t === n.hasAttribute(r)) return If;
		} else if (e.type === op.ATTRIBUTE && n.getAttribute(r) === t + "") return If;
		return Jx(e), t;
	}
}), tC = class extends I {
	constructor(...e) {
		super(...e), this.text = "", this.pending = !1, this.busy = !1;
	}
	static {
		this.styles = [
			W,
			G,
			xx,
			N`
      :host {
        display: contents;
      }
      .actions {
        display: flex;
        flex: none;
        justify-content: flex-end;
        gap: 8px;
      }
    `
		];
	}
	updated(e) {
		e.has("problem") && this.problem && this.showProblem(this.problem);
	}
	showProblem({ line: e }) {
		let { editor: t } = this;
		if (!t || (t.focus(), e === void 0)) return;
		let n = t.value.split("\n"), r = n.slice(0, e - 1).join("\n").length, i = e > 1 ? r + 1 : 0;
		t.setSelectionRange(i, i + (n[e - 1]?.length ?? 0)), t.scrollTop = t.scrollHeight / n.length * e - t.clientHeight / 2, t.scrollLeft = 0;
	}
	onInput(e) {
		e.target instanceof HTMLTextAreaElement && U(this, "yaml-change", { text: e.target.value });
	}
	apply() {
		U(this, "yaml-apply");
	}
	cancel() {
		U(this, "yaml-cancel");
	}
	renderProblem() {
		return this.problem ? P`
      <ha-alert id="yaml-problem" alert-type="error">
        ${this.problem.message}
      </ha-alert>
    ` : F;
	}
	renderActions() {
		return P`
      <div class="actions">
        <ha-button appearance="plain" @click=${this.cancel}>
          ${A.common.cancel}
        </ha-button>
        <ha-button
          appearance="filled"
          .disabled=${!this.pending || this.busy}
          @click=${this.apply}
        >
          ${this.busy ? A.common.applying : A.common.apply}
        </ha-button>
      </div>
    `;
	}
	render() {
		return P`
      <main class="code-workspace">
        <section class="code-panel" aria-labelledby="yaml-title">
          <header>
            <div>
              <span class="eyebrow">${A.yaml.eyebrow}</span>
              <h1 id="yaml-title">${A.yaml.title}</h1>
              <p>${A.yaml.description}</p>
            </div>
            ${this.renderActions()}
          </header>
          ${this.renderProblem()}
          <textarea
            aria-label=${A.yaml.text}
            aria-invalid=${this.problem !== void 0}
            aria-describedby=${this.problem ? "yaml-problem" : F}
            spellcheck="false"
            autocapitalize="off"
            dir="ltr"
            ?readonly=${this.busy}
            .value=${eC(this.text)}
            @input=${this.onInput}
          ></textarea>
          <output class="code-status" aria-live="polite">
            ${this.pending ? A.yaml.pending : F}
          </output>
        </section>
      </main>
    `;
	}
};
q([R()], tC.prototype, "text", void 0), q([R({ type: Boolean })], tC.prototype, "pending", void 0), q([R({ type: Boolean })], tC.prototype, "busy", void 0), q([R({ attribute: !1 })], tC.prototype, "problem", void 0), q([B("textarea")], tC.prototype, "editor", void 0), tC = q([L("ods-yaml-view")], tC);
//#endregion
//#region src/modal-dialog.ts
var nC = N`
  .scrim {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    width: 100%;
    max-width: none;
    height: 100%;
    max-height: none;
    margin: 0;
    padding: 20px;
    border: 0;
    outline: none;
    background: rgba(8, 15, 24, 0.62);
    color: inherit;
    backdrop-filter: blur(3px);
  }
  .scrim::backdrop {
    display: none;
  }
`, rC = N`
  :host {
    display: contents;
  }
  .dialog {
    max-height: calc(100vh - 40px);
    overflow: auto;
    border-radius: 14px;
    background: var(--studio-surface);
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);
  }
  .dialog > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 20px 8px;
  }
  .dialog h2 {
    margin: 3px 0 0;
    font-size: 21px;
  }
  .dialog footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    padding: 14px 20px;
    border-top: 1px solid var(--studio-border);
  }
`, iC = class {
	constructor(e, t, { staysOnClickBeside: n = !1 } = {}) {
		this.onNativeCancel = (e) => {
			e.target === this.dialog && (e.preventDefault(), this.onCancel());
		}, this.onClick = (e) => {
			this.staysOnClickBeside || e.target === this.dialog && this.onCancel();
		}, this.onWindowKeyDown = (e) => {
			this.dialog !== void 0 && e.composedPath().includes(this.dialog) || e.stopPropagation();
		}, this.onKeyDown = (e) => {
			e.stopPropagation();
		}, this.host = e, this.onCancel = t, this.staysOnClickBeside = n, e.addController(this);
	}
	hostConnected() {
		this.giveFocusBack = eb(), window.addEventListener("keydown", this.onWindowKeyDown, !0), this.dialog && this.host.requestUpdate();
	}
	hostUpdated() {
		this.dialog || (this.dialog = this.host.renderRoot.querySelector("dialog") ?? void 0, this.dialog?.addEventListener("cancel", this.onNativeCancel), this.dialog?.addEventListener("click", this.onClick), this.dialog?.addEventListener("keydown", this.onKeyDown)), !(!this.dialog || this.dialog.open) && (this.dialog.showModal(), this.focus());
	}
	focus() {
		this.dialog?.focus();
	}
	hostDisconnected() {
		window.removeEventListener("keydown", this.onWindowKeyDown, !0), this.dialog?.close(), this.giveFocusBack?.();
	}
}, aC = class extends I {
	constructor(...e) {
		super(...e), this.eyebrow = "", this.heading = "", this.body = "", this.confirmLabel = "", this.discardLabel = "", this.cancelLabel = "", this.names = [], this.modal = new iC(this, () => this.cancel());
	}
	static {
		this.styles = [
			W,
			G,
			nC,
			rC,
			N`
      .dialog {
        display: flex;
        flex-direction: column;
        width: min(430px, 100%);
        overflow: hidden;
      }
      .dialog > header {
        padding-bottom: 12px;
      }
      /* Only the text scrolls, so the title and the buttons are always there. */
      .content {
        min-height: 0;
        overflow: auto;
      }
      .content > p {
        margin: 0;
        padding: 4px 20px 18px;
        color: var(--studio-muted);
        font-size: 13px;
        line-height: 1.5;
      }
      .names {
        display: grid;
        gap: 6px;
        margin: 0;
        padding: 0 20px 18px 38px;
        font-size: 13px;
        line-height: 1.4;
        overflow-wrap: anywhere;
      }
    `
		];
	}
	cancel() {
		U(this, "confirm-cancel");
	}
	accept() {
		U(this, "confirm-accept");
	}
	discard() {
		U(this, "confirm-discard");
	}
	renderDiscard() {
		return this.discardLabel ? P`
      <ha-button variant="danger" appearance="plain" @click=${this.discard}>
        ${this.discardLabel}
      </ha-button>
    ` : F;
	}
	renderNames() {
		return this.names.length === 0 ? F : P`
      <ul class="names">
        ${this.names.map((e) => P`
            <li>${e}</li>
          `)}
      </ul>
    `;
	}
	render() {
		return P`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-content"
      >
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${this.eyebrow}</span>
              <h2 id="confirm-title">${this.heading}</h2>
            </div>
            <button
              class="icon-button"
              aria-label=${A.common.close}
              @click=${this.cancel}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          <div id="confirm-content" class="content">
            <p>${this.body}</p>
            ${this.renderNames()}
          </div>
          <footer>
            <ha-button appearance="plain" @click=${this.cancel}>
              ${this.cancelLabel || A.common.cancel}
            </ha-button>
            ${this.renderDiscard()}
            <ha-button
              variant=${this.discardLabel ? "brand" : "danger"}
              appearance="filled"
              @click=${this.accept}
            >
              ${this.confirmLabel}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
	}
};
q([R()], aC.prototype, "eyebrow", void 0), q([R()], aC.prototype, "heading", void 0), q([R()], aC.prototype, "body", void 0), q([R()], aC.prototype, "confirmLabel", void 0), q([R()], aC.prototype, "discardLabel", void 0), q([R()], aC.prototype, "cancelLabel", void 0), q([R({ attribute: !1 })], aC.prototype, "names", void 0), aC = q([L("ods-confirm-dialog")], aC);
//#endregion
//#region src/series.ts
var oC = "entity", sC = (e) => e.shape === "objects" && (e.nested ?? []).some((e) => e.shape === "entity"), cC = (e) => typeof e == "object" && !!e && !Array.isArray(e), lC = (e) => Array.isArray(e) ? e.filter(cC) : [], uC = (e, t = "") => {
	let n = (e.nested ?? []).flatMap((e) => e.default === void 0 ? [] : [[e.key, e.default]]);
	return {
		...Object.fromEntries(n),
		[oC]: t
	};
}, dC = (e, t) => t.length < (typeof e.max == "number" ? e.max : t.length + 1), fC = (e, t) => t.length > (typeof e.min == "number" ? e.min : 1), pC = (e, t, n) => e.map((e, r) => r === t ? {
	...e,
	...n
} : e), mC = (e, t) => e.filter((e, n) => n !== t), hC = class extends I {
	constructor(...e) {
		super(...e), this.label = "", this.fieldKey = "", this.unit = "", this.placeholder = "", this.value = 0, this.min = 0, this.max = 4096, this.decimal = !1, this.disabled = !1, this.fixed = !1;
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: block;
        min-width: 0;
      }
      .box {
        position: relative;
        width: 100%;
        cursor: text;
      }
      .box.fixed {
        background: transparent;
      }
      input[type="number"] {
        appearance: textfield;
        -moz-appearance: textfield;
      }
      input[type="number"]::-webkit-inner-spin-button,
      input[type="number"]::-webkit-outer-spin-button {
        appearance: none;
        margin: 0;
      }
      /* On hover the unit moves left and the step buttons appear at the right edge. */
      .steppers {
        position: absolute;
        top: 1px;
        right: 1px;
        bottom: 1px;
        display: none;
        flex-direction: column;
        width: 14px;
      }
      .box:hover:not(.disabled) .steppers,
      .box:focus-within:not(.disabled) .steppers {
        display: flex;
      }
      .box:hover:not(.disabled) .unit,
      .box:focus-within:not(.disabled) .unit {
        margin-right: 12px;
      }
      .steppers button {
        flex: 1;
        min-height: 0;
        padding: 0;
        border: 0;
        border-radius: 3px;
        background: transparent;
        color: var(--studio-muted);
        font-size: 7px;
        line-height: 1;
      }
      .steppers button:hover {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
    `
		];
	}
	get shownValue() {
		return this.value === null ? "" : String(this.value);
	}
	step(e, t) {
		let n = this.input;
		if (!n) return;
		let r = t.shiftKey ? 10 : 1, i = (Number(n.value || this.placeholder) || 0) + e * r;
		n.value = String(Math.min(this.max, Math.max(this.min, i))), n.dispatchEvent(new Event("change", { bubbles: !0 }));
	}
	async focusControl() {
		await this.updateComplete, this.input?.focus();
	}
	stepUp(e) {
		this.step(1, e);
	}
	stepDown(e) {
		this.step(-1, e);
	}
	onKeyDown(e) {
		e.key !== "ArrowUp" && e.key !== "ArrowDown" || this.fixed || this.input?.value || !this.placeholder || (e.preventDefault(), this.step(e.key === "ArrowUp" ? 1 : -1, e));
	}
	renderSteppers() {
		return this.disabled || this.fixed ? F : P`
      <span class="steppers">
        <button
          type="button"
          tabindex="-1"
          aria-label=${A.common.increase}
          @click=${this.stepUp}
        >
          ▲
        </button>
        <button
          type="button"
          tabindex="-1"
          aria-label=${A.common.decrease}
          @click=${this.stepDown}
        >
          ▼
        </button>
      </span>
    `;
	}
	onChange(e) {
		let t = Eh(e);
		this.input && (this.input.value = this.shownValue), U(this, "field-change", {
			key: this.fieldKey,
			value: t
		});
	}
	render() {
		return P`
      <label
        class="box ${this.disabled ? "disabled" : ""} ${this.fixed ? "fixed" : ""}"
      >
        <span class="inner-label">${this.label}</span>
        <input
          class="mono"
          data-field=${this.fieldKey}
          aria-label=${this.label}
          type="number"
          placeholder=${this.placeholder}
          .value=${this.shownValue}
          step=${this.decimal ? "any" : 1}
          min=${this.min}
          max=${this.max}
          .disabled=${this.disabled}
          .readOnly=${this.fixed}
          @keydown=${this.onKeyDown}
          @change=${this.onChange}
        />
        ${this.unit ? P`
                <span class="unit">${this.unit}</span>
              ` : F}
        ${this.renderSteppers()}
      </label>
    `;
	}
};
q([R()], hC.prototype, "label", void 0), q([R()], hC.prototype, "fieldKey", void 0), q([R()], hC.prototype, "unit", void 0), q([R()], hC.prototype, "placeholder", void 0), q([R({ attribute: !1 })], hC.prototype, "value", void 0), q([R({ type: Number })], hC.prototype, "min", void 0), q([R({ type: Number })], hC.prototype, "max", void 0), q([R({ type: Boolean })], hC.prototype, "decimal", void 0), q([R({ type: Boolean })], hC.prototype, "disabled", void 0), q([R({ type: Boolean })], hC.prototype, "fixed", void 0), q([B("input")], hC.prototype, "input", void 0), hC = q([L("ods-property-field")], hC);
//#endregion
//#region src/ods-anchor-picker.ts
var gC = [
	"lt",
	"mt",
	"rt",
	"lm",
	"mm",
	"rm",
	"lb",
	"mb",
	"rb"
], _C = (e) => gC.some((t) => t === e), vC = class extends I {
	constructor(...e) {
		super(...e), this.value = "", this.disabled = !1;
	}
	static {
		this.styles = [W, N`
      :host {
        display: inline-block;
      }
      .grid {
        display: inline-grid;
        grid-template-columns: repeat(3, 24px);
        gap: 1px;
        padding: 1px;
        overflow: hidden;
        border-radius: 5px;
        background: var(--studio-border);
      }
      button {
        display: grid;
        place-items: center;
        width: 24px;
        height: 24px;
        padding: 0;
        border: 0;
        background: var(--studio-surface);
      }
      button:hover {
        background: var(--studio-accent-soft);
      }
      button:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: -2px;
      }
      .dot {
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: var(--studio-muted);
      }
      button[aria-pressed="true"] .dot {
        width: 8px;
        height: 8px;
        background: var(--primary-color);
      }
    `];
	}
	choose(e) {
		U(this, "anchor-change", { anchor: e });
	}
	renderPosition(e) {
		let t = A.anchors[e];
		return P`
      <button
        type="button"
        data-anchor=${e}
        title=${t}
        aria-label=${t}
        aria-pressed=${this.value === e ? "true" : "false"}
        .disabled=${this.disabled}
        @click=${() => this.choose(e)}
      >
        <span class="dot"></span>
      </button>
    `;
	}
	render() {
		return P`
      <div class="grid" role="group" aria-label=${A.fields.anchor}>
        ${gC.map((e) => this.renderPosition(e))}
      </div>
    `;
	}
};
q([R()], vC.prototype, "value", void 0), q([R({ type: Boolean })], vC.prototype, "disabled", void 0), vC = q([L("ods-anchor-picker")], vC);
//#endregion
//#region src/ods-color-picker.ts
var yC = class extends I {
	constructor(...e) {
		super(...e), this.palette = "bw", this.value = "", this.nullable = !1;
	}
	static {
		this.styles = [W, N`
      :host {
        display: block;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
        max-height: 260px;
        overflow: auto;
      }
      button {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
        height: 30px;
        padding: 0 8px;
        border: 1px solid var(--studio-border);
        border-radius: 7px;
        background: var(--studio-surface);
        font-size: 11px;
        text-align: start;
      }
      button:hover {
        border-color: var(--primary-color);
      }
      button[aria-pressed="true"] {
        border-color: var(--primary-color);
        box-shadow: inset 0 0 0 1px var(--primary-color);
      }
      .swatch {
        flex: none;
        width: 16px;
        height: 16px;
        border: 1px solid var(--studio-border);
        border-radius: 4px;
      }
      .swatch.none {
        background: repeating-conic-gradient(#bbb 0 25%, #fff 0 50%) 0 0 / 8px
          8px;
      }
      .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `];
	}
	choose(e) {
		U(this, "color-change", { color: e });
	}
	renderChoice(e, t, n) {
		let r = (e ?? "") === this.value;
		return P`
      <button
        type="button"
        data-color=${e ?? "none"}
        aria-pressed=${r ? "true" : "false"}
        @click=${() => this.choose(e)}
      >
        ${n}
        <span class="name">${t}</span>
      </button>
    `;
	}
	renderNone() {
		return this.nullable ? this.renderChoice(null, A.colors.none, P`
        <span class="swatch none"></span>
      `) : F;
	}
	render() {
		return P`
      <div class="grid">
        ${this.renderNone()}
        ${vo[this.palette].map((e) => this.renderChoice(e.value, Co(e.id), P`
              <span class="swatch" style=${`background:${e.hex}`}></span>
            `))}
      </div>
    `;
	}
};
q([R()], yC.prototype, "palette", void 0), q([R()], yC.prototype, "value", void 0), q([R({ type: Boolean })], yC.prototype, "nullable", void 0), yC = q([L("ods-color-picker")], yC);
//#endregion
//#region src/font-faces.ts
var bC = "/api/opendisplay_studio/fonts", xC = "/api/opendisplay_studio/icon-font", SC = "ods-mdi", CC = /* @__PURE__ */ new Map(), wC = (e) => `ods-font-${e.name.replace(/[^A-Za-z0-9_-]/g, "_")}-${e.version}`, TC = (e) => `${bC}/${encodeURIComponent(e.name)}?v=${e.version}`, EC = async (e, t, n) => {
	if (e.fetchWithAuth) try {
		let r = await e.fetchWithAuth(n);
		if (!r.ok) return;
		let i = new FontFace(t, await r.arrayBuffer());
		return await i.load(), document.fonts.add(i), t;
	} catch {
		return;
	}
}, DC = (e, t, n) => {
	let r = CC.get(t);
	return r || (r = EC(e, t, n), CC.set(t, r)), r;
}, OC = (e, t) => DC(e, wC(t), TC(t)), kC = (e) => DC(e, SC, xC), AC = "mdi:", jC = 36, MC = 288, NC = 6, PC = (e) => e.startsWith(AC) ? e.slice(4) : e, FC = (e, t) => {
	let n = t.trim().toLowerCase().split(/\s+/).filter(Boolean);
	if (n.length === 0) return e;
	let r = e.filter((e) => n.every((t) => e.includes(t))), i = n[0], a = r.filter((e) => e.startsWith(i)), o = r.filter((e) => !e.startsWith(i));
	return [...a, ...o];
}, IC = (e, t) => ({
	first: Math.max(0, Math.floor(e / jC) - NC),
	last: Math.min(t, Math.ceil((e + MC) / jC) + NC)
}), LC = class extends I {
	constructor(...e) {
		super(...e), this.icons = [], this.glyphs = {}, this.value = "", this.iconFontReady = !1, this.search = "", this.listScroll = 0;
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: block;
      }
      .list {
        position: relative;
        height: ${MC}px;
        margin-top: 8px;
        overflow: auto;
        overscroll-behavior: contain;
      }
      .rows {
        position: absolute;
        inset-inline: 0;
        top: 0;
      }
      .list button {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        height: ${jC}px;
        padding: 0 8px;
        border: 1px solid transparent;
        border-radius: 7px;
        background: transparent;
        color: var(--studio-text);
        font-size: 12px;
        text-align: start;
      }
      .list button span {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .list button:hover {
        background: var(--studio-accent-soft);
      }
      .list button[aria-pressed="true"] {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      ha-icon {
        flex: none;
        --mdc-icon-size: 22px;
        width: 22px;
        height: 22px;
      }
      /* The icon as one character of the font the renderer draws icons with. */
      .glyph {
        flex: none;
        width: 22px;
        font-family: "${Jd(SC)}";
        font-size: 22px;
        line-height: 22px;
        text-align: center;
      }
      .empty {
        padding: 12px 0 4px;
        color: var(--studio-muted);
        font-size: 11px;
      }
    `
		];
	}
	willUpdate(e) {
		e.has("hass") && this.hass && !this.iconFontReady && this.loadGlyphs(this.hass);
	}
	async loadGlyphs(e) {
		this.iconFontReady = await kC(e) !== void 0;
	}
	onSearch(e) {
		e.target instanceof HTMLInputElement && (this.search = e.target.value, this.listScroll = 0, this.list?.scrollTo({ top: 0 }));
	}
	onScroll(e) {
		e.target instanceof HTMLElement && (this.listScroll = e.target.scrollTop);
	}
	choose(e) {
		U(this, "icon-change", { icon: e });
	}
	renderPicture(e) {
		let t = this.glyphs[e];
		return this.iconFontReady && t ? P`
        <span class="glyph" aria-hidden="true">${t}</span>
      ` : P`
      <ha-icon icon=${`${AC}${e}`}></ha-icon>
    `;
	}
	renderIcon(e) {
		return P`
      <button
        type="button"
        title=${e}
        aria-label=${e}
        aria-pressed=${e === PC(this.value) ? "true" : "false"}
        @click=${() => this.choose(e)}
      >
        ${this.renderPicture(e)}
        <span>${e}</span>
      </button>
    `;
	}
	renderResults() {
		let e = FC(this.icons, this.search);
		if (e.length === 0) return P`
        <p class="empty">${A.iconPicker.noMatch}</p>
      `;
		let { first: t, last: n } = IC(this.listScroll, e.length);
		return P`
      <div class="list" @scroll=${this.onScroll}>
        <div style=${V({ height: `${e.length * jC}px` })}>
          <div
            class="rows"
            style=${V({ top: `${t * jC}px` })}
          >
            ${e.slice(t, n).map((e) => this.renderIcon(e))}
          </div>
        </div>
      </div>
    `;
	}
	render() {
		return P`
      <div class="box">
        <input
          type="search"
          aria-label=${A.iconPicker.search}
          placeholder=${A.iconPicker.search}
          .value=${this.search}
          @input=${this.onSearch}
        />
      </div>
      ${this.renderResults()}
    `;
	}
};
q([R({ attribute: !1 })], LC.prototype, "hass", void 0), q([R({ attribute: !1 })], LC.prototype, "icons", void 0), q([R({ attribute: !1 })], LC.prototype, "glyphs", void 0), q([R()], LC.prototype, "value", void 0), q([z()], LC.prototype, "iconFontReady", void 0), q([z()], LC.prototype, "search", void 0), q([z()], LC.prototype, "listScroll", void 0), q([B(".list")], LC.prototype, "list", void 0), LC = q([L("ods-icon-picker")], LC);
//#endregion
//#region src/floating-part.ts
var RC = [], zC = () => {
	let e = Vh();
	return e === void 0 || e === document.body;
}, BC = class {
	constructor(e, t) {
		this.onWindowKeyDown = (e) => {
			e.key === "Escape" && RC.at(-1) === this && (e.stopPropagation(), e.preventDefault(), this.onEscape());
		}, this.onDocumentKeyDown = (e) => {
			e.stopPropagation(), (e.ctrlKey || e.metaKey) && !Dh(e) && Jp(e) && e.preventDefault();
		}, this.onEscape = t, e.addController(this);
	}
	hostConnected() {
		this.giveFocusBack = eb(), RC.push(this), window.addEventListener("keydown", this.onWindowKeyDown, !0), document.addEventListener("keydown", this.onDocumentKeyDown);
	}
	hostDisconnected() {
		window.removeEventListener("keydown", this.onWindowKeyDown, !0), document.removeEventListener("keydown", this.onDocumentKeyDown), RC.splice(RC.indexOf(this), 1), zC() && this.returnFocus();
	}
	returnFocus() {
		this.giveFocusBack?.(), this.keepFocus();
	}
	keepFocus() {
		this.giveFocusBack = void 0;
	}
}, VC = 6, HC = 8, UC = class extends I {
	constructor(...e) {
		super(...e), this.heading = "", this.width = 220, this.floating = new BC(this, () => this.close()), this.resizeObserver = new ResizeObserver(() => this.place()), this.onOutsidePointer = (e) => {
			e.composedPath().includes(this) || (this.floating.keepFocus(), this.close());
		};
	}
	static {
		this.styles = [W, N`
      :host {
        display: contents;
      }
      .popover {
        /* In the top layer, so no ancestor of the panel can offset a fixed position. */
        position: fixed;
        inset: auto;
        margin: 0;
        z-index: 1100;
        max-height: calc(100vh - 16px);
        overflow: auto;
        padding: 10px 12px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 12px;
        background: var(--studio-surface);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.22);
        user-select: none;
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
      }
      h3 {
        margin: 0;
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .close {
        display: grid;
        place-items: center;
        width: 20px;
        height: 20px;
        padding: 0;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--studio-muted);
      }
      .close:hover {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("pointerdown", this.onOutsidePointer, !0);
	}
	disconnectedCallback() {
		window.removeEventListener("pointerdown", this.onOutsidePointer, !0), this.resizeObserver.disconnect(), super.disconnectedCallback();
	}
	updated() {
		let e = this.panel;
		e && !e.matches(":popover-open") && e.showPopover(), e && e !== this.observed && (this.observed = e, this.resizeObserver.observe(e)), this.place();
	}
	close() {
		U(this, "popover-close");
	}
	place() {
		let e = this.panel;
		if (!e || !this.anchor) return;
		let t = e.offsetHeight, n = this.anchor.bottom + VC, r = n + t + HC <= window.innerHeight ? n : this.anchor.top - VC - t, i = Math.min(this.width, window.innerWidth - 16), a = Math.min(Math.max(HC, this.anchor.left), window.innerWidth - i - HC);
		e.style.top = `${Math.max(HC, r)}px`, e.style.left = `${a}px`, e.style.width = `${i}px`;
	}
	render() {
		return this.anchor ? P`
      <div
        class="popover"
        popover="manual"
        role="dialog"
        aria-label=${this.heading}
      >
        <header>
          <h3>${this.heading}</h3>
          <button
            type="button"
            class="close"
            aria-label=${A.common.close}
            @click=${this.close}
          >
            <ha-icon icon="mdi:close"></ha-icon>
          </button>
        </header>
        <slot></slot>
      </div>
    ` : F;
	}
};
q([R()], UC.prototype, "heading", void 0), q([R({ attribute: !1 })], UC.prototype, "anchor", void 0), q([R({ type: Number })], UC.prototype, "width", void 0), q([B(".popover")], UC.prototype, "panel", void 0), UC = q([L("ods-popover")], UC);
//#endregion
//#region src/ods-icon-field.ts
var WC = "mdi:", GC = -1, KC = class extends I {
	constructor(...e) {
		super(...e), this.disabled = !1, this.names = [], this.glyphs = {}, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: block;
        min-width: 0;
      }
      .trigger {
        width: 100%;
        height: 30px;
        cursor: pointer;
        text-align: start;
      }
      .trigger .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-family: var(--code-font-family, monospace);
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .trigger ha-icon,
      .chip ha-icon {
        --mdi-icon-size: 18px;
        width: 18px;
        height: 18px;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        height: 30px;
        padding: 0 2px 0 4px;
        border: 1px solid var(--studio-border);
        border-radius: 7px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .chip button,
      .add {
        display: grid;
        place-items: center;
        min-width: 18px;
        height: 22px;
        padding: 0 2px;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--studio-muted);
        font-size: 11px;
      }
      .chip button:hover,
      .add:hover {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      .chip .icon {
        color: var(--studio-text);
      }
      .add {
        height: 30px;
        min-width: 30px;
        border: 1px dashed var(--studio-border);
        border-radius: 7px;
      }
      .chip button.edge {
        font-size: 9px;
      }
    `
		];
	}
	get isList() {
		return this.field.shape === "icons";
	}
	get icons() {
		return Array.isArray(this.value) ? this.value.map(String) : [];
	}
	change(e) {
		U(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	async loadNames() {
		if (!(this.names.length > 0 || !this.hass)) try {
			let e = await f_(this.hass);
			this.names = e.names, this.glyphs = e.glyphs;
		} catch {
			this.names = [];
		}
	}
	openAt(e, t) {
		if (this.disabled || Date.now() - this.closedAt < 250) return;
		let n = t.currentTarget;
		n instanceof HTMLElement && (this.open = {
			index: e,
			anchor: n.getBoundingClientRect()
		}, this.loadNames());
	}
	openSingle(e) {
		this.openAt(0, e);
	}
	openNew(e) {
		this.openAt(GC, e);
	}
	close() {
		this.closedAt = Date.now(), this.open = void 0;
	}
	onIconChange(e) {
		let t = PC(e.detail.icon), n = this.open?.index ?? 0;
		this.isList ? n === GC ? this.change([...this.icons, t]) : this.change(this.icons.map((e, r) => r === n ? t : e)) : this.change(t), this.close();
	}
	removeAt(e) {
		let t = this.icons.filter((t, n) => n !== e);
		t.length > 0 && this.change(t);
	}
	move(e, t) {
		let n = [...this.icons], r = e + t;
		r < 0 || r >= n.length || ([n[e], n[r]] = [n[r], n[e]], this.change(n));
	}
	renderChip(e, t) {
		return P`
      <span class="chip" data-icon=${e}>
        <button
          type="button"
          class="edge"
          aria-label=${A.iconPicker.left}
          .disabled=${this.disabled || t === 0}
          @click=${() => this.move(t, -1)}
        >
          ‹
        </button>
        <button
          type="button"
          class="icon"
          title=${e}
          aria-label=${e}
          .disabled=${this.disabled}
          @click=${(e) => this.openAt(t, e)}
        >
          <ha-icon icon=${`${WC}${PC(e)}`}></ha-icon>
        </button>
        <button
          type="button"
          class="edge"
          aria-label=${A.iconPicker.right}
          .disabled=${this.disabled || t === this.icons.length - 1}
          @click=${() => this.move(t, 1)}
        >
          ›
        </button>
        <button
          type="button"
          aria-label=${`${A.iconPicker.remove}: ${e}`}
          .disabled=${this.disabled || this.icons.length === 1}
          @click=${() => this.removeAt(t)}
        >
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </span>
    `;
	}
	renderList() {
		return P`
      <div class="chips" role="group" aria-label=${this.field.label}>
        ${this.icons.map((e, t) => this.renderChip(e, t))}
        <button
          type="button"
          class="add"
          title=${A.iconPicker.add}
          aria-label=${A.iconPicker.add}
          .disabled=${this.disabled}
          @click=${this.openNew}
        >
          <ha-icon icon="mdi:plus"></ha-icon>
        </button>
      </div>
    `;
	}
	renderSingle() {
		let e = PC(String(this.value ?? ""));
		return P`
      <button
        type="button"
        class="box trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        @click=${this.openSingle}
      >
        ${e ? P`
                <ha-icon icon=${`${WC}${e}`}></ha-icon>
              ` : F}
        <span class="name">${e || A.iconPicker.empty}</span>
      </button>
    `;
	}
	renderPicker() {
		if (!this.open) return F;
		let e = this.isList ? this.icons[this.open.index] ?? "" : String(this.value ?? "");
		return P`
      <ods-popover
        .heading=${this.field.label}
        .anchor=${this.open.anchor}
        .width=${268}
        @popover-close=${this.close}
      >
        <ods-icon-picker
          .hass=${this.hass}
          .icons=${this.names}
          .glyphs=${this.glyphs}
          .value=${e}
          @icon-change=${this.onIconChange}
        ></ods-icon-picker>
      </ods-popover>
    `;
	}
	render() {
		return P`
      <span class="field-label">${this.field.label}</span>
      ${this.isList ? this.renderList() : this.renderSingle()}
      ${this.renderPicker()}
    `;
	}
};
q([R({ attribute: !1 })], KC.prototype, "hass", void 0), q([R({ attribute: !1 })], KC.prototype, "field", void 0), q([R({ attribute: !1 })], KC.prototype, "value", void 0), q([R({ type: Boolean })], KC.prototype, "disabled", void 0), q([z()], KC.prototype, "open", void 0), q([z()], KC.prototype, "names", void 0), q([z()], KC.prototype, "glyphs", void 0), KC = q([L("ods-icon-field")], KC);
//#endregion
//#region src/ods-points-field.ts
var qC = class extends I {
	constructor(...e) {
		super(...e), this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: block;
        min-width: 0;
      }
      .rows {
        display: grid;
        gap: 4px;
      }
      .row {
        display: grid;
        grid-template-columns: 18px 1fr 1fr 24px;
        align-items: center;
        gap: 4px;
      }
      .row .index {
        color: var(--studio-muted);
        font-size: 10px;
        text-align: center;
      }
      .row button,
      .add {
        display: grid;
        place-items: center;
        height: 24px;
        padding: 0;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--studio-muted);
      }
      .row button:hover:not(:disabled),
      .add:hover:not(:disabled) {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      .add {
        grid-auto-flow: column;
        gap: 4px;
        width: 100%;
        margin-top: 4px;
        border: 1px dashed var(--studio-border);
        font-size: 11px;
      }
      button:disabled {
        opacity: 0.4;
      }
    `
		];
	}
	get points() {
		return Ml(this.value);
	}
	change(e) {
		U(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	onCoordinateChange(e, t, n) {
		if (!(n.target instanceof HTMLInputElement)) return;
		let r = Number.parseInt(n.target.value, 10);
		if (Number.isNaN(r)) {
			n.target.value = String(this.points[e][t]);
			return;
		}
		this.change(Ll(this.points, e, t, r));
	}
	onXChange(e, t) {
		this.onCoordinateChange(e, 0, t);
	}
	onYChange(e, t) {
		this.onCoordinateChange(e, 1, t);
	}
	removeAt(e) {
		this.change(Il(this.points, e));
	}
	add() {
		this.change(Fl(this.points));
	}
	renderCoordinate(e, t, n) {
		return P`
      <label class="box ${this.disabled ? "disabled" : ""}">
        <span class="inner-label">${e}</span>
        <input
          type="number"
          step="1"
          .value=${String(t)}
          .disabled=${this.disabled}
          @change=${n}
        />
      </label>
    `;
	}
	renderRow(e, t) {
		let n = A.pointsField.remove(t + 1);
		return P`
      <div class="row" data-point=${t}>
        <span class="index">${t + 1}</span>
        ${this.renderCoordinate(A.pointsField.x, e[0], (e) => this.onXChange(t, e))}
        ${this.renderCoordinate(A.pointsField.y, e[1], (e) => this.onYChange(t, e))}
        <button
          type="button"
          title=${n}
          aria-label=${n}
          .disabled=${this.disabled || !Pl(this.points)}
          @click=${() => this.removeAt(t)}
        >
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </div>
    `;
	}
	render() {
		let e = this.points;
		return P`
      <div class="rows" role="group" aria-label=${this.field.label}>
        ${e.map((e, t) => this.renderRow(e, t))}
      </div>
      <button
        type="button"
        class="add"
        .disabled=${this.disabled || !Nl(e)}
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${A.pointsField.add}
      </button>
    `;
	}
};
q([R({ attribute: !1 })], qC.prototype, "field", void 0), q([R({ attribute: !1 })], qC.prototype, "value", void 0), q([R({ type: Boolean })], qC.prototype, "disabled", void 0), qC = q([L("ods-points-field")], qC);
//#endregion
//#region src/ods-series-field.ts
var JC = class extends I {
	constructor(...e) {
		super(...e), this.palette = "bwr", this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: block;
        min-width: 0;
      }
      .series {
        display: grid;
        gap: 6px;
        margin-bottom: 8px;
        padding: 8px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .series-header {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 28px;
        align-items: center;
        gap: 6px;
      }
      .series-header ha-entity-picker {
        min-width: 0;
      }
      .series button,
      .add {
        display: grid;
        place-items: center;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
      }
      .series button:hover:not(:disabled),
      .add:hover:not(:disabled) {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      button:disabled {
        opacity: 0.4;
      }
      .series details > summary {
        cursor: pointer;
        color: var(--studio-muted);
        font-size: 11px;
      }
      .add {
        grid-auto-flow: column;
        gap: 4px;
        width: 100%;
        border: 1px dashed var(--studio-border);
        font-size: 11px;
      }
    `
		];
	}
	get list() {
		return lC(this.value);
	}
	change(e) {
		U(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	onEntityChange(e, t) {
		t.stopPropagation(), this.change(pC(this.list, e, { [oC]: t.detail.value }));
	}
	onSettingsChange(e, t) {
		this.change(pC(this.list, e, t.detail.value));
	}
	removeAt(e) {
		this.change(mC(this.list, e));
	}
	add() {
		this.change([...this.list, uC(this.field)]);
	}
	get settingsSchema() {
		return (this.field.nested ?? []).filter((e) => e.key !== oC).map((e) => Qo(e, this.palette));
	}
	get entityDomains() {
		return this.field.nested?.find(({ key: e }) => e === oC)?.domains;
	}
	renderSeries(e, t) {
		let n = A.seriesField.remove(t + 1);
		return P`
      <div class="series" data-series=${t}>
        <div class="series-header">
          <ha-entity-picker
            .hass=${this.hass}
            .value=${String(e.entity ?? "")}
            .label=${A.seriesField.entity}
            .includeDomains=${this.entityDomains}
            .disabled=${this.disabled}
            @value-changed=${(e) => this.onEntityChange(t, e)}
          ></ha-entity-picker>
          <button
            type="button"
            title=${n}
            aria-label=${n}
            .disabled=${this.disabled || !fC(this.field, this.list)}
            @click=${() => this.removeAt(t)}
          >
            <ha-icon icon="mdi:close"></ha-icon>
          </button>
        </div>
        <details>
          <summary>${A.seriesField.settings}</summary>
          <ha-form
            .hass=${this.hass}
            .data=${e}
            .schema=${this.settingsSchema}
            .computeLabel=${(e) => e.label}
            @value-changed=${(e) => this.onSettingsChange(t, e)}
          ></ha-form>
        </details>
      </div>
    `;
	}
	render() {
		let e = this.list;
		return P`
      ${e.map((e, t) => this.renderSeries(e, t))}
      <button
        type="button"
        class="add"
        .disabled=${this.disabled || !dC(this.field, e)}
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${A.seriesField.add}
      </button>
    `;
	}
};
q([R({ attribute: !1 })], JC.prototype, "hass", void 0), q([R({ attribute: !1 })], JC.prototype, "field", void 0), q([R({ attribute: !1 })], JC.prototype, "value", void 0), q([R({ attribute: !1 })], JC.prototype, "palette", void 0), q([R({ type: Boolean })], JC.prototype, "disabled", void 0), JC = q([L("ods-series-field")], JC);
//#endregion
//#region src/ods-font-sample.ts
var YC = class extends I {
	constructor(...e) {
		super(...e), this.failed = !1;
	}
	static {
		this.styles = N`
    :host {
      display: block;
      min-width: 0;
      color: var(--primary-text-color);
    }
    .sample {
      overflow: hidden;
      font-size: var(--ods-sample-size, 20px);
      line-height: 1.3;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sample.loading {
      visibility: hidden;
    }
    .none {
      color: var(--studio-muted);
      font-size: 11px;
    }
  `;
	}
	willUpdate(e) {
		(e.has("font") || e.has("hass")) && this.load();
	}
	async load() {
		let { hass: e, font: t } = this;
		if (!e || !t) return;
		let n = await OC(e, t);
		t === this.font && (this.family = n, this.failed = n === void 0);
	}
	render() {
		return this.font ? this.failed ? P`
        <span class="none">${A.settings.fonts.noPreview}</span>
      ` : P`
      <div
        class="sample ${this.family ? "" : "loading"}"
        style=${`font-family: "${this.family ?? "inherit"}"`}
      >
        ${A.settings.fonts.sample}
      </div>
    ` : F;
	}
};
q([R({ attribute: !1 })], YC.prototype, "hass", void 0), q([R({ attribute: !1 })], YC.prototype, "font", void 0), q([z()], YC.prototype, "family", void 0), q([z()], YC.prototype, "failed", void 0), YC = q([L("ods-font-sample")], YC);
//#endregion
//#region src/ods-font-field.ts
var XC = 400, ZC = class extends I {
	constructor(...e) {
		super(...e), this.disabled = !1, this.fonts = [], this.loaded = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: block;
        min-width: 0;
      }
      .trigger {
        width: 100%;
        height: 30px;
        cursor: pointer;
        text-align: start;
      }
      .option ods-font-sample {
        --ods-sample-size: 18px;
      }
      .trigger .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .trigger .name.missing {
        color: var(--error-color, #db4437);
      }
      .list {
        display: grid;
        max-height: 320px;
        margin: 0;
        padding: 0;
        overflow: auto;
        list-style: none;
      }
      .option {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 40px;
        padding: 3px 8px;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--studio-text);
        text-align: start;
      }
      .option:hover,
      .option:focus-visible {
        background: var(--studio-accent-soft);
        outline: 0;
      }
      .option[aria-selected="true"] {
        background: var(--studio-accent-soft);
        box-shadow: inset 3px 0 0 var(--studio-accent);
      }
      .option .family {
        display: block;
        overflow: hidden;
        font-size: 12px;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .option .style {
        display: block;
        color: var(--studio-muted);
        font-size: 10px;
      }
      .message {
        padding: 10px;
        color: var(--studio-muted);
        font-size: 12px;
      }
    `
		];
	}
	connectedCallback() {
		super.connectedCallback(), this.loadList();
	}
	willUpdate(e) {
		e.has("hass") && !this.loaded && this.loadList();
	}
	get chosen() {
		return String(this.value ?? "");
	}
	async loadList() {
		if (this.hass) {
			try {
				this.fonts = await __(this.hass);
			} catch {
				this.fonts = [];
			}
			this.loaded = !0;
		}
	}
	open(e) {
		if (this.disabled || Date.now() - this.closedAt < 250) return;
		let t = e.currentTarget;
		t instanceof HTMLElement && (this.anchor = t.getBoundingClientRect(), this.loadList());
	}
	close() {
		this.closedAt = Date.now(), this.anchor = void 0;
	}
	choose(e) {
		U(this, "primitive-field-change", {
			key: this.field.key,
			value: e.name
		}), this.close();
	}
	renderCurrent() {
		let e = b_(this.fonts, this.chosen);
		if (e) return P`
        <span class="name">${y_(e)}</span>
      `;
		let t = this.loaded && this.chosen !== "", n = t ? A.fontField.missing(this.chosen) : this.chosen || A.fontField.choose;
		return P`
      <span class="name ${t ? "missing" : ""}">${n}</span>
    `;
	}
	renderOption(e) {
		let t = e.name === this.chosen;
		return P`
      <li>
        <button
          type="button"
          role="option"
          class="option"
          data-font=${e.name}
          aria-selected=${t ? "true" : "false"}
          @click=${() => this.choose(e)}
        >
          <span>
            <span class="family">${e.family}</span>
            <span class="style">${e.style}</span>
          </span>
          <ods-font-sample .hass=${this.hass} .font=${e}></ods-font-sample>
        </button>
      </li>
    `;
	}
	renderList() {
		return this.loaded ? P`
      <ul class="list" role="listbox" aria-label=${this.field.label}>
        ${this.fonts.map((e) => this.renderOption(e))}
      </ul>
    ` : P`
        <p class="message">${A.fontField.loading}</p>
      `;
	}
	renderPopover() {
		return this.anchor ? P`
      <ods-popover
        .heading=${this.field.label}
        .anchor=${this.anchor}
        .width=${XC}
        @popover-close=${this.close}
      >
        ${this.renderList()}
      </ods-popover>
    ` : F;
	}
	render() {
		return P`
      <span class="field-label">${this.field.label}</span>
      <button
        type="button"
        class="box trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="listbox"
        .disabled=${this.disabled}
        @click=${this.open}
      >
        ${this.renderCurrent()}
        <ha-icon icon="mdi:chevron-down"></ha-icon>
      </button>
      ${this.renderPopover()}
    `;
	}
};
q([R({ attribute: !1 })], ZC.prototype, "hass", void 0), q([R({ attribute: !1 })], ZC.prototype, "field", void 0), q([R({ attribute: !1 })], ZC.prototype, "value", void 0), q([R({ type: Boolean })], ZC.prototype, "disabled", void 0), q([z()], ZC.prototype, "fonts", void 0), q([z()], ZC.prototype, "loaded", void 0), q([z()], ZC.prototype, "anchor", void 0), ZC = q([L("ods-font-field")], ZC);
//#endregion
//#region src/ranges.ts
var QC = 12, $C = [
	"green",
	"yellow",
	"orange",
	"red",
	"blue",
	"black"
], ew = (e) => typeof e == "object" && !!e && !Array.isArray(e), tw = (e) => Array.isArray(e) ? e.filter(ew).map((e) => ({
	from: typeof e.from == "number" ? e.from : null,
	color: typeof e.color == "string" ? e.color : "black"
})) : [], nw = (e, t) => {
	let n = _o[e], r = new Set(t.map((e) => e.color));
	return $C.find((e) => n.includes(e) && !r.has(e)) || (n.find((e) => !r.has(e)) ?? n[0] ?? "black");
}, rw = (e, t) => ({
	from: null,
	color: nw(e, t)
}), iw = (e, t) => t.length < (typeof e.max == "number" ? e.max : QC), aw = (e, t, n) => e.map((e, r) => r === t ? {
	...e,
	...n
} : e), ow = (e, t) => e.filter((e, n) => n !== t), sw = (e, t) => e[t].from === null && e.findIndex((e) => e.from === null) !== t, cw = () => ({
	key: "from",
	label: A.rangesField.from,
	shape: "number",
	section: "appearance",
	decimal: !0,
	optional: !0
}), lw = () => ({
	key: "color",
	label: A.rangesField.color,
	shape: "color",
	section: "appearance"
}), uw = class extends I {
	constructor(...e) {
		super(...e), this.palette = "bwr", this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: block;
        min-width: 0;
      }
      .range {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 28px;
        align-items: center;
        gap: 6px;
        margin-bottom: 6px;
      }
      .range.idle {
        opacity: 0.55;
      }
      .range button,
      .add {
        display: grid;
        place-items: center;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
      }
      .range button:hover:not(:disabled),
      .add:hover:not(:disabled) {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      button:disabled {
        opacity: 0.4;
      }
      .add {
        grid-auto-flow: column;
        gap: 4px;
        width: 100%;
        border: 1px dashed var(--studio-border);
        font-size: 11px;
      }
      .hint {
        margin: 0 0 6px;
        color: var(--studio-muted);
        font-size: 11px;
      }
    `
		];
	}
	get list() {
		return tw(this.value);
	}
	change(e) {
		U(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	onRangeChange(e, t) {
		t.stopPropagation();
		let { key: n, value: r } = t.detail;
		this.change(aw(this.list, e, { [n]: r }));
	}
	removeAt(e) {
		this.change(ow(this.list, e));
	}
	add() {
		this.change([...this.list, rw(this.palette, this.list)]);
	}
	renderRange(e, t) {
		let n = A.rangesField.remove(t + 1);
		return P`
      <div
        class=${sw(this.list, t) ? "range idle" : "range"}
        data-range=${t}
      >
        <ods-value-field
          .field=${cw()}
          .value=${e.from}
          .palette=${this.palette}
          .disabled=${this.disabled}
          @primitive-field-change=${(e) => this.onRangeChange(t, e)}
        ></ods-value-field>
        <ods-value-field
          .field=${lw()}
          compact
          .value=${e.color}
          .palette=${this.palette}
          .disabled=${this.disabled}
          @primitive-field-change=${(e) => this.onRangeChange(t, e)}
        ></ods-value-field>
        <button
          type="button"
          title=${n}
          aria-label=${n}
          .disabled=${this.disabled}
          @click=${() => this.removeAt(t)}
        >
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </div>
    `;
	}
	render() {
		let e = this.list;
		return P`
      <p class="hint">${A.rangesField.hint}</p>
      ${e.map((e, t) => this.renderRange(e, t))}
      <button
        type="button"
        class="add"
        .disabled=${this.disabled || !iw(this.field, e)}
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${A.rangesField.add}
      </button>
    `;
	}
};
q([R({ attribute: !1 })], uw.prototype, "hass", void 0), q([R({ attribute: !1 })], uw.prototype, "field", void 0), q([R({ attribute: !1 })], uw.prototype, "value", void 0), q([R({ attribute: !1 })], uw.prototype, "palette", void 0), q([R({ type: Boolean })], uw.prototype, "disabled", void 0), uw = q([L("ods-ranges-field")], uw);
//#endregion
//#region src/image-source.ts
var dw = /^(camera|image)\.[a-z0-9_]+$/, fw = /^media-source:\/\/media_source\/([^/]+)\/(.+)$/, pw = "media-source://", mw = (e) => dw.test(e) ? "entity" : /^https?:\/\//.test(e) || e.startsWith("data:") ? "web" : e.startsWith("/local/") || e.startsWith("/media/") || e.startsWith(pw) ? "file" : "other", hw = (e) => {
	let t = fw.exec(e);
	return t ? `/media/${t[1]}/${decodeURIComponent(t[2])}` : e.startsWith(pw) ? e : void 0;
}, gw = class extends I {
	constructor(...e) {
		super(...e), this.value = "";
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: grid;
        gap: 10px;
      }
      .hint {
        margin: 0;
        color: var(--studio-muted);
        font-size: 10px;
        line-height: 1.4;
      }
    `
		];
	}
	choose(e) {
		U(this, "image-change", { image: e });
	}
	onAddress(e) {
		e.target instanceof HTMLInputElement && this.choose(e.target.value.trim());
	}
	onMedia(e) {
		e.stopPropagation();
		let t = e.detail.value.media, n = hw(typeof t == "object" && t && "media_content_id" in t ? String(t.media_content_id) : String(t ?? ""));
		n && this.choose(n);
	}
	onEntity(e) {
		e.stopPropagation();
		let t = e.detail.value.entity;
		typeof t == "string" && t !== "" && this.choose(t);
	}
	renderForm(e, t, n, r) {
		return P`
      <ha-form
        .hass=${this.hass}
        .data=${{ [e]: "" }}
        .schema=${[{
			name: e,
			label: t,
			selector: n
		}]}
        .computeLabel=${(e) => e.label}
        @value-changed=${r}
      ></ha-form>
    `;
	}
	render() {
		let e = mw(this.value);
		return P`
      <label>
        <span class="field-label">${A.imagePicker.address}</span>
        <span class="box">
          <input
            class="mono"
            type="text"
            aria-label=${A.imagePicker.address}
            .value=${this.value}
            @change=${this.onAddress}
          />
        </span>
      </label>
      ${this.renderForm("media", A.imagePicker.media, { media: { accept: ["image/*"] } }, this.onMedia)}
      ${this.renderForm("entity", A.imagePicker.entity, { entity: { domain: ["camera", "image"] } }, this.onEntity)}
      <p class="hint">
        ${e === "other" && this.value ? A.imagePicker.unsupported : A.imagePicker.hint}
      </p>
    `;
	}
};
q([R({ attribute: !1 })], gw.prototype, "hass", void 0), q([R()], gw.prototype, "value", void 0), gw = q([L("ods-image-picker")], gw);
//#endregion
//#region src/ods-image-field.ts
var _w = {
	entity: "mdi:cctv",
	web: "mdi:web",
	file: "mdi:file-image-outline",
	other: "mdi:image-off-outline"
}, vw = class extends I {
	constructor(...e) {
		super(...e), this.value = "", this.disabled = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: block;
        min-width: 0;
      }
      .trigger {
        width: 100%;
        height: 30px;
        cursor: pointer;
        text-align: start;
      }
      .trigger .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-family: var(--code-font-family, monospace);
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .trigger ha-icon {
        --mdi-icon-size: 18px;
        width: 18px;
        height: 18px;
        color: var(--studio-muted);
      }
    `
		];
	}
	openPicker(e) {
		if (this.disabled || Date.now() - this.closedAt < 250) return;
		let t = e.currentTarget;
		t instanceof HTMLElement && (this.anchor = t.getBoundingClientRect());
	}
	close() {
		this.closedAt = Date.now(), this.anchor = void 0;
	}
	onImageChange(e) {
		U(this, "primitive-field-change", {
			key: this.field.key,
			value: e.detail.image
		}), this.close();
	}
	renderPicker() {
		return this.anchor ? P`
      <ods-popover
        .heading=${this.field.label}
        .anchor=${this.anchor}
        .width=${288}
        @popover-close=${this.close}
      >
        <ods-image-picker
          .hass=${this.hass}
          .value=${this.value}
          @image-change=${this.onImageChange}
        ></ods-image-picker>
      </ods-popover>
    ` : F;
	}
	render() {
		let e = mw(this.value);
		return P`
      <span class="field-label">${this.field.label}</span>
      <button
        type="button"
        class="box trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        title=${this.value}
        @click=${this.openPicker}
      >
        <ha-icon icon=${_w[e]}></ha-icon>
        <span class="name">${this.value || A.imagePicker.empty}</span>
      </button>
      ${this.renderPicker()}
    `;
	}
};
q([R({ attribute: !1 })], vw.prototype, "hass", void 0), q([R({ attribute: !1 })], vw.prototype, "field", void 0), q([R()], vw.prototype, "value", void 0), q([R({ type: Boolean })], vw.prototype, "disabled", void 0), q([z()], vw.prototype, "anchor", void 0), vw = q([L("ods-image-field")], vw);
//#endregion
//#region src/ods-value-field.ts
var yw = 4, bw = "lt", xw = class extends I {
	constructor(...e) {
		super(...e), this.palette = "bw", this.display = {
			width: 800,
			height: 480
		}, this.disabled = !1, this.compact = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: block;
        min-width: 0;
      }
      .picker-trigger {
        width: 100%;
        cursor: pointer;
        text-align: start;
      }
      .picker-trigger.color {
        height: 30px;
      }
      /* Beside a 28 px number box, as in a row of ranges, the color is as tall. */
      :host([compact]) .picker-trigger.color {
        height: 28px;
      }
      .picker-trigger .value {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-family: var(--code-font-family, monospace);
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .swatch {
        flex: none;
        width: 18px;
        height: 18px;
        border: 1px solid var(--studio-border);
        border-radius: 5px;
      }
      .swatch.none {
        background: repeating-conic-gradient(#bbb 0 25%, #fff 0 50%) 0 0 / 8px
          8px;
      }
      .clear {
        display: grid;
        flex: none;
        place-items: center;
        width: 14px;
        height: 14px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--studio-muted);
      }
      .clear:hover {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      .anchor-mark {
        display: inline-grid;
        grid-template-columns: repeat(3, 4px);
        gap: 2px;
      }
      .anchor-mark i {
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: var(--studio-border);
      }
      .anchor-mark i.on {
        background: var(--primary-color);
      }
      .switch-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 28px;
        font-size: 11px;
        font-weight: 500;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .chips button {
        height: 24px;
        padding: 0 8px;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        background: transparent;
        font-size: 11px;
      }
      .chips button[aria-pressed="true"] {
        border-color: var(--primary-color);
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
    `
		];
	}
	async focusControl() {
		await this.updateComplete;
		let e = this.renderRoot.querySelector("ods-property-field");
		if (e) return e.focusControl();
		(this.renderRoot.querySelector("[aria-pressed='true']") ?? this.renderRoot.querySelector("select, input, button"))?.focus();
	}
	change(e) {
		U(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	openPicker(e, t) {
		if (this.disabled || Date.now() - this.closedAt < 250) return;
		let n = t.currentTarget;
		n instanceof HTMLElement && (this.picker = {
			kind: e,
			anchor: n.getBoundingClientRect()
		});
	}
	closePicker() {
		this.closedAt = Date.now(), this.picker = void 0;
	}
	onAnchorChange(e) {
		this.change(e.detail.anchor), this.closePicker();
	}
	onColorChange(e) {
		this.change(e.detail.color), this.closePicker();
	}
	openColorPicker(e) {
		this.openPicker("color", e);
	}
	openAnchorPicker(e) {
		this.openPicker("anchor", e);
	}
	clearColor(e) {
		e.stopPropagation(), this.change(null);
	}
	onNumberChange(e) {
		e.stopPropagation();
		let t = e.detail.value.trim();
		if (t === "") {
			this.change(this.field.optional ? null : this.field.default);
			return;
		}
		let n = Xt(this.field.min, this.display, -Infinity), r = Xt(this.field.max, this.display, Infinity), i = Number(t), a = this.field.decimal ? i : Math.round(i);
		this.change(Math.min(r, Math.max(n, a)));
	}
	onTextChange(e) {
		let t = e.target;
		(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) && this.change(t.value);
	}
	onSelectChange(e) {
		this.onTextChange(e), this.requestUpdate();
	}
	onSwitchChange(e) {
		e.target instanceof HTMLInputElement && this.change(e.target.checked);
	}
	toggleFlag(e) {
		let t = new Set(String(this.value ?? "").split(",").filter((e) => e !== ""));
		t.has(e) ? t.delete(e) : t.add(e);
		let n = (this.field.options ?? []).filter((e) => t.has(e));
		this.change(n.length > 0 ? n.join(",") : null);
	}
	onFormChange(e) {
		e.stopPropagation();
		let t = Fo(this.field, e.detail.value[this.field.key]);
		t !== Oo && this.change(t);
	}
	renderNumber() {
		let { label: e, unit: t, key: n } = this.field, r = this.value === null || this.value === void 0;
		return P`
      <ods-property-field
        .label=${e}
        .fieldKey=${`value-${n}`}
        .unit=${t ?? ""}
        .placeholder=${this.field.placeholder ?? ""}
        .value=${r ? null : Number(this.value)}
        .min=${Xt(this.field.min, this.display, -Infinity)}
        .max=${Xt(this.field.max, this.display, Infinity)}
        .decimal=${!!this.field.decimal}
        .disabled=${this.disabled}
        @field-change=${this.onNumberChange}
      ></ods-property-field>
    `;
	}
	renderBoolean() {
		return P`
      <label class="switch-row">
        <span>${this.field.label}</span>
        <input
          type="checkbox"
          role="switch"
          aria-checked=${this.value ? "true" : "false"}
          aria-label=${this.field.label}
          .checked=${!!this.value}
          .disabled=${this.disabled}
          @change=${this.onSwitchChange}
        />
      </label>
    `;
	}
	optionLabel(e) {
		return this.field.optionLabels?.[e] ?? e;
	}
	renderSegmented(e) {
		return P`
      <div class="segmented" role="group" aria-label=${this.field.label}>
        ${e.map((e) => P`
            <button
              type="button"
              aria-pressed=${this.value === e ? "true" : "false"}
              .disabled=${this.disabled}
              @click=${() => this.change(e)}
            >
              ${this.optionLabel(e)}
            </button>
          `)}
      </div>
    `;
	}
	renderSelect(e, t = !1) {
		let n = String(this.value ?? ""), r = t && !e.includes(n) ? [...e, n] : e;
		return P`
      <div class="box ${this.disabled ? "disabled" : ""}">
        <select
          aria-label=${this.field.label}
          .disabled=${this.disabled}
          @change=${this.onSelectChange}
        >
          ${r.map((e) => P`
              <option value=${e} .selected=${eC(e === n)}>
                ${this.optionLabel(e)}
              </option>
            `)}
        </select>
      </div>
    `;
	}
	renderAnchorMark(e) {
		return P`
      <span class="anchor-mark">
        ${gC.map((t) => P`
            <i class=${t === e ? "on" : ""}></i>
          `)}
      </span>
    `;
	}
	renderAnchor() {
		let e = String(this.value ?? "") || bw, t = _C(e) ? A.anchors[e] : e;
		return P`
      <button
        type="button"
        class="box picker-trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        data-value-field=${this.field.key}
        @click=${this.openAnchorPicker}
      >
        ${this.renderAnchorMark(e)}
        <span class="value">${e || "—"} · ${t}</span>
      </button>
    `;
	}
	renderEnum() {
		let e = this.field.options ?? [];
		return this.field.key === "anchor" ? this.renderAnchor() : e.length <= yw && e.every((e) => this.optionLabel(e).length <= 10) ? this.renderSegmented(e) : this.renderSelect(e);
	}
	colorName() {
		let e = String(this.value ?? "");
		return Co(vo[this.palette].find((t) => t.value === e)?.id ?? e);
	}
	renderColor() {
		let e = this.value === null || this.value === void 0 ? "" : String(this.value), t = e ? So(e, this.palette) : void 0, n = this.field.nullable && e !== "" && !this.disabled;
		return P`
      <div
        class="box picker-trigger color ${this.disabled ? "disabled" : ""}"
        role="button"
        tabindex="0"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        data-value-field=${this.field.key}
        @click=${this.openColorPicker}
        @keydown=${this.onTriggerKey}
      >
        <span
          class="swatch ${t ? "" : "none"}"
          style=${t ? `background:${t}` : ""}
        ></span>
        <span class="value">
          ${e ? this.colorName() : this.field.emptyLabel ?? A.colors.none}
        </span>
        ${n ? P`
                <button
                  type="button"
                  class="clear"
                  aria-label=${A.colors.clear}
                  @click=${this.clearColor}
                >
                  <ha-icon icon="mdi:close"></ha-icon>
                </button>
              ` : F}
      </div>
    `;
	}
	onTriggerKey(e) {
		(e.key === "Enter" || e.key === " ") && (e.preventDefault(), this.openColorPicker(e));
	}
	renderText() {
		return this.field.shape === "text" ? P`
        <textarea
          class="compact"
          rows="3"
          aria-label=${this.field.label}
          .value=${String(this.value ?? "")}
          .disabled=${this.disabled}
          @change=${this.onTextChange}
        ></textarea>
      ` : P`
      <div class="box ${this.disabled ? "disabled" : ""}">
        <input
          type="text"
          aria-label=${this.field.label}
          .value=${String(this.value ?? "")}
          .disabled=${this.disabled}
          @change=${this.onTextChange}
        />
      </div>
    `;
	}
	renderPoints() {
		return P`
      <ods-points-field
        .field=${this.field}
        .value=${this.value}
        .disabled=${this.disabled}
      ></ods-points-field>
    `;
	}
	renderIcon() {
		return P`
      <ods-icon-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${this.value}
        .disabled=${this.disabled}
      ></ods-icon-field>
    `;
	}
	renderImage() {
		return P`
      <ods-image-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${String(this.value ?? "")}
        .disabled=${this.disabled}
      ></ods-image-field>
    `;
	}
	renderFlags() {
		let e = new Set(String(this.value ?? "").split(","));
		return P`
      <div class="chips" role="group" aria-label=${this.field.label}>
        ${(this.field.options ?? []).map((t) => P`
            <button
              type="button"
              aria-pressed=${e.has(t) ? "true" : "false"}
              .disabled=${this.disabled}
              @click=${() => this.toggleFlag(t)}
            >
              ${t.replaceAll("_", " ")}
            </button>
          `)}
      </div>
    `;
	}
	renderSeries() {
		return P`
      <ods-series-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${this.value}
        .palette=${this.palette}
        .disabled=${this.disabled}
      ></ods-series-field>
    `;
	}
	renderFont() {
		return P`
      <ods-font-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${this.value}
        .disabled=${this.disabled}
      ></ods-font-field>
    `;
	}
	renderRanges() {
		return P`
      <ods-ranges-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${this.value}
        .palette=${this.palette}
        .disabled=${this.disabled}
      ></ods-ranges-field>
    `;
	}
	renderNested() {
		return sC(this.field) ? this.renderSeries() : P`
      <ha-form
        .hass=${this.hass}
        .data=${{ [this.field.key]: Po(this.field, this.value) }}
        .schema=${[Qo(this.field, this.palette)]}
        .computeLabel=${(e) => e.label}
        @value-changed=${this.onFormChange}
      ></ha-form>
    `;
	}
	isLabelledInside() {
		return this.compact || this.field.shape === "icon" || this.field.shape === "icons" || this.field.shape === "font" || this.field.shape === "image" || this.field.shape === "number" || this.field.shape === "coordinate" || this.field.shape === "boolean" || this.field.shape === "object" || this.field.shape === "objects" && !sC(this.field);
	}
	renderControl() {
		switch (this.field.shape) {
			case "number":
			case "coordinate": return this.renderNumber();
			case "boolean": return this.renderBoolean();
			case "enum": return this.renderEnum();
			case "color": return this.renderColor();
			case "font": return this.renderFont();
			case "flags": return this.renderFlags();
			case "icon":
			case "icons": return this.renderIcon();
			case "image": return this.renderImage();
			case "points": return this.renderPoints();
			case "ranges": return this.renderRanges();
			case "object":
			case "objects": return this.renderNested();
			default: return this.renderText();
		}
	}
	renderPicker() {
		let e = this.picker;
		if (!e) return F;
		let t = e.kind === "color";
		return P`
      <ods-popover
        .heading=${this.field.label}
        .anchor=${e.anchor}
        .width=${t ? 232 : 96}
        @popover-close=${this.closePicker}
      >
        ${t ? P`
                <ods-color-picker
                  .palette=${this.palette}
                  .value=${String(this.value ?? "")}
                  .nullable=${!!this.field.nullable}
                  @color-change=${this.onColorChange}
                ></ods-color-picker>
              ` : P`
                <ods-anchor-picker
                  .value=${String(this.value ?? "") || bw}
                  @anchor-change=${this.onAnchorChange}
                ></ods-anchor-picker>
              `}
      </ods-popover>
    `;
	}
	render() {
		return P`
      ${this.isLabelledInside() ? F : P`
          <span class="field-label">${this.field.label}</span>
        `} ${this.renderControl()} ${this.renderPicker()}
    `;
	}
};
q([R({ attribute: !1 })], xw.prototype, "hass", void 0), q([R({ attribute: !1 })], xw.prototype, "field", void 0), q([R({ attribute: !1 })], xw.prototype, "value", void 0), q([R()], xw.prototype, "palette", void 0), q([R({ attribute: !1 })], xw.prototype, "display", void 0), q([R({ type: Boolean })], xw.prototype, "disabled", void 0), q([R({ type: Boolean })], xw.prototype, "compact", void 0), q([z()], xw.prototype, "picker", void 0), xw = q([L("ods-value-field")], xw);
//#endregion
//#region src/ods-color-mapping.ts
var Sw = class extends I {
	constructor(...e) {
		super(...e), this.colors = [], this.mapping = {}, this.heading = "", this.help = "";
	}
	static {
		this.styles = [W, N`
      :host {
        display: grid;
        gap: 12px;
      }
      .mapping {
        display: grid;
        gap: 8px;
      }
      .mapping-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 20px minmax(0, 1.4fr);
        align-items: center;
        gap: 8px;
      }
      .source {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        overflow-wrap: anywhere;
        font-size: 12px;
      }
      .swatch {
        flex: none;
        width: 18px;
        height: 18px;
        border: 1px solid var(--studio-border);
        border-radius: 5px;
      }
      .arrow {
        color: var(--studio-muted);
        text-align: center;
      }
    `];
	}
	onTargetChange(e) {
		e.stopPropagation();
		let { key: t, value: n } = e.detail;
		typeof n == "string" && U(this, "color-mapping-change", {
			source: t,
			color: n
		});
	}
	sourceLabel({ source: e }) {
		return wo(e, this.sourcePalette);
	}
	targetField(e) {
		return {
			key: e.source,
			label: A.colors.replacementFor(this.sourceLabel(e)),
			shape: "color",
			section: "appearance",
			default: e.suggestion
		};
	}
	renderRow(e) {
		let t = xo(e.source) ?? "transparent";
		return P`
      <div class="mapping-row" data-source-color=${e.source}>
        <span class="source">
          <span class="swatch" style=${`background: ${t}`}></span>
          ${this.sourceLabel(e)}
        </span>
        <span class="arrow" aria-hidden="true">→</span>
        <ods-value-field
          .hass=${this.hass}
          .field=${this.targetField(e)}
          .value=${this.mapping[e.source] ?? e.suggestion}
          .palette=${this.display?.palette}
          .display=${this.display}
          @primitive-field-change=${this.onTargetChange}
        ></ods-value-field>
      </div>
    `;
	}
	render() {
		return P`
      <ha-alert alert-type="warning">
        <strong>${this.heading}</strong>
        <br />
        ${this.help}
      </ha-alert>
      <div class="mapping">
        ${this.colors.map((e) => this.renderRow(e))}
      </div>
    `;
	}
};
q([R({ attribute: !1 })], Sw.prototype, "hass", void 0), q([R({ attribute: !1 })], Sw.prototype, "colors", void 0), q([R({ attribute: !1 })], Sw.prototype, "mapping", void 0), q([R({ attribute: !1 })], Sw.prototype, "sourcePalette", void 0), q([R({ attribute: !1 })], Sw.prototype, "display", void 0), q([R()], Sw.prototype, "heading", void 0), q([R()], Sw.prototype, "help", void 0), Sw = q([L("ods-color-mapping")], Sw);
//#endregion
//#region node_modules/lit-html/directives/if-defined.js
var Cw = (e) => e ?? F, ww = (e, t) => {
	let n = getComputedStyle(t).direction === "rtl" ? -1 : 1;
	return {
		ArrowRight: n,
		ArrowLeft: -n,
		ArrowDown: 1,
		ArrowUp: -1
	}[e] ?? 0;
}, Tw = (e, t) => {
	if (e.altKey || e.ctrlKey || e.metaKey) return;
	let n = [...t.querySelectorAll("button")], r = n.findIndex((e) => e.matches(":focus")), i = ww(e.key, t), a;
	if (e.key === "Home" ? a = n[0] : e.key === "End" ? a = n.at(-1) : i !== 0 && (a = n[(r + i + n.length) % n.length]), a) return e.preventDefault(), a.focus(), a;
}, Ew = class extends I {
	constructor(...e) {
		super(...e), this.tiles = [], this.value = "", this.label = "", this.pictures = !1;
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: block;
      }
      .tiles {
        display: grid;
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
        gap: 9px;
      }
      .tile {
        min-width: 0;
        min-height: 52px;
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr);
        align-items: center;
        gap: 9px;
        padding: 8px 10px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        text-align: start;
        background: var(--studio-surface);
      }
      .tile.selected {
        border-color: var(--studio-accent);
        box-shadow: inset 0 0 0 1px var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .tile ha-icon {
        color: var(--studio-accent);
      }
      .tile span {
        min-width: 0;
        display: grid;
        gap: 3px;
      }
      .tile strong {
        font-size: 12px;
      }
      .tile small {
        overflow: hidden;
        color: var(--studio-muted);
        font-size: 10px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .tiles.pictures {
        grid-auto-flow: row;
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      }
      .pictures .tile {
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
        align-items: start;
      }
      .pictures .tile small {
        font-size: 11px;
        line-height: 1.4;
        white-space: normal;
      }
      .pictures .tile .picture {
        position: relative;
        aspect-ratio: 5 / 3;
        place-items: center;
        overflow: hidden;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .picture img {
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
      .tile .tags {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 500;
      }
      .tags ods-example-badge {
        position: static;
        transform: none;
        color: var(--text-primary-color, #fff);
      }
      @media (max-width: 600px) {
        .tiles {
          grid-auto-flow: row;
        }
        .tiles.pictures {
          grid-template-columns: minmax(0, 1fr);
        }
        .pictures .tile {
          grid-template-columns: 120px minmax(0, 1fr);
        }
      }
    `
		];
	}
	get tabStop() {
		return (this.tiles.find(({ value: e }) => e === this.value) ?? this.tiles[0])?.value ?? "";
	}
	choose(e) {
		U(this, "tile-choose", { value: e });
	}
	onKeyDown(e) {
		let { currentTarget: t } = e;
		if (!(t instanceof Element)) return;
		let n = Tw(e, t)?.dataset.value;
		n !== void 0 && n !== this.value && this.choose(n);
	}
	renderPicture({ icon: e, picture: t }) {
		return t ? P`
      <span class="picture">
        <img src=${t} alt="" />
      </span>
    ` : P`
        <span class="picture"><ha-icon icon=${e}></ha-icon></span>
      `;
	}
	renderTags({ tag: e, picture: t }) {
		return P`
      <span class="tags">
        ${e}
        ${t ? P`
                <ods-example-badge></ods-example-badge>
              ` : F}
      </span>
    `;
	}
	renderCaption(e, t) {
		let { title: n, tag: r, hint: i } = e;
		return P`
      <span>
        <strong id=${`title-${t}`}>${n}</strong>
        <span id=${`about-${t}`}>
          ${r ? this.renderTags(e) : F}
          <small>${i}</small>
        </span>
      </span>
    `;
	}
	renderContent(e, t) {
		return this.pictures ? P`
        ${this.renderPicture(e)} ${this.renderCaption(e, t)}
      ` : P`
      <ha-icon icon=${e.icon}></ha-icon>
      <span>
        <strong>${e.title}</strong>
        <small>${e.hint}</small>
      </span>
    `;
	}
	renderTile(e, t) {
		let { value: n } = e, r = this.value === n, i = (e) => this.pictures ? `${e}-${t}` : void 0;
		return P`
      <button
        class=${r ? "tile selected" : "tile"}
        type="button"
        role="radio"
        data-value=${n}
        aria-checked=${r ? "true" : "false"}
        aria-labelledby=${Cw(i("title"))}
        aria-describedby=${Cw(i("about"))}
        tabindex=${n === this.tabStop ? "0" : "-1"}
        @click=${() => this.choose(n)}
      >
        ${this.renderContent(e, t)}
      </button>
    `;
	}
	render() {
		return P`
      <div
        class=${this.pictures ? "tiles pictures" : "tiles"}
        role="radiogroup"
        aria-label=${this.label}
        @keydown=${this.onKeyDown}
      >
        ${this.tiles.map((e, t) => this.renderTile(e, t))}
      </div>
    `;
	}
};
q([R({ attribute: !1 })], Ew.prototype, "tiles", void 0), q([R()], Ew.prototype, "value", void 0), q([R()], Ew.prototype, "label", void 0), q([R({ type: Boolean })], Ew.prototype, "pictures", void 0), Ew = q([L("ods-choice-tiles")], Ew);
//#endregion
//#region src/display-shape.ts
var Dw = .03, Ow = 2.5, kw = 5, Aw = (e, t, n) => Math.min(n, Math.max(t, e)), jw = (e) => e === 90 || e === 270, Mw = (e, t) => jw(t) ? {
	width: e.height,
	height: e.width
} : e, Nw = (e, t) => {
	let n = Mw(e, e.rotation), r = Aw(Math.min(t.width, t.height) * Dw, Ow, kw), i = Math.min((t.width - 2 * r) / n.width, (t.height - 2 * r) / n.height), a = {
		width: n.width * i,
		height: n.height * i
	};
	return {
		housing: {
			width: a.width + 2 * r,
			height: a.height + 2 * r
		},
		screen: a,
		bezel: r
	};
}, Pw = (e) => e * Math.PI / 180, Fw = (e, t) => {
	let n = Math.abs(Math.cos(Pw(t))), r = Math.abs(Math.sin(Pw(t)));
	return {
		width: e.width * n + e.height * r,
		height: e.width * r + e.height * n
	};
}, Iw = (e, t, n) => {
	let r = Fw(e, t);
	return Math.min(1, n.width / r.width, n.height / r.height);
}, Lw = (e, t) => {
	let n = Math.abs(Math.cos(Pw(t))), r = Math.abs(Math.sin(Pw(t))), i = Fw(e, t), a = i.width / i.height, o = Math.min(e.width / (n + r / a), e.height / (r + n / a));
	return {
		width: o,
		height: o / a
	};
}, Rw = 6, zw = 9, Bw = .13, Vw = .76, Hw = (e) => Math.sin(Math.PI / 2 * e), Uw = (e) => 1 - (1 - e) ** 3, Ww = (e) => Math.min(1, Math.max(0, e)), Gw = (e, t, n) => {
	let r = Math.sign(t - e);
	if (r === 0) return t;
	let i = Ww(n);
	if (i >= 1) return t;
	if (i < Bw) {
		let t = Hw(i / Bw);
		return e - r * Rw * t;
	}
	if (i < Vw) {
		let n = Uw((i - Bw) / .63);
		return e - r * Rw + (t - e + r * 15) * n;
	}
	let a = Uw((i - Vw) / .24);
	return t + r * zw * (1 - a);
}, Kw = (e, t) => {
	let n = (t - (e % 360 + 360) % 360 + 540) % 360 - 180;
	return n === -180 ? 180 : n;
}, qw = {
	width: 240,
	height: 92
}, Jw = class extends I {
	constructor(...e) {
		super(...e), this.width = 800, this.height = 480, this.rotation = 0, this.background = "white", this.accent = "#202124", this.box = qw, this.picture = "", this.turns = !1, this.angle = 0, this.target = 0, this.frame = 0;
	}
	static {
		this.styles = N`
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .housing {
      fill: #35383b;
    }
    .screen {
      stroke: color-mix(in srgb, var(--studio-text, #202124) 30%, transparent);
      stroke-width: 0.5;
    }
    .light {
      fill: #4fd1a5;
    }
    .button {
      fill: #8a9096;
    }
    .skeleton-title {
      fill: color-mix(in srgb, var(--studio-muted, #68727a) 50%, transparent);
    }
    .skeleton-line {
      fill: color-mix(in srgb, var(--studio-muted, #68727a) 28%, transparent);
    }
    .skeleton-block {
      fill: color-mix(
        in srgb,
        var(--display-accent, #202124) 18%,
        var(--studio-surface, #fff)
      );
    }
    .skeleton-accent {
      fill: var(--display-accent, #202124);
    }
  `;
	}
	connectedCallback() {
		super.connectedCallback(), this.angle = this.rotation, this.target = this.rotation;
	}
	disconnectedCallback() {
		super.disconnectedCallback(), cancelAnimationFrame(this.frame);
	}
	willUpdate(e) {
		e.has("rotation") && this.hasUpdated && this.turnTo(this.rotation);
	}
	turnTo(e) {
		cancelAnimationFrame(this.frame);
		let t = this.angle;
		if (this.target += Kw(this.target, e), !this.turns || Yw()) {
			this.angle = this.target;
			return;
		}
		let n = this.target, r = performance.now(), i = (e) => {
			let a = (e - r) / 860;
			this.angle = Gw(t, n, a), a < 1 && (this.frame = requestAnimationFrame(i));
		};
		this.frame = requestAnimationFrame(i);
	}
	renderSkeleton(e) {
		let t = -e.width / 2, n = -e.height / 2, r = Math.max(3, e.height * .04), i = n + e.height * .25;
		return Ff`
      <rect
        class="skeleton-title"
        x=${t + e.width * .12}
        y=${i}
        width=${e.width * .25}
        height=${r}
        rx=${r / 2}
      ></rect>
      <circle
        class="skeleton-accent"
        cx=${t + e.width * .88 - 2.5}
        cy=${i + r / 2}
        r="2.5"
      ></circle>
      <rect
        class="skeleton-block"
        x=${t + e.width * .12}
        y=${n + e.height * .48}
        width=${e.width * .72}
        height=${e.height * .13}
        rx=${e.height * .065}
      ></rect>
      <rect
        class="skeleton-line"
        x=${t + e.width * .12}
        y=${n + e.height * .7}
        width=${e.width * .48}
        height=${r}
        rx=${r / 2}
      ></rect>
    `;
	}
	renderPicture(e) {
		return Ff`
      <image
        class="picture"
        href=${this.picture}
        x=${-e.width / 2}
        y=${-e.height / 2}
        width=${e.width}
        height=${e.height}
        preserveAspectRatio="xMidYMid slice"
      ></image>
    `;
	}
	renderHousing(e) {
		let { housing: t, screen: n, bezel: r } = e;
		return Ff`
      <rect
        class="housing"
        x=${-t.width / 2}
        y=${-t.height / 2}
        width=${t.width}
        height=${t.height}
        rx=${r * 1.6}
      ></rect>
      <rect
        class="screen"
        x=${-n.width / 2}
        y=${-n.height / 2}
        width=${n.width}
        height=${n.height}
        rx="1"
        fill=${this.background}
      ></rect>
      <circle
        class="light"
        cx=${-t.width / 2 + r * 1.6}
        cy=${t.height / 2 - r / 2}
        r=${r * .32}
      ></circle>
      <rect
        class="button"
        x=${t.width / 2 - r * 7}
        y=${t.height / 2 - r * .78}
        width=${r * 5}
        height=${r * .5}
        rx=${r * .25}
      ></rect>
    `;
	}
	render() {
		let e = this.box, t = Nw({
			width: this.width,
			height: this.height,
			rotation: this.rotation
		}, e), n = Iw(t.housing, this.angle, e), r = Lw(t.screen, this.angle), i = `${A.common.sizeInPixels(this.width, this.height)} · ${this.rotation}°`, a = `${e.width / 2} ${e.height / 2}`, o = this.picture ? this.renderPicture(r) : this.renderSkeleton(r), s = `translate(${a}) rotate(${this.angle}) scale(${n})`;
		return P`
      <svg
        viewBox="0 0 ${e.width} ${e.height}"
        style="--display-accent: ${this.accent}"
        role="img"
        aria-label=${i}
      >
        <g transform=${s}>
          ${this.renderHousing(t)}
          <g transform="rotate(${-this.angle})">${o}</g>
        </g>
      </svg>
    `;
	}
};
q([R({ type: Number })], Jw.prototype, "width", void 0), q([R({ type: Number })], Jw.prototype, "height", void 0), q([R({ type: Number })], Jw.prototype, "rotation", void 0), q([R()], Jw.prototype, "background", void 0), q([R()], Jw.prototype, "accent", void 0), q([R({ attribute: !1 })], Jw.prototype, "box", void 0), q([R()], Jw.prototype, "picture", void 0), q([R({ type: Boolean })], Jw.prototype, "turns", void 0), q([z()], Jw.prototype, "angle", void 0), Jw = q([L("ods-display-preview")], Jw);
var Yw = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, Xw = 220, Zw = 108, Qw = ({ width: e, height: t }) => {
	let n = Xw / Math.max(e, t);
	return {
		width: Math.max(Zw, e * n),
		height: Math.max(Zw, t * n)
	};
}, $w = class extends I {
	constructor(...e) {
		super(...e), this.step = "closed", this.sending = !1, this.error = "", this.round = 0, this.focusNext = "";
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: block;
      }
      p {
        margin: 0;
        font-size: 14px;
      }
      .start .hint:not(:empty) {
        margin-top: 10px;
      }
      .panel {
        display: grid;
        justify-items: start;
        gap: 10px;
        grid-template-columns: minmax(0, 1fr);
        padding: 14px;
        border: 1px solid var(--studio-border);
        border-radius: 11px;
        background: var(--studio-surface);
      }
      .panel:focus {
        outline: none;
      }
      .panel:focus-visible {
        border-color: var(--studio-accent);
      }
      .question {
        display: grid;
        gap: 10px;
      }
      .hint {
        color: var(--studio-muted);
        font-size: 12px;
      }
      ha-alert {
        width: 100%;
      }
      /* The card is a picture: its corners stay where they are in a right-to-left page. */
      .card {
        direction: ltr;
        display: grid;
        grid-template-columns: auto auto;
        place-content: space-between;
        padding: 6px;
        border: 2px solid var(--studio-text);
        border-radius: 6px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .card button {
        width: 44px;
        height: 44px;
        padding: 0;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font-size: 20px;
        font-weight: 700;
      }
      .card button:hover,
      .card button:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
        outline: 0;
      }
      /* The numbers go clockwise, and so does the focus. */
      .card button:nth-child(3) {
        grid-area: 2 / 2;
      }
      .card button:nth-child(4) {
        grid-area: 2 / 1;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
    `
		];
	}
	willUpdate(e) {
		e.has("device") && e.get("device")?.id !== this.device?.id && this.go("closed");
	}
	updated() {
		this.focusNext &&= (this.renderRoot.querySelector(this.focusNext)?.focus(), "");
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.go("closed");
	}
	go(e) {
		this.round += 1, this.step = e, this.sending = !1, this.error = "";
	}
	open() {
		this.go("offer"), this.focusNext = ".panel";
	}
	cancel() {
		this.go("closed"), this.focusNext = ".start ha-button";
	}
	answer(e) {
		this.go("answered"), this.focusNext = ".start ha-button", U(this, "rotation-found", { rotation: mm(e) });
	}
	async send() {
		if (!this.hass || !this.device || this.sending) return;
		this.round += 1;
		let { round: e } = this;
		this.sending = !0, this.error = "", this.focusNext = ".panel";
		try {
			await r_(this.hass, this.device.id), e === this.round && (this.step = "question");
		} catch (t) {
			e === this.round && (this.error = this.reasonFrom(t));
		} finally {
			e === this.round && (this.sending = !1);
		}
	}
	reasonFrom(e) {
		let t = A.orientation;
		return og(e) === "no_device" ? t.notAvailable : H(e, t.failed);
	}
	renderStart() {
		let e = A.orientation;
		return P`
      <div class="start">
        <ha-button appearance="plain" @click=${this.open}>
          ${e.start}
        </ha-button>
        <p
          class="hint"
          role="status"
          .textContent=${this.step === "answered" ? e.answered : ""}
        ></p>
      </div>
    `;
	}
	renderOffer(e) {
		let t = A.orientation;
		return P`
      <p>${t.offer(e.name)}</p>
      <p class="hint">${t.replaces}</p>
    `;
	}
	renderQuestion(e) {
		let t = A.orientation, { width: n, height: r } = Qw(e);
		return P`
      <p id="question"><strong>${t.question}</strong></p>
      <p class="hint">${t.asleep}</p>
      <div
        class="card"
        role="group"
        aria-labelledby="question"
        style=${`width:${n}px;height:${r}px`}
      >
        ${pm.map((e) => P`
            <button type="button" @click=${() => this.answer(e)}>
              ${e}
            </button>
          `)}
      </div>
    `;
	}
	renderError() {
		return this.error ? P`
      <ha-alert alert-type="error" role="alert">${this.error}</ha-alert>
    ` : F;
	}
	get sendLabel() {
		let e = A.orientation;
		return this.sending ? e.sending : this.step === "question" ? e.sendAgain : e.send;
	}
	renderPanel(e) {
		let t = this.step === "question";
		return P`
      <section
        class="panel"
        tabindex="-1"
        aria-label=${A.orientation.title}
      >
        <div class="question" aria-live="polite">
          ${t ? this.renderQuestion(e) : this.renderOffer(e)}
        </div>
        ${this.renderError()}
        <div class="actions">
          <ha-button
            appearance=${t ? "plain" : "filled"}
            .disabled=${this.sending}
            @click=${this.send}
          >
            ${this.sendLabel}
          </ha-button>
          <ha-button appearance="plain" @click=${this.cancel}>
            ${A.common.cancel}
          </ha-button>
        </div>
      </section>
    `;
	}
	render() {
		let { device: e, step: t } = this;
		return e ? t === "offer" || t === "question" ? this.renderPanel(e) : this.renderStart() : P`
        <p class="hint">${A.orientation.notAvailable}</p>
      `;
	}
};
q([R({ attribute: !1 })], $w.prototype, "hass", void 0), q([R({ attribute: !1 })], $w.prototype, "device", void 0), q([z()], $w.prototype, "step", void 0), q([z()], $w.prototype, "sending", void 0), q([z()], $w.prototype, "error", void 0), $w = q([L("ods-orientation")], $w);
//#endregion
//#region src/ods-display-picker.ts
var eT = {
	width: 420,
	height: 150
}, tT = () => {
	let e = A.newDashboard;
	return [
		{
			value: "device",
			icon: "mdi:devices",
			title: e.fromDevice,
			hint: e.fromDeviceHint
		},
		{
			value: "preset",
			icon: "mdi:format-list-bulleted",
			title: e.preset,
			hint: e.presetHint
		},
		{
			value: "custom",
			icon: "mdi:monitor",
			title: e.customSize,
			hint: e.customSizeHint
		}
	];
}, nT = (e) => e.map((e) => ({
	value: e.id,
	label: `${e.name} · ${A.common.size(e.width, e.height)}`
})), rT = () => Km.map((e) => ({
	value: e.id,
	label: `${e.manufacturer} · ${e.name}`
})), iT = class extends I {
	constructor(...e) {
		super(...e), this.devices = [], this.source = "custom", this.deviceId = "", this.wanted = {
			background: "",
			palette: "bw"
		}, this.reportedBackground = "";
	}
	static {
		this.styles = [
			W,
			G,
			N`
      /* The parts of the picker are laid out as if they were those of its owner. */
      :host {
        display: contents;
      }
      ha-form {
        display: block;
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
        gap: var(--ha-space-3, 12px);
        align-items: start;
      }
      .fields > *,
      ::slotted(*) {
        min-width: 0;
      }
      .swatch {
        width: 9px;
        height: 9px;
        border: 1px solid
          color-mix(in srgb, var(--studio-text) 25%, transparent);
        border-radius: 50%;
      }
      .preview {
        overflow: hidden;
        border: 1px solid var(--studio-border);
        border-radius: 11px;
        background: var(--studio-surface);
      }
      .preview-stage {
        position: relative;
        height: 190px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .preview-stage ods-display-preview {
        width: 100%;
        height: 100%;
      }
      .turn {
        position: absolute;
        top: 10px;
        width: 44px;
        height: 44px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 1px solid var(--studio-border);
        border-radius: 10px;
        background: var(--studio-surface);
        color: var(--studio-text);
      }
      .turn:hover,
      .turn:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
        outline: 0;
      }
      /* The arrows say which way the display turns, so they keep their sides in RTL. */
      .turn.left {
        left: 11px;
      }
      .turn.right {
        right: 11px;
      }
      .preview-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        height: 36px;
        padding: 0 12px;
        border-top: 1px solid var(--studio-border);
        color: var(--studio-muted);
        font-size: 11px;
      }
      .preview-meta .resolution {
        color: var(--studio-text);
        font-variant-numeric: tabular-nums;
      }
      .preview-meta .colors {
        display: inline-flex;
        align-items: center;
        gap: 7px;
      }
      .preview-meta .swatches {
        display: inline-flex;
        gap: 3px;
      }
      @media (max-width: 600px) {
        .fields {
          grid-template-columns: 1fr;
        }
      }
    `
		];
	}
	willUpdate(e) {
		if (!e.has("display")) return;
		let { background: t, palette: n } = this.display;
		t !== this.reportedBackground && (this.wanted = {
			background: t,
			palette: n
		}, this.reportedBackground = t), !this.hasUpdated && (this.source = Sh(this.display), this.deviceId = this.display.deviceId ?? "");
	}
	change(e) {
		let { wanted: t } = this, n = e.palette === t.palette ? t.background : Em(e.palette, t.background);
		this.reportedBackground = n, U(this, "display-change", { display: {
			...e,
			background: n
		} });
	}
	changeFields(e) {
		this.change(Dm(this.display, e));
	}
	formChanged(e) {
		this.changeFields(e.detail.value);
	}
	sourceChosen(e) {
		let t = tT().find(({ value: t }) => t === e.detail.value);
		!t || t.value === this.source || (this.source = t.value, this.source === "device" ? this.useDevice(this.deviceId || this.devices[0]?.id) : this.source === "preset" ? this.useProfile(this.display.profileId ?? "") : this.change(yh(this.display)));
	}
	deviceChanged(e) {
		this.useDevice(e.detail.value.deviceId);
	}
	profileChanged(e) {
		this.useProfile(e.detail.value.profileId ?? "");
	}
	useDevice(e) {
		let { now: t } = this;
		if (t?.deviceId && t.deviceId === e) {
			this.deviceId = e, this.change(bh(t, this.display));
			return;
		}
		let n = this.devices.find(({ id: t }) => t === e);
		n && (this.deviceId = n.id, this.change(hh(this.display, n)));
	}
	useProfile(e) {
		let { now: t } = this, n = xh(e) ?? Km[0], r = t && Sh(t) === "preset";
		this.change(r && t.profileId === n.id ? bh(t, this.display) : _h(this.display, n, t?.palette));
	}
	renderForm(e) {
		return P`
      <ha-form
        .hass=${this.hass}
        .data=${wm(this.display)}
        .schema=${e}
        .computeLabel=${oh}
        @value-changed=${this.formChanged}
      ></ha-form>
    `;
	}
	renderList(e, t, n, r, i) {
		return P`
      <ha-form
        .hass=${this.hass}
        .data=${{ [e]: r }}
        .schema=${[{
			name: e,
			label: t,
			selector: { select: {
				mode: "dropdown",
				options: n
			} }
		}]}
        .computeLabel=${oh}
        @value-changed=${i}
      ></ha-form>
    `;
	}
	get deviceOptions() {
		let e = nT(this.devices), t = this.now?.deviceId;
		return !t || e.some(({ value: e }) => e === t) ? e : [{
			value: t,
			label: A.displayPicker.missingDevice
		}, ...e];
	}
	renderDevices() {
		let e = this.deviceOptions;
		return e.length === 0 ? P`
        <ha-alert alert-type="info">${A.newDashboard.noDevices}</ha-alert>
        <slot name="beside"></slot>
      ` : P`
      <div class="fields">
        ${this.renderList("deviceId", A.newDashboard.device, e, this.display.deviceId ?? "", this.deviceChanged)}
        <slot name="beside"></slot>
      </div>
      ${this.renderMisfit()} ${this.renderPalettes()}
    `;
	}
	renderProfiles() {
		return P`
      <div class="fields">
        ${this.renderList("profileId", A.newDashboard.display, rT(), this.display.profileId ?? "", this.profileChanged)}
        <slot name="beside"></slot>
      </div>
      ${this.renderPalettes()}
    `;
	}
	renderCustom() {
		return P`
      <div class="fields">
        <slot name="beside"></slot>
        ${this.renderPalettes()}
      </div>
      ${this.renderForm(Ym())}
    `;
	}
	renderPalettes() {
		let e = Ch(this.display, this.source, this.now);
		return e.length > 1 ? this.renderForm(Xm(e)) : F;
	}
	renderMisfit() {
		let e = wh(this.display, this.devices);
		if (!e) return F;
		let t = gh(this.display, e), n = A.displayPicker;
		return P`
      <ha-alert alert-type="warning">
        ${n.otherSize(e.name)}
        <ha-button
          slot="action"
          appearance="plain"
          @click=${() => this.change(t)}
        >
          ${n.useSize(t.width, t.height)}
        </ha-button>
      </ha-alert>
    `;
	}
	renderChoice() {
		return this.source === "device" ? this.renderDevices() : this.source === "preset" ? this.renderProfiles() : this.renderCustom();
	}
	turn(e) {
		let t = fm(this.display.rotation, e);
		this.changeFields({ rotation: String(t) });
	}
	rotationFound(e) {
		this.changeFields({ rotation: String(e.detail.rotation) });
	}
	renderTurnButton(e, t, n) {
		return P`
      <button
        type="button"
        class="turn ${e === 1 ? "right" : "left"}"
        aria-label=${t}
        title=${t}
        @click=${() => this.turn(e)}
      >
        <ha-icon icon=${n}></ha-icon>
      </button>
    `;
	}
	renderPaletteSummary() {
		let { palette: e } = this.display;
		return P`
      <span class="colors" title=${go[e]}>
        <span class="swatches">
          ${_o[e].map((e) => P`
              <i class="swatch" style=${`background:${e}`}></i>
            `)}
        </span>
        ${go[e]}
      </span>
    `;
	}
	renderPreview() {
		let { display: e } = this, t = A.newDashboard;
		return P`
      <section class="preview" aria-label=${t.previewLabel}>
        <div class="preview-stage">
          ${this.renderTurnButton(-1, t.turnLeft, "mdi:rotate-left")}
          ${this.renderTurnButton(1, t.turnRight, "mdi:rotate-right")}
          <ods-display-preview
            turns
            .width=${e.width}
            .height=${e.height}
            .rotation=${e.rotation}
            .background=${e.background}
            .accent=${ch(e.palette)}
            .box=${eT}
          ></ods-display-preview>
        </div>
        <div class="preview-meta">
          <span class="resolution" aria-live="polite">
            ${A.common.sizeInPixels(e.width, e.height)} ·
            ${e.rotation}°
          </span>
          ${this.renderPaletteSummary()}
        </div>
      </section>
    `;
	}
	renderOrientation() {
		let { deviceId: e } = this.display;
		return e ? P`
      <ods-orientation
        .hass=${this.hass}
        .device=${this.devices.find(({ id: t }) => t === e)}
        @rotation-found=${this.rotationFound}
      ></ods-orientation>
    ` : F;
	}
	render() {
		return P`
      <ods-choice-tiles
        .tiles=${tT()}
        .value=${this.source}
        .label=${A.newDashboard.sources}
        @tile-choose=${this.sourceChosen}
      ></ods-choice-tiles>
      ${this.renderChoice()} ${this.renderPreview()} ${this.renderOrientation()}
    `;
	}
};
q([R({ attribute: !1 })], iT.prototype, "hass", void 0), q([R({ attribute: !1 })], iT.prototype, "display", void 0), q([R({ attribute: !1 })], iT.prototype, "devices", void 0), q([R({ attribute: !1 })], iT.prototype, "now", void 0), q([z()], iT.prototype, "source", void 0), iT = q([L("ods-display-picker")], iT);
//#endregion
//#region src/ods-note.ts
var aT = class extends I {
	static {
		this.styles = [W, N`
      :host {
        display: block;
      }
      ul {
        margin: 4px 0 0;
        padding-inline-start: 20px;
        overflow-wrap: anywhere;
      }
    `];
	}
	renderNames() {
		let { names: e } = this.note;
		return e.length === 0 ? F : P`
      <ul>
        ${e.map((e) => P`
            <li>${e}</li>
          `)}
      </ul>
    `;
	}
	render() {
		return P`
      <ha-alert alert-type="info">
        <strong>${this.note.title}</strong>
        <br />
        ${this.note.help} ${this.renderNames()}
      </ha-alert>
    `;
	}
};
q([R({ attribute: !1 })], aT.prototype, "note", void 0), aT = q([L("ods-note")], aT);
//#endregion
//#region src/ods-dashboard-settings.ts
var oT = class extends I {
	constructor(...e) {
		super(...e), this.devices = [], this.languages = [], this.busy = !1, this.error = "", this.step = "settings", this.pickedColors = {}, this.onKeyDown = (e) => {
			e.key === "Escape" && (e.stopPropagation(), this.close());
		};
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: contents;
      }
      .content {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
        padding: 18px 22px 22px;
      }
      .content:focus {
        outline: none;
      }
      .content[inert] {
        opacity: 0.6;
      }
      .form-label {
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 700;
      }
      ha-form {
        display: block;
      }
    `
		];
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("keydown", this.onKeyDown);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), window.removeEventListener("keydown", this.onKeyDown);
	}
	willUpdate(e) {
		e.has("review") && (this.step = this.review ? "review" : "settings"), !(this.hasUpdated || !e.has("dashboard")) && (this.draft = km(this.dashboard), this.now = this.draft.display);
	}
	updated(e) {
		e.get("step") !== void 0 && this.renderRoot.querySelector(".content")?.focus();
	}
	close() {
		U(this, "dashboard-settings-close");
	}
	apply() {
		let e = this.step === "review" && this.review;
		U(this, "dashboard-settings-apply", {
			settings: this.draft,
			...e && { agreed: {
				of: e.of,
				colorMap: this.colorMapFor(e)
			} }
		});
	}
	back() {
		this.step = "settings";
	}
	colorMapFor({ colors: e }) {
		return $b(e, this.pickedColors, this.draft.display.palette);
	}
	onColorPick(e) {
		e.stopPropagation();
		let { source: t, color: n } = e.detail;
		this.pickedColors = {
			...this.pickedColors,
			[t]: n
		};
	}
	formChanged(e) {
		this.draft = Om(this.draft, e.detail.value);
	}
	displayChanged(e) {
		this.draft = {
			...this.draft,
			display: e.detail.display
		};
	}
	renderForm(e, t = !1) {
		let { display: n, timeFormat: r } = this.draft;
		return P`
      <ha-form
        ?autofocus=${t}
        .hass=${this.hass}
        .data=${Tm(this.draft)}
        .schema=${e}
        .computeLabel=${oh}
        .computeHelper=${eh(n.rotation, r)}
        @value-changed=${this.formChanged}
      ></ha-form>
    `;
	}
	renderError(e) {
		return e ? P`
      <ha-alert alert-type="error">${e}</ha-alert>
    ` : F;
	}
	renderBack() {
		return P`
      <ha-button
        slot="secondaryAction"
        appearance="plain"
        .disabled=${this.busy}
        @click=${this.back}
      >
        ${A.displayReview.back}
      </ha-button>
    `;
	}
	renderFooter() {
		return P`
      <ha-dialog-footer slot="footer">
        <ha-button
          slot="secondaryAction"
          appearance="plain"
          @click=${this.close}
        >
          ${A.common.cancel}
        </ha-button>
        ${this.step === "review" ? this.renderBack() : F}
        <ha-button
          slot="primaryAction"
          appearance="filled"
          .disabled=${this.busy || !Fm(this.draft)}
          @click=${this.apply}
        >
          ${this.busy ? A.common.applying : A.common.apply}
        </ha-button>
      </ha-dialog-footer>
    `;
	}
	renderColors(e) {
		if (e.colors.length === 0) return F;
		let { title: t, help: n } = A.displayReview.colors;
		return P`
      <ods-color-mapping
        .hass=${this.hass}
        .colors=${e.colors}
        .mapping=${this.colorMapFor(e)}
        .sourcePalette=${e.of.display.palette}
        .display=${this.draft.display}
        .heading=${t}
        .help=${n}
        @color-mapping-change=${this.onColorPick}
      ></ods-color-mapping>
    `;
	}
	renderReview(e) {
		return P`
      ${this.renderColors(e)}
      ${ex(e).map((e) => P`
          <ods-note .note=${e}></ods-note>
        `)}
    `;
	}
	renderSettings() {
		let { display: e, language: t } = this.draft;
		return P`
      ${this.renderForm(ih(this.languages, t), !0)}
      <span class="form-label">${A.dashboardSettings.display}</span>
      <ods-display-picker
        .hass=${this.hass}
        .display=${e}
        .devices=${this.devices}
        .now=${this.now}
        @display-change=${this.displayChanged}
      ></ods-display-picker>
      ${this.renderForm(ah(e))}
      ${this.renderError(Nm(e))}
      ${this.renderForm(lm(e, this.uploadSettings))}
    `;
	}
	render() {
		let e = this.step === "review" ? this.review : void 0, t = e ? A.displayReview : A.dashboardSettings;
		return P`
      <ha-dialog
        .open=${!0}
        width="medium"
        style="--ha-dialog-width-md: 720px"
        header-title=${t.title}
        header-subtitle=${t.subtitle}
        @closed=${this.close}
      >
        <div class="content" tabindex="-1" ?inert=${this.busy}>
          ${this.renderError(this.error)}
          ${e ? this.renderReview(e) : this.renderSettings()}
        </div>
        ${this.renderFooter()}
      </ha-dialog>
    `;
	}
};
q([R({ attribute: !1 })], oT.prototype, "hass", void 0), q([R({ attribute: !1 })], oT.prototype, "dashboard", void 0), q([R({ attribute: !1 })], oT.prototype, "devices", void 0), q([R({ attribute: !1 })], oT.prototype, "uploadSettings", void 0), q([R({ attribute: !1 })], oT.prototype, "languages", void 0), q([R({ type: Boolean })], oT.prototype, "busy", void 0), q([R()], oT.prototype, "error", void 0), q([R({ attribute: !1 })], oT.prototype, "review", void 0), q([z()], oT.prototype, "draft", void 0), q([z()], oT.prototype, "step", void 0), q([z()], oT.prototype, "pickedColors", void 0), oT = q([L("ods-dashboard-settings")], oT);
//#endregion
//#region src/ods-delivery-status.ts
var sT = class extends I {
	static {
		this.styles = [
			W,
			gx,
			N`
      .place {
        display: flex;
        justify-content: center;
      }
    `
		];
	}
	renderMessage() {
		return this.message ? P`
      <ha-alert
        class="hint"
        alert-type=${this.message.type}
        dismissable
        @alert-dismissed-clicked=${() => U(this, "delivery-status-close")}
      >
        <div class="hint-text" role="group" tabindex="0">
          ${this.message.text}
        </div>
      </ha-alert>
    ` : F;
	}
	render() {
		return P`
      <div class="place">${this.renderMessage()}</div>
    `;
	}
};
q([R({ attribute: !1 })], sT.prototype, "message", void 0), sT = q([L("ods-delivery-status")], sT);
//#endregion
//#region src/ods-conflict-dialog.ts
var cT = () => ({
	id: "open",
	icon: "mdi:folder-open-outline",
	label: A.conflict.open,
	help: A.conflict.openHelp
}), lT = (e) => ({
	id: "copy",
	icon: "mdi:content-copy",
	label: A.conflict.copy,
	help: e
}), uT = () => ({
	id: "overwrite",
	icon: "mdi:content-save-alert-outline",
	label: A.conflict.overwrite,
	help: A.conflict.overwriteHelp
}), dT = class extends I {
	constructor(...e) {
		super(...e), this.language = "en", this.error = "", this.busy = !1, this.modal = new iC(this, () => this.cancel());
	}
	static {
		this.styles = [
			W,
			G,
			nC,
			rC,
			N`
      .dialog {
        width: min(480px, 100%);
      }
      .body {
        display: grid;
        gap: 12px;
        padding: 4px 20px 16px;
        font-size: 13px;
        line-height: 1.5;
      }
      .body p {
        margin: 0;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .choice {
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr);
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 12px;
        border: 1px solid var(--studio-border);
        border-radius: 10px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      .choice:hover,
      .choice:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .choice.overwrite strong,
      .choice.overwrite ha-icon {
        color: var(--error-color, #db4437);
      }
      .choice[aria-disabled="true"] {
        opacity: 0.55;
        cursor: default;
      }
      .choice strong,
      .choice span {
        display: block;
      }
      .choice span span {
        color: var(--studio-muted);
        font-size: 12px;
      }
    `
		];
	}
	updated(e) {
		let t = e.get("conflict");
		t && t.kind !== this.conflict?.kind && this.modal.focus();
	}
	cancel() {
		this.busy || U(this, "conflict-cancel");
	}
	choose(e) {
		this.busy || U(this, "conflict-choose", { choice: e });
	}
	get choices() {
		if (this.conflict?.kind === "deleted") return [lT(A.conflict.copyDeletedHelp)];
		let e = [lT(A.conflict.copyHelp), uT()];
		return this.conflict?.kind === "newer" ? [cT(), ...e] : e;
	}
	get explanation() {
		let { conflict: e } = this;
		if (!e || e.kind === "deleted") return A.conflict.deletedBody;
		let t = dh(e.dashboard, this.language);
		return e.kind === "newer" ? A.conflict.newerBody(t) : A.conflict.brokenBody(t, e.dashboard.error);
	}
	renderChoice(e) {
		return P`
      <button
        type="button"
        class=${Bx({
			choice: !0,
			overwrite: e.id === "overwrite"
		})}
        aria-disabled=${this.busy}
        @click=${() => this.choose(e.id)}
      >
        <ha-icon icon=${e.icon}></ha-icon>
        <span>
          <strong>${e.label}</strong>
          <span>${e.help}</span>
        </span>
      </button>
    `;
	}
	renderError() {
		return this.error ? P`
      <ha-alert alert-type="error" role="alert">${this.error}</ha-alert>
    ` : F;
	}
	render() {
		let e = this.conflict?.kind === "deleted" ? A.conflict.deletedTitle : A.conflict.newerTitle;
		return P`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="conflict-title"
        aria-describedby="conflict-body"
      >
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${A.conflict.eyebrow}</span>
              <h2 id="conflict-title">${e}</h2>
            </div>
          </header>
          <div class="body">
            <p id="conflict-body">${this.explanation}</p>
            ${this.renderError()}
            ${this.choices.map((e) => this.renderChoice(e))}
          </div>
          <footer>
            <ha-button appearance="plain" @click=${this.cancel}>
              ${A.conflict.keepEditing}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
	}
};
q([R({ attribute: !1 })], dT.prototype, "conflict", void 0), q([R()], dT.prototype, "language", void 0), q([R()], dT.prototype, "error", void 0), q([R({ type: Boolean })], dT.prototype, "busy", void 0), dT = q([L("ods-conflict-dialog")], dT);
//#endregion
//#region node_modules/lit-html/directives/repeat.js
var fT = (e, t, n) => {
	let r = /* @__PURE__ */ new Map();
	for (let i = t; i <= n; i++) r.set(e[i], i);
	return r;
}, pT = sp(class extends cp {
	constructor(e) {
		if (super(e), e.type !== op.CHILD) throw Error("repeat() can only be used in text expressions");
	}
	dt(e, t, n) {
		let r;
		n === void 0 ? n = t : t !== void 0 && (r = t);
		let i = [], a = [], o = 0;
		for (let t of e) i[o] = r ? r(t, o) : o, a[o] = n(t, o), o++;
		return {
			values: a,
			keys: i
		};
	}
	render(e, t, n) {
		return this.dt(e, t, n).values;
	}
	update(e, [t, n, r]) {
		let i = Yx(e), { values: a, keys: o } = this.dt(t, n, r);
		if (!Array.isArray(i)) return this.ut = o, a;
		let s = this.ut ??= [], c = [], l, u, d = 0, f = i.length - 1, p = 0, m = a.length - 1;
		for (; d <= f && p <= m;) if (i[d] === null) d++;
		else if (i[f] === null) f--;
		else if (s[d] === o[p]) c[p] = Kx(i[d], a[p]), d++, p++;
		else if (s[f] === o[m]) c[m] = Kx(i[f], a[m]), f--, m--;
		else if (s[d] === o[m]) c[m] = Kx(i[d], a[m]), Gx(e, c[m + 1], i[d]), d++, m--;
		else if (s[f] === o[p]) c[p] = Kx(i[f], a[p]), Gx(e, i[d], i[f]), f--, p++;
		else if (l === void 0 && (l = fT(o, p, m), u = fT(s, d, f)), l.has(s[d])) {
			if (l.has(s[f])) {
				let t = u.get(o[p]), n = t === void 0 ? null : i[t];
				if (n === null) {
					let t = Gx(e, i[d]);
					Kx(t, a[p]), c[p] = t;
				} else c[p] = Kx(n, a[p]), Gx(e, i[d], n), i[t] = null;
				p++;
			} else Xx(i[f]), f--;
		} else Xx(i[d]), d++;
		for (; p <= m;) {
			let t = Gx(e, c[m + 1]);
			Kx(t, a[p]), c[p++] = t;
		}
		for (; d <= f;) {
			let e = i[d++];
			e !== null && Xx(e);
		}
		return this.ut = o, Jx(e, c), If;
	}
}), mT = () => A.dashboardStatus, hT = class extends I {
	constructor(...e) {
		super(...e), this.language = "en", this.notice = "", this.error = "", this.busy = !1, this.loadError = "", this.pictures = /* @__PURE__ */ new Map(), this.reading = 0, this.modal = new iC(this, () => this.close());
	}
	static {
		this.styles = [
			W,
			G,
			nC,
			rC,
			N`
      .dialog {
        display: flex;
        flex-direction: column;
        width: min(620px, 100%);
        overflow: hidden;
      }
      .dialog > header {
        overflow-wrap: anywhere;
      }
      .dialog > header > div {
        min-width: 0;
      }
      .introduction {
        display: grid;
        gap: 8px;
        padding: 4px 20px 12px;
        font-size: 13px;
        line-height: 1.5;
      }
      .introduction p {
        margin: 0;
        color: var(--studio-muted);
      }
      .versions {
        flex: 1 1 auto;
        min-height: 0;
        margin: 0;
        padding: 0 20px 16px;
        overflow: auto;
        list-style: none;
      }
      .version {
        display: grid;
        grid-template-columns: 150px minmax(0, 1fr);
        gap: 14px;
        padding: 12px 0;
        border-top: 1px solid var(--studio-border);
      }
      .picture {
        display: grid;
        place-items: center;
        height: 104px;
        padding: 6px;
        border-radius: 8px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-muted);
        font-size: 12px;
        text-align: center;
        overflow: hidden;
      }
      .picture img {
        display: block;
        max-width: 100%;
        max-height: 92px;
      }
      .copy {
        display: grid;
        align-content: center;
        justify-items: start;
        gap: 4px;
        min-width: 0;
        font-size: 13px;
      }
      .copy span {
        max-width: 100%;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .restore {
        margin-top: 4px;
        padding: 7px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        color: var(--studio-accent);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .restore:hover,
      .restore:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .restore[aria-disabled="true"] {
        opacity: 0.55;
        cursor: default;
      }
      @media (max-width: 480px) {
        .version {
          grid-template-columns: 96px minmax(0, 1fr);
        }
        .picture {
          height: 80px;
        }
        .picture img {
          max-height: 68px;
        }
      }
    `
		];
	}
	willUpdate(e) {
		let t = e.get("busy") === !0 && !this.busy;
		(e.has("dashboard") || t) && this.read();
	}
	updated(e) {
		e.has("notice") && this.notice && this.modal.focus();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.reading += 1;
	}
	close() {
		this.busy || U(this, "versions-close");
	}
	restore(e) {
		this.busy || U(this, "version-restore", { version: e });
	}
	async read() {
		let { hass: e, dashboard: t } = this;
		if (!e) return;
		this.reading += 1;
		let { reading: n } = this;
		try {
			let r = await Yg(e, t.id);
			if (n !== this.reading) return;
			this.versions = r, this.loadError = "";
		} catch (e) {
			n === this.reading && (this.loadError = this.reasonFor(e));
			return;
		}
		await this.draw(e, t.id, n);
	}
	reasonFor(e) {
		let t = og(e);
		return t === "not_found" ? A.app.dashboardChanged : t === "versions_unreadable" ? A.versions.unreadable : H(e, A.versions.loadFailed);
	}
	async draw(e, t, n) {
		for (let { updatedAt: r, error: i } of this.versions ?? []) {
			let a = this.pictures.get(r);
			if (i || a && "url" in a) continue;
			let o = await this.pictureOf(e, t, r);
			if (this.pictures = new Map(this.pictures).set(r, o), n !== this.reading) return;
		}
	}
	async pictureOf(e, t, n) {
		try {
			return { url: await Xg(e, t, n) };
		} catch (e) {
			return { error: H(e, A.versions.noPicture) };
		}
	}
	renderPicture(e) {
		if (e.error) return P`
        ${A.versions.noPicture}
      `;
		let t = this.pictures.get(e.updatedAt);
		if (!t) return P`
        ${A.versions.drawing}
      `;
		if ("error" in t) return P`
        <span title=${t.error}>${A.versions.noPicture}</span>
      `;
		let n = fh(e, this.language);
		return P`
      <img src=${t.url} alt=${A.versions.picture(n)} />
    `;
	}
	renderChoice(e) {
		if (e.error) return P`
        <span>${A.versions.broken} ${e.error}</span>
      `;
		let t = fh(e, this.language);
		return P`
      <button
        type="button"
        class="restore"
        aria-label=${A.versions.restoreLabel(t)}
        aria-disabled=${this.busy}
        @click=${() => this.restore(e)}
      >
        ${A.versions.restore}
      </button>
    `;
	}
	renderVersion(e) {
		let t = mT()[e.status], n = e.name || A.gallery.broken.unnamed;
		return P`
      <li class="version">
        <div class="picture">${this.renderPicture(e)}</div>
        <div class="copy">
          <strong>${fh(e, this.language)}</strong>
          <span>${t ? `${n} · ${t}` : n}</span>
          ${this.renderChoice(e)}
        </div>
      </li>
    `;
	}
	renderList() {
		return this.versions?.length ? P`
      <ul class="versions" aria-label=${A.versions.list}>
        ${pT(this.versions, ({ updatedAt: e }) => e, (e) => this.renderVersion(e))}
      </ul>
    ` : F;
	}
	renderPlaceholder() {
		return this.loadError || this.versions?.length ? F : P`
      <p>${this.versions ? A.versions.empty : A.versions.loading}</p>
    `;
	}
	renderMessage() {
		let e = this.error || this.loadError;
		return e ? P`
        <ha-alert alert-type="error" role="alert">${e}</ha-alert>
      ` : this.notice ? P`
      <ha-alert alert-type="success" role="status">${this.notice}</ha-alert>
    ` : F;
	}
	render() {
		let e = fh(this.dashboard, this.language);
		return P`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="versions-title"
        aria-describedby="versions-hint"
      >
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${this.dashboard.name || A.gallery.broken.unnamed}</span>
              <h2 id="versions-title">${A.versions.title}</h2>
            </div>
          </header>
          <div class="introduction">
            <p id="versions-hint">${A.versions.hint}</p>
            <p>${A.versions.current(e)}</p>
            ${this.renderMessage()} ${this.renderPlaceholder()}
          </div>
          ${this.renderList()}
          <footer>
            <ha-button appearance="plain" @click=${this.close}>
              ${A.versions.close}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
	}
};
q([R({ attribute: !1 })], hT.prototype, "hass", void 0), q([R({ attribute: !1 })], hT.prototype, "dashboard", void 0), q([R()], hT.prototype, "language", void 0), q([R()], hT.prototype, "notice", void 0), q([R()], hT.prototype, "error", void 0), q([R({ type: Boolean })], hT.prototype, "busy", void 0), q([z()], hT.prototype, "versions", void 0), q([z()], hT.prototype, "loadError", void 0), q([z()], hT.prototype, "pictures", void 0), hT = q([L("ods-versions-dialog")], hT);
//#endregion
//#region src/visible-text.ts
var gT = /[\p{C}\p{Z}\p{White_Space}\p{Default_Ignorable_Code_Point}\u2800]+/gu, _T = /(.)\1*/gsu, vT = 2048, yT = (e) => e === " " ? e : e.replace(_T, (e, t) => {
	let n = (t.codePointAt(0) ?? 0).toString(16), r = e.length / t.length, i = r > 1 ? `×${r}` : "";
	return `\\u{${n.padStart(4, "0")}}${i}`;
}), bT = (e) => {
	let t = [...e.replace(gT, yT)];
	return {
		text: t.slice(0, vT).join(""),
		hidden: Math.max(0, t.length - vT)
	};
}, xT = (e) => e.map((e) => bT(e).text).join(", "), ST = class extends I {
	constructor(...e) {
		super(...e), this.addresses = [], this.leftOut = /* @__PURE__ */ new Set();
	}
	static {
		this.styles = [W, N`
      :host {
        display: grid;
        gap: 12px;
      }
      ul {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: grid;
        gap: 6px;
        min-width: 0;
        padding: 10px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
      }
      code {
        display: block;
        max-height: 96px;
        overflow: auto;
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
        direction: ltr;
        unicode-bidi: isolate;
        user-select: text;
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .template {
        color: var(--studio-text);
        font-weight: 500;
      }
      label {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 8px;
      }
      input {
        margin: 3px 0 0;
      }
      .server {
        display: block;
        color: var(--studio-text);
        font-weight: 600;
        overflow-wrap: anywhere;
        direction: ltr;
        unicode-bidi: isolate;
      }
      .every {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .effect {
        display: grid;
        gap: 6px;
      }
    `];
	}
	onChange(e, t) {
		t.target instanceof HTMLInputElement && U(this, "import-leave-out", {
			ids: [e],
			leaveOut: t.target.checked
		});
	}
	chooseEvery(e) {
		let t = this.addresses.map(({ id: e }) => e);
		U(this, "import-leave-out", {
			ids: t,
			leaveOut: e
		});
	}
	renderEvery() {
		if (this.addresses.length < 2) return F;
		let e = A.importDialog.webAddresses;
		return P`
      <div class="every">
        <ha-button appearance="plain" @click=${() => this.chooseEvery(!0)}>
          ${e.leaveAllOut}
        </ha-button>
        <ha-button appearance="plain" @click=${() => this.chooseEvery(!1)}>
          ${e.keepAll}
        </ha-button>
      </div>
    `;
	}
	effectsOf(e) {
		if (!this.leftOut.has(e.id)) return [];
		let { images: t, widgets: n } = e, r = A.importDialog.webAddresses;
		return [...t.length > 0 ? [r.imagesLeftOut(xT(t))] : [], ...n.length > 0 ? [r.optionsLeftOut(xT(n))] : []];
	}
	renderChoice(e, t) {
		let n = A.importDialog.webAddresses, r = e.servers.length > 0 ? n.otherServerUnknown : n.serverUnknown, i = [...e.servers, ...e.serverUnknown ? [r] : []];
		return P`
      <label>
        <input
          type="checkbox"
          aria-describedby=${t}
          .checked=${this.leftOut.has(e.id)}
          @change=${(t) => this.onChange(e.id, t)}
        />
        <span>
          ${n.leaveOut}
          ${i.map((e) => P`
              <span class="server">${e}</span>
            `)}
        </span>
      </label>
    `;
	}
	renderEntry(e, t) {
		let n = A.importDialog.webAddresses, r = bT(e.address), i = `address-${t}`;
		return P`
      <li>
        ${this.renderChoice(e, i)}
        <code id=${i} tabindex="0">${r.text}</code>
        ${r.hidden > 0 ? P`
                <p>${n.shortened(r.hidden)}</p>
              ` : F}
        <p>${n.usedBy(xT([...e.images, ...e.widgets]))}</p>
        ${e.template ? P`
                <p class="template">${n.template}</p>
              ` : F}
        <div class="effect" aria-live="polite">
          ${this.effectsOf(e).map((e) => P`
              <p>${e}</p>
            `)}
        </div>
      </li>
    `;
	}
	render() {
		let e = A.importDialog.webAddresses;
		return P`
      <ha-alert alert-type="warning">
        <strong>${e.title}</strong>
        <br />
        ${e.help}
      </ha-alert>
      ${this.renderEvery()}
      <ul>
        ${this.addresses.map((e, t) => this.renderEntry(e, t))}
      </ul>
    `;
	}
};
q([R({ attribute: !1 })], ST.prototype, "addresses", void 0), q([R({ attribute: !1 })], ST.prototype, "leftOut", void 0), ST = q([L("ods-import-addresses")], ST);
//#endregion
//#region src/ods-import-entities.ts
var CT = "entity", wT = class extends I {
	constructor(...e) {
		super(...e), this.missingWidgets = [], this.entities = {}, this.slots = {}, this.busy = !1, this.schemas = /* @__PURE__ */ new Map();
	}
	static {
		this.styles = [W, N`
      :host {
        display: grid;
        gap: 12px;
      }
      ul {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li > div {
        display: grid;
        gap: 6px;
        min-width: 0;
        padding: 10px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
      }
      h3,
      p {
        margin: 0;
      }
      h3 {
        font-size: 14px;
      }
      p {
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .name {
        color: var(--studio-text);
        font-weight: 600;
      }
      .important {
        color: var(--studio-text);
        font-weight: 500;
      }
      code {
        display: block;
        max-height: 96px;
        overflow: auto;
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
        direction: ltr;
        unicode-bidi: isolate;
        user-select: text;
      }
    `];
	}
	willUpdate(e) {
		e.has("questions") && (this.schemas = /* @__PURE__ */ new Map());
	}
	schemaFor(e, t, n = []) {
		let r = JSON.stringify([t, n]), i = this.schemas.get(r);
		if (i) return i;
		let a = ib(e, t), o = {
			...a && { include_entities: a },
			...n.length > 0 && { exclude_entities: n }
		}, s = [{
			name: CT,
			label: A.importDialog.entities.yours,
			selector: { entity: o }
		}];
		return this.schemas.set(r, s), s;
	}
	renderPicker(e, t, n) {
		return P`
      <ha-form
        .hass=${this.hass}
        .data=${t === void 0 ? {} : { [CT]: t }}
        .schema=${e}
        .computeLabel=${(e) => e.label}
        .disabled=${this.busy}
        @value-changed=${(e) => {
			e.stopPropagation();
			let t = e.detail.value[CT];
			n(typeof t == "string" && t ? t : void 0);
		}}
      ></ha-form>
    `;
	}
	renderChoice({ fits: e, unknownFilter: t }, n) {
		let { questions: r } = this, i = A.importDialog.entities;
		return !r || t ? P`
        <p class="important">${i.unknownFilter}</p>
      ` : ib(r, e)?.length === 0 ? P`
      <p class="important">${i.nothingFits}</p>
    ` : n(r);
	}
	renderUsers(e) {
		return P`
      <p>${A.importDialog.entities.usedBy(xT(e))}</p>
    `;
	}
	renderEntity(e, t) {
		let n = A.importDialog.entities, r = this.hass?.states?.[e.id]?.attributes?.friendly_name, i = typeof r == "string" ? r : e.id;
		return P`
      <li>
        <div role="group" aria-labelledby=${`entity-${t}`}>
          <code id=${`entity-${t}`}>${bT(e.id).text}</code>
          <p class=${e.exists ? "" : "important"}>
            ${e.exists ? n.exists(bT(i).text) : n.missing}
          </p>
          ${this.renderUsers(ab(e.usedBy))}
          ${this.renderChoice(e, (t) => this.renderPicker(this.schemaFor(t, e.fits), this.entities[e.id], (t) => U(this, "import-entity-choose", {
			id: e.id,
			chosen: t
		})))}
        </div>
      </li>
    `;
	}
	changeSlot(e, t, n) {
		let r = this.slots[e.id] ?? [], i = [...r.slice(0, t), ...r.slice(t + 1)], a = n ? [
			...r.slice(0, t),
			n,
			...r.slice(t + 1)
		] : i;
		U(this, "import-slot-choose", {
			id: e.id,
			chosen: a
		});
	}
	renderSlotPickers(e, t) {
		let n = this.slots[e.id] ?? [];
		return (n.length < e.max ? [...n, void 0] : n).map((r, i) => this.renderPicker(this.schemaFor(t, e.fits, n.filter((e) => e !== r)), r, (t) => this.changeSlot(e, i, t)));
	}
	renderSlot(e, t) {
		let n = A.importDialog.entities;
		return P`
      <li>
        <div role="group" aria-labelledby=${`slot-${t}`}>
          <span id=${`slot-${t}`} class="name">
            ${bT(e.label).text}
          </span>
          ${this.renderUsers(e.usedBy)}
          ${e.max > 1 ? P`
                  <p>${n.upTo(e.max)}</p>
                ` : F}
          ${this.renderChoice(e, (t) => this.renderSlotPickers(e, t))}
        </div>
      </li>
    `;
	}
	renderTemplate(e) {
		let t = A.importDialog.entities;
		return P`
      <li>
        <div>
          <code tabindex="0">${bT(e.template).text}</code>
          ${e.unclear ? P`
                  <p class="important">${t.unclear}</p>
                ` : F}
          ${e.entities.length > 0 ? P`
                  <p>${t.inTemplate(xT(e.entities))}</p>
                ` : F}
          ${this.renderUsers(ab(e.usedBy))}
        </div>
      </li>
    `;
	}
	renderTemplates(e) {
		if (e.length === 0) return F;
		let t = A.importDialog.entities;
		return P`
      <h3>${t.templatesTitle}</h3>
      <p>${t.templatesHelp}</p>
      <ul>
        ${e.map((e) => this.renderTemplate(e))}
      </ul>
    `;
	}
	renderWidgets(e, t) {
		return e.length === 0 ? F : P`
      <ha-alert alert-type="info">${t(xT(e))}</ha-alert>
    `;
	}
	render() {
		if (!this.questions) return F;
		let { entities: e, slots: t, templates: n, unclearWidgets: r, tooMany: i } = this.questions, a = A.importDialog.entities;
		return P`
      ${i ? P`
              <ha-alert alert-type="warning">${a.tooMany}</ha-alert>
            ` : F}
      ${e.length > 0 ? P`
              <p>${a.help}</p>
            ` : F}
      ${t.length > 0 ? P`
              <p>${a.slotsHelp}</p>
              <ul>
                ${t.map((e, t) => this.renderSlot(e, t))}
              </ul>
            ` : F}
      <ul>
        ${e.map((e, t) => this.renderEntity(e, t))}
      </ul>
      ${this.renderTemplates(n)}
      ${this.renderWidgets(r, a.unclearWidgets)}
      ${this.renderWidgets(this.missingWidgets, a.notInstalled)}
    `;
	}
};
q([R({ attribute: !1 })], wT.prototype, "hass", void 0), q([R({ attribute: !1 })], wT.prototype, "questions", void 0), q([R({ attribute: !1 })], wT.prototype, "missingWidgets", void 0), q([R({ attribute: !1 })], wT.prototype, "entities", void 0), q([R({ attribute: !1 })], wT.prototype, "slots", void 0), q([R({ type: Boolean })], wT.prototype, "busy", void 0), wT = q([L("ods-import-entities")], wT);
//#endregion
//#region src/ods-import-dialog.ts
var Y = class extends I {
	constructor(...e) {
		super(...e), this.colors = [], this.busy = !1, this.reviewsYaml = !1, this.forStarter = !1, this.adjusted = !1, this.mapping = {}, this.leftOut = /* @__PURE__ */ new Set(), this.chosen = {
			entities: {},
			slots: {}
		}, this.step = "report", this.modal = new iC(this, () => this.cancel());
	}
	static {
		this.styles = [
			W,
			G,
			nC,
			rC,
			N`
      .dialog {
        width: min(480px, 100%);
      }
      .dialog h2:focus {
        outline: none;
      }
      .body {
        display: grid;
        gap: 12px;
        padding: 4px 20px 16px;
        font-size: 13px;
        line-height: 1.5;
      }
      .body p {
        margin: 0;
        color: var(--studio-muted);
      }
    `
		];
	}
	willUpdate(e) {
		e.has("report") && (this.leftOut = /* @__PURE__ */ new Set()), e.has("colors") && (this.mapping = Dg(this.colors)), e.has("entities") && (this.chosen = {
			entities: {},
			slots: {}
		}, this.step = this.hasReport ? "report" : "entities"), (e.has("entities") || e.has("leftOut")) && (this.questions = this.remainingQuestions());
	}
	updated(e) {
		e.get("step") !== void 0 && this.renderRoot.querySelector("h2")?.focus();
	}
	get hasReport() {
		return this.display !== void 0 || this.report !== void 0 && ax(this.report);
	}
	remainingQuestions() {
		return this.entities && ob(this.entities, this.leftOut);
	}
	get asksForEntities() {
		return this.questions !== void 0 && rb(this.questions);
	}
	get offersEntities() {
		return this.questions !== void 0 && nb(this.questions);
	}
	cancel() {
		U(this, "import-cancel");
	}
	showStep(e) {
		this.step = e;
	}
	confirm() {
		let e = new Set(this.questions?.entities.map(({ id: e }) => e)), t = Object.fromEntries(Object.entries(this.chosen.entities).filter(([t]) => e.has(t)));
		this.confirmWith({
			...this.chosen,
			entities: t
		});
	}
	skip() {
		this.confirmWith({
			entities: {},
			slots: {}
		});
	}
	confirmWith(e) {
		let t = [...this.leftOut];
		U(this, "import-confirm", { choices: {
			colorMap: this.mapping,
			leaveOut: t,
			...e
		} });
	}
	onChooseEntity(e) {
		e.stopPropagation(), this.chosen = sb(this.chosen, e.detail);
	}
	onChooseForSlot(e) {
		e.stopPropagation(), this.chosen = cb(this.chosen, e.detail);
	}
	onLeaveOut(e) {
		e.stopPropagation();
		let { ids: t, leaveOut: n } = e.detail, r = new Set(this.leftOut);
		for (let e of t) n ? r.add(e) : r.delete(e);
		this.leftOut = r;
	}
	onColorPick(e) {
		e.stopPropagation();
		let { source: t, color: n } = e.detail;
		this.mapping = {
			...this.mapping,
			[t]: n
		};
	}
	renderMapping() {
		return this.colors.length === 0 ? F : P`
      <ods-color-mapping
        .hass=${this.hass}
        .colors=${this.colors}
        .mapping=${this.mapping}
        .sourcePalette=${this.sourcePalette}
        .display=${this.display}
        .heading=${A.importDialog.colorsTitle}
        .help=${A.importDialog.colorsHelp}
        @color-mapping-change=${this.onColorPick}
      ></ods-color-mapping>
    `;
	}
	renderReplaceNotice() {
		if (!this.replaces) return F;
		let e = A.importDialog;
		return P`
      <p>${this.replaces === "basic" ? e.replacesBasic : e.replaces}</p>
    `;
	}
	renderNotes() {
		return this.report ? ix(this.report).map((e) => P`
        <ods-note .note=${e}></ods-note>
      `) : [];
	}
	renderAddresses() {
		let e = this.report?.webAddresses ?? [];
		return e.length === 0 ? F : P`
      <ods-import-addresses
        .addresses=${e}
        .leftOut=${this.leftOut}
        @import-leave-out=${this.onLeaveOut}
      ></ods-import-addresses>
    `;
	}
	renderAdjusted() {
		return this.adjusted ? P`
      <ha-alert alert-type="info">${A.importDialog.adjusted}</ha-alert>
    ` : F;
	}
	renderReport() {
		return P`
      ${this.renderReplaceNotice()} ${this.renderNotes()}
      ${this.renderAdjusted()} ${this.renderMapping()} ${this.renderAddresses()}
    `;
	}
	renderEntities() {
		return P`
      <ods-import-entities
        .hass=${this.hass}
        .questions=${this.questions}
        .missingWidgets=${this.report?.missingWidgets ?? []}
        .entities=${this.chosen.entities}
        .slots=${this.chosen.slots}
        .busy=${this.busy}
        @import-entity-choose=${this.onChooseEntity}
        @import-slot-choose=${this.onChooseForSlot}
      ></ods-import-entities>
    `;
	}
	renderButton(e, t, n) {
		return P`
      <ha-button
        appearance=${t}
        .disabled=${this.busy}
        @click=${n}
      >
        ${e}
      </ha-button>
    `;
	}
	renderActions() {
		let e = A.importDialog;
		if (this.step === "report" && this.asksForEntities) return this.renderButton(e.entities.next, "filled", () => this.showStep("entities"));
		let t = this.renderButton(this.confirmLabel, "filled", () => this.confirm());
		return this.step === "report" ? t : P`
      ${this.hasReport ? this.renderButton(e.entities.back, "plain", () => this.showStep("report")) : F}
      ${this.offersEntities ? this.renderButton(e.entities.skip, "plain", () => this.skip()) : F}
      ${t}
    `;
	}
	get confirmLabel() {
		return this.reviewsYaml ? A.common.apply : this.forStarter ? A.newDashboard.create : A.importDialog.confirm;
	}
	get eyebrow() {
		return this.reviewsYaml ? A.yaml.title : this.forStarter ? A.newDashboard.title : A.importDialog.eyebrow;
	}
	get heading() {
		let { heading: e, entities: t } = A.importDialog;
		return this.reviewsYaml ? A.yaml.reviewTitle : this.forStarter ? A.starters.chooseSources : this.step === "report" ? e : this.offersEntities ? t.heading : t.nothingToChoose;
	}
	render() {
		return P`
      <dialog class="scrim" tabindex="-1" aria-labelledby="import-title">
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${this.eyebrow}</span>
              <h2 id="import-title" tabindex="-1">${this.heading}</h2>
            </div>
            <button
              class="icon-button"
              aria-label=${A.common.close}
              @click=${this.cancel}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          <div class="body">
            ${this.step === "report" ? this.renderReport() : this.renderEntities()}
          </div>
          <slot></slot>
          <footer>
            <ha-button appearance="plain" @click=${this.cancel}>
              ${A.common.cancel}
            </ha-button>
            ${this.renderActions()}
          </footer>
        </section>
      </dialog>
    `;
	}
};
q([R({ attribute: !1 })], Y.prototype, "hass", void 0), q([R({ attribute: !1 })], Y.prototype, "report", void 0), q([R({ attribute: !1 })], Y.prototype, "entities", void 0), q([R({ attribute: !1 })], Y.prototype, "colors", void 0), q([R({ attribute: !1 })], Y.prototype, "sourcePalette", void 0), q([R({ attribute: !1 })], Y.prototype, "replaces", void 0), q([R({ type: Boolean })], Y.prototype, "busy", void 0), q([R({ type: Boolean })], Y.prototype, "reviewsYaml", void 0), q([R({ type: Boolean })], Y.prototype, "forStarter", void 0), q([R({ type: Boolean })], Y.prototype, "adjusted", void 0), q([R({ attribute: !1 })], Y.prototype, "display", void 0), q([z()], Y.prototype, "mapping", void 0), q([z()], Y.prototype, "leftOut", void 0), q([z()], Y.prototype, "chosen", void 0), q([z()], Y.prototype, "step", void 0), q([z()], Y.prototype, "questions", void 0), Y = q([L("ods-import-dialog")], Y);
//#endregion
//#region src/menu-step.ts
var TT = ({ key: e, shiftKey: t }, n, r) => {
	if (r !== 0) {
		if (e === "Home") return 0;
		if (e === "End") return r - 1;
		if (e === "ArrowDown" || e === "Tab" && !t) return (n + 1) % r;
		if (e === "ArrowUp" || e === "Tab" && t) return n <= 0 ? r - 1 : n - 1;
	}
}, ET = class extends I {
	constructor(...e) {
		super(...e), this.entries = [], this.label = "", this.floating = new BC(this, () => {
			U(this, "menu-close");
		});
	}
	static {
		this.styles = [W, N`
      :host {
        display: block;
        width: 228px;
      }
      .menu {
        padding: 5px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        box-shadow: 0 16px 36px rgba(0, 0, 0, 0.18);
      }
      .menu:focus {
        outline: 0;
      }
      .menu button {
        width: 100%;
        min-height: 36px;
        display: grid;
        grid-template-columns: 20px minmax(0, 1fr) auto;
        align-items: center;
        gap: 8px;
        padding: 0 9px;
        border: 0;
        border-radius: 6px;
        text-align: start;
        color: var(--studio-text);
        background: transparent;
        font-size: 12px;
      }
      .menu button:hover:not(:disabled),
      .menu button:focus-visible {
        outline: 0;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .menu button:disabled {
        cursor: default;
        opacity: 0.4;
      }
      .menu button.delete {
        color: var(--error-color, #db4437);
      }
      .menu .separator {
        height: 1px;
        margin: 4px 2px;
        background: var(--studio-border);
      }
      .menu .shortcut {
        color: var(--studio-muted);
        font-size: 11px;
        letter-spacing: 0.04em;
      }
      .menu ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
    `];
	}
	firstUpdated() {
		this.menu.focus({ preventScroll: !0 });
	}
	onKeyDown(e) {
		let t = [...this.menu.querySelectorAll("button:enabled")], n = TT(e, t.findIndex((e) => e.matches(":focus")), t.length);
		n !== void 0 && (e.preventDefault(), t.at(n)?.focus());
	}
	select(e, t) {
		e.stopPropagation(), this.floating.returnFocus(), U(this, "menu-select", { id: t.id });
	}
	renderEntry(e) {
		return P`
      ${e.separatorBefore ? P`
              <div class="separator" role="separator"></div>
            ` : F}
      <button
        class=${e.danger ? "delete" : ""}
        role="menuitem"
        data-command=${e.id}
        ?disabled=${e.disabled}
        @click=${(t) => this.select(t, e)}
      >
        <ha-icon icon=${e.icon}></ha-icon>
        <span>${e.label}</span>
        <span class="shortcut">${e.shortcut ?? ""}</span>
      </button>
    `;
	}
	render() {
		return P`
      <div
        class="menu"
        role="menu"
        tabindex="-1"
        aria-label=${this.label}
        @keydown=${this.onKeyDown}
      >
        ${this.entries.map((e) => this.renderEntry(e))}
      </div>
    `;
	}
};
q([R({ attribute: !1 })], ET.prototype, "entries", void 0), q([R()], ET.prototype, "label", void 0), q([B(".menu")], ET.prototype, "menu", void 0), ET = q([L("ods-context-menu")], ET);
//#endregion
//#region src/ods-shortcuts-dialog.ts
var DT = [
	"edit",
	"arrange",
	"group",
	"view",
	"history"
], OT = class extends I {
	constructor(...e) {
		super(...e), this.basic = !1, this.modal = new iC(this, () => this.close());
	}
	static {
		this.styles = [
			W,
			G,
			nC,
			N`
      :host {
        display: contents;
      }
      .dialog {
        width: min(520px, 100%);
        max-height: calc(100vh - 40px);
        overflow: auto;
        border-radius: 14px;
        background: var(--studio-surface);
        box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);
      }
      .dialog > header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 18px 20px 8px;
      }
      .dialog h2 {
        margin: 3px 0 0;
        font-size: 21px;
      }
      section {
        padding: 6px 20px 12px;
      }
      h3 {
        margin: 10px 0 6px;
        color: var(--studio-muted);
        font-size: 10px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      dl {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 6px 16px;
        margin: 0;
        font-size: 13px;
      }
      dd {
        margin: 0;
        color: var(--studio-muted);
        font: 12px var(--code-font-family, monospace);
      }
    `
		];
	}
	close() {
		U(this, "shortcuts-close");
	}
	renderGroup(e) {
		let t = Fh(), n = {
			canUndo: !0,
			canRedo: !0,
			basic: this.basic
		}, r = Up.filter((t) => t.group === e && t.shortcuts.length > 0).map((e) => {
			let r = Zp(e, n, t), i = e.shortcuts.map((r) => Zp({
				...e,
				shortcuts: [r]
			}, n, t).shortcut).join(" · ");
			return P`
        <dt>${r.label}</dt>
        <dd>${i}</dd>
      `;
		});
		return P`
      <section>
        <h3>${A.shortcuts.groups[e]}</h3>
        <dl>${r}</dl>
      </section>
    `;
	}
	render() {
		return P`
      <dialog class="scrim" tabindex="-1" aria-label=${A.shortcuts.title}>
        <div class="dialog">
          <header>
            <div>
              <span class="eyebrow">${A.shortcuts.eyebrow}</span>
              <h2>${A.shortcuts.title}</h2>
            </div>
            <button
              class="icon-button"
              aria-label=${A.common.close}
              @click=${this.close}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          ${DT.map((e) => this.renderGroup(e))}
        </div>
      </dialog>
    `;
	}
};
q([R({ type: Boolean })], OT.prototype, "basic", void 0), OT = q([L("ods-shortcuts-dialog")], OT);
//#endregion
//#region src/ods-basic-steps.ts
var kT = class extends I {
	constructor(...e) {
		super(...e), this.step = "layout";
	}
	static {
		this.styles = [
			W,
			G,
			yx,
			N`
      :host {
        display: block;
        padding: var(--ha-space-2, 8px) 9px;
        border-inline-end: 1px solid var(--studio-border);
        border-bottom: 1px solid var(--studio-border);
        background: var(--studio-surface);
      }
      .segmented {
        height: 32px;
      }
      .segmented button {
        font-size: 12px;
      }
      .segmented button[aria-pressed="true"] {
        background: var(--studio-accent);
      }
    `
		];
	}
	renderStep(e, t) {
		return P`
      <button
        type="button"
        aria-pressed=${this.step === e ? "true" : "false"}
        @click=${() => U(this, "basic-step-change", { step: e })}
      >
        ${t}
      </button>
    `;
	}
	render() {
		return P`
      <div
        class="segmented"
        role="group"
        aria-label=${A.basic.stepsLabel}
      >
        ${this.renderStep("layout", A.basic.stepLayout)}
        ${this.renderStep("widgets", A.basic.stepWidgets)}
      </div>
    `;
	}
};
q([R()], kT.prototype, "step", void 0), kT = q([L("ods-basic-steps")], kT);
//#endregion
//#region src/ods-broken-card.ts
var AT = class extends I {
	constructor(...e) {
		super(...e), this.language = "en";
	}
	static {
		this.styles = [
			W,
			G,
			_x,
			vx,
			N`
      :host {
        display: contents;
      }
      .dashboard-card-preview {
        align-content: center;
        gap: var(--ha-space-2, 8px);
        padding: var(--ha-space-4, 16px);
        text-align: center;
      }
      .dashboard-card-preview ha-icon {
        width: 28px;
        height: 28px;
        color: var(--error-color, #db4437);
        --mdc-icon-size: 28px;
      }
      .hint {
        font-size: 12px;
        line-height: 1.4;
      }
      .reason {
        display: -webkit-box;
        overflow: hidden;
        color: var(--studio-muted);
        font-size: 11px;
        line-height: 1.4;
        overflow-wrap: anywhere;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
      }
    `
		];
	}
	focus(e) {
		this.openButton?.focus(e);
	}
	open() {
		U(this, "broken-dashboard-open", { dashboardId: this.dashboard.id });
	}
	render() {
		let { id: e, name: t, error: n } = this.dashboard, r = uh(this.dashboard, this.language);
		return P`
      <article class="dashboard-card" data-dashboard-id=${e}>
        <div class="dashboard-card-preview">
          <ha-icon icon="mdi:alert-circle-outline"></ha-icon>
          <span class="hint">${A.gallery.broken.hint}</span>
          <span class="reason">${n}</span>
        </div>
        <div class="dashboard-card-copy">
          <span class="dashboard-card-title">
            <strong>${t}</strong>
            <span class="status broken">${A.gallery.broken.status}</span>
          </span>
          <small>${r ? A.gallery.updated(r) : ""}</small>
        </div>
        <button
          class="dashboard-card-open"
          aria-label=${A.gallery.broken.open(t)}
          @click=${this.open}
        ></button>
      </article>
    `;
	}
};
q([R({ attribute: !1 })], AT.prototype, "dashboard", void 0), q([R()], AT.prototype, "language", void 0), q([B(".dashboard-card-open")], AT.prototype, "openButton", void 0), AT = q([L("ods-broken-card")], AT);
//#endregion
//#region src/ods-broken-dialog.ts
var jT = class extends I {
	constructor(...e) {
		super(...e), this.saving = !1, this.error = "";
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: contents;
      }
      .content {
        display: grid;
        gap: var(--ha-space-3, 12px);
        padding: 8px 22px 22px;
        font-size: 13px;
        line-height: 1.5;
      }
      .content p {
        margin: 0;
      }
      .reason {
        display: block;
        margin-top: var(--ha-space-1, 4px);
        padding: var(--ha-space-2, 8px);
        border-radius: 7px;
        background: var(--secondary-background-color, #f3f5f6);
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        overflow-wrap: anywhere;
        user-select: text;
      }
    `
		];
	}
	close() {
		U(this, "broken-dashboard-close");
	}
	exportRecord() {
		U(this, "broken-dashboard-export", { dashboard: this.dashboard });
	}
	showVersions() {
		U(this, "broken-dashboard-versions", { dashboard: this.dashboard });
	}
	requestDelete() {
		U(this, "broken-dashboard-delete", { dashboard: this.dashboard });
	}
	render() {
		let e = A.gallery.broken;
		return P`
      <ha-dialog
        .open=${!0}
        width="small"
        header-title=${e.title}
        header-subtitle=${this.dashboard.name}
        @closed=${this.close}
      >
        <div class="content">
          ${this.error ? P`
                  <ha-alert alert-type="error">${this.error}</ha-alert>
                ` : F}
          <p>${e.kept}</p>
          <p>
            ${e.reason}
            <code class="reason">${this.dashboard.error}</code>
          </p>
          <p>${e.recover}</p>
          <p>
            ${e.versions}
            <ha-button
              appearance="plain"
              size="small"
              .disabled=${this.saving}
              @click=${this.showVersions}
            >
              ${A.gallery.menu.versions}
            </ha-button>
          </p>
          <p>${e.copy}</p>
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            variant="danger"
            appearance="plain"
            .disabled=${this.saving}
            @click=${this.requestDelete}
          >
            ${A.gallery.deleteAction}
          </ha-button>
          <ha-button
            slot="primaryAction"
            appearance="filled"
            @click=${this.exportRecord}
          >
            ${e.export}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
	}
};
q([R({ attribute: !1 })], jT.prototype, "dashboard", void 0), q([R({ type: Boolean })], jT.prototype, "saving", void 0), q([R()], jT.prototype, "error", void 0), jT = q([L("ods-broken-dialog")], jT);
//#endregion
//#region src/ods-dashboard-card.ts
var MT = {
	width: 240,
	height: 92
}, NT = () => ({
	id: "copy-as-advanced",
	label: A.gallery.menu.copyAsAdvanced,
	icon: "mdi:arrow-all"
}), PT = ({ mode: e }) => [
	{
		id: "rename",
		label: A.gallery.menu.rename,
		icon: "mdi:pencil-outline"
	},
	{
		id: "duplicate",
		label: A.gallery.menu.duplicate,
		icon: "mdi:content-copy"
	},
	...e === "basic" ? [NT()] : [],
	{
		id: "settings",
		label: A.dashboardSettings.title,
		icon: "mdi:cog-outline"
	},
	{
		id: "versions",
		label: A.gallery.menu.versions,
		icon: "mdi:history"
	},
	{
		id: "delete",
		label: A.gallery.menu.delete,
		icon: "mdi:delete-outline",
		danger: !0
	}
], FT = class extends I {
	constructor(...e) {
		super(...e), this.language = "en", this.menuOpen = !1, this.renaming = !1, this.picture = "", this.draftName = "";
	}
	static {
		this.styles = [
			W,
			G,
			_x,
			vx,
			N`
      :host {
        display: contents;
      }
      .dashboard-card.menu-open {
        z-index: 20;
      }
      .dashboard-resolution {
        position: absolute;
        right: 11px;
        bottom: 8px;
        color: var(--studio-muted);
        font: 9px var(--code-font-family, monospace);
      }
      .dashboard-rename-input {
        position: relative;
        z-index: 7;
        min-width: 0;
        width: 100%;
        height: 28px;
        padding: 0 7px;
        border: 1px solid var(--studio-accent);
        border-radius: 6px;
        outline: 0;
        background: var(--secondary-background-color, #f3f5f6);
        font-size: 13px;
        font-weight: 700;
        pointer-events: auto;
      }
      .mode-badge {
        position: absolute;
        top: var(--ha-space-2, 8px);
        inset-inline-start: var(--ha-space-2, 8px);
        padding: 1px 7px;
        border: 1px solid var(--studio-border);
        border-radius: 999px;
        background: var(--studio-surface);
        color: var(--studio-accent);
        font-size: 10px;
        font-weight: 600;
      }
      .palette-dots {
        position: absolute;
        inset-inline-start: 11px;
        bottom: var(--ha-space-2, 8px);
        display: inline-flex;
        align-items: center;
        gap: 2px;
      }
      .palette-dots i {
        width: 8px;
        height: 8px;
        border: 1px solid
          color-mix(in srgb, var(--studio-text) 22%, transparent);
        border-radius: 50%;
      }
      .dashboard-menu-trigger {
        position: absolute;
        inset-block-start: 9px;
        inset-inline-end: 9px;
        z-index: 5;
        width: 32px;
        height: 32px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        border-radius: 8px;
        color: var(--studio-muted);
        background: color-mix(in srgb, var(--studio-surface) 90%, transparent);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
        opacity: 0;
        pointer-events: none;
        transition:
          opacity 120ms ease,
          color 120ms ease,
          background 120ms ease;
      }
      .dashboard-menu-trigger:hover,
      .dashboard-menu-trigger:focus-visible {
        color: var(--studio-text);
        background: var(--studio-surface);
        outline: 0;
      }
      .dashboard-card:hover .dashboard-menu-trigger,
      .dashboard-card:focus-within .dashboard-menu-trigger,
      .dashboard-card.menu-open .dashboard-menu-trigger {
        opacity: 1;
        pointer-events: auto;
      }
      .dashboard-menu-trigger ha-icon {
        width: 17px;
        height: 17px;
        --mdc-icon-size: 17px;
      }
      .dashboard-menu {
        position: absolute;
        inset-block-start: 45px;
        inset-inline-end: 9px;
        z-index: 8;
      }
      @media (hover: none) {
        .dashboard-menu-trigger {
          opacity: 1;
          pointer-events: auto;
        }
      }
    `
		];
	}
	focus(e) {
		this.menuTrigger?.focus(e);
	}
	updated(e) {
		e.has("renaming") && this.renaming && (this.renameInput?.focus(), this.renameInput?.select());
	}
	get menuId() {
		return `dashboard-menu-${this.dashboard.id}`;
	}
	open() {
		U(this, "dashboard-open", { dashboard: this.dashboard });
	}
	toggleMenu(e) {
		e.stopPropagation(), U(this, "dashboard-menu-toggle", { dashboardId: this.dashboard.id });
	}
	onMenuSelect(e) {
		let t = PT(this.dashboard).find((t) => t.id === e.detail.id);
		t && (e.stopPropagation(), U(this, "dashboard-menu-action", {
			dashboard: this.dashboard,
			action: t.id
		}));
	}
	onRenameInput(e) {
		U(this, "dashboard-rename-input", { name: Eh(e) });
	}
	onRenameKeyDown(e) {
		e.stopPropagation(), e.key === "Enter" ? (e.preventDefault(), U(this, "dashboard-rename-commit")) : e.key === "Escape" && (e.preventDefault(), U(this, "dashboard-rename-cancel"));
	}
	commitRename() {
		U(this, "dashboard-rename-commit");
	}
	renderMiniature() {
		let { display: e } = this.dashboard;
		return P`
      <div class="dashboard-card-preview">
        <span class="mode-badge">${this.modeLabel()}</span>
        <ods-display-preview
          .width=${e.width}
          .height=${e.height}
          .rotation=${e.rotation}
          .background=${e.background}
          .accent=${ch(e.palette)}
          .box=${MT}
          .picture=${this.picture}
        ></ods-display-preview>
        ${this.renderPaletteDots()}
        <span class="dashboard-resolution">${this.resolutionLabel()}</span>
      </div>
    `;
	}
	renderTitle() {
		let { name: e, status: t } = this.dashboard;
		return P`
      <span class="dashboard-card-title">
        ${this.renaming ? P`
                <input
                  class="dashboard-rename-input"
                  aria-label=${A.gallery.renameField(e)}
                  .value=${this.draftName}
                  @input=${this.onRenameInput}
                  @keydown=${this.onRenameKeyDown}
                  @blur=${this.commitRename}
                />
              ` : P`
                <strong>${e}</strong>
              `}
        <span class=${`status ${t}`}>
          ${A.dashboardStatus[t]}
        </span>
      </span>
    `;
	}
	resolutionLabel() {
		let { width: e, height: t, rotation: n } = this.dashboard.display, r = A.common.size(e, t);
		return n === 0 ? r : `${r} · ${n}°`;
	}
	modeLabel() {
		return this.dashboard.mode === "basic" ? A.basic.badgeBasic : A.basic.badgeAdvanced;
	}
	renderPaletteDots() {
		let { palette: e } = this.dashboard.display;
		return P`
      <span
        class="palette-dots"
        role="img"
        aria-label=${go[e]}
        title=${go[e]}
      >
        ${_o[e].map((e) => P`
            <i style=${V({ background: e })}></i>
          `)}
      </span>
    `;
	}
	renderMenu() {
		return this.menuOpen ? P`
      <ods-context-menu
        class="dashboard-menu"
        id=${this.menuId}
        label=${A.gallery.menuFor(this.dashboard.name)}
        .entries=${PT(this.dashboard)}
        @menu-select=${this.onMenuSelect}
        @menu-close=${this.toggleMenu}
      ></ods-context-menu>
    ` : F;
	}
	render() {
		let e = this.dashboard;
		return P`
      <article class=${Bx({
			"dashboard-card": !0,
			"menu-open": this.menuOpen
		})} data-dashboard-id=${e.id}>
        ${this.renderMiniature()}
        <div class="dashboard-card-copy">
          ${this.renderTitle()}
          <small>
            ${A.gallery.updated(uh(e, this.language))}
          </small>
        </div>
        <button
          class="dashboard-card-open"
          aria-label=${A.gallery.open(e.name)}
          @click=${this.open}
        ></button>
        <button
          class="dashboard-menu-trigger"
          aria-label=${A.gallery.actionsFor(e.name)}
          aria-haspopup="menu"
          aria-controls=${this.menuId}
          aria-expanded=${this.menuOpen}
          @click=${this.toggleMenu}
        >
          <ha-icon icon="mdi:dots-horizontal"></ha-icon>
        </button>
        ${this.renderMenu()}
      </article>
    `;
	}
};
q([R({ attribute: !1 })], FT.prototype, "dashboard", void 0), q([R()], FT.prototype, "language", void 0), q([R({ type: Boolean })], FT.prototype, "menuOpen", void 0), q([R({ type: Boolean })], FT.prototype, "renaming", void 0), q([R()], FT.prototype, "picture", void 0), q([R()], FT.prototype, "draftName", void 0), q([B(".dashboard-card")], FT.prototype, "box", void 0), q([B(".dashboard-rename-input")], FT.prototype, "renameInput", void 0), q([B(".dashboard-menu-trigger")], FT.prototype, "menuTrigger", void 0), FT = q([L("ods-dashboard-card")], FT);
//#endregion
//#region src/ods-gallery.ts
var X = class extends I {
	constructor(...e) {
		super(...e), this.dashboards = [], this.brokenDashboards = [], this.pictures = /* @__PURE__ */ new Map(), this.error = "", this.saving = !1, this.searchText = "", this.sort = "updated", this.menuDashboardId = "", this.brokenDashboardId = "", this.boxesOnScreen = /* @__PURE__ */ new Set(), this.screen = new IntersectionObserver((e) => this.onScreenChange(e)), this.seen = [], this.onOutsidePointerDown = (e) => {
			this.menuDashboardId && (e.composedPath().some((e) => e instanceof HTMLElement && (e.classList.contains("dashboard-menu") || e.classList.contains("dashboard-menu-trigger"))) || (this.menuDashboardId = ""));
		}, this.onKeyDown = (e) => {
			e.key === "Escape" && (this.brokenDashboardId ? (this.closeBroken(), e.stopPropagation()) : this.dialog && (U(this, "dashboard-dialog-close"), e.stopPropagation()));
		};
	}
	static {
		this.styles = [
			W,
			G,
			_x,
			N`
      :host {
        display: contents;
      }
      .dashboard-library {
        height: 100%;
        overflow: auto;
        padding: clamp(22px, 4vw, 48px);
        background: var(--primary-background-color, #f5f7f8);
        outline-offset: -2px;
      }
      .dashboard-library-header,
      .dashboard-library-tools,
      .dashboard-grid,
      .dashboard-library > ha-alert {
        width: min(1180px, 100%);
        margin-inline: auto;
      }
      .dashboard-library-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 18px;
        margin-bottom: 24px;
      }
      .dashboard-library-header h1 {
        margin: 0;
        font-size: 25px;
        letter-spacing: -0.025em;
      }
      .dashboard-library-header p {
        margin: 5px 0 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
      .dashboard-library-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      /* A block, not an inline box: an inline one sits on the bottom edge of its icon and
         carries the text above the middle of the button. */
      .dashboard-new-button-label {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        line-height: 1;
      }
      .dashboard-new-button-label ha-icon {
        width: 17px;
        height: 17px;
        line-height: 1;
        --mdc-icon-size: 17px;
      }
      .dashboard-library-tools {
        display: grid;
        grid-template-columns: minmax(220px, 1fr) auto;
        gap: 10px;
        margin-bottom: 18px;
      }
      .dashboard-search,
      .dashboard-sort {
        min-height: 40px;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 12px;
        border: 1px solid var(--studio-border);
        border-radius: 10px;
        background: var(--studio-surface);
      }
      .dashboard-search ha-icon {
        width: 17px;
        color: var(--studio-muted);
      }
      .dashboard-search input {
        width: 100%;
        border: 0;
        outline: 0;
        background: transparent;
      }
      .dashboard-sort span {
        color: var(--studio-muted);
        font-size: 11px;
      }
      .dashboard-sort select {
        min-width: 130px;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: 12px;
      }
      .dashboard-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 16px;
        align-items: stretch;
      }
      .dashboard-add-card {
        display: grid;
        place-items: center;
        align-content: center;
        gap: 10px;
        border-style: dashed;
        color: var(--studio-muted);
        box-shadow: none;
      }
      .dashboard-add-card ha-icon {
        width: 38px;
        height: 38px;
        display: grid;
        place-items: center;
        padding: 9px;
        border-radius: 10px;
        color: var(--studio-accent);
        background: var(--studio-accent-soft);
        line-height: 1;
        --mdc-icon-size: 20px;
      }
      .dashboard-add-card strong {
        color: var(--studio-text);
        font-size: 13px;
      }
      .dashboard-no-results {
        min-height: 236px;
        display: grid;
        place-items: center;
        align-content: center;
        gap: 8px;
        color: var(--studio-muted);
        text-align: center;
      }
      .dashboard-no-results ha-icon {
        width: 30px;
        height: 30px;
      }
      .dashboard-no-results strong {
        color: var(--studio-text);
      }
      .dashboard-no-results span {
        font-size: 12px;
      }
      .dashboard-first {
        gap: 12px;
        padding: 24px 16px;
      }
      .dashboard-first strong {
        font-size: 18px;
      }
      .dashboard-first span {
        font-size: 13px;
      }
      .dashboard-first ha-button {
        --ha-button-height: 48px;
        margin-top: 6px;
      }
      .dashboard-delete-content {
        padding: 8px 22px 22px;
        color: var(--studio-muted);
        font-size: 13px;
        line-height: 1.5;
      }
      .dashboard-delete-content p {
        margin: 0;
      }
      .dashboard-delete-content p + p {
        margin-top: 8px;
      }
      .dashboard-delete-content strong {
        color: var(--studio-text);
      }
      @media (max-width: 600px) {
        .dashboard-library {
          padding: 18px 12px;
        }
        .dashboard-library-header,
        .dashboard-library-actions {
          flex-wrap: wrap;
        }
        .dashboard-library-tools {
          grid-template-columns: 1fr;
        }
        .dashboard-sort {
          justify-content: space-between;
        }
        .dashboard-grid {
          grid-template-columns: 1fr;
        }
      }
    `
		];
	}
	get language() {
		return this.hass?.language || "en";
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("keydown", this.onKeyDown), window.addEventListener("pointerdown", this.onOutsidePointerDown), this.hasUpdated && this.watchCards();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), window.removeEventListener("keydown", this.onKeyDown), window.removeEventListener("pointerdown", this.onOutsidePointerDown), this.screen.disconnect(), this.boxesOnScreen.clear();
	}
	updated() {
		this.watchCards();
	}
	async watchCards() {
		let e = [...this.cards];
		if (await Promise.all(e.map((e) => e.updateComplete)), this.isConnected) {
			for (let { box: t } of e) t && this.screen.observe(t);
			this.reportSeen();
		}
	}
	onScreenChange(e) {
		for (let { target: t, isIntersecting: n } of e) n ? this.boxesOnScreen.add(t) : this.boxesOnScreen.delete(t), t.isConnected || this.screen.unobserve(t);
		this.reportSeen();
	}
	reportSeen() {
		let e = [...this.cards].filter(({ box: e }) => e && this.boxesOnScreen.has(e)).map(({ dashboard: e }) => e.id);
		e.join() !== this.seen.join() && (this.seen = e, U(this, "dashboards-seen", { dashboardIds: e }));
	}
	focus() {
		this.page && zh(this.page);
	}
	clearSearch() {
		this.searchText = "";
	}
	async focusCard(e) {
		await this.updateComplete;
		let t = [...this.renderRoot.querySelectorAll("ods-dashboard-card, ods-broken-card")].find(({ dashboard: t }) => t.id === e);
		await t?.updateComplete, t?.focus({ preventScroll: !0 });
	}
	openSettings() {
		U(this, "settings-open");
	}
	importFile() {
		U(this, "dashboard-new-from-file");
	}
	onSearchInput(e) {
		this.searchText = Eh(e);
	}
	onSortChange(e) {
		this.sort = Eh(e) === "name" ? "name" : "updated";
	}
	onMenuToggle(e) {
		e.stopPropagation();
		let { dashboardId: t } = e.detail;
		this.menuDashboardId = this.menuDashboardId === t ? "" : t;
	}
	closeMenu() {
		this.menuDashboardId = "";
	}
	openBroken(e) {
		this.brokenDashboardId = e.detail.dashboardId;
	}
	closeBroken() {
		this.brokenDashboardId = "";
	}
	get namedBroken() {
		return this.brokenDashboards.map((e) => ({
			...e,
			name: e.name || A.gallery.broken.unnamed
		}));
	}
	countLabel() {
		let e = A.gallery.count(this.dashboards.length), t = this.brokenDashboards.length;
		return t === 0 ? e : `${e} · ${A.gallery.broken.count(t)}`;
	}
	renderCard(e) {
		let t = this.dialog === "rename" && this.draft?.id === e.id;
		return P`
      <ods-dashboard-card
        .dashboard=${e}
        .language=${this.language}
        .picture=${this.pictures.get(e.id) ?? ""}
        .menuOpen=${this.menuDashboardId === e.id}
        .renaming=${t}
        .draftName=${this.draft?.name ?? e.name}
        @dashboard-menu-toggle=${this.onMenuToggle}
        @dashboard-menu-action=${this.closeMenu}
      ></ods-dashboard-card>
    `;
	}
	renderBrokenCard(e) {
		return P`
      <ods-broken-card
        .dashboard=${e}
        .language=${this.language}
        @broken-dashboard-open=${this.openBroken}
      ></ods-broken-card>
    `;
	}
	renderBrokenDialog() {
		let e = this.namedBroken.find((e) => e.id === this.brokenDashboardId);
		return e ? P`
      <ods-broken-dialog
        .dashboard=${e}
        .saving=${this.saving}
        .error=${this.failureInDialog}
        @broken-dashboard-close=${this.closeBroken}
        @broken-dashboard-versions=${this.closeBroken}
        @broken-dashboard-delete=${this.closeBroken}
      ></ods-broken-dialog>
    ` : F;
	}
	renderDeleteDialog() {
		return this.dialog !== "delete" || !this.deleting ? F : P`
      <ha-dialog
        .open=${!0}
        width="small"
        header-title=${A.gallery.deleteTitle}
        @closed=${() => U(this, "dashboard-dialog-close")}
      >
        <div class="dashboard-delete-content">
          ${this.renderError(this.failureInDialog)}
          <p>
            <strong>${this.deleting.name}</strong>
            ${A.gallery.deleteBody}
          </p>
          <p>${A.gallery.deleteWarning}</p>
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            appearance="plain"
            @click=${() => U(this, "dashboard-dialog-close")}
          >
            ${A.common.cancel}
          </ha-button>
          <ha-button
            slot="primaryAction"
            variant="danger"
            appearance="filled"
            .disabled=${this.saving}
            @click=${() => U(this, "dashboard-delete-confirm")}
          >
            ${this.saving ? A.gallery.deleting : A.gallery.deleteAction}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
	}
	get dialogDashboardId() {
		return this.dialog === "delete" ? this.deleting?.id ?? "" : this.brokenDashboards.some(({ id: e }) => e === this.brokenDashboardId) ? this.brokenDashboardId : "";
	}
	get failureInDialog() {
		return this.failure?.dashboardId === this.dialogDashboardId ? this.failure.message : "";
	}
	get failureOnPage() {
		return this.failureInDialog ? "" : this.failure?.message ?? "";
	}
	renderError(e) {
		return e ? P`
      <ha-alert alert-type="error">${e}</ha-alert>
    ` : F;
	}
	renderNothing() {
		if (this.dashboards.length + this.brokenDashboards.length > 0) return P`
        <div class="dashboard-no-results">
          <ha-icon icon="mdi:magnify"></ha-icon>
          <strong>${A.gallery.noResults}</strong>
          <span>${A.gallery.noResultsHint}</span>
        </div>
      `;
		let e = A.guide;
		return P`
      <div class="dashboard-no-results dashboard-first">
        <strong>${e.emptyTitle}</strong>
        <span>${e.emptyHint}</span>
        <ha-button
          appearance="filled"
          size="large"
          @click=${() => U(this, "guide-open")}
        >
          ${e.start}
        </ha-button>
      </div>
    `;
	}
	render() {
		let e = Im(this.dashboards, this.searchText, this.sort, this.language), t = Im(this.namedBroken, this.searchText, this.sort, this.language);
		return P`
      <main class="dashboard-library">
        <header class="dashboard-library-header">
          <div>
            <h1>${A.gallery.title}</h1>
            <p>${this.countLabel()}</p>
          </div>
          <div class="dashboard-library-actions">
            <ha-button
              class="dashboard-settings-button"
              appearance="plain"
              aria-label=${A.settings.open}
              @click=${this.openSettings}
            >
              <span class="dashboard-new-button-label">
                <ha-icon icon="mdi:cog-outline"></ha-icon>
                <span>${A.gallery.settings}</span>
              </span>
            </ha-button>
            <ha-button
              class="dashboard-import-button"
              appearance="plain"
              title=${A.gallery.importTitle}
              @click=${this.importFile}
            >
              <span class="dashboard-new-button-label">
                <ha-icon icon="mdi:upload"></ha-icon>
                <span>${A.gallery.importDashboard}</span>
              </span>
            </ha-button>
            <ha-button
              class="dashboard-new-button"
              appearance="filled"
              aria-label=${A.gallery.newDashboard}
              @click=${() => U(this, "dashboard-new")}
            >
              <span class="dashboard-new-button-label">
                <ha-icon icon="mdi:plus"></ha-icon>
                <span>${A.gallery.newDashboard}</span>
              </span>
            </ha-button>
          </div>
        </header>
        ${this.renderError(this.error)} ${this.renderError(this.failureOnPage)}
        <section
          class="dashboard-library-tools"
          aria-label=${A.gallery.filters}
        >
          <label class="dashboard-search">
            <ha-icon icon="mdi:magnify"></ha-icon>
            <input
              type="search"
              aria-label=${A.gallery.search}
              placeholder=${A.gallery.searchPlaceholder}
              .value=${this.searchText}
              @input=${this.onSearchInput}
            />
          </label>
          <label class="dashboard-sort">
            <span>${A.gallery.sort}</span>
            <select
              aria-label=${A.gallery.sortDashboards}
              .value=${this.sort}
              @change=${this.onSortChange}
            >
              <option value="updated">${A.gallery.sortUpdated}</option>
              <option value="name">${A.gallery.sortName}</option>
            </select>
          </label>
        </section>
        <section
          class="dashboard-grid"
          aria-label=${A.gallery.savedDashboards}
        >
          <button
            class="dashboard-add-card"
            aria-label=${A.gallery.addDashboard}
            @click=${() => U(this, "dashboard-new")}
          >
            <ha-icon icon="mdi:plus"></ha-icon>
            <strong>${A.gallery.newDashboard}</strong>
          </button>
          ${t.map((e) => this.renderBrokenCard(e))}
          ${e.map((e) => this.renderCard(e))}
          ${e.length + t.length === 0 ? this.renderNothing() : F}
        </section>
      </main>
      ${this.renderDeleteDialog()} ${this.renderBrokenDialog()}
    `;
	}
};
q([R({ attribute: !1 })], X.prototype, "dashboards", void 0), q([R({ attribute: !1 })], X.prototype, "brokenDashboards", void 0), q([R({ attribute: !1 })], X.prototype, "pictures", void 0), q([R({ attribute: !1 })], X.prototype, "hass", void 0), q([R()], X.prototype, "error", void 0), q([R({ attribute: !1 })], X.prototype, "failure", void 0), q([R({ type: Boolean })], X.prototype, "saving", void 0), q([R()], X.prototype, "dialog", void 0), q([R({ attribute: !1 })], X.prototype, "draft", void 0), q([R({ attribute: !1 })], X.prototype, "deleting", void 0), q([z()], X.prototype, "searchText", void 0), q([z()], X.prototype, "sort", void 0), q([z()], X.prototype, "menuDashboardId", void 0), q([z()], X.prototype, "brokenDashboardId", void 0), q([B(".dashboard-library")], X.prototype, "page", void 0), q([ap("ods-dashboard-card")], X.prototype, "cards", void 0), X = q([L("ods-gallery")], X);
//#endregion
//#region src/ods-starter-picker.ts
var IT = "", LT = (e) => {
	let t = A.basic;
	return {
		value: e.id,
		icon: e.icon,
		title: e.name,
		hint: e.description,
		tag: e.mode === "basic" ? t.basic : t.advanced,
		picture: e.picture ?? void 0
	};
}, RT = () => ({
	value: IT,
	icon: "mdi:selection",
	title: A.starters.empty,
	hint: A.starters.emptyHint
}), zT = class extends I {
	constructor(...e) {
		super(...e), this.language = "en", this.withoutEmpty = !1, this.gone = "", this.offers = new wy((e) => this.ask(e), () => this.takeOffers());
	}
	static {
		this.styles = [W, N`
      :host {
        display: grid;
        gap: var(--ha-space-2, 8px);
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
    `];
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.offers.leave();
	}
	updated(e) {
		!(e.has("display") || e.has("language")) || !this.hass || (Pm(this.display) ? this.offers.clear() : this.offers.update(Sy(this)));
	}
	ask(e) {
		return this.hass ? u_(this.hass, e) : Promise.resolve([]);
	}
	takeOffers() {
		let { starters: e = [] } = this.offers, t = this.wanted ?? this.starter, n = Ty(e, t, this.withoutEmpty);
		this.gone = t && n?.id !== t.id ? t.name : "", this.requestUpdate(), n !== this.starter && U(this, "starter-pick", { starter: n });
	}
	onChoose(e) {
		e.stopPropagation();
		let { value: t } = e.detail;
		this.gone = "";
		let n = this.offers.starters?.find(({ id: e }) => e === t);
		this.wanted = n, U(this, "starter-pick", { starter: n });
	}
	get notice() {
		let e = A.starters;
		if (this.offers.failed) return e.failed;
		if (this.withoutEmpty && !this.offers.starters) return e.loading;
		let t = this.offers.starters?.length === 0;
		return this.gone ? t ? `${e.gone(this.gone)} ${e.nothingFits}` : e.gone(this.gone) : t ? e.nothingFits : "";
	}
	render() {
		let { starters: e = [] } = this.offers;
		return P`
      <ods-choice-tiles
        pictures
        .tiles=${[...this.withoutEmpty ? [] : [RT()], ...e.map(LT)]}
        .value=${this.starter?.id ?? IT}
        .label=${A.starters.title}
        @tile-choose=${this.onChoose}
      ></ods-choice-tiles>
      <div aria-live="polite">
        ${this.notice ? P`
                <p>${this.notice}</p>
              ` : F}
      </div>
    `;
	}
};
q([R({ attribute: !1 })], zT.prototype, "hass", void 0), q([R({ attribute: !1 })], zT.prototype, "display", void 0), q([R()], zT.prototype, "language", void 0), q([R({ attribute: !1 })], zT.prototype, "starter", void 0), q([R({
	type: Boolean,
	attribute: "without-empty"
})], zT.prototype, "withoutEmpty", void 0), q([z()], zT.prototype, "gone", void 0), zT = q([L("ods-starter-picker")], zT);
//#endregion
//#region src/ods-guide-dialog.ts
var BT = "/config/integrations/dashboard", VT = {
	width: 380,
	height: 260
}, HT = class extends I {
	constructor(...e) {
		super(...e), this.devices = [], this.unavailable = [], this.modal = new iC(this, () => this.close(), { staysOnClickBeside: !0 }), this.shownPart = "";
	}
	static {
		this.styles = [
			W,
			G,
			nC,
			rC,
			N`
      .scrim {
        padding: clamp(8px, 3vw, 20px);
      }
      /* Only the content scrolls, so that the buttons stay in view. */
      .dialog {
        display: flex;
        flex-direction: column;
        width: min(720px, 100%);
        max-height: 100%;
        overflow: hidden;
      }
      .dialog > header {
        gap: 12px;
      }
      .dialog h2:focus {
        outline: none;
      }
      .dialog h2 .eyebrow {
        margin-bottom: 4px;
      }
      .body {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        /* Without this the drawing of the display shrinks where the height is small. */
        grid-auto-rows: max-content;
        align-content: start;
        gap: 14px;
        overflow: auto;
        padding: 4px 20px 18px;
        font-size: 13px;
        line-height: 1.5;
      }
      p {
        margin: 0;
        overflow-wrap: anywhere;
      }
      .hint,
      .status {
        color: var(--studio-muted);
      }
      .status:not(:empty) {
        padding: 10px 20px;
        border-top: 1px solid var(--studio-border);
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
        margin-top: 8px;
      }
      a {
        color: var(--studio-accent);
        font-weight: 500;
      }
      .sending {
        display: grid;
        grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
        gap: 18px;
      }
      .picture {
        display: grid;
        align-content: start;
        gap: 10px;
      }
      .picture ods-display-preview {
        padding: 10px;
        border: 1px solid var(--studio-border);
        border-radius: 11px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .facts {
        display: grid;
        align-content: start;
        justify-items: start;
        gap: 12px;
      }
      .facts strong {
        font-size: 16px;
        overflow-wrap: anywhere;
      }
      ha-button .label {
        display: block;
        max-width: min(320px, 70vw);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      @media (max-width: 600px) {
        .sending {
          grid-template-columns: minmax(0, 1fr);
        }
        .body {
          padding-inline: 14px;
        }
        .dialog > header {
          padding-inline: 14px;
        }
        .dialog footer {
          padding: 10px 14px;
        }
      }
    `
		];
	}
	updated() {
		let { step: e, stored: t, displayRound: n } = this.guide, r = [
			e,
			fb(this.guide),
			t?.id,
			e === "display" && [n, this.missesDisplays]
		].join();
		r !== this.shownPart && (this.shownPart = r, this.focusHeading());
	}
	focusHeading() {
		this.renderRoot.querySelector("h2")?.focus();
	}
	close() {
		U(this, "guide-close");
	}
	press(e, t) {
		(t === "send" || t === "keep") && e.detail > 1 || (U(this, "guide-action", { action: t }), t === "redraw" && this.focusHeading());
	}
	get heading() {
		let e = A.guide, { step: t, draft: n, stored: r, result: i, isSendUnsure: a } = this.guide;
		return t === "display" ? e.pickDisplay : t === "starter" ? e.pickContent : t === "sources" ? A.starters.chooseSources : a ? e.maybeSent : i ? e.saved : r && !fb(this.guide) ? e.notSent : n.display.deviceId ? e.send : e.keep;
	}
	get deviceName() {
		let { deviceId: e } = this.guide.draft.display;
		return this.devices.find(({ id: t }) => t === e)?.name ?? "";
	}
	get displayName() {
		let { width: e, height: t } = this.guide.draft.display, n = A.common.sizeInPixels(e, t);
		return this.deviceName ? `${this.deviceName}, ${n}` : n;
	}
	get status() {
		let e = A.guide, { work: t, found: n } = this.guide;
		return t === "looking" ? e.looking : t === "drawing" ? e.drawing : t === "storing" ? e.storing : t === "sending" ? e.sending(this.deviceName) : n ? n.length > 0 ? e.found(n.join(", ")) : e.nothingNew : "";
	}
	get missesDisplays() {
		return this.devices.length === 0 || this.unavailable.length > 0;
	}
	renderMissingDisplays() {
		let { unavailable: e, devices: t } = this;
		if (!this.missesDisplays) return F;
		let n = A.guide;
		return P`
      <ha-alert alert-type="info">
        <p>${e.length > 0 ? n.unavailable(e.join(", ")) : n.noDisplay}</p>
        <div class="actions">
          <a href=${BT}>${n.openIntegrations}</a>
          ${this.renderAction({ action: "look-again" })}
        </div>
      </ha-alert>
      ${t.length === 0 ? P`
              <p class="hint">${n.sizeHint}</p>
            ` : F}
    `;
	}
	renderDisplay() {
		let { draft: e, displayRound: t } = this.guide, n = P`
      <ods-display-picker
        .hass=${this.hass}
        .display=${e.display}
        .devices=${this.devices}
      ></ods-display-picker>
    `;
		return P`
      ${this.renderMissingDisplays()} ${Zx(t, n)}
    `;
	}
	renderStarters() {
		let { draft: e, starter: t } = this.guide, n = A.guide;
		return P`
      <p>${n.contentFor(this.displayName)}</p>
      <p class="hint">${n.contentHint}</p>
      <ods-starter-picker
        without-empty
        .hass=${this.hass}
        .display=${e.display}
        .language=${e.language}
        .starter=${t}
      ></ods-starter-picker>
    `;
	}
	renderSources() {
		let { questions: e, choices: t, work: n } = this.guide;
		return P`
      <ods-import-entities
        .hass=${this.hass}
        .questions=${e?.entities}
        .missingWidgets=${e?.report.missingWidgets ?? []}
        .entities=${t.entities}
        .slots=${t.slots}
        .busy=${n === "reading"}
      ></ods-import-entities>
    `;
	}
	renderPicture() {
		let { draft: e, picture: t } = this.guide, { width: n, height: r, rotation: i, background: a } = e.display;
		return P`
      <div class="picture">
        <ods-display-preview
          .width=${n}
          .height=${r}
          .rotation=${i}
          .background=${a}
          .box=${VT}
          .picture=${t?.imageUrl ?? ""}
        ></ods-display-preview>
        ${Sb(this.guide) ? this.renderAction({ action: "redraw" }) : F}
      </div>
    `;
	}
	renderPrompts() {
		let { picture: e, result: t, isSendUnsure: n } = this.guide, r = e?.sourcePrompts ?? [], i = t !== void 0 && !n;
		return r.length === 0 || i ? F : P`
      <p>${A.guide.withoutSource(r.join(", "))}</p>
      ${Cb(this.guide) ? this.renderAction({ action: "choose-sources" }) : F}
    `;
	}
	renderResult() {
		let { result: e } = this.guide;
		return e ? P`
      <ha-alert alert-type=${e.type}>${e.text}</ha-alert>
    ` : F;
	}
	renderDestination() {
		let { draft: e, result: t } = this.guide, n = A.guide;
		return t ? F : P`
      <p>
        ${e.display.deviceId ? n.goesTo(this.deviceName) : n.noDestination}
      </p>
    `;
	}
	renderRefreshing() {
		return this.guide.draft.display.deviceId ? P`
      <p class="hint">${A.guide.refreshing}</p>
    ` : F;
	}
	renderSend() {
		let { prepared: e } = this.guide;
		return P`
      ${this.renderResult()}
      <div class="sending">
        ${this.renderPicture()}
        <div class="facts">
          <strong>${e?.name}</strong>
          ${this.renderDestination()} ${this.renderPrompts()}
          ${this.renderRefreshing()}
        </div>
      </div>
    `;
	}
	renderStep() {
		switch (this.guide.step) {
			case "display": return this.renderDisplay();
			case "starter": return this.renderStarters();
			case "sources": return this.renderSources();
			case "send": return this.renderSend();
		}
	}
	renderError() {
		let { error: e } = this.guide;
		return e ? P`
      <ha-alert alert-type="error">${e}</ha-alert>
    ` : F;
	}
	labelOf(e) {
		let { back: t, next: n, skip: r } = A.importDialog.entities, i = A.guide.actions;
		return {
			"without-display": i.withoutDisplay,
			back: t,
			next: n,
			empty: i.empty,
			"skip-sources": r,
			keep: i.keep,
			send: i.send(this.deviceName),
			"try-again": i.tryAgain,
			open: i.open,
			done: i.done,
			"look-again": A.guide.lookAgain,
			"choose-sources": i.chooseSources,
			redraw: i.tryAgain
		}[e];
	}
	renderAction({ action: e, isMain: t = !1, isDisabled: n = !1 }) {
		return P`
      <ha-button
        appearance=${t ? "filled" : "plain"}
        .disabled=${n}
        @click=${(t) => this.press(t, e)}
      >
        <span class="label">${this.labelOf(e)}</span>
      </ha-button>
    `;
	}
	render() {
		let { guide: e } = this;
		return P`
      <dialog class="scrim" tabindex="-1" aria-labelledby="guide-title">
        <section class="dialog">
          <header>
            <h2 id="guide-title" tabindex="-1">
              <span class="eyebrow">
                ${A.guide.step(db(e), 3)}
              </span>
              ${this.heading}
            </h2>
            <button
              class="icon-button"
              aria-label=${A.common.close}
              title=${A.common.close}
              @click=${this.close}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          <div class="body">${this.renderError()} ${this.renderStep()}</div>
          <p class="status" role="status" .textContent=${this.status}></p>
          <footer>
            ${Eb(e).map((e) => this.renderAction(e))}
          </footer>
        </section>
      </dialog>
    `;
	}
};
q([R({ attribute: !1 })], HT.prototype, "hass", void 0), q([R({ attribute: !1 })], HT.prototype, "guide", void 0), q([R({ attribute: !1 })], HT.prototype, "devices", void 0), q([R({ attribute: !1 })], HT.prototype, "unavailable", void 0), HT = q([L("ods-guide-dialog")], HT);
//#endregion
//#region src/ods-layout-picker.ts
var UT = {
	width: 56,
	height: 40
}, WT = 3, GT = 22, KT = (e) => {
	let t = Math.min(UT.width / e.width, UT.height / e.height);
	return {
		width: Math.round(Math.max(e.width * t, GT)),
		height: Math.round(Math.max(e.height * t, GT))
	};
}, qT = class extends I {
	constructor(...e) {
		super(...e), this.focusedId = "";
	}
	static {
		this.styles = [W, N`
      :host {
        display: block;
      }
      .layouts {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(70px, 1fr));
        gap: var(--ha-space-2, 8px);
      }
      button {
        min-width: 0;
        display: grid;
        grid-template-rows: 40px auto;
        justify-items: center;
        gap: 5px;
        padding: 7px 4px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font-size: 11px;
        line-height: 1.25;
        overflow-wrap: anywhere;
      }
      button:hover {
        border-color: var(--studio-accent);
      }
      button:focus-visible {
        outline: 2px solid var(--studio-accent);
        outline-offset: 2px;
      }
      button[aria-checked="true"] {
        border-color: var(--studio-accent);
        box-shadow: inset 0 0 0 1px var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      svg {
        align-self: center;
      }
      rect {
        fill: color-mix(in srgb, var(--studio-text) 16%, transparent);
        stroke: var(--studio-muted);
      }
      button[aria-checked="true"] rect {
        fill: color-mix(in srgb, var(--studio-accent) 35%, transparent);
        stroke: var(--studio-accent);
      }
    `];
	}
	get offered() {
		return Iv(this.space, this.layout.gap, this.layout);
	}
	tabStop(e, t) {
		let n = e.map(({ id: e }) => e);
		return [this.focusedId, t].find((e) => e && n.includes(e)) ?? n[0];
	}
	onFocus(e) {
		this.focusedId = e;
	}
	onFocusOut(e) {
		let t = e.relatedTarget;
		t instanceof Node && this.renderRoot.contains(t) || (this.focusedId = "");
	}
	onKeyDown(e) {
		let { currentTarget: t } = e;
		t instanceof Element && Tw(e, t);
	}
	pick(e) {
		U(this, "ready-made-pick", { layout: e });
	}
	renderRegion(e, t, n) {
		let r = (n.width + WT) / t.columns, i = (n.height + WT) / t.rows;
		return Ff`
      <rect
        x=${e.column * r + .5}
        y=${e.row * i + .5}
        width=${e.columnSpan * r - WT - 1}
        height=${e.rowSpan * i - WT - 1}
        rx="2"
      ></rect>
    `;
	}
	renderPicture(e) {
		let t = KT(this.space);
		return P`
      <svg width=${t.width} height=${t.height} aria-hidden="true">
        ${e.regions.map((n) => this.renderRegion(n, e, t))}
      </svg>
    `;
	}
	renderLayout(e, t, n) {
		return P`
      <button
        type="button"
        role="radio"
        data-layout=${e.id}
        aria-checked=${t ? "true" : "false"}
        tabindex=${n ? "0" : "-1"}
        @focus=${() => this.onFocus(e.id)}
        @click=${() => this.pick(e)}
      >
        ${this.renderPicture(e)}
        <span>${jv(e.id)}</span>
      </button>
    `;
	}
	render() {
		let { offered: e } = this, t = Nv(this.layout)?.id, n = this.tabStop(e, t);
		return P`
      <div
        class="layouts"
        role="radiogroup"
        aria-label=${A.basic.readyMadeHeading}
        @keydown=${this.onKeyDown}
        @focusout=${this.onFocusOut}
      >
        ${pT(e, ({ id: e }) => e, (e) => this.renderLayout(e, e.id === t, e.id === n))}
      </div>
    `;
	}
};
q([R({ attribute: !1 })], qT.prototype, "space", void 0), q([R({ attribute: !1 })], qT.prototype, "layout", void 0), q([z()], qT.prototype, "focusedId", void 0), qT = q([L("ods-layout-picker")], qT);
//#endregion
//#region src/ods-layout-panel.ts
var JT = (e) => e === "columns" || e === "rows" || e === "gap", YT = "padding", XT = 1024, ZT = class extends I {
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: contents;
      }
      .toolbox {
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: auto;
        border-inline-end: 1px solid var(--studio-border);
        background: var(--studio-surface);
      }
      .panel-title {
        min-height: 58px;
        display: flex;
        align-items: center;
        padding: 11px 12px;
      }
      .panel-title h2 {
        margin: 1px 0 0;
        font-size: 15px;
      }
      .section {
        display: grid;
        gap: var(--ha-space-2, 8px);
        padding: var(--ha-space-1, 4px) var(--ha-space-3, 12px)
          var(--ha-space-4, 16px);
      }
      .section h3 {
        margin: 0;
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ha-space-2, 8px);
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .count {
        color: var(--studio-text);
        font-weight: 600;
      }
    `
		];
	}
	withinLimits(e, t) {
		let { minLines: n, maxLines: r, maxGap: i } = this.limits, [a, o] = e === "gap" ? [0, i] : [n, r];
		return S(Math.round(t), a, o);
	}
	onFieldChange(e) {
		e.stopPropagation();
		let { key: t, value: n } = e.detail, r = Number(n);
		n === "" || !Number.isFinite(r) || (JT(t) && U(this, "grid-change", { [t]: this.withinLimits(t, r) }), t === YT && U(this, "display-number-change", {
			key: YT,
			value: r
		}));
	}
	renderField(e, t, n, r, i) {
		return P`
      <ods-property-field
        .label=${n}
        .fieldKey=${e}
        .value=${t}
        .min=${r}
        .max=${i}
        @field-change=${this.onFieldChange}
      ></ods-property-field>
    `;
	}
	renderReadyMade() {
		return P`
      <div class="section">
        <h3>${A.basic.readyMadeHeading}</h3>
        <ods-layout-picker
          .space=${this.display}
          .layout=${this.layout}
        ></ods-layout-picker>
      </div>
    `;
	}
	renderGrid() {
		let { minLines: e, maxLines: t, maxGap: n } = this.limits, { padding: r } = this.display;
		return P`
      <div class="section">
        <h3>${A.basic.gridHeading}</h3>
        <div class="fields">
          ${this.renderField("columns", this.layout.columns, A.basic.columns, e, t)}
          ${this.renderField("rows", this.layout.rows, A.basic.rows, e, t)}
          ${this.renderField("gap", this.layout.gap, A.basic.gap, 0, n)}
          ${this.renderField(YT, r, A.fields.padding, 0, XT)}
        </div>
      </div>
    `;
	}
	renderRegions() {
		return P`
      <div class="section">
        <h3>${A.basic.regionsHeading}</h3>
        <span class="count">
          ${A.basic.regionCount(C_(this.layout).length)}
        </span>
        <p>${A.basic.regionsHint}</p>
      </div>
    `;
	}
	render() {
		return !this.layout || !this.limits ? F : P`
      <aside class="toolbox">
        <div class="panel-title">
          <div>
            <span class="eyebrow">${A.basic.layoutTitle}</span>
            <h2>${A.basic.layoutHeading}</h2>
          </div>
        </div>
        ${this.renderReadyMade()} ${this.renderGrid()} ${this.renderRegions()}
      </aside>
    `;
	}
};
q([R({ attribute: !1 })], ZT.prototype, "layout", void 0), q([R({ attribute: !1 })], ZT.prototype, "limits", void 0), q([R({ attribute: !1 })], ZT.prototype, "display", void 0), ZT = q([L("ods-layout-panel")], ZT);
//#endregion
//#region src/ods-settings-fonts.ts
var QT = 6, $T = (e, t) => {
	let n = og(e);
	return (n ? A.settings.fonts.errors[n] : void 0) ?? H(e, t);
}, eE = class extends I {
	constructor(...e) {
		super(...e), this.fonts = [], this.error = "", this.busy = !1, this.dragging = !1;
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: block;
      }
      .drop {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 18px;
        padding: 14px 16px;
        border: 1px dashed var(--studio-border);
        border-radius: 12px;
        background: var(--studio-surface);
      }
      .drop.over {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .drop .hint {
        flex: 1;
        color: var(--studio-muted);
        font-size: 12px;
      }
      .drop .hint strong {
        display: block;
        color: var(--studio-text);
        font-size: 13px;
      }
      .list {
        display: grid;
        gap: 10px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .font {
        display: grid;
        grid-template-columns: 300px minmax(0, 1fr) auto;
        align-items: center;
        gap: 16px;
        padding: 12px 16px;
        border: 1px solid var(--studio-border);
        border-radius: 12px;
        background: var(--studio-surface);
      }
      .font ods-font-sample {
        --ods-sample-size: 26px;
      }
      .font .family {
        display: block;
        overflow: hidden;
        font-size: 14px;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .font .file {
        display: block;
        color: var(--studio-muted);
        font: 11px var(--code-font-family, monospace);
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 6px;
      }
      .chip {
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--secondary-background-color, #eef1f2);
        color: var(--studio-muted);
        font-size: 11px;
      }
      .chip.used {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      ha-alert {
        display: block;
        margin-bottom: 14px;
      }
      @media (max-width: 760px) {
        .font {
          grid-template-columns: minmax(0, 1fr) auto;
        }
        .font ods-font-sample {
          grid-column: 1 / -1;
        }
      }
    `
		];
	}
	connectedCallback() {
		super.connectedCallback(), this.refresh();
	}
	async refresh() {
		if (this.hass) try {
			this.show(await p_(this.hass));
		} catch (e) {
			this.error = H(e, A.settings.fonts.loadFailed);
		}
	}
	willUpdate(e) {
		e.has("hass") && this.fonts.length === 0 && this.refresh();
	}
	show(e) {
		this.fonts = e, v_(e);
	}
	async installFile(e) {
		if (this.hass) {
			if (!mg(e.name)) {
				this.error = A.settings.fonts.notFontFile(e.name);
				return;
			}
			if (e.size > 2097152) {
				this.error = A.settings.fonts.errors.invalid_size;
				return;
			}
			try {
				let t = await hg(e);
				this.show(await m_(this.hass, e.name, t));
			} catch (e) {
				this.error = $T(e, A.settings.fonts.installFailed);
			}
		}
	}
	async installFiles(e) {
		if (!(!e || this.busy)) {
			this.error = "", this.busy = !0;
			for (let t of Array.from(e)) await this.installFile(t);
			this.busy = !1;
		}
	}
	onFilesChosen(e) {
		let t = e.target;
		t instanceof HTMLInputElement && this.installFiles(t.files).then(() => {
			t.value = "";
		});
	}
	chooseFiles() {
		this.renderRoot.querySelector("input[type=file]")?.click();
	}
	onDragOver(e) {
		e.preventDefault(), this.dragging = !0;
	}
	onDragLeave() {
		this.dragging = !1;
	}
	onDrop(e) {
		e.preventDefault(), this.dragging = !1, this.installFiles(e.dataTransfer?.files ?? null);
	}
	askToRemove(e) {
		this.removing = e;
	}
	cancelRemoval() {
		this.removing = void 0;
	}
	async confirmRemoval() {
		let e = this.removing;
		if (this.removing = void 0, !(!e || !this.hass)) {
			this.error = "";
			try {
				this.show(await h_(this.hass, e.name, !0));
			} catch (e) {
				this.error = $T(e, A.settings.fonts.removeFailed);
			}
		}
	}
	removalBody(e) {
		if (e.usedBy.length === 0) return A.settings.fonts.removeUnusedBody;
		let t = e.usedBy.slice(0, QT).map((e) => e.name).join(", "), n = e.usedBy.length - QT;
		return A.settings.fonts.removeUsedBody(e.usedBy.length, n > 0 ? `${t}, +${n}` : t);
	}
	renderDrop() {
		return P`
      <div
        class="drop ${this.dragging ? "over" : ""}"
        @dragover=${this.onDragOver}
        @dragleave=${this.onDragLeave}
        @drop=${this.onDrop}
      >
        <ha-icon icon="mdi:file-upload-outline"></ha-icon>
        <span class="hint">
          <strong>${A.settings.fonts.dropHint}</strong>
          ${A.settings.fonts.limit(gg(pg))}
        </span>
        <ha-button
          appearance="filled"
          .disabled=${this.busy}
          @click=${this.chooseFiles}
        >
          ${this.busy ? A.settings.fonts.installing : A.settings.fonts.install}
        </ha-button>
        <input
          type="file"
          accept=${fg}
          multiple
          hidden
          aria-label=${A.settings.fonts.install}
          @change=${this.onFilesChosen}
        />
      </div>
    `;
	}
	renderUsage(e) {
		return e.usedBy.length === 0 ? P`
        <span class="chip">${A.settings.fonts.unused}</span>
      ` : P`
      <span class="chip used" title=${e.usedBy.map((e) => e.name).join(", ")}>
        ${A.settings.fonts.usedIn(e.usedBy.length)}
      </span>
    `;
	}
	renderAction(e) {
		if (e.bundled) return P`
        <span class="chip">${A.settings.fonts.bundled}</span>
      `;
		let t = A.settings.fonts.remove(e.name);
		return P`
      <button
        type="button"
        class="icon-button"
        title=${t}
        aria-label=${t}
        @click=${() => this.askToRemove(e)}
      >
        <ha-icon icon="mdi:delete-outline"></ha-icon>
      </button>
    `;
	}
	renderFont(e) {
		return P`
      <li class="font" data-font=${e.name}>
        <ods-font-sample .hass=${this.hass} .font=${e}></ods-font-sample>
        <div>
          <span class="family">${e.family} ${e.style}</span>
          <span class="file">${e.name} · ${gg(e.size)}</span>
          <div class="chips">${this.renderUsage(e)}</div>
        </div>
        ${this.renderAction(e)}
      </li>
    `;
	}
	renderError() {
		return this.error ? P`
      <ha-alert alert-type="error">${this.error}</ha-alert>
    ` : F;
	}
	renderRemoval() {
		let e = this.removing;
		return e ? P`
      <ods-confirm-dialog
        .eyebrow=${A.settings.fonts.eyebrow}
        .heading=${A.settings.fonts.removeTitle(e.name)}
        .body=${this.removalBody(e)}
        .confirmLabel=${A.settings.fonts.removeAction}
        @confirm-cancel=${this.cancelRemoval}
        @confirm-accept=${this.confirmRemoval}
      ></ods-confirm-dialog>
    ` : F;
	}
	render() {
		return P`
      ${this.renderError()} ${this.renderDrop()}
      <ul class="list" aria-label=${A.settings.fonts.list}>
        ${this.fonts.map((e) => this.renderFont(e))}
      </ul>
      ${this.renderRemoval()}
    `;
	}
};
q([R({ attribute: !1 })], eE.prototype, "hass", void 0), q([z()], eE.prototype, "fonts", void 0), q([z()], eE.prototype, "error", void 0), q([z()], eE.prototype, "busy", void 0), q([z()], eE.prototype, "dragging", void 0), q([z()], eE.prototype, "removing", void 0), eE = q([L("ods-settings-fonts")], eE);
//#endregion
//#region src/settings-stats.ts
var tE = (e) => {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) for (let e of l(n.items)) {
		if (e.kind !== "widget") continue;
		let n = e.widget.type;
		t.set(n, (t.get(n) ?? 0) + 1);
	}
	return t;
}, nE = (e, t) => {
	let n = new Map(t.map((e) => [e.id, e.name])), r = [...tE(e)].map(([e, t]) => ({
		id: e,
		name: n.get(e) ?? e,
		count: t
	})).sort((e, t) => t.count - e.count || e.name.localeCompare(t.name));
	return {
		dashboards: e.length,
		elements: e.reduce((e, t) => e + l(t.items).length, 0),
		widgetUse: r
	};
}, rE = class extends I {
	constructor(...e) {
		super(...e), this.dashboards = [], this.widgets = [], this.fontCount = 0;
	}
	static {
		this.styles = [W, N`
      :host {
        display: block;
      }
      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 12px;
        margin: 0 0 24px;
        padding: 0;
        list-style: none;
      }
      .tile {
        padding: 16px 18px;
        border: 1px solid var(--studio-border);
        border-radius: 12px;
        background: var(--studio-surface);
      }
      .tile strong {
        display: block;
        font-size: 30px;
        letter-spacing: -0.02em;
        line-height: 1.1;
      }
      .tile span {
        color: var(--studio-muted);
        font-size: 12px;
      }
      h2 {
        margin: 0 0 12px;
        font-size: 15px;
      }
      .use {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .use li {
        display: grid;
        grid-template-columns: minmax(110px, 200px) 1fr auto;
        align-items: center;
        gap: 12px;
        font-size: 13px;
      }
      .bar {
        height: 8px;
        border-radius: 4px;
        background: var(--studio-accent);
      }
      .count {
        color: var(--studio-muted);
        font-size: 12px;
      }
      .none {
        color: var(--studio-muted);
        font-size: 13px;
      }
    `];
	}
	renderTile(e, t) {
		return P`
      <li class="tile">
        <strong>${t}</strong>
        <span>${e}</span>
      </li>
    `;
	}
	renderUse(e, t) {
		return P`
      <li data-widget=${e.id}>
        <span>${e.name}</span>
        <span
          class="bar"
          style=${V({ width: `${e.count / t * 100}%` })}
        ></span>
        <span class="count">${A.settings.overview.times(e.count)}</span>
      </li>
    `;
	}
	renderWidgetUse(e) {
		if (e.length === 0) return P`
        <p class="none">${A.settings.overview.noneUsed}</p>
      `;
		let t = e[0].count;
		return P`
      <ul class="use">
        ${e.map((e) => this.renderUse(e, t))}
      </ul>
    `;
	}
	render() {
		let e = nE(this.dashboards, this.widgets), t = A.settings.overview;
		return P`
      <ul class="tiles">
        ${this.renderTile(t.dashboards, e.dashboards)}
        ${this.renderTile(t.elements, e.elements)}
        ${this.renderTile(t.widgetsInstalled, this.widgets.length)}
        ${this.renderTile(t.fontsInstalled, this.fontCount)}
      </ul>
      <h2>${t.mostUsed}</h2>
      ${this.renderWidgetUse(e.widgetUse)}
    `;
	}
};
q([R({ attribute: !1 })], rE.prototype, "dashboards", void 0), q([R({ attribute: !1 })], rE.prototype, "widgets", void 0), q([R({ type: Number })], rE.prototype, "fontCount", void 0), rE = q([L("ods-settings-overview")], rE);
//#endregion
//#region src/ods-settings-widgets.ts
var iE = class extends I {
	constructor(...e) {
		super(...e), this.widgets = [], this.errors = [];
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: block;
      }
      .toolbar {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 10px;
        margin-bottom: 16px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 14px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .widget {
        display: grid;
        align-content: start;
        gap: 8px;
        padding: 12px 12px 14px;
        border: 1px solid var(--studio-border);
        border-radius: 13px;
        background: var(--studio-surface);
      }
      /* Every preview is shown in the same area, whatever size the picture is. */
      .picture {
        position: relative;
        aspect-ratio: 5 / 3;
        overflow: hidden;
        border-radius: 9px;
        background: var(--secondary-background-color, #eef1f2);
      }
      .picture img {
        position: absolute;
        inset: 10px;
        margin: auto;
        max-width: calc(100% - 20px);
        max-height: calc(100% - 20px);
        border-radius: 4px;
        background: #fff;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
      }
      .picture ha-icon {
        position: absolute;
        inset: 0;
        margin: auto;
        width: 44px;
        height: 44px;
        color: var(--studio-muted);
        --mdc-icon-size: 44px;
      }
      .widget .title {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 4px;
        font-size: 14px;
        font-weight: 600;
      }
      .widget .title ha-icon {
        color: var(--studio-accent);
      }
      .widget p {
        margin: 0;
        padding: 0 4px;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 0 4px;
      }
      .chip {
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--secondary-background-color, #eef1f2);
        color: var(--studio-muted);
        font-size: 11px;
      }
      .soon {
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--studio-accent-soft);
        color: var(--studio-text);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      ha-alert {
        display: block;
        margin-bottom: 14px;
      }
    `
		];
	}
	reload() {
		U(this, "widgets-reload");
	}
	renderPicture(e) {
		return e.preview ? P`
      <div class="picture">
        <img
          src=${e.preview}
          alt=${e.name}
          loading="lazy"
          decoding="async"
        />
      </div>
    ` : P`
        <div class="picture" title=${A.settings.widgets.noPreview}>
          <ha-icon icon=${e.icon}></ha-icon>
        </div>
      `;
	}
	renderWidget(e) {
		let { width: t, height: n } = e.layout.defaultSize, r = e.builtin ? A.settings.widgets.builtin : A.settings.widgets.custom;
		return P`
      <li class="widget" data-widget=${e.id}>
        ${this.renderPicture(e)}
        <span class="title">
          <ha-icon icon=${e.icon}></ha-icon>
          ${e.name}
        </span>
        <p>${e.description}</p>
        <div class="meta">
          <span class="chip">${e.category}</span>
          <span class="chip">${r}</span>
          <span class="chip">
            ${A.settings.widgets.version(e.version)}
          </span>
          <span class="chip" title=${A.settings.widgets.defaultSize}>
            ${A.common.size(t, n)}
          </span>
        </div>
      </li>
    `;
	}
	renderErrors() {
		return this.errors.length === 0 ? F : P`
      <ha-alert alert-type="warning" title=${A.settings.widgets.errors}>
        ${this.errors.map((e) => P`
            <div>
              <strong>${e.folder}</strong>
              : ${e.message}
            </div>
          `)}
      </ha-alert>
    `;
	}
	render() {
		return P`
      <div class="toolbar">
        <span class="soon">${A.settings.soon}</span>
        <ha-button appearance="plain" disabled>
          <ha-icon slot="start" icon="mdi:package-variant-plus"></ha-icon>
          ${A.settings.widgets.upload}
        </ha-button>
        <ha-button appearance="plain" @click=${this.reload}>
          <ha-icon slot="start" icon="mdi:refresh"></ha-icon>
          ${A.settings.widgets.reload}
        </ha-button>
      </div>
      ${this.renderErrors()}
      <ul class="grid" aria-label=${A.settings.widgets.list}>
        ${this.widgets.map((e) => this.renderWidget(e))}
      </ul>
    `;
	}
};
q([R({ attribute: !1 })], iE.prototype, "widgets", void 0), q([R({ attribute: !1 })], iE.prototype, "errors", void 0), iE = q([L("ods-settings-widgets")], iE);
//#endregion
//#region src/ods-settings.ts
var aE = () => ({
	overview: {
		text: A.settings.about.overview,
		abilities: []
	},
	fonts: {
		text: A.settings.about.fonts,
		abilities: [
			{ label: A.settings.abilities.install },
			{ label: A.settings.abilities.preview },
			{ label: A.settings.abilities.remove }
		]
	},
	widgets: {
		text: A.settings.about.widgets,
		abilities: [
			{ label: A.settings.abilities.reload },
			{
				label: A.settings.abilities.add,
				soon: !0
			},
			{
				label: A.settings.abilities.remove,
				soon: !0
			},
			{
				label: A.settings.abilities.switch,
				soon: !0
			}
		]
	}
}), oE = () => [
	{
		id: "overview",
		label: A.settings.tabs.overview,
		icon: "mdi:view-dashboard-outline"
	},
	{
		id: "fonts",
		label: A.settings.tabs.fonts,
		icon: "mdi:format-font"
	},
	{
		id: "widgets",
		label: A.settings.tabs.widgets,
		icon: "mdi:widgets-outline"
	}
], sE = class extends I {
	constructor(...e) {
		super(...e), this.dashboards = [], this.widgets = [], this.widgetErrors = [], this.tab = "overview", this.fontCount = 0;
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: contents;
      }
      .settings {
        height: 100%;
        overflow: auto;
        padding: clamp(22px, 4vw, 48px);
        background: var(--primary-background-color, #f5f7f8);
      }
      header,
      nav,
      .body {
        width: min(1180px, 100%);
        margin-inline: auto;
      }
      header {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 22px;
      }
      header h1 {
        margin: 0;
        font-size: 25px;
        letter-spacing: -0.025em;
      }
      header p {
        margin: 5px 0 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
      nav {
        display: flex;
        gap: 4px;
        margin-bottom: 22px;
        border-bottom: 1px solid var(--studio-border);
      }
      nav button {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border: 0;
        border-bottom: 2px solid transparent;
        background: transparent;
        color: var(--studio-muted);
        font-size: 13px;
        font-weight: 600;
      }
      nav button:hover {
        color: var(--studio-text);
      }
      nav button[aria-selected="true"] {
        border-bottom-color: var(--studio-accent);
        color: var(--studio-text);
      }
      .about {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 10px;
        margin-bottom: 18px;
      }
      .about p {
        flex: 1 1 360px;
        margin: 0;
        color: var(--studio-muted);
        font-size: 13px;
        line-height: 1.5;
      }
      .about ul {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .about li {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 10px 3px 6px;
        border-radius: 999px;
        background: var(--studio-accent-soft);
        font-size: 12px;
      }
      .about li ha-icon {
        width: 14px;
        height: 14px;
        --mdc-icon-size: 14px;
      }
      .about li.soon {
        background: var(--secondary-background-color, #eef1f2);
        color: var(--studio-muted);
      }
      .about li small {
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
    `
		];
	}
	connectedCallback() {
		super.connectedCallback(), this.countFonts();
	}
	async countFonts() {
		if (this.hass) try {
			this.fontCount = (await __(this.hass)).length;
		} catch {
			this.fontCount = 0;
		}
	}
	close() {
		U(this, "settings-close");
	}
	select(e) {
		this.tab = e, e === "overview" && this.countFonts();
	}
	renderTab(e) {
		return P`
      <button
        type="button"
        role="tab"
        data-tab=${e.id}
        aria-selected=${this.tab === e.id ? "true" : "false"}
        @click=${() => this.select(e.id)}
      >
        <ha-icon icon=${e.icon}></ha-icon>
        ${e.label}
      </button>
    `;
	}
	renderAbility(e) {
		return P`
      <li class=${e.soon ? "soon" : ""}>
        <ha-icon
          icon=${e.soon ? "mdi:clock-outline" : "mdi:check"}
        ></ha-icon>
        ${e.label}
        ${e.soon ? P`
                <small>${A.settings.soon}</small>
              ` : F}
      </li>
    `;
	}
	renderAbout() {
		let e = aE()[this.tab];
		return P`
      <div class="about">
        <p>${e.text}</p>
        <ul>
          ${e.abilities.map((e) => this.renderAbility(e))}
        </ul>
      </div>
    `;
	}
	renderBody() {
		return this.tab === "fonts" ? P`
        <ods-settings-fonts .hass=${this.hass}></ods-settings-fonts>
      ` : this.tab === "widgets" ? P`
        <ods-settings-widgets
          .widgets=${this.widgets}
          .errors=${this.widgetErrors}
        ></ods-settings-widgets>
      ` : P`
      <ods-settings-overview
        .dashboards=${this.dashboards}
        .widgets=${this.widgets}
        .fontCount=${this.fontCount}
      ></ods-settings-overview>
    `;
	}
	render() {
		return P`
      <main class="settings">
        <header>
          <button
            type="button"
            class="icon-button"
            title=${A.settings.back}
            aria-label=${A.settings.back}
            @click=${this.close}
          >
            <ha-icon icon="mdi:arrow-left"></ha-icon>
          </button>
          <div>
            <h1>${A.settings.title}</h1>
            <p>${A.settings.subtitle}</p>
          </div>
        </header>
        <nav role="tablist" aria-label=${A.settings.sections}>
          ${oE().map((e) => this.renderTab(e))}
        </nav>
        <div class="body" role="tabpanel">
          ${this.renderAbout()} ${this.renderBody()}
        </div>
      </main>
    `;
	}
};
q([R({ attribute: !1 })], sE.prototype, "hass", void 0), q([R({ attribute: !1 })], sE.prototype, "dashboards", void 0), q([R({ attribute: !1 })], sE.prototype, "widgets", void 0), q([R({ attribute: !1 })], sE.prototype, "widgetErrors", void 0), q([z()], sE.prototype, "tab", void 0), q([z()], sE.prototype, "fontCount", void 0), sE = q([L("ods-settings")], sE);
//#endregion
//#region src/ods-export-button.ts
var cE = [{
	format: "json",
	icon: "mdi:code-json"
}, {
	format: "yaml",
	icon: "mdi:format-list-bulleted-type"
}], lE = 190, uE = class extends I {
	constructor(...e) {
		super(...e), this.closedAt = 0;
	}
	static {
		this.styles = [W, N`
      :host {
        display: inline-flex;
      }
      .format {
        width: 100%;
        min-height: 40px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 8px;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--studio-text);
        font-size: 13px;
        text-align: start;
      }
      .format:hover,
      .format:focus-visible {
        background: var(--studio-accent-soft);
        outline: 0;
      }
      .format ha-icon {
        --mdc-icon-size: 18px;
        color: var(--studio-muted);
      }
    `];
	}
	async open() {
		Date.now() - this.closedAt < 250 || (this.anchor = this.getBoundingClientRect(), await this.updateComplete, this.firstFormat?.focus());
	}
	close() {
		this.closedAt = Date.now(), this.anchor = void 0;
	}
	choose(e) {
		this.anchor = void 0, U(this, "dashboard-export", { format: e });
	}
	renderFormats() {
		return this.anchor ? P`
      <ods-popover
        .heading=${A.header.exportAs}
        .anchor=${this.anchor}
        .width=${lE}
        @popover-close=${this.close}
      >
        ${cE.map(({ format: e, icon: t }) => P`
            <button
              type="button"
              class="format"
              @click=${() => this.choose(e)}
            >
              <ha-icon icon=${t}></ha-icon>
              ${A.header.formats[e]}
            </button>
          `)}
      </ods-popover>
    ` : F;
	}
	render() {
		return P`
      <ha-button
        appearance="plain"
        title=${A.header.exportTitle}
        aria-haspopup="dialog"
        @click=${this.open}
      >
        <ha-icon slot="start" icon="mdi:download"></ha-icon>
        ${A.header.exportDashboard}
      </ha-button>
      ${this.renderFormats()}
    `;
	}
};
q([z()], uE.prototype, "anchor", void 0), q([B(".format")], uE.prototype, "firstFormat", void 0), uE = q([L("ods-export-button")], uE);
//#endregion
//#region src/ods-header.ts
var dE = class extends I {
	constructor(...e) {
		super(...e), this.deviceName = "", this.view = "design", this.dirty = !1, this.saving = !1, this.sending = !1;
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: contents;
      }
      .topbar {
        flex: none;
        height: calc(
          var(--header-height, 56px) + var(--safe-area-inset-top, 0px)
        );
        min-height: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
        align-items: center;
        gap: 14px;
        padding: var(--safe-area-inset-top, 0px) 14px 0;
        border-bottom: 1px solid var(--studio-border);
        background: var(--studio-surface);
        z-index: 5;
      }
      .editor-title {
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .editor-breadcrumb {
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 8px;
        overflow: hidden;
        white-space: nowrap;
      }
      .studio-name {
        flex: none;
        font-size: 14px;
        letter-spacing: -0.01em;
      }
      .breadcrumb-divider {
        flex: none;
        color: var(--studio-border);
      }
      .breadcrumb-link {
        flex: none;
        min-height: 30px;
        padding: 0 3px;
        border: 0;
        color: var(--studio-accent);
        background: transparent;
        font-size: 12px;
        font-weight: 600;
      }
      .breadcrumb-link:hover {
        text-decoration: underline;
      }
      .dashboard-name {
        min-width: 80px;
        width: min(210px, 18vw);
        height: 32px;
        border: 1px solid transparent;
        border-radius: 7px;
        padding: 0 7px;
        background: transparent;
        font-size: 12px;
        font-weight: 600;
        text-overflow: ellipsis;
      }
      .dashboard-name:hover,
      .dashboard-name:focus {
        border-color: var(--studio-border);
        background: var(--secondary-background-color, #f3f5f6);
        outline: 0;
      }
      .display-button {
        min-width: 0;
        height: 32px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0 8px;
        border: 1px solid transparent;
        border-radius: 7px;
        color: var(--studio-muted);
        background: transparent;
        font-size: 11px;
      }
      .display-button:hover,
      .display-button:focus-visible {
        border-color: var(--studio-border);
        color: var(--studio-text);
        background: var(--secondary-background-color, #f3f5f6);
        outline: 0;
      }
      .display-button ha-icon {
        flex: none;
        width: 15px;
        height: 15px;
        --mdc-icon-size: 15px;
      }
      .display-button span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .view-switch {
        display: inline-flex;
        align-items: center;
        padding: 3px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .view-switch button {
        min-height: 30px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0 12px;
        border: 0;
        border-radius: 6px;
        color: var(--studio-muted);
        background: transparent;
        font-size: 11px;
        font-weight: 700;
      }
      .view-switch button.active {
        color: var(--studio-text);
        background: var(--studio-surface);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
      }
      .view-switch ha-icon {
        width: 15px;
        height: 15px;
        --mdc-icon-size: 15px;
      }
      .editor-actions {
        min-width: 0;
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 4px;
      }
      @media (max-width: 1200px) {
        .display-button {
          flex: none;
          width: 32px;
          justify-content: center;
          padding: 0;
        }
        .display-button span {
          display: none;
        }
      }
      @media (max-width: 900px) {
        .topbar {
          height: auto;
          min-height: calc(
            var(--header-height, 56px) + var(--safe-area-inset-top, 0px)
          );
          grid-template-columns: minmax(0, 1fr) auto;
          grid-template-areas: "breadcrumb actions" "switch switch";
          gap: 5px 10px;
          padding: calc(var(--safe-area-inset-top, 0px) + 6px) 9px 6px;
        }
        .editor-title {
          display: contents;
        }
        .editor-breadcrumb {
          grid-area: breadcrumb;
        }
        .studio-name,
        .editor-actions .status {
          display: none;
        }
        .dashboard-name {
          width: min(180px, 36vw);
        }
        /* Beside the tabs, because the first row can be full. */
        .display-button {
          grid-area: switch;
          justify-self: start;
          z-index: 1;
        }
        .view-switch {
          grid-area: switch;
          justify-self: center;
        }
        .editor-actions {
          grid-area: actions;
        }
      }
      @media (max-width: 600px) {
        .breadcrumb-divider:first-of-type {
          display: none;
        }
        ods-export-button {
          display: none;
        }
      }
    `
		];
	}
	focusSettings() {
		this.displayButton?.focus({ preventScroll: !0 });
	}
	onNameInput(e) {
		U(this, "dashboard-name-change", { name: Eh(e) });
	}
	get statusToggleLabel() {
		return this.dashboard.status === "ready" ? A.header.setDraft : A.header.setReady;
	}
	sendToDevice() {
		U(this, "send-to-device");
	}
	renderDisplayButton() {
		let { width: e, height: t } = this.dashboard.display, n = [A.common.size(e, t), this.deviceName].filter(Boolean).join(" · "), r = A.header.settings(n);
		return P`
      <button
        class="display-button"
        type="button"
        title=${r}
        aria-label=${r}
        @click=${() => U(this, "dashboard-settings-open")}
      >
        <ha-icon icon="mdi:monitor"></ha-icon>
        <span>${n}</span>
      </button>
    `;
	}
	renderFileButtons() {
		return P`
      <ods-export-button></ods-export-button>
      <ha-button
        appearance="plain"
        title=${A.header.importTitle}
        @click=${() => U(this, "dashboard-import")}
      >
        <ha-icon slot="start" icon="mdi:upload"></ha-icon>
        ${A.header.importDashboard}
      </ha-button>
    `;
	}
	renderSendButton() {
		return this.dashboard.display.deviceId ? P`
      <ha-button
        appearance="plain"
        .disabled=${this.sending}
        @click=${this.sendToDevice}
      >
        <ha-icon slot="start" icon="mdi:send"></ha-icon>
        ${this.sending ? A.header.sendingToDevice : A.header.sendToDevice}
      </ha-button>
    ` : F;
	}
	renderTab(e, t) {
		let n = this.view === e;
		return P`
      <button
        class=${n ? "active" : ""}
        aria-pressed=${n}
        @click=${() => U(this, "view-change", { view: e })}
      >
        <ha-icon icon=${t}></ha-icon>
        ${A.header[e]}
      </button>
    `;
	}
	render() {
		let e = this.dashboard;
		return P`
      <header class="topbar">
        <div class="editor-title">
          <div class="editor-breadcrumb">
            <strong class="studio-name">${A.header.studio}</strong>
            <span class="breadcrumb-divider">/</span>
            <button
              class="breadcrumb-link"
              @click=${() => U(this, "show-dashboards")}
            >
              ${A.header.dashboards}
            </button>
            <span class="breadcrumb-divider">/</span>
            <input
              class="dashboard-name"
              aria-label=${A.header.name}
              .value=${e.name}
              @input=${this.onNameInput}
            />
          </div>
          ${this.renderDisplayButton()}
        </div>
        <nav class="view-switch" aria-label=${A.header.view}>
          ${this.renderTab("design", "mdi:tools")}
          ${this.renderTab("yaml", "mdi:file-document-edit-outline")}
          ${this.renderTab("code", "mdi:code-tags")}
        </nav>
        <div class="editor-actions">
          ${this.renderFileButtons()} ${this.renderSendButton()}
          <span class="status ${e.status}">
            ${A.dashboardStatus[e.status]}
          </span>
          <ha-button
            appearance="plain"
            @click=${() => U(this, "toggle-ready")}
          >
            ${this.statusToggleLabel}
          </ha-button>
          <button
            class="icon-button"
            title=${A.header.help}
            aria-label=${A.header.help}
            @click=${() => U(this, "help-open")}
          >
            <ha-icon icon="mdi:keyboard-outline"></ha-icon>
          </button>
          <ha-button
            appearance="filled"
            .disabled=${!this.dirty || this.saving}
            @click=${() => U(this, "dashboard-save")}
          >
            ${this.saving ? A.header.saving : A.header.save}
          </ha-button>
        </div>
      </header>
    `;
	}
};
q([R({ attribute: !1 })], dE.prototype, "dashboard", void 0), q([R()], dE.prototype, "deviceName", void 0), q([R()], dE.prototype, "view", void 0), q([R({ type: Boolean })], dE.prototype, "dirty", void 0), q([R({ type: Boolean })], dE.prototype, "saving", void 0), q([R({ type: Boolean })], dE.prototype, "sending", void 0), q([B(".display-button")], dE.prototype, "displayButton", void 0), dE = q([L("ods-header")], dE);
//#endregion
//#region src/item-labels.ts
var fE = (e, t, n) => {
	if (e.kind === "widget") return t.find((t) => t.id === e.widget.type);
	if (e.kind !== "container") return n.find((t) => t.type === e.primitive.type);
}, pE = (e, t, n) => e.kind === "container" ? e.grouped ? "mdi:group" : "mdi:select-all" : fE(e, t, n)?.icon ?? "mdi:puzzle", mE = (e, t) => JSON.stringify(e ?? null) === JSON.stringify(t ?? null), hE = (e, t, n = {}) => e.filter((e) => e.key in n || !mE(t[e.key], e.default)), gE = (e) => Object.fromEntries(e.map((e) => [e.key, e.default ?? null])), _E = "{{  }}", vE = class extends I {
	constructor(...e) {
		super(...e), this.label = "", this.fieldKey = "", this.disabled = !1, this.focusEditor = !1;
	}
	static {
		this.styles = [W, N`
      :host {
        display: block;
        min-width: 0;
      }
      .row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 24px;
        gap: 4px;
        align-items: end;
      }
      .expression {
        display: grid;
        gap: 5px;
        min-width: 0;
        color: var(--studio-muted);
        font-size: 10px;
      }
      textarea {
        width: 100%;
        min-height: 28px;
        padding: 6px 8px;
        border: 1px solid var(--primary-color);
        border-radius: 7px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-text);
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        line-height: 1.4;
        resize: none;
        overflow: hidden;
      }
      textarea:disabled {
        opacity: 0.55;
      }
      .toggle {
        width: 24px;
        height: 24px;
        margin-bottom: 2px;
        padding: 0;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
        font-family: var(--code-font-family, monospace);
        font-size: 11px;
        font-weight: 700;
      }
      .toggle[aria-pressed="true"] {
        border-color: var(--primary-color);
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
      .toggle:disabled {
        opacity: 0.55;
        cursor: default;
      }
    `];
	}
	updated() {
		if (this.fitEditor(), this.focusEditor && this.editor) {
			this.focusEditor = !1, this.editor.focus();
			let e = this.editor.value.length - 3;
			this.editor.setSelectionRange(e, e);
		}
	}
	fitEditor() {
		this.editor && (this.editor.style.height = "auto", this.editor.style.height = `${this.editor.scrollHeight}px`);
	}
	change(e) {
		U(this, "expression-change", {
			key: this.fieldKey,
			template: e
		});
	}
	toggle() {
		this.change(this.expression === void 0 ? void 0 : null);
	}
	onLiteralInput(e) {
		let t = e.composedPath()[0];
		t instanceof HTMLInputElement && t.type === "text" && t.value.trimStart().startsWith("{") && (this.focusEditor = !0, this.change(_E));
	}
	onEditorChange(e) {
		if (!(e.target instanceof HTMLTextAreaElement)) return;
		let t = e.target.value;
		this.change(Re(t) ? t : null);
	}
	renderEditor(e) {
		return P`
      <label class="expression">
        <span>${this.label}</span>
        <textarea
          data-expression=${this.fieldKey}
          aria-label=${this.label}
          placeholder=${A.expression.placeholder}
          rows="1"
          spellcheck="false"
          .value=${e}
          .disabled=${this.disabled}
          @input=${this.fitEditor}
          @change=${this.onEditorChange}
        ></textarea>
      </label>
    `;
	}
	render() {
		let e = this.expression !== void 0;
		return P`
      <div class="row" @input=${e ? F : this.onLiteralInput}>
        ${this.expression === void 0 ? P`
                <slot></slot>
              ` : this.renderEditor(this.expression)}
        <button
          type="button"
          class="toggle"
          data-toggle=${this.fieldKey}
          aria-pressed=${e ? "true" : "false"}
          aria-label=${A.expression.toggleLabel(this.label)}
          title=${A.expression.toggleTooltip}
          .disabled=${this.disabled}
          @click=${this.toggle}
        >
          {}
        </button>
      </div>
    `;
	}
};
q([R()], vE.prototype, "label", void 0), q([R()], vE.prototype, "fieldKey", void 0), q([R()], vE.prototype, "expression", void 0), q([R({ type: Boolean })], vE.prototype, "disabled", void 0), q([B("textarea")], vE.prototype, "editor", void 0), vE = q([L("ods-expression-field")], vE);
//#endregion
//#region src/ods-size-field.ts
var yE = class extends I {
	constructor(...e) {
		super(...e), this.label = "", this.disabled = !1, this.focusNumber = !1;
	}
	static {
		this.styles = [
			W,
			yx,
			N`
      :host {
        display: flex;
        gap: 6px;
        min-width: 0;
      }
      ods-property-field {
        flex: 1;
      }
      .reset {
        display: grid;
        flex: none;
        place-items: center;
        width: 28px;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--studio-muted);
        --mdc-icon-size: 16px;
      }
      button.reset:hover:not(:disabled) {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
    `
		];
	}
	updated(e) {
		!e.has("value") || !this.focusNumber || (this.focusNumber = !1, this.focusControl());
	}
	async focusControl() {
		await this.updateComplete, await this.number?.focusControl();
	}
	get unit() {
		return qs(this.value);
	}
	change(e) {
		U(this, "layout-rule-change", {
			key: this.key,
			value: e
		});
	}
	onNumberChange(e) {
		e.stopPropagation();
		let t = e.detail.value.trim();
		this.change(t === "" ? null : Qs(this.key, this.unit, Number(t), this.context));
	}
	onUnitChange(e) {
		let t = Bs.find((t) => t === Eh(e));
		t && this.change(ac(this.key, t, this.value, this.context));
	}
	reset() {
		this.focusNumber = !0, this.change(null);
	}
	unitLabel(e) {
		if (e !== "auto") return e;
		let { auto: t, noLimit: n } = A.layoutRules;
		return Ws(this.key) ? n : t;
	}
	renderUnit() {
		return P`
      <div class="box ${this.disabled ? "disabled" : ""}">
        <select
          aria-label=${A.layoutRules.unitOf(this.label)}
          .disabled=${this.disabled}
          @change=${this.onUnitChange}
        >
          ${Bs.map((e) => P`
              <option value=${e} .selected=${e === this.unit}>
                ${this.unitLabel(e)}
              </option>
            `)}
        </select>
      </div>
    `;
	}
	renderReset() {
		if (this.unit === "auto") return P`
        <span class="reset"></span>
      `;
		let { removeLimit: e, resetSize: t } = A.layoutRules, n = (Ws(this.key) ? e : t)(this.label);
		return P`
      <button
        type="button"
        class="reset"
        title=${n}
        aria-label=${n}
        .disabled=${this.disabled}
        @click=${this.reset}
      >
        <ha-icon icon="mdi:restore"></ha-icon>
      </button>
    `;
	}
	render() {
		let e = this.unit === "auto" && !Ws(this.key) ? $s(this.key, this.context) : void 0;
		return P`
      <ods-property-field
        .label=${this.label}
        .fieldKey=${this.key}
        .value=${Js(this.value)}
        .placeholder=${e === void 0 ? "" : String(e)}
        .min=${0}
        .max=${Ys(this.key, this.unit, this.context)}
        .decimal=${!0}
        .disabled=${this.disabled}
        @field-change=${this.onNumberChange}
      ></ods-property-field>
      ${this.renderUnit()} ${this.renderReset()}
    `;
	}
};
q([R()], yE.prototype, "label", void 0), q([R({ attribute: !1 })], yE.prototype, "key", void 0), q([R({ attribute: !1 })], yE.prototype, "value", void 0), q([R({ attribute: !1 })], yE.prototype, "context", void 0), q([R({ type: Boolean })], yE.prototype, "disabled", void 0), q([B("ods-property-field")], yE.prototype, "number", void 0), yE = q([L("ods-size-field")], yE);
//#endregion
//#region src/ods-yaml-rules.ts
var bE = class extends I {
	constructor(...e) {
		super(...e), this.rules = [], this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			bx,
			N`
      :host {
        display: block;
      }
      .yaml-rules {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 6px 8px;
        margin: 10px 0 0;
        font-size: 11px;
        overflow-wrap: anywhere;
      }
      h3 {
        grid-column: span 2;
        margin: 0;
        color: var(--studio-muted);
        font: inherit;
      }
    `
		];
	}
	takeOut(e) {
		U(this, "layout-rule-change", {
			key: e,
			value: null
		});
	}
	renderRule({ key: e, text: t }) {
		let n = A.layoutRules;
		return P`
      <span>${n.rules[e]} ${t}</span>
      <button
        type="button"
        class="text-button"
        aria-label=${n.removeRule(n.rules[e])}
        .disabled=${this.disabled}
        @click=${() => this.takeOut(e)}
      >
        ${n.remove}
      </button>
    `;
	}
	render() {
		return this.rules.length === 0 ? F : P`
      <div class="yaml-rules">
        <h3>${A.layoutRules.fromYaml}</h3>
        ${this.rules.map((e) => this.renderRule(e))}
      </div>
    `;
	}
};
q([R({ attribute: !1 })], bE.prototype, "rules", void 0), q([R({ type: Boolean })], bE.prototype, "disabled", void 0), bE = q([L("ods-yaml-rules")], bE);
//#endregion
//#region src/ods-child-rules.ts
var xE = class extends I {
	constructor(...e) {
		super(...e), this.limitsOpen = !1;
	}
	static {
		this.styles = [
			W,
			bx,
			N`
      :host {
        display: block;
      }
      .field-help {
        margin: 4px 0 0;
      }
      .value-fields {
        gap: 6px 8px;
      }
    `
		];
	}
	get rules() {
		return this.item.layoutRules ?? {};
	}
	willUpdate(e) {
		if (!e.has("item")) return;
		let t = zs.some((e) => this.rules[e] !== void 0);
		e.get("item")?.id === this.item.id ? this.limitsOpen ||= t : this.limitsOpen = t;
	}
	updated(e) {
		if (!e.has("item") || !this.focusNext) return;
		let t = this.renderRoot.querySelector(this.focusNext);
		this.focusNext = void 0, t?.focusControl();
	}
	onTakenOut(e) {
		e.detail.key === "grow" ? this.focusNext = "ods-value-field" : r(this.item) || (this.focusNext = "ods-size-field");
	}
	onLimitsToggle(e) {
		e.currentTarget instanceof HTMLDetailsElement && (this.limitsOpen = e.currentTarget.open);
	}
	onFieldChange(e) {
		e.stopPropagation();
		let { value: t } = e.detail, n = ws(this.context.layout, this.item).find((t) => t.key === e.detail.key)?.key, r = typeof t == "boolean" ? Number(t) : t;
		n && U(this, "layout-rule-change", {
			key: n,
			value: r
		});
	}
	renderPlace(e, t) {
		let n = this.context.frame?.[t];
		return P`
      <ods-property-field
        .label=${e}
        .fieldKey=${t}
        unit="px"
        placeholder="—"
        .value=${n === void 0 ? null : Math.round(n)}
        .fixed=${!0}
      ></ods-property-field>
    `;
	}
	renderSize(e, t) {
		return P`
      <ods-size-field
        class="value-field wide"
        .key=${e}
        .label=${t}
        .value=${this.rules[e]}
        .context=${this.context}
        .disabled=${this.item.locked}
      ></ods-size-field>
    `;
	}
	renderField(e) {
		return P`
      <div class="value-field wide">
        <ods-value-field
          .field=${e}
          .value=${this.rules[e.key] ?? e.default}
          .disabled=${this.item.locked}
          @primitive-field-change=${this.onFieldChange}
        ></ods-value-field>
      </div>
    `;
	}
	renderLimits() {
		let e = A.layoutRules;
		return P`
      <details
        class="disclosure"
        .open=${this.limitsOpen}
        @toggle=${this.onLimitsToggle}
      >
        <summary>${e.limits}</summary>
        <div class="value-fields">
          ${this.renderSize("min_w", e.minWidth)}
          ${this.renderSize("max_w", e.maxWidth)}
          ${this.renderSize("min_h", e.minHeight)}
          ${this.renderSize("max_h", e.maxHeight)}
        </div>
      </details>
    `;
	}
	render() {
		let e = A.fields, t = ws(this.context.layout, this.item), { layout: n } = this.context, r = As(this.item, n).filter(({ key: e }) => Se(e));
		return P`
      <div class="value-fields">
        ${this.renderPlace(e.x, "x")} ${this.renderPlace(e.y, "y")}
      </div>
      <p class="field-help">${A.layoutRules.placedByContainer}</p>
      <div class="value-fields">
        ${this.renderSize("w", e.width)}
        ${this.renderSize("h", e.height)}
        ${t.map((e) => this.renderField(e))}
      </div>
      ${this.renderLimits()}
      <ods-yaml-rules
        .rules=${r}
        .disabled=${this.item.locked}
        @layout-rule-change=${this.onTakenOut}
      ></ods-yaml-rules>
    `;
	}
};
q([R({ attribute: !1 })], xE.prototype, "item", void 0), q([R({ attribute: !1 })], xE.prototype, "context", void 0), q([z()], xE.prototype, "limitsOpen", void 0), xE = q([L("ods-child-rules")], xE);
//#endregion
//#region src/ods-layout-rules.ts
var SE = class extends I {
	constructor(...e) {
		super(...e), this.primitives = [], this.gapsOpen = !1;
	}
	static {
		this.styles = [
			W,
			bx,
			N`
      :host {
        display: block;
        margin-top: 10px;
      }
      .field-help {
        margin: 4px 0 0;
      }
      .refusal {
        color: var(--error-color, #db4437);
      }
      .value-field .text-button {
        margin-top: 4px;
      }
    `
		];
	}
	get rules() {
		return this.item.layoutRules ?? {};
	}
	get hasOwnGaps() {
		return this.rules.row_gap !== void 0 || this.rules.column_gap !== void 0;
	}
	willUpdate(e) {
		let t = e.get("item");
		e.has("item") && (t?.id !== this.item.id && (this.refusedLayout = void 0), t?.id === this.item.id ? this.gapsOpen ||= this.hasOwnGaps : this.gapsOpen = this.hasOwnGaps);
	}
	updated(e) {
		if (!e.has("item") || !this.focusNext) return;
		let t = this.focusNext;
		this.focusNext = void 0, [...this.renderRoot.querySelectorAll("ods-value-field")].find((e) => e.field.key === t)?.focusControl();
	}
	change(e, t) {
		U(this, "layout-rule-change", {
			key: e,
			value: t
		});
	}
	replace(e, t) {
		this.focusNext = e, this.change(e, t);
	}
	focusLayout() {
		this.focusNext = ms().key;
	}
	onChoice(e) {
		e.stopPropagation();
		let { value: t } = e.detail, n = ts.find((e) => e === t);
		this.refusedLayout = void 0, !(!n || n === ds(this.rules)) && (!r(this.item) && this.refused ? this.refusedLayout = n : U(this, "layout-choose", { choice: n }));
	}
	onGapsToggle(e) {
		e.currentTarget instanceof HTMLDetailsElement && (this.gapsOpen = e.currentTarget.open);
	}
	get refused() {
		return fc(this.item.children, this.primitives);
	}
	renderRefusal() {
		let { refused: e, refusedLayout: t } = this;
		return !e || !t || r(this.item) ? F : P`
      <p class="field-help refusal" role="alert">
        ${Yl(e, t)}
      </p>
    `;
	}
	renderChoice() {
		let e = ds(this.rules);
		return P`
      <div class="value-field wide">
        <ods-value-field
          .field=${ms()}
          .value=${e}
          .disabled=${this.item.locked}
          @primitive-field-change=${this.onChoice}
        ></ods-value-field>
        <p class="field-help">${A.layoutRules.help[e]}</p>
        ${this.renderRefusal()}
      </div>
    `;
	}
	renderField(e) {
		let t = As(this.item).find(({ key: t }) => t === e.key);
		return t ? this.renderCustom(e, t) : P`
      <div class="value-field ${e.key !== "gap" && e.key !== "padding" ? "wide" : ""}">
        <ods-value-field
          .field=${e}
          .value=${this.rules[e.key] ?? e.default}
          .disabled=${this.item.locked}
          @primitive-field-change=${(t) => {
			t.stopPropagation(), this.change(e.key, t.detail.value);
		}}
        ></ods-value-field>
      </div>
    `;
	}
	replaceLabel(e, t) {
		return e === "columns" ? A.layoutRules.replaceColumns(t) : A.layoutRules.replacePadding(t);
	}
	renderCustom({ key: e, label: t }, { text: n, replacement: r = 0 }) {
		return P`
      <div class="value-field wide">
        <ods-value-field
          .field=${{
			key: e,
			label: t,
			shape: "string",
			section: "layout"
		}}
          .value=${A.layoutRules.custom(n)}
          .disabled=${!0}
        ></ods-value-field>
        <button
          type="button"
          class="text-button"
          .disabled=${this.item.locked}
          @click=${() => this.replace(e, r)}
        >
          ${this.replaceLabel(e, r)}
        </button>
      </div>
    `;
	}
	renderGaps() {
		let { row_gap: e, column_gap: t } = this.rules, n = e !== void 0 && t !== void 0;
		return P`
      <details
        class="disclosure"
        .open=${this.gapsOpen}
        @toggle=${this.onGapsToggle}
      >
        <summary>${A.layoutRules.gaps}</summary>
        <div class="value-fields">
          ${gs(this.rules).map((e) => this.renderField(e))}
        </div>
        ${n ? P`
                <p class="field-help">${A.layoutRules.gapUnused}</p>
              ` : F}
      </details>
    `;
	}
	renderRules() {
		let e = bs(us(this.rules)), t = As(this.item).filter(({ key: e, replacement: t }) => t === void 0 && !Se(e));
		return P`
      ${this.renderGaps()}
      <div class="value-fields">
        ${e.map((e) => this.renderField(e))}
      </div>
      <ods-yaml-rules
        .rules=${t}
        .disabled=${this.item.locked}
        @layout-rule-change=${this.focusLayout}
      ></ods-yaml-rules>
    `;
	}
	render() {
		let e = r(this.item), t = e ? hs() : [];
		return P`
      <div class="value-fields">
        ${this.renderChoice()}
        ${t.map((e) => this.renderField(e))}
      </div>
      ${e ? this.renderRules() : F}
    `;
	}
};
q([R({ attribute: !1 })], SE.prototype, "item", void 0), q([R({ attribute: !1 })], SE.prototype, "primitives", void 0), q([z()], SE.prototype, "gapsOpen", void 0), q([z()], SE.prototype, "refusedLayout", void 0), SE = q([L("ods-layout-rules")], SE);
//#endregion
//#region src/structure-model.ts
var CE = (e, t) => `${e.name} ${Sc(e)}`.toLocaleLowerCase().includes(t), wE = (e, t) => {
	let n = /* @__PURE__ */ new Set();
	for (let r of l(e)) if (CE(r, t)) {
		n.add(r.id);
		for (let t of d(e, r.id)) n.add(t.id);
	}
	return n;
}, TE = (e, n, r, i, o) => a(e, o).flatMap((e) => {
	if (i && !i.has(e.id)) return [];
	let a = {
		item: e,
		depth: n
	};
	return t(e) && (i || !r.has(e.id)) ? [a, ...TE(e.children, n + 1, r, i, e)] : [a];
}), EE = (e, t, n = "") => {
	let r = n.trim().toLocaleLowerCase();
	return TE(e, 0, t, r ? wE(e, r) : void 0);
}, DE = (e, t) => t && e >= .25 && e <= .75 ? "inside" : e < .5 ? "before" : "after", OE = (e, t, n) => {
	let r = e.findIndex((e) => e.item.id === t);
	return r < 0 ? e[0] : e[Math.min(e.length - 1, Math.max(0, r + n))];
}, kE = 4, AE = 16, jE = (e) => {
	let n = [
		"toggle-hidden",
		"toggle-locked",
		"delete-item"
	];
	return t(e) ? [...e.grouped ? ["enter-group", "ungroup"] : ["group"], ...n] : n;
}, Z = class extends I {
	constructor(...e) {
		super(...e), this.items = [], this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.renameRequestId = "", this.collapsed = /* @__PURE__ */ new Set(), this.searchText = "", this.renamingId = "", this.draggingId = "", this.suppressClick = !1;
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: contents;
      }
      .layers {
        min-height: 150px;
        flex: 0 0 clamp(176px, 38%, 420px);
        display: flex;
        flex-direction: column;
        border-bottom: 1px solid var(--studio-border);
        overflow-anchor: none;
      }
      .layers > header {
        min-height: 48px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 7px 8px 7px 11px;
      }
      .layers h2 {
        margin: 1px 0 0;
        font-size: 15px;
      }
      .layers-header-actions {
        display: flex;
        align-items: center;
        gap: 3px;
      }
      .breadcrumb {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0 8px 4px;
        padding: 3px 4px 3px 8px;
        border: 1px solid var(--studio-accent);
        border-radius: 6px;
        background: var(--studio-accent-soft);
        color: var(--studio-accent);
        font-size: 11px;
      }
      .breadcrumb strong {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .breadcrumb button {
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        font-size: 11px;
      }
      .tree-search {
        margin: 0 8px 6px;
      }
      .tree-search input {
        width: 100%;
        height: 28px;
        padding: 0 8px;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-text);
        font-size: 11px;
      }
      .layer-list {
        min-height: 0;
        flex: 1;
        overflow: auto;
        padding: 0 6px 8px;
      }
      .empty-layers {
        margin: 10px 2px;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .root-row {
        position: relative;
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 28px;
        padding: 2px 6px;
        border: 1px solid transparent;
        border-radius: 5px;
        color: var(--studio-muted);
        font-size: 11px;
      }
      .root-row.active {
        color: var(--text-primary-color, #fff);
        background: var(--studio-accent);
      }
      .root-row:hover {
        background: var(--secondary-background-color, #f3f5f6);
      }
      .root-row.drop-inside,
      .layer-row.drop-inside {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .layer-row {
        position: relative;
        display: grid;
        grid-template-columns: 18px 18px minmax(0, 1fr) auto;
        align-items: center;
        min-height: 34px;
        gap: 4px;
        padding: 2px 3px 2px calc(var(--depth, 0) * ${AE}px + 3px);
        border: 1px solid transparent;
        border-radius: 5px;
      }
      .layer-row[data-depth]:not([data-depth="0"])::after {
        content: "";
        position: absolute;
        left: calc(var(--depth) * ${AE}px - 5px);
        top: 0;
        bottom: 0;
        width: 1px;
        background: var(--studio-border);
        pointer-events: none;
      }
      .layer-row:hover {
        background: var(--secondary-background-color, #f3f5f6);
      }
      .layer-row.active {
        color: var(--studio-accent);
        border-color: color-mix(
          in srgb,
          var(--studio-accent) 45%,
          var(--studio-border)
        );
        background: var(--studio-accent-soft);
      }
      .layer-row.is-hidden > span {
        opacity: 0.5;
      }
      .layer-row.dragging {
        opacity: 0.42;
      }
      .layer-row.drop-before::before,
      .layer-row.drop-after::before {
        content: "";
        position: absolute;
        left: 2px;
        right: 2px;
        z-index: 4;
        height: 2px;
        border-radius: 2px;
        background: var(--studio-accent);
        box-shadow: 0 0 0 1px
          color-mix(in srgb, var(--studio-accent) 22%, transparent);
        pointer-events: none;
      }
      .layer-row.drop-before::before {
        top: -2px;
      }
      .layer-row.drop-after::before {
        bottom: -2px;
      }
      .layer-row {
        cursor: default;
        user-select: none;
      }
      .layer-row .drag {
        width: 24px;
        height: 28px;
        color: var(--studio-muted);
        cursor: grab;
        touch-action: none;
      }
      .layer-row .drag:active {
        cursor: grabbing;
      }
      .layer-row .chevron {
        width: 16px;
        height: 24px;
      }
      .layer-row .layer-type-icon {
        width: 16px;
        height: 16px;
        color: var(--studio-accent);
        --mdc-icon-size: 16px;
      }
      .layer-row > span {
        min-width: 0;
        display: grid;
      }
      .layer-row strong {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 11px;
        line-height: 1.2;
      }
      .layer-row small {
        display: flex;
        align-items: center;
        gap: 5px;
        color: var(--studio-muted);
        font-size: 8px;
        line-height: 1.15;
        text-transform: capitalize;
      }
      .badge {
        padding: 0 4px;
        border: 1px solid var(--studio-border);
        border-radius: 999px;
        font-size: 8px;
        text-transform: none;
      }
      .rename {
        width: 100%;
        height: 20px;
        padding: 0 4px;
        border: 1px solid var(--studio-accent);
        border-radius: 4px;
        background: var(--card-background-color, #fff);
        color: var(--studio-text);
        font-size: 11px;
      }
      .layer-actions {
        display: flex;
        align-items: center;
        gap: 1px;
        opacity: 0;
        pointer-events: none;
        transition: opacity 100ms ease;
      }
      .layer-row:hover .layer-actions,
      .layer-row:focus-within .layer-actions,
      .layer-row.active .layer-actions {
        opacity: 1;
        pointer-events: auto;
      }
      .layer-row button {
        display: grid;
        place-items: center;
        width: 27px;
        height: 27px;
        padding: 0;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--studio-muted);
      }
      .layer-row button:hover {
        color: var(--studio-text);
        background: color-mix(in srgb, var(--studio-text) 8%, transparent);
      }
      .layer-row button.delete:hover {
        color: var(--error-color, #db4437);
      }
      .layer-row button ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
    `
		];
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.stopGesture?.();
	}
	willUpdate(e) {
		e.has("selectedItemId") && this.selectedItemId && this.expandAbove(this.selectedItemId), e.has("items") && (this.focusedItemId = this.itemIdOfFocus());
	}
	updated(e) {
		if (e.has("renameRequestId") && this.renameRequestId) {
			let e = c(this.items, this.renameRequestId);
			e && this.startRename(e), U(this, "rename-handled");
		}
		e.has("selectedItemId") && this.selectedItemId && this.scrollToRow(this.selectedItemId), e.has("items") && this.keepFocusOnItem();
	}
	rowOf(e) {
		return this.shadowRoot?.querySelector(`.layer-row[data-item-id="${CSS.escape(e)}"]`);
	}
	itemIdOfFocus() {
		let e = this.shadowRoot?.activeElement;
		if (!(!e || e instanceof HTMLInputElement)) return e.closest(".layer-row")?.dataset.itemId;
	}
	keepFocusOnItem() {
		let { focusedItemId: e } = this;
		if (!e || e === this.itemIdOfFocus()) return;
		let t = this.rowOf(e);
		t && (this.focusSource.moveTo(t), this.scrollToRow(e));
	}
	expandAbove(e) {
		let t = d(this.items, e).filter((e) => this.collapsed.has(e.id));
		if (t.length === 0) return;
		let n = new Set(this.collapsed);
		for (let e of t) n.delete(e.id);
		this.collapsed = n;
	}
	scrollToRow(e) {
		let t = this.layerList, n = this.rowOf(e);
		if (!t || !n) return;
		let r = n.offsetTop - t.offsetTop;
		r < t.scrollTop && (t.scrollTop = r);
		let i = r + n.offsetHeight - t.clientHeight;
		i > t.scrollTop && (t.scrollTop = i);
	}
	toggleCollapsed(e, t) {
		e.stopPropagation();
		let n = new Set(this.collapsed);
		n.has(t.id) ? n.delete(t.id) : n.add(t.id), this.collapsed = n;
	}
	onSearchInput(e) {
		this.searchText = Eh(e);
	}
	startRename(e) {
		this.renamingId = e.id, this.updateComplete.then(() => this.shadowRoot?.querySelector(".rename")?.select());
	}
	commitRename(e, t) {
		this.renamingId === t.id && (this.renamingId = "", U(this, "item-rename", {
			itemId: t.id,
			name: Eh(e)
		}));
	}
	onRenameKeyDown(e, t) {
		e.stopPropagation(), e.key === "Enter" && this.commitRename(e, t), e.key === "Escape" && (this.renamingId = "");
	}
	onRowPointerDown(e, t) {
		let n = e.composedPath()[0];
		e.button !== 0 || !(n instanceof HTMLElement) || n.closest("button, input") || this.policy.allows("structure", [t.id]) && this.startDrag(e, t.id);
	}
	cancelDrag() {
		this.draggingId || this.stopGesture?.(), this.clearDrag();
	}
	startDrag(e, t) {
		this.stopGesture = LS({
			origin: e,
			threshold: kE,
			onActivate: () => {
				this.draggingId = t, this.suppressClick = !0;
			},
			onMove: (e) => {
				e.preventDefault(), this.draggingId && (this.dropTarget = this.dropTargetAt(e, t));
			},
			onEnd: (e) => {
				let n = this.isUncoveredAt(e) ? this.dropTarget : void 0;
				this.clearDrag(), window.setTimeout(() => {
					this.suppressClick = !1;
				}, 0), n && U(this, "layers-reorder", {
					itemId: t,
					targetId: n.itemId,
					edge: n.zone
				});
			},
			onCancel: () => {
				this.suppressClick = !1, this.clearDrag();
			}
		});
	}
	isUncoveredAt({ clientX: e, clientY: t }) {
		let n = this.shadowRoot?.elementFromPoint(e, t);
		return !!(n && this.renderRoot.contains(n));
	}
	dropTargetAt(e, n) {
		let r = this.shadowRoot?.elementFromPoint(e.clientX, e.clientY)?.closest(".layer-row, .root-row");
		if (!r) return;
		if (r.classList.contains("root-row")) return {
			itemId: "",
			zone: "inside"
		};
		let i = r.dataset.itemId, a = i ? c(this.items, i) : void 0;
		if (!a || f(this.items, a.id, n)) return;
		let o = r.getBoundingClientRect(), s = DE((e.clientY - o.top) / o.height, t(a));
		if (this.policy.allows("structure", [n])) return {
			itemId: a.id,
			zone: s
		};
	}
	clearDrag() {
		this.draggingId = "", this.dropTarget = void 0;
	}
	runCommand(e, t, n) {
		e.stopPropagation(), U(this, "command", {
			id: t,
			itemId: n.id
		});
	}
	collapse() {
		U(this, "inspector-collapse", { collapsed: !0 });
	}
	selectRow(e, t) {
		this.suppressClick || U(this, "item-select", {
			itemId: t.id,
			additive: Ih(e)
		});
	}
	selectRoot() {
		U(this, "item-select", { itemId: "" });
	}
	exitGroup() {
		U(this, "command", { id: "exit-group" });
	}
	onRowContextMenu(e, t) {
		e.preventDefault(), e.stopPropagation(), U(this, "context-menu", {
			source: "tree",
			itemId: t.id,
			clientX: e.clientX,
			clientY: e.clientY
		});
	}
	isSpaceForRow(e) {
		return e.key === " " && Ph(e, this.focusSource.isPointer);
	}
	onRootKeyDown(e) {
		(e.key === "Enter" || this.isSpaceForRow(e)) && (e.preventDefault(), this.selectRoot());
	}
	onRowKeyDown(e, t) {
		e.target === e.currentTarget && (this.isSpaceForRow(e) && (e.preventDefault(), U(this, "item-select", { itemId: t.id })), e.key === "F2" && (e.preventDefault(), this.startRename(t)));
	}
	onTreeKeyDown(e) {
		if (e.target instanceof HTMLInputElement) return;
		if (e.altKey) {
			this.selectFocusedRow(e);
			return;
		}
		let t = EE(this.items, this.collapsed, this.searchText), n = c(this.items, this.selectedItemId);
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			e.preventDefault();
			let n = OE(t, this.selectedItemId, e.key === "ArrowDown" ? 1 : -1);
			n && this.focusAndSelect(n);
		}
		e.key === "ArrowLeft" && n && (e.preventDefault(), this.foldOrGoUp(n, t)), e.key === "ArrowRight" && n && (e.preventDefault(), this.unfoldOrGoDown(n, t));
	}
	selectFocusedRow({ key: e }) {
		if (e !== "ArrowUp" && e !== "ArrowDown") return;
		let t = this.itemIdOfFocus();
		t && !this.selectedItemIds.includes(t) && U(this, "item-select", { itemId: t });
	}
	focusAndSelect(e) {
		U(this, "item-select", { itemId: e.item.id }), this.updateComplete.then(() => this.rowOf(e.item.id)?.focus());
	}
	foldOrGoUp(e, n) {
		if (t(e) && !this.collapsed.has(e.id)) {
			this.collapsed = /* @__PURE__ */ new Set([...this.collapsed, e.id]);
			return;
		}
		let r = d(this.items, e.id)[0], i = r && n.find((e) => e.item.id === r.id);
		i && this.focusAndSelect(i);
	}
	unfoldOrGoDown(e, n) {
		if (!t(e)) return;
		if (this.collapsed.has(e.id)) {
			let t = new Set(this.collapsed);
			t.delete(e.id), this.collapsed = t;
			return;
		}
		let [r] = a(e.children, e), i = r && n.find((e) => e.item.id === r.id);
		i && this.focusAndSelect(i);
	}
	renderCommandButton(e, t) {
		let n = {
			...Ep(t),
			policy: this.policy
		}, r = Gp(e);
		if (!r.isEnabled(n)) return F;
		let i = Zp(r, n, Fh());
		return P`
      <button
        class=${e === "delete-item" ? "delete" : ""}
        title=${i.title}
        aria-label=${`${i.label} ${t.name}`}
        @click=${(n) => this.runCommand(n, e, t)}
      >
        <ha-icon .icon=${i.icon}></ha-icon>
      </button>
    `;
	}
	chevronLabel(e, t) {
		return t ? A.structure.collapseRow(e.name) : A.structure.expandRow(e.name);
	}
	renderChevron(e) {
		if (!t(e)) return P`
        <span></span>
      `;
		let n = !this.collapsed.has(e.id);
		return P`
      <button
        class="chevron"
        aria-label=${this.chevronLabel(e, n)}
        aria-expanded=${n}
        @click=${(t) => this.toggleCollapsed(t, e)}
      >
        <ha-icon
          icon=${n ? "mdi:chevron-down" : "mdi:chevron-right"}
        ></ha-icon>
      </button>
    `;
	}
	renderName(e) {
		return this.renamingId === e.id ? P`
      <input
        class="rename"
        aria-label=${A.structure.rename}
        .value=${e.name}
        @click=${(e) => e.stopPropagation()}
        @keydown=${(t) => this.onRenameKeyDown(t, e)}
        @blur=${(t) => this.commitRename(t, e)}
      />
    ` : P`
        <strong>${e.name}</strong>
      `;
	}
	kindLabel(e) {
		return e.kind === "widget" ? A.structure.widget : e.kind === "container" ? e.grouped ? A.structure.group : A.structure.container : e.primitive.type;
	}
	renderCaption(e) {
		return P`
      <small>
        ${this.kindLabel(e)}
        ${t(e) ? P`
                <span>(${e.children.length})</span>
              ` : F}
        ${t(e) && e.grouped ? P`
                <span class="badge">${A.structure.groupBadge}</span>
              ` : F}
      </small>
    `;
	}
	renderRow(e) {
		let { item: n, depth: r } = e, i = this.dropTarget?.itemId === n.id ? this.dropTarget.zone : void 0, a = Bx({
			"layer-row": !0,
			active: this.selectedItemIds.includes(n.id),
			"is-hidden": n.hidden,
			dragging: n.id === this.draggingId,
			"drop-before": i === "before",
			"drop-after": i === "after",
			"drop-inside": i === "inside"
		});
		return P`
      <div
        role="treeitem"
        tabindex="0"
        aria-label=${n.name}
        aria-level=${r + 1}
        aria-expanded=${t(n) ? !this.collapsed.has(n.id) : F}
        aria-selected=${this.selectedItemIds.includes(n.id)}
        data-item-id=${n.id}
        data-depth=${r}
        style=${V({ "--depth": String(r) })}
        class=${a}
        @pointerdown=${(e) => this.onRowPointerDown(e, n)}
        @click=${(e) => this.selectRow(e, n)}
        @contextmenu=${(e) => this.onRowContextMenu(e, n)}
        @keydown=${(e) => this.onRowKeyDown(e, n)}
      >
        ${this.renderChevron(n)}
        <ha-icon
          class="layer-type-icon"
          .icon=${pE(n, this.widgets, this.primitives)}
        ></ha-icon>
        <span>${this.renderName(n)} ${this.renderCaption(n)}</span>
        <div class="layer-actions">
          ${jE(n).map((e) => this.renderCommandButton(e, n))}
        </div>
      </div>
    `;
	}
	renderRootRow() {
		let e = this.dropTarget?.itemId === "" && this.dropTarget.zone === "inside";
		return P`
      <div
        class=${Bx({
			"root-row": !0,
			active: this.selectedItemIds.length === 0,
			"drop-inside": e
		})}
        role="treeitem"
        tabindex="0"
        aria-label=${A.structure.rootName}
        aria-level="0"
        aria-selected=${this.selectedItemIds.length === 0}
        @click=${this.selectRoot}
        @keydown=${this.onRootKeyDown}
      >
        <ha-icon icon="mdi:monitor-dashboard"></ha-icon>
        ${A.structure.root(this.items.length)}
      </div>
    `;
	}
	renderBreadcrumb() {
		let e = c(this.items, this.enteredGroupId);
		return e ? P`
      <nav class="breadcrumb" aria-label=${A.structure.breadcrumb}>
        <span>${A.structure.rootName}</span>
        <span>›</span>
        <strong>${e.name}</strong>
        <button @click=${this.exitGroup}>${A.structure.exit}</button>
      </nav>
    ` : F;
	}
	renderRows() {
		let e = EE(this.items, this.collapsed, this.searchText);
		return this.items.length === 0 ? P`
        <p class="empty-layers">${A.structure.empty}</p>
      ` : P`
      ${this.renderRootRow()} ${e.map((e) => this.renderRow(e))}
    `;
	}
	render() {
		return P`
      <section class="layers">
        <header>
          <div>
            <span class="eyebrow">${A.structure.title}</span>
            <h2>${A.structure.heading}</h2>
          </div>
          <div class="layers-header-actions">
            <span class="count">${u(this.items)}</span>
            <button
              class="icon-button"
              title=${A.structure.collapse}
              aria-label=${A.structure.collapse}
              @click=${this.collapse}
            >
              <ha-icon icon="mdi:chevron-right"></ha-icon>
            </button>
          </div>
        </header>
        ${this.renderBreadcrumb()}
        <label class="tree-search">
          <input
            type="search"
            aria-label=${A.structure.search}
            placeholder=${A.structure.searchPlaceholder}
            .value=${this.searchText}
            @input=${this.onSearchInput}
          />
        </label>
        <div class="layer-list" role="tree" @keydown=${this.onTreeKeyDown}>
          ${this.renderRows()}
        </div>
      </section>
    `;
	}
};
q([R({ attribute: !1 })], Z.prototype, "policy", void 0), q([R({ attribute: !1 })], Z.prototype, "items", void 0), q([R({ attribute: !1 })], Z.prototype, "widgets", void 0), q([R({ attribute: !1 })], Z.prototype, "primitives", void 0), q([R()], Z.prototype, "selectedItemId", void 0), q([R({ attribute: !1 })], Z.prototype, "selectedItemIds", void 0), q([R()], Z.prototype, "enteredGroupId", void 0), q([R({ attribute: !1 })], Z.prototype, "focusSource", void 0), q([R()], Z.prototype, "renameRequestId", void 0), q([z()], Z.prototype, "collapsed", void 0), q([z()], Z.prototype, "searchText", void 0), q([z()], Z.prototype, "renamingId", void 0), q([z()], Z.prototype, "draggingId", void 0), q([z()], Z.prototype, "dropTarget", void 0), q([B(".layer-list")], Z.prototype, "layerList", void 0), Z = q([L("ods-structure")], Z);
//#endregion
//#region src/ods-inspector.ts
var ME = 340, NE = 560, PE = () => ({
	key: "background",
	label: A.fields.background,
	shape: "color",
	section: "appearance"
}), FE = (e) => {
	let { pictureWidth: t, pictureHeight: n } = A.fields;
	return e.key === "xsize" ? {
		...e,
		label: t
	} : e.key === "ysize" ? {
		...e,
		label: n
	} : e;
}, IE = ["padding", "snapSize"], LE = (e) => IE.some((t) => t === e), RE = (e) => e.label, Q = class extends I {
	constructor(...e) {
		super(...e), this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.renameRequestId = "", this.collapsed = !1, this.width = 350, this.showCorners = !1;
	}
	static {
		this.styles = [
			W,
			G,
			bx,
			N`
      :host {
        display: contents;
      }
      .panel {
        position: relative;
        min-width: 0;
        min-height: 0;
        background: var(--studio-surface);
      }
      .inspector {
        min-width: 0;
        border-left: 1px solid var(--studio-border);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        overflow-anchor: none;
      }
      .panel-rail {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        gap: 12px;
        padding: 10px 6px;
      }
      .right-rail {
        border-left: 1px solid var(--studio-border);
      }
      .rail-label {
        writing-mode: vertical-rl;
        color: var(--studio-muted);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .rail-warning {
        color: var(--warning-color, #ffa600);
      }
      .panel-resizer {
        position: absolute;
        left: -4px;
        top: 0;
        bottom: 0;
        width: 8px;
        cursor: ew-resize;
        z-index: 6;
      }
      .panel-resizer:hover {
        background: color-mix(in srgb, var(--studio-accent) 30%, transparent);
      }
      .properties {
        min-height: 0;
        flex: 1 1 auto;
        overflow: auto;
        overflow-anchor: none;
        overscroll-behavior: contain;
      }
      .inspector-title {
        min-height: 46px;
        display: grid;
        grid-template-columns: 30px minmax(0, 1fr) auto;
        align-items: center;
        gap: 7px;
        padding: 6px 12px;
        border-bottom: 1px solid var(--studio-border);
      }
      .inspector-title > ha-icon {
        color: var(--studio-accent);
      }
      .inspector-title h2 {
        margin: 0;
        font-size: 15px;
      }
      .inspector-title p {
        margin: 3px 0 0;
        color: var(--studio-muted);
        font-size: 10px;
      }
      .inspector-section {
        border-bottom: 1px solid var(--studio-border);
      }
      .inspector-section > summary {
        display: flex;
        align-items: center;
        height: 38px;
        padding: 0 14px;
        cursor: pointer;
        gap: 7px;
        list-style: none;
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.045em;
        text-transform: uppercase;
      }
      .inspector-section > summary::-webkit-details-marker {
        display: none;
      }
      /* The arrow that says a section opens and closes: right when closed, down when open. */
      .inspector-section > summary::before {
        content: "";
        flex: none;
        border: 4px solid transparent;
        border-left: 5px solid currentColor;
        border-right: 0;
        transition: transform 0.12s;
      }
      .inspector-section[open] > summary::before {
        transform: rotate(90deg);
      }
      .section-body {
        padding: 0 14px 12px;
      }
      .changed-dot {
        flex: none;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--studio-accent);
      }
      .reset-link {
        margin-inline-start: auto;
        padding: 2px 4px;
        border: 0;
        background: transparent;
        color: var(--studio-accent);
        font-size: 10px;
        font-weight: 500;
        letter-spacing: 0;
        text-transform: none;
        cursor: pointer;
      }
      .reset-link:hover {
        text-decoration: underline;
      }
      .field-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      /* A line each, as the sizes above: some names leave no room for a number in half of one. */
      ods-child-rules + .field-grid {
        grid-template-columns: minmax(0, 1fr);
        margin-top: 10px;
      }
      .disclosure > ods-anchor-picker {
        margin-top: 6px;
      }
      .stack-field {
        display: grid;
        gap: 5px;
        min-width: 0;
        color: var(--studio-muted);
        font-size: 10px;
      }
      .stack-field select {
        width: 100%;
        min-width: 0;
        height: 36px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 7px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-text);
      }
      .section-body > ods-property-field,
      .section-body > ods-expression-field,
      .section-body > .text-button {
        margin-top: 10px;
      }
      .field-grid + .field-grid,
      .field-grid + .stack-field,
      .stack-field + .field-grid {
        margin-top: 10px;
      }
      .metrics {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 5px 12px;
        font: 10px var(--code-font-family, monospace);
      }
      .metrics strong {
        text-align: right;
      }
      .locked-notice {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin: 8px 12px;
        padding: 7px 9px;
        border: 1px solid
          color-mix(
            in srgb,
            var(--warning-color, #ffa600) 45%,
            var(--studio-border)
          );
        border-radius: 7px;
        background: color-mix(
          in srgb,
          var(--warning-color, #ffa600) 10%,
          var(--studio-surface)
        );
        font-size: 11px;
      }
      .locked-notice span {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .locked-notice ha-icon {
        width: 15px;
        height: 15px;
        --mdc-icon-size: 15px;
      }
      .locked-notice button {
        min-height: 26px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        color: var(--primary-text-color);
        background: var(--studio-surface);
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      @media (max-width: 900px) {
        .inspector,
        .panel-rail {
          display: none;
        }
      }
    `
		];
	}
	cancelDrag() {
		this.structure?.cancelDrag();
	}
	willUpdate(e) {
		e.has("selectedItemId") && (this.showCorners = !1);
	}
	updated(e) {
		e.has("selectedItemId") && this.propertiesPanel && (this.propertiesPanel.scrollTop = 0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.stopGesture?.();
	}
	startResize(e) {
		e.preventDefault();
		let t = e.clientX, n = this.width;
		this.stopGesture = LS({
			origin: e,
			onMove: (e) => {
				let r = n + t - e.clientX;
				U(this, "inspector-resize", { width: S(r, ME, NE) });
			}
		});
	}
	expand() {
		U(this, "inspector-collapse", { collapsed: !1 });
	}
	numberFrom(e) {
		let t = Math.round(Number(e.detail.value));
		return Number.isFinite(t) ? t : void 0;
	}
	onItemFieldChange(e, t) {
		e.stopPropagation();
		let n = this.numberFrom(e);
		n !== void 0 && (t.stored && t.key.includes("_") ? U(this, "primitive-change", { value: { [t.key]: n } }) : U(this, "item-number-change", {
			key: t.key,
			value: n
		}));
	}
	onDisplayFieldChange(e) {
		e.stopPropagation();
		let { key: t } = e.detail, n = this.numberFrom(e);
		n !== void 0 && LE(t) && U(this, "display-number-change", {
			key: t,
			value: n
		});
	}
	onPicksChange(e, t, n) {
		let r = n.widget.sources[t.key] ?? [], i = e.detail.value[t.key];
		U(this, "widget-picks-change", {
			sourceKey: t.key,
			picks: el(r, i)
		});
	}
	reloadWidgets() {
		U(this, "widgets-reload");
	}
	unlock(e) {
		U(this, "command", {
			id: "toggle-locked",
			itemId: e.id
		});
	}
	renderHeader(e, t, n) {
		return P`
      <div class="inspector-title">
        <ha-icon .icon=${n}></ha-icon>
        <div>
          <h2>${e}</h2>
          <p>${t}</p>
        </div>
      </div>
    `;
	}
	isSelected(e) {
		return "itemId" in e && this.selectedItemIds.includes(e.itemId);
	}
	renderWarnings(e) {
		return e.map((e) => P`
        <ha-alert class="warning" alert-type="warning">
          ${Bb(e)}
        </ha-alert>
      `);
	}
	renderSelectionWarnings() {
		let e = this.preview?.warnings ?? [];
		return this.renderWarnings(e.filter((e) => this.isSelected(e)));
	}
	renderMetrics() {
		let e = this.preview;
		if (!e) return F;
		let { timings: t } = e, n = A.inspector.metrics, r = [
			[n.queue, t.queue],
			[n.data, t.data],
			[n.compile, t.compile],
			[n.render, t.render],
			[n.encode, t.encode],
			[n.total, t.pipeline]
		];
		return P`
      ${this.renderWarnings(e.warnings.filter((e) => !this.isSelected(e)))}
      <details class="inspector-section telemetry">
        <summary>${A.inspector.diagnostics}</summary>
        <div class="section-body metrics">
          ${r.map(([e, t]) => P`
              <span>${e}</span>
              <strong>${A.common.milliseconds(t)}</strong>
            `)}
        </div>
      </details>
    `;
	}
	renderDisplayField(e, t, n, r) {
		return P`
      <ods-property-field
        .label=${e}
        .fieldKey=${t}
        .value=${this.dashboard.display[t]}
        .min=${n}
        .max=${r}
        @field-change=${this.onDisplayFieldChange}
      ></ods-property-field>
    `;
	}
	onDashboardBackgroundChange(e) {
		e.stopPropagation();
		let t = e.detail.value;
		typeof t == "string" && U(this, "display-background-change", { color: t });
	}
	renderDashboardBackground() {
		return P`
      <ods-value-field
        .field=${PE()}
        .value=${this.dashboard.display.background}
        .palette=${this.dashboard.display.palette}
        .display=${this.dashboard.display}
        @primitive-field-change=${this.onDashboardBackgroundChange}
      ></ods-value-field>
    `;
	}
	renderWorkingArea() {
		return P`
      <div class="field-grid">
        ${this.renderDisplayField(A.fields.padding, "padding", 0, 1024)}
        ${this.renderDisplayField(A.fields.snapSize, "snapSize", 1, 256)}
      </div>
      <p class="field-help">${A.inspector.workingAreaHelp}</p>
    `;
	}
	renderDashboardInspector() {
		return P`
      ${this.renderHeader(A.inspector.dashboard, A.inspector.dashboardHint, "mdi:monitor")}
      <details class="inspector-section" open>
        <summary>${A.inspector.appearance}</summary>
        <div class="section-body">
          ${this.renderDashboardBackground()}
          ${this.isBasic ? F : this.renderWorkingArea()}
        </div>
      </details>
      ${this.renderMetrics()}
    `;
	}
	renderLayoutField(e, t) {
		let n = this.policy.allows(Ne(e.key), [t.id]), r = P`
      <ods-property-field
        .label=${e.label}
        .fieldKey=${e.key}
        unit="px"
        .value=${e.value}
        .min=${e.min}
        .max=${e.max}
        .disabled=${t.locked || !n}
        @field-change=${(t) => this.onItemFieldChange(t, e)}
      ></ods-property-field>
    `;
		return e.stored ? this.renderExpressible(t, e.key, e.label, r) : r;
	}
	renderExpressible(e, t, n, r) {
		return P`
      <ods-expression-field
        .label=${n}
        .fieldKey=${t}
        .expression=${e.expressions?.[t]}
        .disabled=${e.locked}
      >
        ${r}
      </ods-expression-field>
    `;
	}
	renderVisibility(e) {
		return this.renderExpressible(e, Le, A.expression.visibleLabel, P`
        <span class="field-help">${A.expression.alwaysVisible}</span>
      `);
	}
	renderCornerToggle(e) {
		return qo(e, this.primitives) ? P`
      <button
        type="button"
        class="text-button"
        @click=${() => this.showCorners = !this.showCorners}
      >
        ${this.showCorners ? A.expression.derivedFields : A.expression.cornerFields}
      </button>
    ` : F;
	}
	renderLockedNotice(e) {
		return e.locked ? P`
      <div class="locked-notice">
        <span>
          <ha-icon icon="mdi:lock"></ha-icon>
          ${A.inspector.locked}
        </span>
        <button
          type="button"
          aria-label=${A.inspector.unlockElement}
          @click=${() => this.unlock(e)}
        >
          ${A.inspector.unlock}
        </button>
      </div>
    ` : F;
	}
	onAlignChoice(e) {
		e.stopPropagation(), U(this, "align-in-parent", { place: e.detail.anchor });
	}
	renderAlignInParent(e) {
		let t = vd(e, this.primitives), n = e.locked || t.position.length > 0;
		return P`
      <details class="disclosure">
        <summary>${A.inspector.alignInParent}</summary>
        <ods-anchor-picker
          .disabled=${n}
          @anchor-change=${this.onAlignChoice}
        ></ods-anchor-picker>
      </details>
    `;
	}
	renderLayoutNotice(e, t) {
		return P`
      <div class="locked-notice">${e}</div>
      ${this.renderUnplacedNotice(t)}
    `;
	}
	renderUnplacedNotice(e) {
		return e.some(this.policy.withoutFrame) ? P`
      <div class="locked-notice">${A.inspector.unplaced}</div>
    ` : F;
	}
	renderLayoutRules(e) {
		return e.kind !== "container" || !this.policy.allows("rules", [e.id]) ? F : P`
      <ods-layout-rules
        .item=${e}
        .primitives=${this.primitives}
      ></ods-layout-rules>
    `;
	}
	onChildRuleChange(e) {
		Es(e.detail.key) && this.layoutRules?.focusLayout();
	}
	renderArranged(e, t) {
		let n = ({ key: t }) => this.policy.allows(Ne(t), [e.id]), { grid: r, extra: i } = Jo(e, this.dashboard, this.primitives), a = [...r, ...i].filter(n).map(FE), o = dc(e, t, us(t.layoutRules ?? {}), this.dashboard.display, this.preview?.itemBounds);
		return this.policy.withoutFrame(e.id) && (o.frame = void 0), P`
      ${this.renderUnplacedNotice([e.id])}
      <ods-child-rules
        .item=${e}
        .context=${o}
        @layout-rule-change=${this.onChildRuleChange}
      ></ods-child-rules>
      ${a.length > 0 ? P`
              <div class="field-grid">
                ${a.map((t) => this.renderLayoutField(t, e))}
              </div>
            ` : F}
      ${e.kind === "primitive" ? this.renderValueFields(e, "layout", n) : F}
    `;
	}
	renderPlacement(e) {
		let t = s(this.dashboard.items, e.id)?.parent;
		if (t && this.policy.allows("request", [e.id])) return this.renderArranged(e, t);
		if (!this.policy.allows("place", [e.id])) return this.renderLayoutNotice(A.inspector.automaticLayout, [e.id]);
		let { grid: n, extra: r } = Jo(e, this.dashboard, this.primitives, this.showCorners);
		return P`
      ${this.renderUnplacedNotice([e.id])}
      <div class="field-grid">
        ${n.map((t) => this.renderLayoutField(t, e))}
      </div>
      ${this.policy.allows("size", [e.id]) ? F : P`
              <p class="field-help">${A.inspector.automaticInGroup}</p>
            `}
      ${r.map((t) => this.renderLayoutField(t, e))}
      ${e.kind === "primitive" ? this.renderValueFields(e, "layout") : F}
      ${this.renderCornerToggle(e)}
      ${this.policy.allows("align", [e.id]) ? this.renderAlignInParent(e) : F}
    `;
	}
	renderLayoutSection(e) {
		return P`
      <details class="inspector-section" open>
        <summary>${A.inspector.layout}</summary>
        <div class="section-body">
          ${this.renderPlacement(e)} ${this.renderLayoutRules(e)}
          ${this.renderVisibility(e)}
        </div>
      </details>
    `;
	}
	formSchema(e, t = !1) {
		return {
			name: e.key,
			label: e.label,
			required: t,
			selector: Uc(e.selector, this.dashboard.display.palette)
		};
	}
	renderWidgetField(e, t, n) {
		let r = qc(e);
		return r ? P`
      <div class=${r.shape === "number" ? "value-field" : "value-field wide"}>
        <ods-value-field
          .hass=${this.hass}
          .field=${r}
          .value=${t}
          .palette=${this.dashboard.display.palette}
          .display=${this.dashboard.display}
          @primitive-field-change=${(e) => this.onWidgetFieldChange(e, n)}
        ></ods-value-field>
      </div>
    ` : this.renderFormField(e, t, n);
	}
	onWidgetFieldChange(e, t) {
		e.stopPropagation(), t(e.detail.key, e.detail.value);
	}
	renderFormField(e, t, n) {
		return P`
      <div class="value-field wide">
        <ha-form
          .hass=${this.hass}
          .data=${{ [e.key]: t }}
          .schema=${[this.formSchema(e)]}
          .computeLabel=${RE}
          @value-changed=${(t) => n(e.key, t.detail.value[e.key])}
        ></ha-form>
      </div>
    `;
	}
	setWidgetOption(e, t) {
		U(this, "widget-options-change", { value: { [e]: t } });
	}
	setPickField(e, t, n, r, i) {
		let a = e.widget.sources[t.key] ?? [];
		U(this, "widget-picks-change", {
			sourceKey: t.key,
			picks: tl(a, n, { [r]: i }, t)
		});
	}
	renderPickFields(e, t, n) {
		let r = typeof n.label == "string" && n.label ? n.label : n.id;
		return P`
      <details class="pick-fields" data-pick=${n.id}>
        <summary>${r}</summary>
        <div class="value-fields">
          ${t.perSource.map((r) => this.renderWidgetField(r, n[r.key], (r, i) => this.setPickField(e, t, n.id, r, i)))}
        </div>
      </details>
    `;
	}
	renderSource(e, t) {
		let n = e.widget.sources[t.key] ?? [];
		return P`
      <div class="widget-source" data-source=${t.key}>
        <ha-form
          .hass=${this.hass}
          .data=${{ [t.key]: $c(t, n) }}
          .schema=${[this.formSchema(t, t.required)]}
          .computeLabel=${RE}
          @value-changed=${(n) => this.onPicksChange(n, t, e)}
        ></ha-form>
        ${t.perSource.length > 0 ? n.map((n) => this.renderPickFields(e, t, n)) : F}
      </div>
    `;
	}
	renderSources(e, t) {
		return t.sources.length === 0 ? F : P`
      ${this.preview?.exampleItems.includes(e.id) ? P`
              <p>${A.inspector.exampleHint}</p>
            ` : F}
      <details class="inspector-section" open>
        <summary>${A.inspector.dataSources}</summary>
        <div class="section-body">
          ${t.sources.map((t) => this.renderSource(e, t))}
        </div>
      </details>
    `;
	}
	renderResettableSummary(e, t, n) {
		return P`
      <summary>
        ${e}
        ${t ? P`
                <span
                  class="changed-dot"
                  title=${A.inspector.changed}
                ></span>
                <button
                  type="button"
                  class="reset-link"
                  title=${A.inspector.resetTitle(e)}
                  @click=${(e) => {
			e.preventDefault(), e.stopPropagation(), n();
		}}
                >
                  ${A.inspector.reset}
                </button>
              ` : F}
      </summary>
    `;
	}
	renderOptionSection(e, t, n) {
		let r = hE(t.fields.filter((e) => e.default !== void 0), e.widget.options);
		return P`
      <details class="inspector-section" ?open=${n}>
        ${this.renderResettableSummary(t.section, r.length > 0, () => U(this, "widget-options-change", { value: gE(r) }))}
        <div class="section-body">
          <div class="value-fields">
            ${t.fields.map((t) => this.renderWidgetField(t, e.widget.options[t.key], (e, t) => this.setWidgetOption(e, t)))}
          </div>
        </div>
      </details>
    `;
	}
	renderUnknownSettings({ widget: e }) {
		let t = this.widgets.some(({ id: t }) => t === e.type) ? A.inspector.widgetNotConverted(e.type) : A.inspector.widgetMissing(e.type);
		return P`
      <details class="inspector-section" open>
        <summary>${A.inspector.widgetSettings}</summary>
        <div class="section-body">
          <ha-alert alert-type="warning">${t}</ha-alert>
          <button
            type="button"
            class="text-button"
            @click=${this.reloadWidgets}
          >
            ${A.library.reloadWidgets}
          </button>
        </div>
      </details>
    `;
	}
	renderWidgetSettings(e) {
		let { widgetDefinition: t } = this;
		return t ? P`
      ${this.renderSources(e, t)}
      ${nl(t.options, this.dashboard.timeFormat).map((t, n) => this.renderOptionSection(e, t, n === 0))}
    ` : this.renderUnknownSettings(e);
	}
	fieldSpan(e) {
		return e.shape === "number" ? "" : "wide";
	}
	renderValueField(e, t) {
		let n = { ...e.primitive }, r = P`
      <ods-value-field
        .hass=${this.hass}
        .field=${t}
        .value=${n[t.key]}
        .palette=${this.dashboard.display.palette}
        .display=${this.dashboard.display}
        .disabled=${e.locked}
      ></ods-value-field>
    `;
		return P`
      <div class=${`value-field ${this.fieldSpan(t)}`}>
        ${this.renderExpressible(e, t.key, t.label, r)}
      </div>
    `;
	}
	renderValueFields(e, t, n = (e) => !e.advanced) {
		return P`
      <div class="value-fields">
        ${$o(e, this.primitives, t).filter(n).map((t) => this.renderValueField(e, t))}
      </div>
    `;
	}
	renderAdvancedFields(e) {
		let t = $o(e, this.primitives, "appearance").filter((e) => e.advanced);
		return t.length === 0 ? F : P`
      <details class="disclosure" ?open=${hE(t, { ...e.primitive }, e.expressions).length > 0}>
        <summary>${A.inspector.advanced}</summary>
        ${this.renderValueFields(e, "appearance", ({ advanced: e }) => !!e)}
      </details>
    `;
	}
	renderAppearance(e) {
		let t = hE($o(e, this.primitives, "appearance").filter((e) => !e.required || e.default !== void 0), { ...e.primitive }, e.expressions);
		return P`
      <details class="inspector-section" open>
        ${this.renderResettableSummary(A.inspector.appearance, t.length > 0, () => U(this, "primitive-fields-reset", { values: gE(t) }))}
        <div class="section-body">
          ${this.renderValueFields(e, "appearance")}
          ${this.renderAdvancedFields(e)}
        </div>
      </details>
    `;
	}
	onBackgroundFieldChange(e, t) {
		t.stopPropagation();
		let { key: n, value: r } = t.detail;
		U(this, "container-background-change", { value: {
			...Iu(e),
			[n]: r
		} });
	}
	renderBackgroundField(e, t) {
		let n = Iu(e);
		return P`
      <div
        class=${t.shape === "number" ? "value-field" : "value-field wide"}
      >
        <ods-value-field
          .hass=${this.hass}
          .field=${t}
          .value=${n[t.key]}
          .palette=${this.dashboard.display.palette}
          .display=${this.dashboard.display}
          .disabled=${e.locked}
          @primitive-field-change=${(t) => this.onBackgroundFieldChange(e, t)}
        ></ods-value-field>
      </div>
    `;
	}
	renderContainerBackground(e) {
		return e.grouped ? F : P`
      <details class="inspector-section" open>
        <summary>${A.inspector.background}</summary>
        <div class="section-body">
          <div class="value-fields">
            ${Fu().map((t) => this.renderBackgroundField(e, t))}
          </div>
        </div>
      </details>
    `;
	}
	renderItemSections(e) {
		return e.kind === "widget" ? P`
        ${this.isBasic ? F : this.renderLayoutSection(e)}
        ${this.renderWidgetSettings(e)}
      ` : e.kind === "container" ? P`
        ${this.renderLayoutSection(e)}
        ${this.renderContainerBackground(e)}
      ` : P`
      ${this.renderLayoutSection(e)} ${this.renderAppearance(e)}
    `;
	}
	kindOf(e) {
		return e.kind === "widget" ? A.inspector.kindWidget : e.kind === "container" ? e.grouped ? A.inspector.kindGroup : A.inspector.kindContainer : A.inspector.kindPrimitive;
	}
	renderGroupedChip(e) {
		return e.kind !== "container" || !e.grouped ? F : P`
      <div class="locked-notice grouped-chip">
        <span>
          <ha-icon icon="mdi:group"></ha-icon>
          ${A.inspector.groupedChip}
        </span>
      </div>
    `;
	}
	renderItemInspector(e) {
		return P`
      ${this.renderHeader(e.name, A.inspector.subtitle(this.kindOf(e), e.locked), pE(e, this.widgets, this.primitives))}
      ${this.renderSelectionWarnings()} ${this.renderGroupedChip(e)}
      ${this.renderLockedNotice(e)} ${this.renderItemSections(e)}
      ${this.renderMetrics()}
    `;
	}
	renderMultiInspector() {
		let e = this.selectedItemIds.length, t = PS(this.dashboard, this.selectedItemIds, (e) => this.preview?.itemBounds[e.id]);
		return P`
      ${this.renderHeader(A.inspector.selectedElements(e), A.inspector.selectionHint, "mdi:select-multiple")}
      ${this.renderSelectionWarnings()}
      ${this.selectedItemIds.every(this.policy.isAbsolute) ? F : this.renderLayoutNotice(A.inspector.automaticSelection, this.selectedItemIds)}
      ${t ? P`
              <details class="inspector-section" open>
                <summary>${A.inspector.boundingBox}</summary>
                <div class="section-body">
                  <div class="field-grid">
                    ${this.renderBoxValue(A.fields.x, t.x)}
                    ${this.renderBoxValue(A.fields.y, t.y)}
                    ${this.renderBoxValue(A.fields.width, t.width)}
                    ${this.renderBoxValue(A.fields.height, t.height)}
                  </div>
                </div>
              </details>
            ` : F}
    `;
	}
	renderBoxValue(e, t) {
		return P`
      <ods-property-field
        .label=${e}
        .fieldKey=${e}
        .value=${Math.round(t)}
        .disabled=${!0}
      ></ods-property-field>
    `;
	}
	renderRailWarning() {
		let e = this.preview?.warnings.length ?? 0;
		if (e === 0) return F;
		let t = A.warnings.count(e);
		return P`
      <span class="rail-warning" role="img" title=${t} aria-label=${t}>
        <ha-icon icon="mdi:alert-outline"></ha-icon>
      </span>
    `;
	}
	renderRail() {
		return P`
      <aside class="panel panel-rail right-rail">
        <button
          class="icon-button"
          title=${A.inspector.expand}
          aria-label=${A.inspector.expand}
          @click=${this.expand}
        >
          <ha-icon icon="mdi:chevron-left"></ha-icon>
        </button>
        ${this.renderRailWarning()}
        <span class="rail-label">${A.inspector.rail}</span>
      </aside>
    `;
	}
	renderProperties(e) {
		return this.selectedItemIds.length > 1 ? this.renderMultiInspector() : e ? this.renderItemInspector(e) : this.renderDashboardInspector();
	}
	get isBasic() {
		return this.dashboard.mode === "basic";
	}
	renderStructure() {
		return this.isBasic ? F : P`
      <ods-structure
        .items=${this.dashboard.items}
        .policy=${this.policy}
        .widgets=${this.widgets}
        .primitives=${this.primitives}
        .selectedItemId=${this.selectedItemId}
        .selectedItemIds=${this.selectedItemIds}
        .enteredGroupId=${this.enteredGroupId}
        .focusSource=${this.focusSource}
        .renameRequestId=${this.renameRequestId}
      ></ods-structure>
    `;
	}
	render() {
		if (this.collapsed) return this.renderRail();
		let e = c(this.dashboard.items, this.selectedItemId);
		return P`
      <aside class="panel inspector">
        <div
          class="panel-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label=${A.inspector.resize}
          @pointerdown=${this.startResize}
        ></div>
        ${this.renderStructure()}
        <section class="properties">${this.renderProperties(e)}</section>
      </aside>
    `;
	}
};
q([R({ attribute: !1 })], Q.prototype, "policy", void 0), q([R({ attribute: !1 })], Q.prototype, "hass", void 0), q([R({ attribute: !1 })], Q.prototype, "dashboard", void 0), q([R({ attribute: !1 })], Q.prototype, "widgets", void 0), q([R({ attribute: !1 })], Q.prototype, "widgetDefinition", void 0), q([R({ attribute: !1 })], Q.prototype, "primitives", void 0), q([R({ attribute: !1 })], Q.prototype, "preview", void 0), q([R()], Q.prototype, "selectedItemId", void 0), q([R({ attribute: !1 })], Q.prototype, "selectedItemIds", void 0), q([R()], Q.prototype, "enteredGroupId", void 0), q([R({ attribute: !1 })], Q.prototype, "focusSource", void 0), q([R()], Q.prototype, "renameRequestId", void 0), q([R({ type: Boolean })], Q.prototype, "collapsed", void 0), q([R({ type: Number })], Q.prototype, "width", void 0), q([z()], Q.prototype, "showCorners", void 0), q([B(".properties")], Q.prototype, "propertiesPanel", void 0), q([B("ods-layout-rules")], Q.prototype, "layoutRules", void 0), q([B("ods-structure")], Q.prototype, "structure", void 0), Q = q([L("ods-inspector")], Q);
//#endregion
//#region src/catalog.ts
var zE = (e, t) => {
	let n = t.trim().toLocaleLowerCase();
	return n ? e.filter((e) => `${e.name} ${e.description}`.toLocaleLowerCase().includes(n)) : e;
}, BE = [
	"text",
	"shapes",
	"media",
	"data",
	"debug"
], VE = (e) => {
	let t = [...BE], n = [...new Set(e.map((e) => e.category).filter((e) => !t.includes(e)))];
	return [...t, ...n].map((t) => ({
		id: t,
		entries: e.filter((e) => e.category === t)
	})).filter((e) => e.entries.length > 0);
}, HE = (e) => {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) t.set(n.category, [...t.get(n.category) ?? [], n]);
	return [...t.entries()];
}, UE = 4, WE = () => ({
	id: "container",
	name: A.library.container,
	description: A.library.containerHint,
	icon: "mdi:select-all"
}), GE = class extends I {
	constructor(...e) {
		super(...e), this.widgets = [], this.widgetErrors = [], this.primitives = [], this.collapsed = !1, this.widgetsOnly = !1, this.searchText = "", this.foldedSections = /* @__PURE__ */ new Set(), this.suppressClick = !1;
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: contents;
      }
      .panel {
        position: relative;
        min-width: 0;
        min-height: 0;
        background: var(--studio-surface);
      }
      .toolbox {
        border-right: 1px solid var(--studio-border);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .panel-title {
        min-height: 58px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 11px 12px;
      }
      .panel-title h2 {
        margin: 1px 0 0;
        font-size: 15px;
      }
      .search {
        margin: 0 10px 10px 9px;
        min-height: 30px;
        display: flex;
        align-items: center;
        gap: 7px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .search ha-icon {
        width: 17px;
      }
      .search input {
        width: 100%;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: 13px;
      }
      .catalog-scroll {
        flex: 1;
        min-height: 0;
        overflow: auto;
        padding: 0 9px 16px;
      }
      .catalog-section {
        margin-top: 8px;
      }
      .catalog-section > header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 7px 2px;
        color: var(--studio-muted);
        font: 700 10px var(--code-font-family, monospace);
        letter-spacing: 0.11em;
        text-transform: uppercase;
      }
      .section-toggle {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 7px;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        letter-spacing: inherit;
        text-transform: inherit;
        cursor: pointer;
      }
      /* The arrow that says a section opens and closes, as in the properties. */
      .section-toggle::before {
        content: "";
        flex: none;
        border: 4px solid transparent;
        border-left: 5px solid currentColor;
        border-right: 0;
        transition: transform 0.12s;
      }
      .section-toggle[aria-expanded="true"]::before {
        transform: rotate(90deg);
      }
      .catalog-category {
        margin: 10px 0 6px;
        color: var(--studio-muted);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .user-badge {
        justify-self: start;
        padding: 1px 6px;
        border: 1px solid var(--studio-border);
        border-radius: 999px;
        color: var(--studio-muted);
        font-size: 9px;
      }
      .widget-errors {
        margin: 6px 0;
        padding: 6px 8px;
        border: 1px solid var(--warning-color, #ffa600);
        border-radius: 7px;
        font-size: 11px;
      }
      .widget-errors summary {
        cursor: pointer;
      }
      .widget-errors ul {
        margin: 6px 0 0;
        padding-left: 16px;
      }
      .catalog-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .catalog-item {
        min-height: 34px;
        display: grid;
        grid-template-columns: 16px minmax(0, 1fr);
        gap: 8px;
        align-items: center;
        padding: 0 10px;
        text-align: start;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        cursor: grab;
        touch-action: none;
        user-select: none;
      }
      .catalog-item:hover {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
        transform: translateY(-1px);
      }
      .catalog-item:active {
        cursor: grabbing;
      }
      .catalog-item ha-icon {
        width: 16px;
        height: 16px;
        color: var(--studio-accent);
        --mdc-icon-size: 16px;
      }
      .catalog-item strong {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 12px;
        line-height: 1.2;
      }
      .catalog-item small {
        display: none;
      }
      .empty-result {
        grid-column: 1 / -1;
        margin: 10px 2px;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .panel-rail {
        border-right: 1px solid var(--studio-border);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        gap: 12px;
        padding: 10px 6px;
      }
      .rail-label {
        writing-mode: vertical-rl;
        color: var(--studio-muted);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .catalog-drag-ghost {
        position: fixed;
        z-index: 1200;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: 16px minmax(0, 1fr) 14px;
        align-items: center;
        gap: 5px;
        min-height: 34px;
        padding: 0 7px;
        border: 1px solid var(--studio-accent);
        border-radius: 8px;
        color: var(--primary-text-color, #182026);
        background: var(--studio-surface);
        box-shadow: 0 7px 18px rgba(0, 0, 0, 0.22);
        font-size: 11px;
        font-weight: 700;
        pointer-events: none;
      }
      .catalog-drag-ghost ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
      .catalog-drag-ghost .drag-type-icon,
      .catalog-drag-ghost .drag-add-icon {
        color: var(--studio-accent);
      }
      @media (max-width: 900px) {
        .toolbox,
        .panel-rail {
          display: none;
        }
      }
    `
		];
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.stopGesture?.();
	}
	panelOrigin() {
		let e = this.getRootNode();
		return (e instanceof ShadowRoot ? e.host : this).getBoundingClientRect();
	}
	startDrag(e, t, n) {
		if (e.button !== 0) return;
		e.preventDefault();
		let r = e.currentTarget.getBoundingClientRect(), i = e.clientX - r.left, a = e.clientY - r.top, o = this.watchEscape(), s = LS({
			origin: e,
			threshold: UE,
			onMove: (e) => {
				e.preventDefault();
				let o = this.panelOrigin();
				this.ghost = {
					value: t,
					icon: n.icon,
					name: n.name,
					x: e.clientX - o.left - i,
					y: e.clientY - o.top - a,
					width: r.width,
					height: r.height
				};
				let { clientX: s, clientY: c } = e;
				U(this, "catalog-drag", {
					active: !0,
					value: t,
					clientX: s,
					clientY: c
				});
			},
			onEnd: (e, n) => {
				o(), this.ghost = void 0, n && (U(this, "catalog-drag", { active: !1 }), this.ignoreClick(), U(this, "catalog-drop", {
					value: t,
					clientX: e.clientX,
					clientY: e.clientY
				}));
			},
			onCancel: () => {
				o(), this.endDrag();
			}
		});
		this.stopGesture = () => {
			o(), s();
		};
	}
	endDrag() {
		this.ghost = void 0, U(this, "catalog-drag", { active: !1 });
	}
	ignoreClick() {
		this.suppressClick = !0, window.setTimeout(() => {
			this.suppressClick = !1;
		}, 0);
	}
	watchEscape() {
		let e = (e) => {
			e.key !== "Escape" || !this.ghost || (e.preventDefault(), e.stopPropagation(), this.stopGesture?.(), this.endDrag(), window.addEventListener("pointerup", () => this.ignoreClick(), { once: !0 }));
		};
		return window.addEventListener("keydown", e, !0), () => window.removeEventListener("keydown", e, !0);
	}
	toggleSection(e) {
		let t = new Set(this.foldedSections);
		t.has(e) ? t.delete(e) : t.add(e), this.foldedSections = t;
	}
	isOpen(e) {
		return this.searchText !== "" || !this.foldedSections.has(e);
	}
	sectionName(e) {
		return A.library.sections[e] ?? e;
	}
	renderSection(e, t, n, r, i = F) {
		let a = this.isOpen(e);
		return P`
      <section class="catalog-section" data-section=${e}>
        <header>
          <button
            type="button"
            class="section-toggle"
            aria-expanded=${a ? "true" : "false"}
            aria-label=${a ? A.library.collapseSection(t) : A.library.expandSection(t)}
            @click=${() => this.toggleSection(e)}
          >
            <span>${t}</span>
          </button>
          <span class="count">${n}</span>
          ${i}
        </header>
        ${a ? r : F}
      </section>
    `;
	}
	onSearchInput(e) {
		this.searchText = Eh(e);
	}
	addFromClick(e) {
		this.suppressClick || U(this, "catalog-add", { value: e });
	}
	renderEntry(e, t) {
		let n = `${t}:${e.id}`;
		return P`
      <button
        class="catalog-item"
        title=${A.library.entryHint(e.description)}
        @click=${() => this.addFromClick(n)}
        @pointerdown=${(t) => this.startDrag(t, n, e)}
      >
        <ha-icon .icon=${e.icon}></ha-icon>
        <strong>${e.name}</strong>
        ${e.user ? P`
                <span class="user-badge">${A.library.userWidget}</span>
              ` : F}
        <small>${e.description}</small>
      </button>
    `;
	}
	renderEntries(e, t) {
		return P`
      ${e.map((e) => this.renderEntry(e, t))}
    `;
	}
	reloadWidgets() {
		U(this, "widgets-reload");
	}
	renderWidgetErrors() {
		return this.widgetErrors.length === 0 ? F : P`
      <details class="widget-errors">
        <summary>
          <ha-icon icon="mdi:alert-outline"></ha-icon>
          ${A.library.widgetErrors(this.widgetErrors.length)}
        </summary>
        <ul>
          ${this.widgetErrors.map((e) => P`
              <li>
                <strong>${e.folder}</strong>
                ${e.message}
              </li>
            `)}
        </ul>
      </details>
    `;
	}
	renderWidgetEntries(e) {
		return e.length === 0 ? P`
        <p class="empty-result">${A.library.noWidgets}</p>
      ` : P`
      ${HE(e).map(([e, t]) => P`
          <h4 class="catalog-category">${e}</h4>
          <div class="catalog-grid">
            ${t.map((e) => this.renderEntry({
			...e,
			user: !e.builtin
		}, "widget"))}
          </div>
        `)}
    `;
	}
	renderGhost() {
		let e = this.ghost;
		if (!e) return F;
		let t = V({
			left: `${e.x}px`,
			top: `${e.y}px`,
			width: `${e.width}px`,
			height: `${e.height}px`
		});
		return P`
      <div
        class="catalog-drag-ghost"
        data-catalog-value=${e.value}
        style=${t}
      >
        <ha-icon class="drag-type-icon" .icon=${e.icon}></ha-icon>
        <span>${e.name}</span>
        <ha-icon class="drag-add-icon" icon="mdi:plus"></ha-icon>
      </div>
    `;
	}
	renderContainerSection(e) {
		return this.renderSection("containers", A.library.containers, e.length, P`
        <div class="catalog-grid">
          ${this.renderEntries(e, "container")}
        </div>
      `);
	}
	renderPrimitiveSection(e, t) {
		return this.renderSection(e, this.sectionName(e), t.length, P`
        <div class="catalog-grid">
          ${this.renderEntries(t, "primitive")}
        </div>
      `);
	}
	renderWidgetSection(e) {
		let t = P`
      <button
        class="icon-button"
        title=${A.library.reloadWidgets}
        aria-label=${A.library.reloadWidgets}
        @click=${this.reloadWidgets}
      >
        <ha-icon icon="mdi:refresh"></ha-icon>
      </button>
    `;
		return this.renderSection("widgets", A.library.widgets, e.length, P`
        ${this.renderWidgetErrors()} ${this.renderWidgetEntries(e)}
      `, t);
	}
	renderSections(e, t, n) {
		if (this.widgetsOnly) return this.renderWidgetSection(n);
		let r = this.searchText !== "";
		return r && !e.length && !t.length && !n.length ? P`
        <p class="empty-result">${A.library.noMatches}</p>
      ` : P`
      ${r && e.length === 0 ? F : this.renderContainerSection(e)}
      ${VE(t).map((e) => this.renderPrimitiveSection(e.id, e.entries))}
      ${r && n.length === 0 ? F : this.renderWidgetSection(n)}
    `;
	}
	get heading() {
		return this.widgetsOnly ? A.basic.widgetsHeading : A.library.heading;
	}
	render() {
		if (this.collapsed) return P`
        <aside class="panel panel-rail">
          <button
            class="icon-button"
            title=${A.library.expand}
            aria-label=${A.library.expand}
            @click=${() => U(this, "library-collapse", { collapsed: !1 })}
          >
            <ha-icon icon="mdi:chevron-right"></ha-icon>
          </button>
          <span class="rail-label">${A.library.title}</span>
        </aside>
      `;
		let e = zE(this.widgets, this.searchText), t = zE([WE()], this.searchText), n = zE(this.primitives, this.searchText).map((e) => ({
			...e,
			id: e.type
		}));
		return P`
      ${this.renderGhost()}
      <aside class="panel toolbox">
        <div class="panel-title">
          <div>
            <span class="eyebrow">${A.library.title}</span>
            <h2>${this.heading}</h2>
          </div>
          <button
            class="icon-button"
            title=${A.library.collapse}
            aria-label=${A.library.collapse}
            @click=${() => U(this, "library-collapse", { collapsed: !0 })}
          >
            <ha-icon icon="mdi:chevron-left"></ha-icon>
          </button>
        </div>
        <label class="search">
          <ha-icon icon="mdi:magnify"></ha-icon>
          <input
            type="search"
            aria-label=${A.library.search}
            placeholder=${A.library.searchPlaceholder}
            .value=${this.searchText}
            @input=${this.onSearchInput}
          />
        </label>
        <div class="catalog-scroll">
          ${this.renderSections(t, n, e)}
        </div>
      </aside>
    `;
	}
};
q([R({ attribute: !1 })], GE.prototype, "widgets", void 0), q([R({ attribute: !1 })], GE.prototype, "widgetErrors", void 0), q([R({ attribute: !1 })], GE.prototype, "primitives", void 0), q([R({ type: Boolean })], GE.prototype, "collapsed", void 0), q([R({ type: Boolean })], GE.prototype, "widgetsOnly", void 0), q([z()], GE.prototype, "searchText", void 0), q([z()], GE.prototype, "foldedSections", void 0), q([z()], GE.prototype, "ghost", void 0), GE = q([L("ods-library")], GE);
//#endregion
//#region src/ods-new-dashboard-dialog.ts
var KE = () => {
	let e = A.basic;
	return [{
		value: "basic",
		icon: "mdi:view-grid-plus",
		title: e.basic,
		hint: e.basicHint
	}, {
		value: "advanced",
		icon: "mdi:vector-arrange-below",
		title: e.advanced,
		hint: e.advancedHint
	}];
}, qE = class extends I {
	constructor(...e) {
		super(...e), this.dashboards = [], this.devices = [], this.saving = !1, this.showsAdvanced = !1;
	}
	static {
		this.styles = [
			W,
			G,
			N`
      :host {
        display: contents;
      }
      .new-dashboard-content {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
        padding: 18px 22px 22px;
      }
      .form-label {
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 700;
      }
      /* As high as its label, so that the button takes no room from the rest. */
      .start {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 14px;
      }
      .new-dashboard-content ha-form {
        display: block;
      }
      .hint {
        margin: 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
    `
		];
	}
	willUpdate(e) {
		if (!e.has("dashboard")) return;
		let { display: t } = this.dashboard, n = e.get("dashboard")?.display;
		(!n || !vm(n, t)) && (this.showsAdvanced = !1), Pm(t) && (this.showsAdvanced = !0);
	}
	formChanged(e) {
		U(this, "new-dashboard-change", { value: e.detail.value });
	}
	modeChosen(e) {
		let t = KE().find(({ value: t }) => t === e.detail.value);
		t && U(this, "new-dashboard-mode", { mode: t.value });
	}
	close() {
		U(this, "new-dashboard-close");
	}
	openGuide() {
		U(this, "guide-open");
	}
	create() {
		U(this, "dashboard-create");
	}
	get isReady() {
		let { dashboard: e, starter: t } = this;
		return t ? Mm(e.display) && Cy(t, e) : Fm(e);
	}
	renderModes() {
		let e = A.basic;
		return P`
      <span class="form-label">${e.modeTitle}</span>
      <ods-choice-tiles
        .tiles=${KE()}
        .value=${this.dashboard.mode}
        .label=${e.modeTitle}
        @tile-choose=${this.modeChosen}
      ></ods-choice-tiles>
    `;
	}
	renderForm(e) {
		return P`
      <ha-form
        .hass=${this.hass}
        .data=${Tm(this.dashboard)}
        .schema=${e}
        .computeLabel=${oh}
        @value-changed=${this.formChanged}
      ></ha-form>
    `;
	}
	renderPickerAndName() {
		return P`
      <ods-display-picker
        .hass=${this.hass}
        .display=${this.dashboard.display}
        .devices=${this.devices}
      >
        <ha-form
          slot="beside"
          autofocus
          .hass=${this.hass}
          .data=${Tm(this.dashboard)}
          .schema=${nh(!this.starter)}
          .computeLabel=${oh}
          @value-changed=${this.formChanged}
        ></ha-form>
      </ods-display-picker>
    `;
	}
	renderStarters() {
		return P`
      <span class="form-label">${A.starters.title}</span>
      <ods-starter-picker
        .hass=${this.hass}
        .display=${this.dashboard.display}
        .language=${this.dashboard.language}
        .starter=${this.starter}
      ></ods-starter-picker>
    `;
	}
	renderRest() {
		return P`
      ${this.starter ? F : P`
              ${this.renderModes()} ${this.renderLayouts()}
            `}
      ${this.renderAdvanced()} ${this.renderNameHint()}
    `;
	}
	renderNameHint() {
		let { starter: e, dashboard: t } = this;
		return !e || t.name.trim() ? F : P`
      <p class="hint">
        ${A.starters.nameHint(Ey(e, t, this.dashboards))}
      </p>
    `;
	}
	renderLayouts() {
		let { layout: e, display: t } = this.dashboard;
		return e ? P`
      <span class="form-label">${A.basic.stepLayout}</span>
      <ods-layout-picker
        .space=${t}
        .layout=${e}
      ></ods-layout-picker>
    ` : F;
	}
	renderAdvanced() {
		let { showsAdvanced: e } = this, { display: t, mode: n } = this.dashboard;
		if (!(!this.starter && n === "advanced") && !e) return F;
		let r = Pm(t) ? Nm(t) : "";
		return P`
      ${this.renderForm(th(e))}
      ${r ? P`
              <ha-alert alert-type="error">${r}</ha-alert>
            ` : F}
    `;
	}
	render() {
		return P`
      <ha-dialog
        .open=${!0}
        width="medium"
        style="--ha-dialog-width-md: 720px"
        header-title=${A.newDashboard.title}
        header-subtitle=${A.newDashboard.subtitle}
        @closed=${this.close}
      >
        <div class="new-dashboard-content">
          <div class="start">
            <span class="form-label">${A.newDashboard.startFrom}</span>
            <ha-button
              appearance="plain"
              size="small"
              .disabled=${this.saving}
              @click=${this.openGuide}
            >
              ${A.guide.guideMe}
            </ha-button>
          </div>
          ${this.renderPickerAndName()} ${this.renderStarters()}
          ${this.renderRest()}
          <slot></slot>
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            appearance="plain"
            @click=${this.close}
          >
            ${A.common.cancel}
          </ha-button>
          <ha-button
            slot="primaryAction"
            appearance="filled"
            .disabled=${this.saving || !this.isReady}
            @click=${this.create}
          >
            ${this.saving ? A.newDashboard.creating : A.newDashboard.create}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
	}
};
q([R({ attribute: !1 })], qE.prototype, "hass", void 0), q([R({ attribute: !1 })], qE.prototype, "dashboard", void 0), q([R({ attribute: !1 })], qE.prototype, "dashboards", void 0), q([R({ attribute: !1 })], qE.prototype, "devices", void 0), q([R({ attribute: !1 })], qE.prototype, "starter", void 0), q([R({ type: Boolean })], qE.prototype, "saving", void 0), qE = q([L("ods-new-dashboard-dialog")], qE);
//#endregion
//#region src/ods-app.ts
var JE = (e, t) => d(e.items, t).map((e) => e.id), YE = "opendisplay_studio.clipboard", XE = 228, ZE = 36, QE = 9, $E = 8, eD = () => {
	try {
		let e = window.localStorage.getItem(YE), t = e ? JSON.parse(e) : void 0;
		return tD(t) ? t : void 0;
	} catch {
		return;
	}
}, tD = (e) => typeof e == "object" && !!e && "items" in e && Array.isArray(e.items), nD = (e) => {
	try {
		window.localStorage.setItem(YE, JSON.stringify(e));
	} catch {}
}, rD = 300, iD = "debug_grid", aD = (e, t) => U_(C_(e).indexOf(t ?? "")), oD = (e, t) => e === "left" ? {
	dx: -t,
	dy: 0
} : e === "right" ? {
	dx: t,
	dy: 0
} : e === "up" ? {
	dx: 0,
	dy: -t
} : {
	dx: 0,
	dy: t
}, sD = ["current", "widgets"], cD = 220, $ = class extends I {
	constructor(...e) {
		super(...e), this.dashboards = [], this.brokenDashboards = [], this.view = "dashboards", this.closedWarnings = [], this.itemsReplaced = !1, this.widgets = [], this.widgetErrors = [], this.notice = "", this.sending = !1, this.applyingYaml = !1, this.yamlRound = 0, this.importRound = 0, this.primitives = [], this.selection = [], this.enteredGroupId = "", this.shortcutsOpen = !1, this.renameRequestId = "", this.clipboard = eD(), this.loading = !0, this.saving = !1, this.saveAgain = !1, this.dirty = !1, this.conflictError = "", this.error = "", this.draggingCatalog = !1, this.undoCount = 0, this.redoCount = 0, this.pendingDeleteIds = [], this.refusal = "", this.layoutRound = 0, this.restoreRound = 0, this.leftCollapsed = !1, this.rightCollapsed = !1, this.inspectorWidth = 350, this.snapEnabled = !0, this.alignTo = "selection", this.viewport = Cd, this.focusSource = new tb(this), this.newDashboardOpen = !1, this.newDashboard = Cm("en"), this.openingRound = 0, this.displayDevices = [], this.unavailableDisplays = [], this.guideNews = [], this.devicesAsked = 0, this.devicesShown = 0, this.versionsOf = "", this.versionsNotice = "", this.versionsLostOf = /* @__PURE__ */ new Map(), this.versionsError = "", this.dashboardLanguages = [], this.basicStep = "layout", this.selectedRegionId = "", this.moveMessage = "", this.previewRequest = 0, this.hasPreviewFailed = !1, this.layoutRequest = 0, this.layoutArea = "", this.layoutKey = "", this.bootstrapStarted = !1, this.history = new Lb(), this.widgetVersions = new zx(), this.pictures = new jy((e, t) => this.askForPicture(e, t), () => this.requestUpdate()), this.deliveries = new Qy(() => this.requestUpdate()), this.guide = new Fb({
			hass: () => this.hass,
			dashboards: () => this.dashboards,
			devices: () => this.displayDevices,
			loadDevices: () => this.loadDisplayDevices(),
			freshDashboard: () => this.dashboardFromProfileSettings(),
			store: (e) => this.addNew(e),
			edit: (e) => this.openDashboard(e),
			startEmpty: (e) => void this.openNewDashboard(e),
			tell: (e) => {
				this.guideNews = [...this.guideNews, e];
			},
			closed: () => void this.keepFocus(),
			changed: () => this.requestUpdate()
		}), this.undo = () => this.travel("undo"), this.redo = () => this.travel("redo"), this.commandActions = {
			undo: () => this.undo(),
			redo: () => this.redo(),
			requestDelete: (e) => {
				this.pendingDeleteIds = e;
			},
			toggleFlag: (e, t) => this.mutate((n) => {
				for (let r of e) fl(n, r, t);
			}),
			group: (e) => this.groupSelection(e),
			ungroup: (e) => this.ungroup(e),
			enterGroup: (e) => this.enterGroup(e),
			exitGroup: () => this.exitGroup(),
			deselect: () => this.clearSelection(),
			copy: (e) => this.copy(e),
			cut: (e) => this.cut(e),
			paste: () => this.paste(),
			pasteHere: () => this.pasteHere(),
			duplicate: (e) => this.duplicate(e),
			arrange: (e, t) => this.arrange(e, t),
			align: (e, t) => this.align(e, t),
			distribute: (e, t) => this.distribute(e, t),
			rename: (e) => {
				this.renameRequestId = e;
			},
			save: () => void this.saveDashboard(),
			toggleCode: () => this.changeTab(this.view === "code" ? "design" : "code"),
			zoom: (e) => this.zoom(e),
			nudge: (e, t, n) => this.nudge(e, t, n),
			showShortcuts: () => {
				this.shortcutsOpen = !0;
			}
		}, this.onKeyDown = (e) => {
			if (e.defaultPrevented || this.settingsDialog || Dh(e) || kh(e) || Nh(e, this.focusSource.isPointer) || this.view === "dashboards" || this.view === "settings") return;
			let t = Jp(e, this.commandContext());
			!t || this.view !== "design" && !t.anywhere || (e.preventDefault(), !(e.repeat && t.ignoresRepeat?.(this.commandContext())) && this.runCommand(t.id));
		}, this.measured = (e) => this.preview?.itemBounds[e.id], this.onBeforeUnload = (e) => {
			e.preventDefault();
		};
	}
	static {
		this.styles = [
			W,
			G,
			gx,
			N`
      :host {
        --studio-accent: var(--primary-color, #03a9f4);
        --studio-accent-soft: color-mix(
          in srgb,
          var(--studio-accent) 14%,
          transparent
        );
        --studio-border: var(--divider-color, #d5dadd);
        --studio-surface: var(--card-background-color, #fff);
        --studio-text: var(--primary-text-color, #202124);
        --studio-muted: var(--secondary-text-color, #68727a);
        display: block;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        max-height: 100vh;
        max-height: 100dvh;
        min-height: 0;
        color: var(--studio-text);
        background: var(--primary-background-color, #f5f7f8);
        font-family: var(--paper-font-body1_-_font-family, Roboto, sans-serif);
        overflow: hidden;
        overflow-anchor: none;
        contain: size layout paint;
      }
      .menu-scrim {
        position: absolute;
        inset: 0;
        z-index: 40;
      }
      .menu-layer {
        position: absolute;
        z-index: 41;
      }
      .shell {
        height: 100%;
        max-height: 100%;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        overflow-anchor: none;
        outline-offset: -2px;
      }
      .layout {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: var(--toolbox-width) minmax(0, 1fr) var(
            --inspector-width
          );
        overflow: hidden;
      }
      .basic-left {
        min-width: 0;
        min-height: 0;
        display: grid;
        grid-template-rows: auto minmax(0, 1fr);
      }
      .dashboard-empty {
        position: relative;
        height: 100%;
        display: grid;
        place-items: center;
        padding: 24px;
        background:
          radial-gradient(
            circle at 50% 30%,
            color-mix(in srgb, var(--studio-accent) 12%, transparent),
            transparent 42%
          ),
          var(--primary-background-color, #f5f7f8);
      }
      /* Over the canvas, so that a hint that comes or goes does not move it. */
      .hints {
        position: absolute;
        z-index: 30;
        inset-inline: calc(var(--toolbox-width) + 8px)
          calc(var(--inspector-width) + 8px);
        bottom: 56px;
        display: grid;
        gap: 8px;
        pointer-events: none;
      }
      .hints > ha-alert {
        justify-self: center;
      }
      .narrow-warning {
        display: none;
      }
      @media (max-width: 900px) {
        .layout {
          grid-template-columns: minmax(0, 1fr) !important;
        }
        .hints {
          inset-inline: 8px;
        }
        .narrow-warning {
          display: block;
        }
        /* The tools scroll by themselves and leave room for the canvas below them. */
        .layout.basic {
          grid-template-rows: auto minmax(0, 1fr);
        }
        .basic-left {
          max-height: 50vh;
        }
      }
    `
		];
	}
	get selectedItemId() {
		return this.selection.at(-1) ?? "";
	}
	get language() {
		return this.hass?.language || "en";
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("keydown", this.onKeyDown), this.guardYamlDraft(), this.requestUpdate();
	}
	firstUpdated() {
		this.ensureBootstrap(), xu(customElements, (e) => document.createElement(e));
	}
	willUpdate(e) {
		e.has("hass") && this.hass && Mu(this.hass.language), [...e.keys()].some((e) => sD.includes(e)) && this.convertWidgets(), this.pictures.update(this.dashboards), this.followDeliveries();
	}
	followDeliveries() {
		let e = this.view !== "dashboards" && this.view !== "settings";
		this.isConnected && e ? this.deliveries.follow(this.hass, this.current) : this.deliveries.pause();
	}
	updated(e) {
		e.has("hass") && (this.ensureBootstrap(), this.refreshOnStateChange(e.get("hass"))), this.guardYamlDraft(), this.fitNewCanvas(), this.refreshLayoutFrames();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.previewTimer && window.clearTimeout(this.previewTimer), this.stateTimer && window.clearTimeout(this.stateTimer), this.clockTimer && window.clearTimeout(this.clockTimer), this.noticeTimer && window.clearTimeout(this.noticeTimer), window.removeEventListener("keydown", this.onKeyDown), window.removeEventListener("beforeunload", this.onBeforeUnload), this.pictures.leave(), this.deliveries.pause();
	}
	ensureBootstrap() {
		!this.hass || this.bootstrapStarted || (this.bootstrapStarted = !0, this.bootstrap());
	}
	async bootstrap() {
		let e = this.hass;
		if (e) {
			this.loading = !0, this.error = "";
			try {
				let t = await zg(e);
				this.dashboards = t.dashboards, this.brokenDashboards = t.brokenDashboards, this.useWidgets(t.widgets), this.widgetErrors = t.widgetErrors, this.primitives = t.primitives, v_(t.fonts), this.layoutLimits = t.layoutLimits, this.dashboardLanguages = t.dashboardLanguages, this.current = void 0, this.preview = void 0, this.show("dashboards"), this.clearHistory(), this.newDashboard = this.dashboardFromProfileSettings(), this.offerGuide();
			} catch (e) {
				this.error = H(e, A.app.loadFailed);
			} finally {
				this.loading = !1;
			}
		}
	}
	async askForPicture(e, t) {
		return this.hass ? Zg(this.hass, e, t) : {
			picture: null,
			display: null,
			isCurrent: !1
		};
	}
	dashboardFromProfileSettings() {
		return Cm(this.language, "custom", xm(this.hass?.locale));
	}
	async openNewDashboard(e) {
		if (!await this.readyToOpen()) return;
		this.newDashboard = this.dashboardFromProfileSettings(), this.newDashboardLayout = void 0, this.newStarter = void 0, this.clearErrors(), this.newDashboardOpen = !0;
		let { display: t } = this.newDashboard;
		this.newDashboard.display = e ?? vh(t, this.displayDevices);
	}
	offerGuide() {
		this.dashboards.length + this.brokenDashboards.length === 0 && !Nb() && this.openGuide();
	}
	async openGuide(e) {
		await this.readyToOpen() && (this.closeNewDashboard(), this.clearErrors(), this.guideNews = this.guideNews.filter((e) => !e.isUntilGuideOpens), this.guide.open(e));
	}
	closeGuide() {
		this.guide.close();
	}
	async keepFocus() {
		await this.updateComplete, Vh() === document.body && this.gallery?.focus();
	}
	async readyToOpen() {
		this.openingRound += 1;
		let e = this.openingRound;
		return await this.loadDisplayDevices(), e === this.openingRound;
	}
	async loadDisplayDevices() {
		if (!this.hass) return;
		this.devicesAsked += 1;
		let e = this.devicesAsked, t = [], n = [], r;
		try {
			({devices: t, unavailable: n, uploadSettings: r} = await n_(this.hass));
		} catch {}
		e < this.devicesShown || (this.devicesShown = e, this.displayDevices = t, this.unavailableDisplays = n, this.uploadSettings = r);
	}
	onDashboardCreate() {
		this.newStarter ? this.askForSources(this.newStarter) : this.createDashboard();
	}
	async askForSources(e) {
		if (this.sourcesAsked?.starter === e || !this.hass || this.saving) return;
		let t = { starter: e }, n = () => this.sourcesAsked === t && this.beginsWith(e);
		this.sourcesAsked = t, this.error = "";
		try {
			let { report: t, entities: r } = await l_(this.hass, e.file);
			if (!n()) return;
			this.importing = {
				into: "starter",
				starter: e,
				report: t,
				entities: r
			};
		} catch (e) {
			n() && (this.error = ky(e));
		} finally {
			this.sourcesAsked === t && (this.sourcesAsked = void 0);
		}
	}
	beginsWith(e) {
		return this.newDashboardOpen && this.newStarter?.id === e.id && Cy(e, this.newDashboard);
	}
	async createFromStarter(e, t) {
		if (!(!this.hass || this.saving)) {
			this.saving = !0, this.error = "";
			try {
				let n = await Oy(this.hass, e, t, this.newDashboard, this.dashboards);
				if (!this.beginsWith(e)) {
					this.importing = void 0;
					return;
				}
				await this.createAndEdit(n);
			} catch (e) {
				this.error = ky(e);
				return;
			} finally {
				this.saving = !1;
			}
			this.importing = void 0, this.closeNewDashboard();
		}
	}
	async createDashboard() {
		if (!(!this.hass || this.saving)) {
			this.saving = !0, this.error = "";
			try {
				let e = await this.addNew(Lv(this.newDashboard));
				this.current = structuredClone(e), this.viewedDisplay = void 0, this.clearSelection(), this.dirty = !1, this.newDashboardOpen = !1, this.show("design"), this.basicStep = "layout", this.clearHistory();
			} catch (e) {
				this.error = H(e, A.app.createFailed);
				return;
			} finally {
				this.saving = !1;
			}
			await this.composePreview();
		}
	}
	async saveDashboard() {
		if (this.current) {
			if (this.saving) {
				this.saveAgain = !0;
				return;
			}
			this.saveAgain = !1, this.error = "", await this.storeChanges(this.current.updatedAt), this.saveAgain && this.dirty && !this.conflict && await this.saveDashboard();
		}
	}
	async storeChanges(e, t = !1) {
		let { hass: n, current: r } = this;
		if (!(!n || !r)) {
			this.saving = !0, this.beingSaved = r;
			try {
				let { dashboard: i, versionLost: a } = await Gg(n, {
					...r,
					updatedAt: e
				}, t);
				a && this.noteLostVersion(i), this.renewOpenDraft(i), this.showLists(dx(this.lists, i)), this.takeSaved(i), this.closeConflict();
			} catch (e) {
				await this.failToStore(n, r.id, e);
			} finally {
				this.beingSaved = void 0, this.saving = !1;
			}
		}
	}
	renewOpenDraft(e) {
		let t = this.dashboards.find(({ id: t }) => t === e.id), n = this.dashboardDraft;
		!t || n?.id !== e.id || (this.dashboardDraft = hx(n, t, e));
	}
	takeSaved(e) {
		let { current: t } = this;
		if (t?.id === e.id) {
			if (t === this.beingSaved) {
				this.current = structuredClone(e), this.dirty = !1;
				return;
			}
			this.current = px(t, e);
		}
	}
	async failToStore(e, t, n) {
		let r = this.conflict !== void 0, i = n;
		try {
			let i = await sx(e, t, n);
			if (i) {
				let e = r && i.kind !== "deleted";
				this.conflict = i, this.conflictError = e ? A.conflict.changedAgain : "";
				return;
			}
		} catch (e) {
			i = e;
		}
		let a = cx(i, A.app.saveFailed);
		r ? this.conflictError = a : this.error = a;
	}
	get lists() {
		let { dashboards: e, brokenDashboards: t } = this;
		return {
			dashboards: e,
			brokenDashboards: t
		};
	}
	showLists({ dashboards: e, brokenDashboards: t }) {
		this.dashboards = e, this.brokenDashboards = t;
	}
	closeConflict() {
		this.conflict = void 0, this.conflictError = "";
	}
	onConflictChoose(e) {
		let { conflict: t } = this, { choice: n } = e.detail;
		if (!(!t || this.saving)) {
			if (n === "copy") {
				this.saveAsCopy(t);
				return;
			}
			t.kind !== "deleted" && (n === "overwrite" ? this.storeChanges(t.dashboard.updatedAt, !0) : t.kind === "newer" && this.openNewer(t.dashboard));
		}
	}
	openNewer(e) {
		this.closeConflict(), this.showLists(dx(this.lists, e)), this.loadDashboard(e), this.view !== "code" && this.show("design");
	}
	async saveAsCopy(e) {
		let { hass: t, current: n } = this;
		if (!t || !n) return;
		let r = fx(this.lists, n.id, e), i = Bm(n, [...r.dashboards, ...r.brokenDashboards], this.language);
		this.dropSettings(), this.saving = !0, this.conflictError = "";
		try {
			let e = await Ug(t, Vm(n, i));
			this.showLists(dx(r, e)), this.current = structuredClone(e), this.dirty = !1, this.clearHistory(), this.closeConflict(), this.showNotice(A.conflict.savedAsCopy(e.name));
		} catch (e) {
			this.conflictError = H(e, A.app.saveFailed);
		} finally {
			this.saving = !1;
		}
	}
	async exportDashboard(e) {
		if (!(!this.hass || !this.current)) {
			this.error = "";
			try {
				let t = await o_(this.hass, this.current);
				this.download(this.current.name, t, e.detail.format);
			} catch (e) {
				this.error = H(e, A.app.exportFailed);
			}
		}
	}
	download(e, t, n) {
		let { text: r, type: i } = Eg(t, n);
		Lh(Tg(e, n), r, i);
	}
	failInGallery(e, t, n) {
		let r = og(t) === "not_found" ? A.app.dashboardChanged : H(t, n);
		this.galleryFailure = {
			dashboardId: e,
			message: r
		};
	}
	clearErrors() {
		this.error = "", this.galleryFailure = void 0;
	}
	async exportBroken(e) {
		if (!this.hass) return;
		let { id: t, name: n } = e.detail.dashboard;
		this.clearErrors();
		try {
			let e = await s_(this.hass, t);
			this.download(n, e, "json");
		} catch (e) {
			this.failInGallery(t, e, A.app.exportFailed);
		}
	}
	async importNewDashboard() {
		if (!this.hass || this.saving) return;
		let e = this.importRound, t = await Rh(bg);
		if (!(!t || this.saving || e !== this.importRound)) {
			this.importRound += 1, this.saving = !0, this.clearErrors();
			try {
				let e = await Lg(t), { design: n, report: r, entities: i } = await l_(this.hass, e);
				ax(r) || rb(i) ? this.importing = {
					into: "new",
					file: e,
					report: r,
					entities: i
				} : await this.createImported(n);
			} catch (e) {
				this.galleryFailure = { message: Rg(e) };
			} finally {
				this.saving = !1;
			}
		}
	}
	async createImported(e) {
		await this.createAndEdit(Wm(e, this.dashboards, this.language));
	}
	async createAndEdit(e) {
		this.editDashboard(await this.addNew(e));
	}
	async addNew(e) {
		if (!this.hass) throw Error(A.app.createFailed);
		let t = await this.storeNew(this.hass, e);
		return this.dashboards = [...this.dashboards, t], t;
	}
	async storeNew(e, t) {
		try {
			return await Ug(e, t);
		} catch (e) {
			if (!cg(e)) throw e;
		}
		try {
			this.showLists(await zg(e)), this.gallery?.clearSearch();
		} catch {
			throw new lg(!0);
		}
		throw new lg(!1);
	}
	async confirmNewImport(e, t) {
		if (!(!this.hass || this.saving)) {
			this.saving = !0, this.clearErrors();
			try {
				let { design: n } = await l_(this.hass, e, t);
				await this.createImported(n);
			} catch (e) {
				if (ug(e)) {
					this.error = A.app.saveUnconfirmed;
					return;
				}
				this.galleryFailure = { message: Rg(e) };
			} finally {
				this.saving = !1;
			}
			this.importing = void 0;
		}
	}
	async chooseImport() {
		let e = this.current;
		if (!this.hass || !e) return;
		let t = this.importRound, n = () => t === this.importRound && this.isBeingEdited(e.id), r = await Rh(bg), { current: i } = this;
		if (!(!r || !i || !n())) {
			this.clearErrors();
			try {
				let e = await Lg(r), t = await c_(this.hass, e, i);
				n() && (this.importing = {
					into: "open",
					file: e,
					plan: t
				});
			} catch (e) {
				n() && (this.error = Rg(e));
			}
		}
	}
	isBeingEdited(e) {
		return this.view !== "dashboards" && this.view !== "settings" && this.current?.id === e;
	}
	cancelImport() {
		let e = this.importing?.into;
		if (e === "new" || e === "starter") {
			if (this.saving) return;
			this.error = "";
		}
		this.importing = void 0;
	}
	onImportConfirm(e) {
		let { importing: t } = this, { choices: n } = e.detail;
		t?.into === "starter" && this.createFromStarter(t.starter, n), t?.into === "new" && this.confirmNewImport(t.file, n), t?.into === "open" && this.replaceContent(t, n), t?.into === "yaml" && (this.importing = void 0, this.applyYaml(t.next, n));
	}
	async replaceContent(e, t) {
		let { hass: n, current: r } = this;
		if (!n || !r) return;
		let i = () => this.importing === e && this.isBeingEdited(r.id);
		try {
			let { content: a } = await c_(n, e.file, r, t);
			if (!i()) return;
			this.leaveCurrentItems(), this.mutate((e) => Object.assign(e, a)), this.showNotice(A.app.imported(a.items.length));
		} catch (e) {
			if (!i()) return;
			this.error = Rg(e);
		}
		this.importing = void 0;
	}
	async sendToDevice() {
		if (!this.hass || !this.current) return;
		this.sending = !0, this.error = "";
		let e = this.deliveries.beginSend();
		try {
			e.answer(await i_(this.hass, this.current));
		} catch (t) {
			if (!e.isWanted()) return;
			this.error = H(t, A.app.sendFailed);
		} finally {
			this.sending = !1;
		}
	}
	openDashboard(e) {
		return !this.saving && this.editDashboard(e);
	}
	editDashboard(e) {
		let { current: t } = this;
		return t?.id === e.id && (this.dirty || t.updatedAt === e.updatedAt) ? (this.show("design"), this.checkDisplay(), this.preview || this.composePreview(), !0) : this.dirty && !window.confirm(A.app.discardChanges) ? !1 : (this.show("design"), this.loadDashboard(e), !0);
	}
	loadDashboard(e) {
		this.leaveCurrentItems(), this.current = structuredClone(e), this.basicStep = fv(e).length > 0 ? "widgets" : "layout", this.dirty = !1, this.clearHistory(), this.viewedDisplay = void 0, this.checkDisplay(), this.composePreview();
	}
	checkDisplay() {
		this.current?.display.deviceId && this.loadDisplayDevices();
	}
	leaveCurrentItems() {
		this.previewRequest++, this.preview = void 0, this.canvas?.cancelDrag(), this.inspector?.cancelDrag(), this.pendingLayout = void 0, this.pendingLayoutChoice = void 0, this.pendingSettings = void 0, this.dropLayoutChange(), this.pendingDeleteIds = [], this.dropSettings(), this.itemsReplaced = !0, this.clearSelection();
	}
	openAction(e, t) {
		this.clearErrors(), this.dashboardDraft = structuredClone(e), this.dashboardDialog = t;
	}
	askDelete({ id: e, name: t }) {
		this.clearErrors(), this.deleting = {
			id: e,
			name: t
		}, this.dashboardDialog = "delete";
	}
	openVersions({ id: e }) {
		this.clearErrors(), this.versionsNotice = "", this.versionsError = "", this.versionsOf = e;
	}
	closeVersions() {
		let e = this.versionsOf;
		this.versionsOf = "", this.returnToCard(e);
	}
	async returnToCard(e) {
		await this.updateComplete, await this.gallery?.focusCard(e);
	}
	get versionsDashboard() {
		return [...this.dashboards, ...this.brokenDashboards].find(({ id: e }) => e === this.versionsOf);
	}
	async restoreVersion(e) {
		let { hass: t, versionsDashboard: n } = this;
		if (!t || !n || this.saving) return;
		let r = this.current?.id === n.id;
		if (!(r && this.dirty && !window.confirm(A.versions.discardChanges))) {
			this.saving = !0, this.versionsNotice = "", this.versionsError = "";
			try {
				let i = await Qg(t, n, e.updatedAt);
				this.showLists(dx(this.lists, i)), r && this.loadDashboard(i);
				let a = fh(e, this.language);
				this.versionsNotice = Hm(n, i) ? A.versions.sameAlready(a) : A.versions.restored(a);
			} catch (e) {
				await this.failToRestore(t, n.id, e);
			} finally {
				this.saving = !1;
			}
		}
	}
	async failToRestore(e, t, n) {
		let r = n;
		try {
			let r = await sx(e, t, n);
			if (r?.kind === "deleted") {
				this.closeVersions(), this.failInGallery(t, void 0, A.app.dashboardChanged);
				return;
			}
			if (r) {
				this.showLists(fx(this.lists, t, r)), this.versionsError = A.versions.changedMeanwhile;
				return;
			}
		} catch (e) {
			r = e;
		}
		this.versionsError = cx(r, A.versions.restoreFailed);
	}
	closeAction() {
		let e = this.deleting ?? this.dashboardDraft;
		e && this.dashboardDialog !== "rename" && this.returnToCard(e.id), this.dashboardDialog = void 0, this.dashboardDraft = void 0, this.deleting = void 0;
	}
	async updateFromGallery(e, t) {
		let { hass: n } = this;
		if (!n || this.saving) return;
		let r = this.dashboards.find(({ id: t }) => t === e.id);
		this.saving = !0, this.clearErrors();
		try {
			let { dashboard: t, versionLost: i } = await Gg(n, e);
			return i && this.noteLostVersion(t), this.showLists(dx(this.lists, t)), this.takeSettings(r ?? t, t), t;
		} catch (r) {
			await this.failToUpdate(n, e, r, t);
			return;
		} finally {
			this.saving = !1;
		}
	}
	takeSettings(e, t) {
		let { current: n } = this;
		if (n?.id !== t.id) return;
		let r = n.updatedAt === e.updatedAt;
		this.preview = void 0, r && this.history.update((n) => mx(n, e, t)), this.dirty ? r && (this.current = mx(n, e, t)) : (this.current = structuredClone(t), r || this.clearHistory(), this.keepExistingSelection(t));
	}
	async failToUpdate(e, t, n, r) {
		let i;
		try {
			i = await sx(e, t.id, n);
		} catch (e) {
			this.failInGallery(t.id, e, r);
			return;
		}
		if (!i) {
			this.failInGallery(t.id, n, r);
			return;
		}
		if (i.kind === "deleted") {
			this.failInGallery(t.id, void 0, A.app.dashboardChanged);
			return;
		}
		if (this.showLists(fx(this.lists, t.id, i)), i.kind === "broken") {
			this.closeAction(), this.failInGallery(t.id, void 0, A.app.newerIsBroken);
			return;
		}
		this.renewDraft(t, i.dashboard), this.failInGallery(t.id, void 0, A.app.newerLoaded);
	}
	renewDraft(e, t) {
		this.dashboardDraft?.id === e.id && (this.dashboardDraft = {
			...structuredClone(t),
			name: e.name
		});
	}
	async saveRename() {
		if (this.dashboardDialog !== "rename" || !this.dashboardDraft || this.saving) return;
		let e = structuredClone(this.dashboardDraft);
		if (e.name = e.name.trim(), !e.name) {
			this.failInGallery(e.id, void 0, A.app.renameEmpty);
			return;
		}
		if (this.dashboards.find((t) => t.id === e.id)?.name === e.name) {
			this.closeAction();
			return;
		}
		await this.updateFromGallery(e, A.app.renameFailed) && this.closeAction();
	}
	async copyDashboard(e, t, n) {
		if (!this.hass || this.saving) return;
		this.saving = !0, this.clearErrors();
		let r = zm(e, this.dashboards, this.language);
		try {
			let n = await t(this.hass, Vm(e, r));
			this.dashboards = [...this.dashboards, n];
		} catch (t) {
			this.failInGallery(e.id, t, n);
		} finally {
			this.saving = !1;
		}
	}
	async confirmDeleteDashboard() {
		if (this.dashboardDialog !== "delete" || !this.deleting || !this.hass || this.saving) return;
		let e = this.deleting.id;
		this.saving = !0, this.clearErrors();
		try {
			await $g(this.hass, e), this.dashboards = this.dashboards.filter((t) => t.id !== e), this.brokenDashboards = this.brokenDashboards.filter((t) => t.id !== e), this.current?.id === e && (this.current = void 0, this.clearSelection(), this.preview = void 0, this.dirty = !1, this.clearHistory()), this.closeAction();
		} catch (t) {
			this.failInGallery(e, t, A.app.deleteFailed);
		} finally {
			this.saving = !1;
		}
	}
	openDashboardSettings() {
		this.leaveYaml(() => void this.showDashboardSettings());
	}
	async showDashboardSettings() {
		!await this.readyToOpen() || this.yamlDraft || (this.settingsDialog = {
			busy: !1,
			error: ""
		});
	}
	dropSettings() {
		this.openingRound += 1, this.settingsDialog = void 0;
	}
	async closeDashboardSettings() {
		this.settingsDialog && (this.dropSettings(), await this.updateComplete, this.header?.focusSettings());
	}
	async pictureOf(e, t) {
		let { preview: n } = this, r = n !== this.previewBeforeReload;
		if (n && r && Um(n.composedFrom, t)) return n;
		try {
			return await e_(e, t);
		} catch {
			return;
		}
	}
	async applySettings(e) {
		let { settings: t, agreed: n } = e.detail, { hass: r, current: i } = this;
		if (!r || !i || !this.settingsDialog || this.settingsDialog.busy) return;
		let { review: a } = this.settingsDialog, o = {
			busy: !0,
			error: "",
			review: a
		};
		this.settingsDialog = o;
		try {
			let e = () => this.settingsDialog === o && this.isBeingEdited(i.id), a = await rx(r, t, {
				now: () => e() ? this.current : void 0,
				draw: (e) => this.pictureOf(r, e),
				agreed: n
			});
			if (!a) return;
			if (a.review) {
				this.settingsDialog = {
					busy: !1,
					error: "",
					review: a.review
				};
				return;
			}
			this.changeDocument((e) => Object.assign(e, t, a.content)), this.closeDashboardSettings();
		} catch (e) {
			if (this.settingsDialog !== o) return;
			this.settingsDialog = {
				busy: !1,
				error: H(e, A.app.settingsFailed),
				review: a
			};
		}
	}
	renderSettingsDialog() {
		let { settingsDialog: e, current: t } = this;
		return !e || !t ? F : P`
      <ods-dashboard-settings
        .hass=${this.hass}
        .dashboard=${t}
        .devices=${this.displayDevices}
        .uploadSettings=${this.uploadSettings}
        .languages=${this.dashboardLanguages}
        .busy=${e.busy}
        .error=${e.error}
        .review=${e.review}
        @dashboard-settings-apply=${this.applySettings}
        @dashboard-settings-close=${this.closeDashboardSettings}
      ></ods-dashboard-settings>
    `;
	}
	renderMisfit(e) {
		return wh(e.display, this.displayDevices) ? P`
      <ha-alert alert-type="warning">
        ${A.displayPicker.misfit}
        <ha-button
          slot="action"
          appearance="plain"
          @click=${this.openDashboardSettings}
        >
          ${A.displayPicker.change}
        </ha-button>
      </ha-alert>
    ` : F;
	}
	get deviceName() {
		let e = this.current?.display.deviceId;
		return this.displayDevices.find(({ id: t }) => t === e)?.name ?? "";
	}
	mutate(e, t = !0, n = !0) {
		if (!this.current) return;
		let r = structuredClone(this.current), i = structuredClone(this.current);
		e(i), Te(i.items), JSON.stringify(i) !== JSON.stringify(r) && (n && this.recordHistory(r), this.current = i, this.layoutRound += 1, this.refusal = "", this.dirty = !0, t && this.schedulePreview());
	}
	changeDocument(e) {
		let t = this.current;
		this.mutate(e, !1);
		let { current: n } = this;
		!t || !n || n === t || (this.keepExistingSelection(n), vm(t.display, n.display) ? this.composePreview() : this.showNewCanvas());
	}
	recordHistory(e) {
		this.history.record(this.widgetVersions.convert(e)), this.syncHistory();
	}
	clearHistory() {
		this.history.clear(), this.syncHistory();
	}
	syncHistory() {
		this.undoCount = this.history.undoCount, this.redoCount = this.history.redoCount;
	}
	restore(e) {
		if (!e || !this.current) return;
		let t = this.current.display;
		this.current = px(e, this.current), this.layoutRound += 1, this.restoreRound += 1, this.refusal = "", this.dropPassedNote(this.current), this.dirty = !0, this.keepExistingSelection(e), this.syncHistory(), vm(t, e.display) ? this.schedulePreview() : this.showNewCanvas();
	}
	dropPassedNote({ items: e }) {
		this.layoutNote?.isCurrent(e) || (this.layoutNote = void 0);
	}
	travel(e) {
		this.canvas?.cancelDrag() || !this.current || this.restore(this.history[e](this.current));
	}
	get policy() {
		let { current: e, preview: t } = this;
		if (!e) return Fe([]);
		if (e !== this.policyCache?.dashboard || t !== this.policyCache.preview) {
			let n = Fe(e.items, t?.itemBounds, () => t !== void 0 && Um(t.composedFrom, e));
			this.policyCache = {
				dashboard: e,
				preview: t,
				policy: n
			};
		}
		return this.policyCache.policy;
	}
	containerUnder({ x: e, y: t }) {
		let { current: n, preview: r } = this;
		if (!n) return;
		let i = Bv(n.items, r?.itemBounds ?? {}), a = this.enteredGroupId || void 0;
		return ce(n.items, e, t, [], a, ({ id: e }) => i[e])?.id;
	}
	commandContext(e, t) {
		let r = this.current, i = t ?? (e ? [e] : this.selectedItems), a = i.map((e) => e.id), o = e ?? i.at(-1);
		return {
			policy: this.policy,
			canUndo: this.undoCount > 0,
			canRedo: this.redoCount > 0,
			item: o,
			targets: i,
			alignTo: this.alignTo,
			canGroup: r ? Ac(r, a) : !1,
			canUngroup: r && o ? jc(r, o.id) : !1,
			canEnter: o ? n(o) : !1,
			entered: this.enteredGroupId !== "",
			canPaste: (this.clipboard?.items.length ?? 0) > 0,
			dirty: this.dirty,
			basic: this.isBasic,
			fillingRegions: this.basicStep === "widgets"
		};
	}
	get selectedItems() {
		let e = this.current?.items ?? [];
		return this.selection.flatMap((t) => c(e, t) ?? []);
	}
	get selectedItem() {
		return this.selectedItems.at(-1);
	}
	get selectedDefinition() {
		let e = this.selectedItem;
		return e?.kind === "widget" ? this.widgetVersions.definitionOf(e.widget) : void 0;
	}
	runCommand(e, t) {
		let n = Gp(e), r = this.commandContext(t);
		n.isEnabled(r) && n.run(r, this.commandActions);
	}
	onCommand(e) {
		let { id: t, itemId: n } = e.detail, r = n ? c(this.current?.items ?? [], n) : void 0;
		this.runCommand(t, r);
	}
	copy(e) {
		let t = this.current;
		t && (this.clipboard = Bu(t, e), nD(this.clipboard));
	}
	cut(e) {
		this.copy(e), this.mutate((t) => {
			for (let n of e) pl(t, n);
		}), this.setSelection(this.selection.filter((t) => !e.includes(t)));
	}
	paste() {
		this.pasteWith({ delta: {
			x: 8,
			y: 8
		} });
	}
	pasteHere() {
		let e = this.menu?.point, t = this.current;
		!e || !t || this.pasteWith({ anchor: e }, { parentId: this.containerUnder(e) });
	}
	pasteWith(e, t) {
		let n = this.current, r = this.clipboard ?? eD();
		if (!n || !r) return;
		let i = t ?? Uu(n, this.selection);
		if (this.isRefused(r.items, i.parentId)) return;
		let { parentId: a } = i, o = a ? c(n.items, a) : void 0, s = A.structure;
		this.askAboutSettings({
			heading: s.pasteTitle,
			body: s.pasteBody,
			confirmLabel: A.commands.paste,
			discarded: fu(r.items, o, r.source?.items),
			failure: s.pasteFailed,
			asked: this.askAboutPaste(n),
			goOn: () => this.pasteAt(n, r, i, e)
		});
	}
	pasteAt(e, t, n, r) {
		if (this.widgetVersions.outdated([t]).length > 0 || Ku(e, t, n)) {
			this.pasteLater(e, t, n, r);
			return;
		}
		this.insert(this.widgetVersions.convert(t), n, r);
	}
	insert(e, t, n, i) {
		if (!this.current || this.isRefused(e.items, t.parentId)) return [];
		let a = this.askAboutPaste(this.current), o = [];
		return this.mutate((a) => {
			let s = c(a.items, t.parentId ?? "");
			o = s && r(s) ? Yu(a, e, t, this.primitives) : Ju(a, e, t, n, this.primitives, i);
		}), a.dashboard = this.current, a.round = this.layoutRound, o.length > 0 && this.setSelection(o), o;
	}
	isRefused(e, t, n = !1) {
		return !this.current || this.refuse(Kl(this.current, e, t, this.primitives), n);
	}
	refuse(e, t = !1) {
		return this.refusal = e ? Xl(e, t) : "", e !== void 0;
	}
	async placesOf(e, t, n) {
		try {
			return await ru(t, n, () => this.pictureOf(e, t), (n) => qg(e, t, n));
		} catch {
			return;
		}
	}
	async pasteLater(e, t, n, r) {
		let { openingRound: i, widgetVersions: a } = this, { restoreRound: o } = this, s = this.askAboutPaste(e), c = Ku(e, t, n), l = a.outdated([t]);
		l.length > 0 && !await this.askToConvert(l) && (this.error = A.library.conversionFailed);
		let u = await this.placedForPaste(t, n);
		if (await this.canvas?.changeEnded, i !== this.openingRound || this.settingsDialog) {
			s.round === this.layoutRound && this.isBeingEdited(e.id) && (this.refusal = A.structure.pasteFailed);
			return;
		}
		if (a.outdated([t]).length > 0) {
			this.error = a.failure(t) ?? A.library.conversionFailed;
			return;
		}
		let d = c ? this.isStillAsked(s.dashboard, s.round) : o === this.restoreRound;
		if (!u || !d) {
			this.refusal = A.structure.pasteFailed;
			return;
		}
		let f = this.insert(a.convert(u.data), n, r, u.bounds);
		this.noteDifferent(f.filter((e, n) => u.changed.has(t.items[n].id)));
	}
	askAboutPaste(e) {
		let { pasteAsked: t } = this;
		if (t && this.isStillAsked(t.dashboard, t.round)) return t;
		let n = {
			dashboard: e,
			round: this.layoutRound
		};
		return this.pasteAsked = n, n;
	}
	noteDifferent(e) {
		if (e.length === 0) return;
		let t = (e) => {
			let t = c(this.current?.items ?? [], e);
			return t ? [t.name] : [];
		};
		this.layoutNote = {
			names: e.flatMap(t),
			isCurrent: (t) => e.some((e) => c(t, e))
		};
	}
	async placedForPaste(e, t) {
		let { hass: n, current: r } = this;
		if (!n || !r) return;
		if (!Ku(r, e, t)) return {
			data: e,
			changed: /* @__PURE__ */ new Set()
		};
		let { source: i } = e, a = e.items.map(({ id: e }) => e), [o, s] = await Promise.all([i && this.placesOf(n, i, a), t.parentId ? this.placesOf(n, r, []) : void 0]);
		if (!(i && !o || t.parentId && !s)) return {
			data: o ? Vu(e, o) : e,
			bounds: s?.bounds,
			changed: new Set(o?.freed.flatMap(({ changed: e }) => e))
		};
	}
	duplicate(e) {
		let { items: t } = this.current ?? { items: [] };
		for (let n of e) {
			let e = s(t, n);
			if (e && this.isRefused([e.item], e.parent?.id)) return;
		}
		let n = [];
		this.mutate((t) => {
			n = Xu(t, e, this.primitives);
		}), n.length > 0 && this.setSelection(n);
	}
	arrange(e, t) {
		if (t === "up" || t === "down") {
			this.step(e, t);
			return;
		}
		this.mutate((n) => {
			t === "front" && fe(n, e), t === "back" && pe(n, e);
		});
	}
	step(e, t) {
		this.mutateInBurst(`step ${e}`, (n) => he(n, e, t)), this.announcePlace(e.at(-1) ?? "");
	}
	announcePlace(e) {
		let t = this.current?.items ?? [], n = ge(t, e), r = c(t, e)?.name;
		if (!n || r === void 0) return;
		let { place: i, count: a } = n;
		this.moveMessage = A.structure.position(r, i, a);
	}
	get arrangeOptions() {
		return {
			target: this.alignTo,
			measure: this.measured,
			movable: (e) => vd(e, this.primitives).position.length === 0
		};
	}
	applyArrangement(e) {
		e.length !== 0 && this.mutate((t) => Tp(t, e));
	}
	align(e, t) {
		this.current && this.applyArrangement(Sp(this.current, e, t, this.arrangeOptions));
	}
	distribute(e, t) {
		this.current && this.applyArrangement(wp(this.current, e, t, this.arrangeOptions));
	}
	onAlignTargetChange(e) {
		this.alignTo = e.detail.target;
	}
	mutateInBurst(e, t) {
		let { burst: n, current: r } = this, i = n?.name === e && n.left === r && Date.now() - n.at <= rD;
		this.mutate(t, !0, !i);
		let { current: a } = this;
		a && a !== r && (this.burst = {
			name: e,
			at: Date.now(),
			left: a
		});
	}
	nudge(e, t, n) {
		let r = this.current;
		if (!r) return;
		if (r.layout) {
			this.moveToNeighbour(e[0], r.layout, t);
			return;
		}
		if (e.every((e) => this.policy.isInOrder(e))) {
			let n = t === "left" || t === "up";
			this.step(e, n ? "up" : "down");
			return;
		}
		let { dx: i, dy: a } = oD(t, n ? r.display.snapSize : 1);
		this.mutateInBurst(`nudge ${e}`, (t) => {
			Zu(t, e, i, a, un(t), (e) => vd(e, this.primitives).position.length === 0);
		});
	}
	zoom(e) {
		if (e === "reset") {
			this.canvas?.resetView();
			return;
		}
		this.viewport = Ed(this.viewport, e === "in" ? 1 : -1);
	}
	closeMenu() {
		this.menu = void 0;
	}
	menuLayout(e) {
		return e === "empty" ? em : e === "tree" ? $p : Qp;
	}
	onContextMenu(e) {
		let { source: t, itemId: n, clientX: r, clientY: i, point: a } = e.detail, o = this.current;
		if (!o) return;
		n && !this.selection.includes(n) && this.selectItem(n), !n && t === "empty" && this.clearSelection();
		let s = n ? c(o.items, n) : void 0, l = s ? this.targetsForMenu(s) : [], u = this.commandContext(s, l), d = tm(this.menuLayout(t), u, Fh());
		d.length !== 0 && (this.menu = {
			...this.menuPosition(r, i, d),
			label: s?.name ?? A.canvas.menuLabel,
			entries: d,
			itemId: n,
			point: a
		});
	}
	targetsForMenu(e) {
		return this.selection.includes(e.id) ? this.selectedItems : [e];
	}
	menuPosition(e, t, n) {
		let r = this.getBoundingClientRect(), i = n.length * ZE + n.filter((e) => e.separatorBefore).length * QE + 16, a = e - r.left, o = t - r.top;
		return {
			x: a + XE + $E > r.width ? Math.max($E, a - XE) : a,
			y: o + i + $E > r.height ? Math.max($E, r.height - i - $E) : o
		};
	}
	onMenuSelect(e) {
		let t = this.menu;
		if (this.closeMenu(), !t || !this.current) return;
		let n = t.itemId ? c(this.current.items, t.itemId) : void 0;
		if (!Wp(e.detail.id)) return;
		let r = Gp(e.detail.id), i = this.commandContext(n, n ? this.targetsForMenu(n) : []);
		r.isEnabled(i) && (this.menu = t, r.run(i, this.commandActions), this.menu = void 0);
	}
	renderMenu() {
		let e = this.menu;
		return e ? P`
      <div
        class="menu-scrim"
        @pointerdown=${this.closeMenu}
        @contextmenu=${this.dismissMenu}
      ></div>
      <div
        class="menu-layer"
        style=${V({
			left: `${e.x}px`,
			top: `${e.y}px`
		})}
      >
        <ods-context-menu
          .entries=${e.entries}
          .label=${e.label}
          @menu-select=${this.onMenuSelect}
          @menu-close=${this.closeMenu}
        ></ods-context-menu>
      </div>
    ` : F;
	}
	dismissMenu(e) {
		e.preventDefault(), this.closeMenu();
	}
	renderShortcutsDialog() {
		return this.shortcutsOpen ? P`
      <ods-shortcuts-dialog
        .basic=${this.isBasic}
        @shortcuts-close=${() => {
			this.shortcutsOpen = !1;
		}}
      ></ods-shortcuts-dialog>
    ` : F;
	}
	schedulePreview() {
		this.previewTimer && window.clearTimeout(this.previewTimer), this.previewTimer = window.setTimeout(() => void this.composePreview(), cD);
	}
	refreshOnStateChange(e) {
		let t = this.preview?.dependencies;
		!t || !Hd(t, e?.states, this.hass?.states) || (this.stateTimer && window.clearTimeout(this.stateTimer), this.stateTimer = window.setTimeout(() => void this.composePreview(), 500));
	}
	scheduleClockRefresh() {
		this.clockTimer && window.clearTimeout(this.clockTimer), this.preview?.dependencies.usesTime && (this.clockTimer = window.setTimeout(() => void this.composePreview(), zd));
	}
	async composePreview() {
		if (!this.hass || !this.current) return;
		this.error = "", this.hasPreviewFailed = !1;
		let e = ++this.previewRequest, t = structuredClone(this.current);
		try {
			let n = await e_(this.hass, t);
			e === this.previewRequest && (this.keepClosedWarnings(t.id, n.warnings), this.preview = {
				...n,
				composedFrom: t
			}, this.scheduleClockRefresh());
		} catch (t) {
			this.error = H(t, A.app.previewFailed), e === this.previewRequest && (this.hasPreviewFailed = !0);
		}
	}
	changeTab(e) {
		e !== this.view && this.leaveYaml(() => this.setEditorView(e));
	}
	setEditorView(e) {
		this.show(e), e === "code" && !this.preview && this.composePreview();
	}
	selectItem(e) {
		if (!e) {
			this.clearSelection();
			return;
		}
		this.setSelection([e]);
	}
	clearSelection() {
		this.setSelection([]), this.selectedRegionId = "", this.moveMessage = "";
	}
	setSelection(e) {
		e.length === this.selection.length && e.every((e, t) => e === this.selection[t]) || (this.selection = e, this.refusal = "");
		let t = e.at(-1), n = this.current;
		this.enteredGroupId && t && n && (s(n.items, t) && this.isInsideEntered(n, t) || (this.enteredGroupId = ""));
	}
	keepExistingSelection(e) {
		let t = this.selection.filter((t) => c(e.items, t));
		t.length !== this.selection.length && (this.selection = t), e.mode === "basic" && this.keepSelectedRegion(e), this.enteredGroupId && !c(e.items, this.enteredGroupId) && (this.enteredGroupId = "");
	}
	isInsideEntered(e, t) {
		let n = this.enteredGroupId;
		return !n || [t, ...JE(e, t)].includes(n) || JE(e, n).includes(t);
	}
	showNewCanvas() {
		this.preview = void 0, this.composePreview();
	}
	fitNewCanvas() {
		let { canvas: e, current: t, viewedDisplay: n } = this;
		!e || !t || n && vm(n, t.display) || (this.viewedDisplay = t.display, e.resetView(), requestAnimationFrame(() => this.canvas?.fitView()));
	}
	get appliedYaml() {
		let { current: e } = this;
		return e ? (this.yamlCache?.dashboard !== e && (this.yamlCache = {
			dashboard: e,
			text: Dx(e)
		}), this.yamlCache.text) : "";
	}
	onYamlChange(e) {
		let { text: t } = e.detail;
		if (!this.current) return;
		let n = this.yamlDraft?.name ?? this.current.name, r = t !== this.appliedYaml;
		this.yamlProblem = void 0, this.yamlDraft = r ? {
			text: t,
			name: n
		} : void 0;
	}
	guardYamlDraft() {
		this.yamlDraft && this.isConnected ? window.addEventListener("beforeunload", this.onBeforeUnload) : window.removeEventListener("beforeunload", this.onBeforeUnload);
	}
	closeYaml() {
		this.yamlRound += 1, this.yamlDraft = void 0, this.yamlProblem = void 0, this.applyingYaml = !1, this.leavingYaml = void 0;
	}
	leaveYaml(e) {
		this.applyingYaml || (this.yamlDraft ? this.leavingYaml = e : e());
	}
	stayInYaml() {
		this.leavingYaml = void 0;
	}
	leaveWithoutYaml() {
		let e = this.leavingYaml;
		this.closeYaml(), e?.();
	}
	leaveWithYaml() {
		let e = this.leavingYaml;
		this.leavingYaml = void 0, e && this.applyYaml(e);
	}
	showDesign() {
		this.setEditorView("design"), this.focusPage();
	}
	onYamlApply() {
		this.applyYaml(() => this.showDesign());
	}
	async applyYaml(e, t) {
		let { hass: n, current: r, yamlDraft: i } = this;
		if (!n || !r || !i || this.applyingYaml) return;
		this.yamlRound += 1;
		let a = this.yamlRound, o = () => a === this.yamlRound;
		this.applyingYaml = !0, this.yamlProblem = void 0;
		try {
			let a = await Lg(Ox(i.text)), { design: s, report: c } = await l_(n, a, t, r.mode), l = t ? [] : await this.addressesToReview(n, r, c.webAddresses);
			if (!o()) return;
			l.length > 0 ? this.importing = {
				into: "yaml",
				report: Nx(l),
				next: e
			} : (this.closeYaml(), kx(a, r, i.name) || this.takeYaml(s, i), e());
		} catch (e) {
			o() && (this.yamlProblem = Fx(e));
		} finally {
			o() && (this.applyingYaml = !1);
		}
	}
	async addressesToReview(e, t, n) {
		if (n.length === 0) return [];
		try {
			let { report: r } = await l_(e, Ex(t));
			return Mx(n, r.webAddresses);
		} catch {
			return n;
		}
	}
	takeYaml(e, t) {
		let n = this.current?.display;
		this.changeDocument((n) => jx(n, e, t.name)), n?.deviceId && !this.current?.display.deviceId && this.showNotice(A.yaml.displayUnlinked);
	}
	renderLeaveYamlDialog() {
		if (!this.leavingYaml) return F;
		let e = A.yaml;
		return P`
      <ods-confirm-dialog
        eyebrow=${e.title}
        heading=${e.leaveTitle}
        body=${e.leaveBody}
        cancelLabel=${A.conflict.keepEditing}
        discardLabel=${e.discard}
        confirmLabel=${A.common.apply}
        @confirm-accept=${this.leaveWithYaml}
        @confirm-discard=${this.leaveWithoutYaml}
        @confirm-cancel=${this.stayInYaml}
      ></ods-confirm-dialog>
    `;
	}
	renderYaml() {
		return P`
      <ods-yaml-view
        .text=${this.yamlDraft?.text ?? this.appliedYaml}
        .pending=${this.yamlDraft !== void 0}
        .busy=${this.applyingYaml}
        .problem=${this.yamlProblem}
        @yaml-change=${this.onYamlChange}
        @yaml-apply=${this.onYamlApply}
        @yaml-cancel=${this.showDesign}
      ></ods-yaml-view>
      ${this.renderLeaveYamlDialog()}
    `;
	}
	newItem(e, t, n, r) {
		let [i, a] = e.split(":");
		if (a) {
			if (i === "container") return Oc(r, t, n);
			if (i === "widget") {
				let e = this.widgets.find((e) => e.id === a);
				return e ? xl(e, t, n, r) : void 0;
			}
			return Sl(this.primitives, a, t, n, r);
		}
	}
	createFromCatalog(e, t, n, r) {
		let [i, a] = e.split(":");
		if (a === iD && this.selectExistingGrid(r)) return;
		let o = this.newItem(e, t, n, r);
		return !o && i === "primitive" && a && (this.error = A.app.unsupportedPrimitive(a)), o;
	}
	selectExistingGrid(e) {
		let t = l(e.items).find((e) => e.kind === "primitive" && e.primitive.type === iD);
		return t ? (this.selectItem(t.id), !0) : !1;
	}
	addAt(e, t, n, r) {
		let i = this.current;
		if (!i) return;
		let a = this.createFromCatalog(e, t, n, i);
		if (!a) return;
		let { itemBounds: o = {} } = this.preview ?? {}, s = Bv(i.items, o);
		this.mutate((e) => Fc(e, a, r, s)), this.selectItem(a.id), this.announcePlace(a.id), this.composePreview();
	}
	addFromCatalog(e) {
		if (!this.current) return;
		if (this.isBasic) {
			this.addToRegion(e, this.selectedRegionId);
			return;
		}
		let { x: t, y: n } = Cl(this.current, this.snapEnabled), { parentId: i, afterId: a } = Uu(this.current, this.selection), o = c(this.current.items, i ?? ""), s = e === `primitive:${iD}`;
		if (o && r(o) && !s) {
			let r = this.createFromCatalog(e, t, n, this.current);
			r && this.addToLayout(r, o.id, a ? {
				id: a,
				edge: "after"
			} : void 0);
			return;
		}
		this.addAt(e, t, n);
	}
	addToLayout(e, t, n) {
		if (this.isRefused([e], t, !0)) return;
		let r = Ql(e, this.widgets);
		this.mutate((e) => {
			let i = n && x(e.items, n.id, n.edge)?.index;
			Zl(e, [r], t, i, this.primitives);
		}), this.selectItem(e.id), this.announcePlace(e.id), this.composePreview();
	}
	dropFromCatalog(e, t, n) {
		let i = this.current, a = this.canvas?.displayPointAt(t, n);
		if (!i || !a) return;
		if (this.isBasic) {
			this.addToRegion(e, this.regionAtPoint(a));
			return;
		}
		let { x: o, y: s } = this.catalogPoint(i, a), l = this.catalogPlace(e, {
			x: o,
			y: s
		});
		if (!l) return;
		if (l.kind === "refused") {
			this.refuse(l.refusal, !0);
			return;
		}
		let { containerId: u } = l, d = c(i.items, u ?? "");
		if (!u || !d || !r(d)) {
			this.addAt(e, o, s, u);
			return;
		}
		let f = this.createFromCatalog(e, o, s, i), p = l.kind === "layout" ? l.slot.beside : void 0;
		f && this.addToLayout(f, u, p);
	}
	catalogPoint(e, t) {
		let n = un(e);
		return {
			x: S(dn(t.x, e, this.snapEnabled), n.x, n.x + n.width - 1),
			y: S(dn(t.y, e, this.snapEnabled), n.y, n.y + n.height - 1)
		};
	}
	catalogPlace(e, t) {
		let { current: n, canvas: r } = this, i = n && this.newItem(e, t.x, t.y, n);
		if (!i || !r) return;
		let a = r.dropPlaceAt(i, t);
		return e === `primitive:${iD}` && a.kind !== "absolute" ? { kind: "absolute" } : a;
	}
	get isBasic() {
		return this.current?.mode === "basic";
	}
	regionAtPoint(e) {
		return this.layoutFrames ? uv(this.layoutFrames, e) ?? "" : "";
	}
	async refreshLayoutFrames() {
		let e = this.current, t = e?.layout;
		if (!this.hass || !e || !t) {
			this.layoutFrames = void 0, this.layoutKey = "";
			return;
		}
		let { width: n, height: r, padding: i } = e.display, a = JSON.stringify([
			n,
			r,
			i,
			t
		]);
		if (a === this.layoutKey || e === this.layoutFailedFor) return;
		this.layoutKey = a, this.layoutFailedFor = void 0;
		let o = this.layoutRequest += 1, s = [
			n,
			r,
			i
		].join();
		s !== this.layoutArea && (this.layoutFrames = void 0), this.layoutArea = s;
		try {
			let n = await Bg(this.hass, e.display, t);
			o === this.layoutRequest && (this.layoutFrames = n);
		} catch (e) {
			if (o !== this.layoutRequest) return;
			this.layoutFrames = void 0, this.layoutKey = "", this.layoutFailedFor = this.current, this.error = H(e, A.app.previewFailed);
		}
	}
	addToRegion(e, t) {
		let n = this.current, r = n?.layout, [i, a] = e.split(":"), o = this.widgets.find((e) => e.id === a);
		if (!n || !r || i !== "widget" || !o) return;
		let s = hv(n, r, t);
		if (!s) {
			this.showNotice(A.basic.noEmptyRegion);
			return;
		}
		let c = this.layoutFrames?.regions.find(({ id: e }) => e === s);
		this.mutate((e) => gv(e, o, s, c)), this.selectRegion(s), this.composePreview();
	}
	selectRegion(e) {
		let t = this.current && pv(this.current, e);
		this.setSelection(t ? [t.id] : []), this.selectedRegionId = e, this.moveMessage = "";
	}
	onRegionMove(e) {
		this.moveToRegion(e.detail.itemId, e.detail.regionId);
	}
	moveToNeighbour(e, t, n) {
		let r = (this.current && fv(this.current).find(({ id: t }) => t === e))?.region, i = r && z_(t, r, n);
		i && this.moveToRegion(e, i);
	}
	moveToRegion(e, t) {
		let n = this.current;
		n?.layout && (this.mutate((n) => _v(n, e, t)), this.current !== n && (this.selectRegion(t), this.moveMessage = this.describeMove(n, e, t), this.composePreview()));
	}
	describeMove(e, t, n) {
		let r = fv(e).find(({ id: e }) => e === t);
		if (!e.layout || !r) return "";
		let i = aD(e.layout, n), a = pv(e, n);
		if (!a) return A.basic.movedTo(r.name, i);
		let o = aD(e.layout, r.region);
		return A.basic.swapped(r.name, i, a.name, o);
	}
	onBasicStepChange(e) {
		this.basicStep = e.detail.step;
	}
	onRegionSelect(e) {
		this.selectRegion(e.detail.regionId);
	}
	changeLayout(e) {
		if (!this.current) return;
		let t = e.change(structuredClone(this.current));
		if (t.length > 0) {
			this.pendingLayout = {
				...e,
				leftOut: t
			};
			return;
		}
		this.applyLayoutChange(e);
	}
	applyLayoutChange({ change: e, selectAt: t }) {
		this.mutate(e);
		let n = this.current?.layout;
		!this.current || !n || (t ? this.selectRegion(Y_(n, t)?.id ?? "") : this.keepExistingSelection(this.current), this.composePreview());
	}
	confirmLayoutChange() {
		let e = this.pendingLayout;
		this.pendingLayout = void 0, e && this.applyLayoutChange(e);
	}
	cancelLayoutChange() {
		this.pendingLayout = void 0;
	}
	keepSelectedRegion(e) {
		let t = fv(e).find((e) => e.id === this.selectedItemId)?.region ?? this.selectedRegionId, { layout: n } = e, r = n && C_(n).includes(t);
		this.selectRegion(r ? t : "");
	}
	onRegionsMerge(e) {
		let { rectangle: t } = e.detail;
		this.changeLayout({
			change: (e) => bv(e, t),
			selectAt: t
		});
	}
	onRegionBreakUp(e) {
		let { regionId: t } = e.detail, n = this.current?.layout;
		this.changeLayout({
			change: (e) => xv(e, t),
			selectAt: n && E_(n, t)
		});
	}
	onGridChange(e) {
		let { columns: t, rows: n, gap: r } = e.detail;
		this.changeLayout({ change: (e) => {
			let i = e.layout;
			return i ? (r !== void 0 && wv(e, r), Sv(e, {
				columns: t ?? i.columns,
				rows: n ?? i.rows
			})) : [];
		} });
	}
	onReadyMadePick(e) {
		let { layout: t } = e.detail, n = this.current?.layout;
		!n || Nv(n) === t || this.changeLayout({ change: (e) => Cv(e, t) });
	}
	groupSelection(e) {
		if (!this.current) return;
		let t = ql(this.current, e, this.primitives);
		if (this.refuse(t)) return;
		let n;
		this.mutate((t) => {
			n = Mc(t, e, this.measured);
		}), n && this.selectItem(n);
	}
	ungroup(e) {
		let t = [];
		this.mutate((n) => {
			t = Nc(n, e);
		}), this.enteredGroupId === e && (this.enteredGroupId = ""), this.setSelection(t);
	}
	enterGroup(e) {
		this.enteredGroupId = e, this.setSelection([e]);
	}
	exitGroup() {
		let e = this.enteredGroupId;
		this.enteredGroupId = "", e && this.selectItem(e);
	}
	confirmDeleteItem() {
		let e = this.pendingDeleteIds;
		e.length !== 0 && (this.pendingDeleteIds = [], this.mutate((t) => {
			for (let n of e) pl(t, n);
		}), this.setSelection(this.selection.filter((t) => !e.includes(t))));
	}
	onDashboardOpen(e) {
		this.openDashboard(e.detail.dashboard);
	}
	onDashboardMenuAction(e) {
		let { dashboard: t, action: n } = e.detail;
		if (n === "duplicate") {
			this.copyDashboard(t, Ug, A.app.duplicateFailed);
			return;
		}
		if (n === "copy-as-advanced") {
			this.copyDashboard(t, Wg, A.app.copyAsAdvancedFailed);
			return;
		}
		if (n === "versions") {
			this.openVersions(t);
			return;
		}
		if (n === "delete") {
			this.askDelete(t);
			return;
		}
		if (n === "settings") {
			this.openDashboard(t) && this.openDashboardSettings();
			return;
		}
		this.openAction(t, n);
	}
	onBrokenVersions(e) {
		this.openVersions(e.detail.dashboard);
	}
	onVersionRestore(e) {
		this.restoreVersion(e.detail.version);
	}
	onBrokenDelete(e) {
		this.askDelete(e.detail.dashboard);
	}
	onRenameInput(e) {
		this.dashboardDraft &&= {
			...this.dashboardDraft,
			name: e.detail.name
		};
	}
	onNewDashboardChange(e) {
		this.newDashboard = Om(this.newDashboard, e.detail.value);
	}
	onNewDashboardMode(e) {
		let t = this.layoutLimits?.defaultGap ?? 8;
		this.newDashboardLayout = this.newDashboard.layout ?? this.newDashboardLayout, this.newDashboard = dv(this.newDashboard, e.detail.mode, t, this.newDashboardLayout);
	}
	onNewDashboardLayout(e) {
		let t = structuredClone(this.newDashboard);
		Cv(t, e.detail.layout), this.newDashboard = t;
	}
	onNewDashboardDisplay(e) {
		this.newDashboard = {
			...this.newDashboard,
			display: e.detail.display
		};
	}
	onStarterPick(e) {
		let { starter: t } = e.detail;
		this.newStarter = t;
		let { importing: n } = this;
		n?.into !== "starter" || this.saving || t?.id !== n.starter.id && (this.importing = void 0);
	}
	onDashboardNew() {
		this.openNewDashboard();
	}
	onGuideOpen() {
		this.openGuide();
	}
	onGuideInstead() {
		this.openGuide(this.newDashboard.display);
	}
	onGuideAction(e) {
		this.guide.act(e.detail.action);
	}
	onGuideDisplay(e) {
		this.guide.useDisplay(e.detail.display);
	}
	onGuideStarter(e) {
		this.guide.useStarter(e.detail.starter);
	}
	onGuideEntity(e) {
		this.guide.chooseEntity(e.detail);
	}
	onGuideSlot(e) {
		this.guide.chooseForSlot(e.detail);
	}
	closeNewDashboard() {
		this.newDashboardOpen = !1, this.newStarter = void 0, this.sourcesAsked = void 0, this.error = "";
	}
	onRenameHandled() {
		this.renameRequestId = "";
	}
	show(e) {
		this.importing = void 0, this.importRound += 1, this.closeYaml(), this.dropSettings(), this.pictures.leave(), (e === "dashboards" || e === "settings") && this.dropLayoutChange(), this.view = e;
	}
	showGallery() {
		this.leaveYaml(() => {
			this.galleryFailure = void 0, this.show("dashboards");
		});
	}
	onDashboardsSeen(e) {
		this.view === "dashboards" && this.pictures.see(e.detail.dashboardIds);
	}
	openSettings() {
		this.show("settings");
	}
	onNameChange(e) {
		this.mutate((t) => {
			t.name = e.detail.name;
		}, !1);
	}
	onViewChange(e) {
		this.changeTab(e.detail.view);
	}
	onImport() {
		this.leaveYaml(() => {
			this.view === "yaml" && this.setEditorView("design"), this.chooseImport();
		});
	}
	toggleReady() {
		this.mutate((e) => {
			e.status = e.status === "ready" ? "draft" : "ready";
		}, !1);
	}
	onItemSelect(e) {
		let { itemId: t, additive: n } = e.detail;
		if (!n || !t) {
			this.selectItem(t);
			return;
		}
		let r = this.selection.filter((e) => e !== t), i = r.length !== this.selection.length;
		this.setSelection(i ? r : [...this.selection, t]);
	}
	onSelectionChange(e) {
		this.setSelection(e.detail.itemIds);
	}
	onGroupEnter(e) {
		this.enterGroup(e.detail.groupId);
	}
	onItemRename(e) {
		let { itemId: t, name: n } = e.detail;
		this.mutate((e) => hl(e, t, n));
	}
	cancelDeleteItem() {
		this.pendingDeleteIds = [];
	}
	onLibraryCollapse(e) {
		this.leftCollapsed = e.detail.collapsed;
	}
	onCatalogAdd(e) {
		this.addFromCatalog(e.detail.value);
	}
	onCatalogDrag(e) {
		let { detail: t } = e;
		this.draggingCatalog = t.active, this.canvas?.showDropPlace(t.active ? this.layoutPlaceAt(t.value, t.clientX, t.clientY) : void 0);
	}
	layoutPlaceAt(e, t, n) {
		let { current: r } = this, i = this.canvas?.displayPointAt(t, n);
		if (!r || !i || this.isBasic) return;
		let a = this.catalogPlace(e, this.catalogPoint(r, i));
		return a?.kind === "layout" ? a : void 0;
	}
	onCatalogDrop(e) {
		let { value: t, clientX: n, clientY: r } = e.detail;
		this.dropFromCatalog(t, n, r);
	}
	onViewportChange(e) {
		this.viewport = e.detail;
	}
	onItemsTransform(e) {
		let { items: t } = e.detail;
		t.some(({ id: e }) => this.policy.isArranged(e)) || (this.dirtyBeforeGesture ??= this.dirty, this.mutate((e) => {
			for (let n of t) le(e, n);
		}, !1, !1));
	}
	onGestureCancel(e) {
		this.restoreGesture(e.detail.before);
	}
	restoreGesture(e) {
		this.current && (this.dirty = this.dirtyBeforeGesture ?? this.dirty, this.dirtyBeforeGesture = void 0, e.updatedAt !== this.current.updatedAt && (this.dirty = !0), this.current = px(e, this.current), this.schedulePreview());
	}
	onItemTransformEnd(e) {
		let { before: t, drop: n } = e.detail;
		if (!(!this.current || this.dirtyBeforeGesture === void 0)) {
			if (n) {
				let { itemId: e, place: r } = n;
				if (!this.isPlainDrop(r)) {
					let n = xy(t.items, this.current.items, e);
					this.restoreGesture(t), this.dropElement(e, r, n);
					return;
				}
				this.mutate((t) => cu(t, e, r.containerId, this.primitives), !1, !1);
			}
			this.dirtyBeforeGesture = void 0, this.recordHistory(t), this.schedulePreview();
		}
	}
	isPlainDrop(e) {
		if (!this.current || e.kind !== "absolute") return !1;
		let { containerId: t } = e;
		return !t || !nu(this.current.items, [t]);
	}
	onItemDrop(e) {
		let { itemId: t, place: n, by: r } = e.detail;
		this.dropElement(t, n, r);
	}
	onLayoutResize(e) {
		let { itemId: t, size: n } = e.detail;
		if (this.policy.allows("resize", [t])) {
			if (!n) {
				this.explainUnknownPlace();
				return;
			}
			this.mutate((e) => Tl(e, t, n.key, n.value));
		}
	}
	dropElement(e, t, n) {
		if (!this.current || t.kind === "nothing") return;
		if (t.kind === "refused") {
			this.refuse(t.refusal);
			return;
		}
		if (t.kind === "unknown") {
			this.explainUnknownPlace();
			return;
		}
		let { items: r } = this.current, { containerId: i } = t;
		this.moveElement(t.kind === "layout" ? yy(e, t.containerId, t.slot) : by(r, e, i, n));
	}
	explainUnknownPlace() {
		let { pictureLate: e, pictureMissing: t } = A.structure;
		this.refusal = this.hasPreviewFailed ? t : e, this.hasPreviewFailed && this.schedulePreview();
	}
	toggleSnap() {
		this.snapEnabled = !this.snapEnabled;
	}
	onInspectorCollapse(e) {
		this.rightCollapsed = e.detail.collapsed;
	}
	onInspectorResize(e) {
		this.inspectorWidth = e.detail.width;
	}
	onLayersReorder(e) {
		this.moveElement(e.detail);
	}
	moveElement(e) {
		let { current: t } = this;
		if (!t || !this.policy.allows("structure", [e.itemId]) || this.refuse(du(t, e, this.primitives))) return;
		this.layoutRound += 1;
		let n = A.structure;
		this.askAboutSettings({
			heading: n.moveTitle(c(t.items, e.itemId)?.name ?? ""),
			body: n.moveBody,
			confirmLabel: n.move,
			discarded: pu(t.items, e),
			failure: n.moveFailed,
			asked: {
				dashboard: t,
				round: this.layoutRound
			},
			goOn: () => this.applyMove(e)
		});
	}
	askAboutSettings(e) {
		e.discarded.length > 0 ? this.pendingSettings = e : e.goOn();
	}
	applyMove(e) {
		let { hass: t, current: n } = this;
		if (!(!t || !n)) {
			if (mu(n.items, e)) {
				this.moveToPlace(t, n, e);
				return;
			}
			this.mutate((t) => vu(t, e, this.primitives)), this.announcePlace(e.itemId);
		}
	}
	async moveToPlace(e, t, n) {
		let { itemId: r } = n, i = this.layoutRound, a = await this.placesOf(e, t, [r]);
		if (!this.isStillAsked(t, i)) return;
		if (!a) {
			this.refusal = A.structure.moveFailed;
			return;
		}
		let o = (e) => vu(e, n, this.primitives, a), s = c(t.items, r), l = a.freed.some(({ changed: e }) => e.includes(r));
		s && l ? this.setContainerLayout(o, {
			names: [s.name],
			isCurrent: (e) => c(e, r) !== void 0 && !eu(e, r)
		}) : (this.mutate(o), this.announcePlace(r));
	}
	acceptLostSettings() {
		let e = this.pendingSettings;
		if (this.pendingSettings = void 0, !e) return;
		let { asked: t, goOn: n, failure: r } = e;
		this.isStillAsked(t.dashboard, t.round) ? n() : this.refusal = r;
	}
	cancelLostSettings() {
		this.pendingSettings = void 0;
	}
	canEditFields(e) {
		let t = this.selectedItem;
		if (!t) return !1;
		let n = t.kind === "primitive" ? $o(t, this.primitives, "appearance") : [];
		return e.every((e) => e === "visible" || this.policy.allows(Ne(e), this.selection) || n.some((t) => t.key === e));
	}
	onItemNumberChange(e) {
		let { key: t, value: n } = e.detail;
		this.policy.allows(Ne(t), this.selection) && this.mutate((e) => cl(e, this.selectedItemId, t, n, this.primitives));
	}
	onLayoutRuleChange(e) {
		let { key: t, value: n } = e.detail;
		this.policy.allows(Pe(t), this.selection) && this.mutate((e) => Tl(e, this.selectedItemId, t, n));
	}
	onLayoutChoose(e) {
		let n = this.selectedItem;
		if (!n || !t(n)) return;
		this.layoutRound += 1;
		let { choice: r } = e.detail, i = {
			itemId: n.id,
			choice: r
		};
		Rs(n, r).discarded.length > 0 ? this.pendingLayoutChoice = i : this.applyLayoutChoice(i);
	}
	applyLayoutChoice({ itemId: e, choice: t }) {
		let { hass: n, current: i } = this;
		if (!n || !i || !this.policy.allows("rules", [e])) return;
		this.layoutRound += 1;
		let a = c(i.items, e);
		t === "absolute" ? this.freeContainer(n, i, e) : a && r(a) ? this.setContainerLayout((n) => Dl(n, e, t, this.primitives)) : this.arrangeContainer(n, i, e, t);
	}
	setContainerLayout(e, t) {
		this.mutate(e), this.layoutNote = t;
	}
	dropLayoutChange() {
		this.layoutRound += 1, this.layoutNote = void 0;
	}
	isStillAsked(e, t) {
		let n = this.widgetVersions.convert(e);
		return t === this.layoutRound && this.isBeingEdited(e.id) && !this.yamlDraft && this.current !== void 0 && Um(n, this.current);
	}
	async arrangeContainer(e, t, n, r) {
		this.error = "";
		let i = this.layoutRound, a = await this.pictureOf(e, t);
		if (this.isStillAsked(t, i)) {
			if (!a) {
				this.error = A.layoutRules.changeFailed;
				return;
			}
			this.setContainerLayout((e) => Dl(e, n, r, this.primitives, a.itemBounds));
		}
	}
	async freeContainer(e, t, n) {
		this.error = "";
		let i = this.layoutRound;
		try {
			let a = await qg(e, t, n);
			if (!this.isStillAsked(t, i)) return;
			let o = l(t.items).filter(({ id: e }) => a.changed.includes(e)).map(({ name: e }) => e);
			this.setContainerLayout((e) => Ol(e, a.container), o.length > 0 ? {
				names: o,
				isCurrent: (e) => {
					let t = c(e, n);
					return t !== void 0 && !r(t);
				}
			} : void 0);
		} catch (e) {
			if (!this.isStillAsked(t, i)) return;
			this.error = H(e, A.layoutRules.changeFailed);
		}
	}
	acceptLayoutChoice() {
		let e = this.pendingLayoutChoice;
		this.pendingLayoutChoice = void 0, e && this.applyLayoutChoice(e);
	}
	cancelLayoutChoice() {
		this.pendingLayoutChoice = void 0;
	}
	onExpressionChange(e) {
		if (!this.canEditFields([e.detail.key])) return;
		let { key: t, template: n } = e.detail;
		this.mutate((e) => Al(e, this.selectedItemId, t, n));
	}
	onDisplayNumberChange(e) {
		let { key: t, value: n } = e.detail;
		this.mutate((e) => ul(e, t, n));
	}
	onDisplayBackgroundChange(e) {
		this.mutate((t) => dl(t, e.detail.color));
	}
	onWidgetOptionsChange(e) {
		let t = this.selectedItem;
		if (t?.kind !== "widget") return;
		let n = this.widgetVersions.definitionOf(t.widget);
		if (!n) return;
		let r = Zc(e.detail.value, n);
		this.mutate((e) => gl(e, t.id, r));
	}
	onWidgetPicksChange(e) {
		let { sourceKey: t, picks: n } = e.detail;
		this.mutate((e) => _l(e, this.selectedItemId, t, n));
	}
	async reloadWidgets() {
		if (this.hass) try {
			let e = await Vg(this.hass);
			this.useWidgets(e.widgets), this.widgetErrors = e.widgetErrors, this.dashboards = e.dashboards, this.brokenDashboards = e.brokenDashboards, this.pictures.askAgain(), this.layoutRound += 1, this.previewBeforeReload = this.preview, this.showNotice(A.library.widgetsReloaded(e.widgets.length, e.widgetErrors.length)), this.composePreview();
		} catch (e) {
			this.error = H(e, A.library.reloadFailed);
		}
	}
	useWidgets(e) {
		this.widgetVersions.useCatalog(e), this.widgets = e;
	}
	async askToConvert(e) {
		let { hass: t, widgetVersions: n } = this;
		if (!t) return !1;
		let r = await n.ask(e, (e) => Hg(t, e));
		return this.history.update((e) => n.convert(e)), r;
	}
	async convertWidgets() {
		let { hass: e, current: t, widgetVersions: n } = this;
		if (!e || !t) return;
		let r = n.convert(t);
		r !== t && (this.current = r, this.beingSaved === t && (this.beingSaved = r), this.composePreview());
		let i = n.unasked([r, ...this.history.steps]);
		if (i.length === 0) return;
		let a = await this.askToConvert(i);
		await this.convertWidgets(), a || (this.error = A.library.conversionFailed);
	}
	showNotice(e) {
		this.notice = e, this.noticeTimer && window.clearTimeout(this.noticeTimer), this.noticeTimer = window.setTimeout(() => {
			this.notice = "";
		}, Zy);
	}
	onContainerBackgroundChange(e) {
		let t = Ru(e.detail.value);
		this.mutate((e) => zc(e, this.selectedItemId, t));
	}
	onAlignInParent(e) {
		if (!this.policy.allows("align", this.selection)) return;
		let t = this.selectedItemId, n = this.preview?.itemBounds[t];
		this.mutate((r) => Ub(r, t, e.detail.place, n));
	}
	onPrimitiveFieldChange(e) {
		if (!this.canEditFields([e.detail.key])) return;
		let { key: t, value: n } = e.detail, r = this.selectedItemId, i = this.preview?.itemBounds[r];
		this.mutate((e) => vl(e, r, t, n, i));
	}
	onPrimitiveFieldsReset(e) {
		if (!this.canEditFields(Object.keys(e.detail.values))) return;
		let { values: t } = e.detail;
		this.mutate((e) => yl(e, this.selectedItemId, t));
	}
	onPrimitiveChange(e) {
		if (!this.canEditFields(Object.keys(e.detail.value))) return;
		let { value: t } = e.detail;
		this.mutate((e) => bl(e, this.selectedItemId, t, this.primitives));
	}
	renderDeleteDialog() {
		let e = this.pendingDeleteIds.flatMap((e) => c(this.current?.items ?? [], e) ?? []), [n] = e;
		if (!n) return F;
		let r = e.some((e) => t(e) && e.children.length > 0), i = e.length === 1 ? A.app.deleteElementTitle(n.name) : A.app.deleteElementsTitle(e.length);
		return P`
      <ods-confirm-dialog
        eyebrow=${A.app.confirmRemoval}
        heading=${i}
        body=${r ? A.app.deleteContainerBody : A.app.deleteElementBody}
        confirmLabel=${A.app.deleteElement}
        @confirm-accept=${this.confirmDeleteItem}
        @confirm-cancel=${this.cancelDeleteItem}
      ></ods-confirm-dialog>
    `;
	}
	renderLayoutChoiceDialog() {
		let { pendingLayoutChoice: e, current: n } = this, r = e && c(n?.items ?? [], e.itemId);
		if (!r || !t(r)) return F;
		let i = A.layoutRules, { discarded: a } = Rs(r, e.choice);
		return P`
      <ods-confirm-dialog
        eyebrow=${A.inspector.layout}
        heading=${i.changeTitle(r.name)}
        body=${i.changeBody}
        .names=${this.discardedNames(a)}
        confirmLabel=${i.change}
        @confirm-accept=${this.acceptLayoutChoice}
        @confirm-cancel=${this.cancelLayoutChoice}
      ></ods-confirm-dialog>
    `;
	}
	discardedNames(e) {
		let t = A.layoutRules;
		return e.map(({ item: e, rule: n }) => t.discarded(e, t.rules[n.key], n.text));
	}
	renderSettingsQuestion() {
		let { pendingSettings: e } = this;
		return e ? P`
      <ods-confirm-dialog
        eyebrow=${A.inspector.layout}
        heading=${e.heading}
        body=${e.body}
        .names=${this.discardedNames(e.discarded)}
        confirmLabel=${e.confirmLabel}
        @confirm-accept=${this.acceptLostSettings}
        @confirm-cancel=${this.cancelLostSettings}
      ></ods-confirm-dialog>
    ` : F;
	}
	nameWithRegion(e, t) {
		let n = aD(t, e.region);
		return `${e.name} (${A.basic.region(n)})`;
	}
	renderLayoutDialog() {
		let e = this.current?.layout;
		if (!this.pendingLayout || !e) return F;
		let { leftOut: t } = this.pendingLayout, n = A.basic;
		return P`
      <ods-confirm-dialog
        eyebrow=${A.app.confirmRemoval}
        heading=${n.leftOutTitle(t.length)}
        body=${n.leftOutBody(t.length)}
        confirmLabel=${n.changeLayout}
        .names=${t.map((t) => this.nameWithRegion(t, e))}
        @confirm-accept=${this.confirmLayoutChange}
        @confirm-cancel=${this.cancelLayoutChange}
      ></ods-confirm-dialog>
    `;
	}
	renderImportDialog() {
		let { importing: e, current: t } = this;
		if (!e) return F;
		let n = e.into === "starter";
		if (n || e.into === "new") return P`
        <ods-import-dialog
          .hass=${this.hass}
          .report=${e.report}
          .entities=${e.entities}
          .forStarter=${n}
          .busy=${this.saving}
          @import-confirm=${this.onImportConfirm}
          @import-cancel=${this.cancelImport}
        >
          ${this.renderError()}
        </ods-import-dialog>
      `;
		if (!t) return F;
		if (e.into === "yaml") return P`
        <ods-import-dialog
          .hass=${this.hass}
          .report=${e.report}
          .reviewsYaml=${!0}
          @import-confirm=${this.onImportConfirm}
          @import-cancel=${this.cancelImport}
        ></ods-import-dialog>
      `;
		let { colorsToMap: r, sourcePalette: i, adjusted: a, report: o, entities: s } = e.plan, c = t.mode === "basic" || t.items.length > 0;
		return P`
      <ods-import-dialog
        .hass=${this.hass}
        .display=${t.display}
        .report=${o}
        .entities=${s}
        .colors=${r}
        .sourcePalette=${i}
        .adjusted=${a}
        .replaces=${c ? t.mode : void 0}
        @import-confirm=${this.onImportConfirm}
        @import-cancel=${this.cancelImport}
      ></ods-import-dialog>
    `;
	}
	renderConflictDialog() {
		return this.conflict ? P`
      <ods-conflict-dialog
        .conflict=${this.conflict}
        .language=${this.language}
        .error=${this.conflictError}
        .busy=${this.saving}
        @conflict-choose=${this.onConflictChoose}
        @conflict-cancel=${this.closeConflict}
      ></ods-conflict-dialog>
    ` : F;
	}
	renderVersionsDialog() {
		let e = this.versionsDashboard;
		return e ? P`
      <ods-versions-dialog
        .hass=${this.hass}
        .dashboard=${e}
        .language=${this.language}
        .notice=${this.versionsNotice}
        .error=${this.versionsError}
        .busy=${this.saving}
        @version-restore=${this.onVersionRestore}
        @versions-close=${this.closeVersions}
      ></ods-versions-dialog>
    ` : F;
	}
	renderNewDashboardDialog() {
		return this.newDashboardOpen ? P`
      <ods-new-dashboard-dialog
        .hass=${this.hass}
        .dashboard=${Lv(this.newDashboard)}
        .dashboards=${this.dashboards}
        .devices=${this.displayDevices}
        .starter=${this.newStarter}
        .saving=${this.saving}
        @new-dashboard-change=${this.onNewDashboardChange}
        @display-change=${this.onNewDashboardDisplay}
        @new-dashboard-mode=${this.onNewDashboardMode}
        @ready-made-pick=${this.onNewDashboardLayout}
        @new-dashboard-close=${this.closeNewDashboard}
        @starter-pick=${this.onStarterPick}
        @dashboard-create=${this.onDashboardCreate}
        @guide-open=${this.onGuideInstead}
      >
        ${this.importing ? F : this.renderError()}
      </ods-new-dashboard-dialog>
    ` : F;
	}
	renderGuide() {
		let e = this.guide.shown;
		return e ? P`
      <ods-guide-dialog
        .hass=${this.hass}
        .guide=${e}
        .devices=${this.displayDevices}
        .unavailable=${this.unavailableDisplays}
        @guide-action=${this.onGuideAction}
        @guide-close=${this.closeGuide}
        @display-change=${this.onGuideDisplay}
        @starter-pick=${this.onGuideStarter}
        @import-entity-choose=${this.onGuideEntity}
        @import-slot-choose=${this.onGuideSlot}
      ></ods-guide-dialog>
    ` : F;
	}
	renderGallery() {
		return P`
      ${this.renderVersionLost()} ${this.renderNotice()}
      ${this.renderGuideNews()}
      <ods-gallery
        .dashboards=${this.dashboards}
        .brokenDashboards=${this.brokenDashboards}
        .pictures=${this.pictures.shown}
        .hass=${this.hass}
        .error=${this.newDashboardOpen || this.importing ? "" : this.error}
        .failure=${this.galleryFailure}
        .saving=${this.saving}
        .dialog=${this.dashboardDialog}
        .draft=${this.dashboardDraft}
        .deleting=${this.deleting}
        @dashboard-new=${this.onDashboardNew}
        @guide-open=${this.onGuideOpen}
        @dashboard-new-from-file=${this.importNewDashboard}
        @settings-open=${this.openSettings}
        @dashboard-open=${this.onDashboardOpen}
        @dashboards-seen=${this.onDashboardsSeen}
        @dashboard-menu-action=${this.onDashboardMenuAction}
        @dashboard-rename-input=${this.onRenameInput}
        @dashboard-rename-commit=${this.saveRename}
        @dashboard-rename-cancel=${this.closeAction}
        @dashboard-delete-confirm=${this.confirmDeleteDashboard}
        @dashboard-dialog-close=${this.closeAction}
        @broken-dashboard-open=${this.clearErrors}
        @broken-dashboard-export=${this.exportBroken}
        @broken-dashboard-versions=${this.onBrokenVersions}
        @broken-dashboard-delete=${this.onBrokenDelete}
      ></ods-gallery>
      ${this.renderNewDashboardDialog()} ${this.renderImportDialog()}
      ${this.renderVersionsDialog()} ${this.renderGuide()}
    `;
	}
	renderSettings() {
		return P`
      <ods-settings
        .hass=${this.hass}
        .dashboards=${this.dashboards}
        .widgets=${this.widgets}
        .widgetErrors=${this.widgetErrors}
        @settings-close=${this.showGallery}
        @widgets-reload=${this.reloadWidgets}
      ></ods-settings>
    `;
	}
	layoutStyle() {
		return V({
			"--toolbox-width": this.leftCollapsed ? "48px" : "255px",
			"--inspector-width": this.rightCollapsed ? "48px" : `${this.inspectorWidth}px`
		});
	}
	renderLibrary(e) {
		return P`
      <ods-library
        .widgets=${this.widgets}
        .widgetErrors=${this.widgetErrors}
        .primitives=${this.primitives}
        .collapsed=${this.leftCollapsed}
        .widgetsOnly=${e}
        @widgets-reload=${this.reloadWidgets}
        @library-collapse=${this.onLibraryCollapse}
        @catalog-add=${this.onCatalogAdd}
        @catalog-drag=${this.onCatalogDrag}
        @catalog-drop=${this.onCatalogDrop}
      ></ods-library>
    `;
	}
	renderCanvas(e) {
		return P`
      <ods-canvas
        .dashboard=${e}
        .preview=${this.preview}
        .policy=${this.policy}
        .widgets=${this.widgets}
        .primitives=${this.primitives}
        .selectedItemId=${this.selectedItemId}
        .selectedItemIds=${this.selection}
        .enteredGroupId=${this.enteredGroupId}
        .snapEnabled=${this.snapEnabled}
        .alignTo=${this.alignTo}
        .acceptingDrop=${this.draggingCatalog}
        .canUndo=${this.undoCount > 0}
        .canRedo=${this.redoCount > 0}
        .viewport=${this.viewport}
        .focusSource=${this.focusSource}
        .layoutFrames=${this.layoutFrames}
        .basicStep=${this.basicStep}
        .selectedRegionId=${this.selectedRegionId}
        .moveMessage=${this.moveMessage}
        @viewport-change=${this.onViewportChange}
        @items-transform=${this.onItemsTransform}
        @item-transform-end=${this.onItemTransformEnd}
        @item-drop=${this.onItemDrop}
        @layout-resize=${this.onLayoutResize}
        @gesture-cancel=${this.onGestureCancel}
        @primitive-field-change=${this.onPrimitiveFieldChange}
        @snap-toggle=${this.toggleSnap}
        @align-target-change=${this.onAlignTargetChange}
        @region-select=${this.onRegionSelect}
        @region-move=${this.onRegionMove}
        @regions-merge=${this.onRegionsMerge}
        @region-break-up=${this.onRegionBreakUp}
      ></ods-canvas>
    `;
	}
	renderInspector(e) {
		return P`
      <ods-inspector
        .hass=${this.hass}
        .dashboard=${e}
        .widgets=${this.widgets}
        .widgetDefinition=${this.selectedDefinition}
        .primitives=${this.primitives}
        .preview=${this.preview}
        .policy=${this.policy}
        .selectedItemId=${this.selectedItemId}
        .selectedItemIds=${this.selection}
        .enteredGroupId=${this.enteredGroupId}
        .focusSource=${this.focusSource}
        .renameRequestId=${this.renameRequestId}
        .collapsed=${this.rightCollapsed}
        .width=${this.inspectorWidth}
        @inspector-collapse=${this.onInspectorCollapse}
        @inspector-resize=${this.onInspectorResize}
        @layers-reorder=${this.onLayersReorder}
        @item-number-change=${this.onItemNumberChange}
        @layout-rule-change=${this.onLayoutRuleChange}
        @layout-choose=${this.onLayoutChoose}
        @display-number-change=${this.onDisplayNumberChange}
        @display-background-change=${this.onDisplayBackgroundChange}
        @widget-options-change=${this.onWidgetOptionsChange}
        @widget-picks-change=${this.onWidgetPicksChange}
        @widgets-reload=${this.reloadWidgets}
        @primitive-change=${this.onPrimitiveChange}
        @primitive-field-change=${this.onPrimitiveFieldChange}
        @primitive-fields-reset=${this.onPrimitiveFieldsReset}
        @align-in-parent=${this.onAlignInParent}
        @container-background-change=${this.onContainerBackgroundChange}
        @expression-change=${this.onExpressionChange}
      ></ods-inspector>
    `;
	}
	renderDialogs() {
		return P`
      ${this.renderDeleteDialog()} ${this.renderLayoutDialog()}
      ${this.renderLayoutChoiceDialog()} ${this.renderSettingsQuestion()}
      ${this.renderMenu()}
    `;
	}
	renderDesign(e) {
		return P`
      <div
        class="layout"
        style=${this.layoutStyle()}
        @item-select=${this.onItemSelect}
        @selection-change=${this.onSelectionChange}
        @group-enter=${this.onGroupEnter}
        @item-rename=${this.onItemRename}
        @context-menu=${this.onContextMenu}
        @rename-handled=${this.onRenameHandled}
        @command=${this.onCommand}
      >
        ${this.renderLibrary(!1)} ${this.renderCanvas(e)}
        ${this.renderInspector(e)}
      </div>
      ${this.renderDialogs()}
    `;
	}
	renderBasicLeft(e) {
		return P`
      <div class="basic-left">
        <ods-basic-steps
          .step=${this.basicStep}
          @basic-step-change=${this.onBasicStepChange}
        ></ods-basic-steps>
        ${this.basicStep === "layout" ? P`
                <ods-layout-panel
                  .layout=${e.layout}
                  .limits=${this.layoutLimits}
                  .display=${e.display}
                  @ready-made-pick=${this.onReadyMadePick}
                  @grid-change=${this.onGridChange}
                  @display-number-change=${this.onDisplayNumberChange}
                ></ods-layout-panel>
              ` : this.renderLibrary(!0)}
      </div>
    `;
	}
	renderBasicDesign(e) {
		return P`
      <div
        class="layout basic"
        style=${this.layoutStyle()}
        @item-select=${this.onItemSelect}
        @selection-change=${this.onSelectionChange}
        @command=${this.onCommand}
      >
        ${this.renderBasicLeft(e)} ${this.renderCanvas(e)}
        ${this.renderInspector(e)}
      </div>
      ${this.renderDialogs()}
    `;
	}
	renderError() {
		return this.error ? P`
      <ha-alert alert-type="error">${this.error}</ha-alert>
    ` : F;
	}
	closeRefusal() {
		this.refusal = "", this.focusPage();
	}
	renderRefusal() {
		return this.refusal ? P`
      <ha-alert
        alert-type="warning"
        class="hint"
        dismissable
        @alert-dismissed-clicked=${this.closeRefusal}
      >
        ${this.refusal}
      </ha-alert>
    ` : F;
	}
	renderNotice() {
		return this.notice ? P`
      <ha-alert alert-type="success" class="notice">${this.notice}</ha-alert>
    ` : F;
	}
	closeGuideNews(e) {
		this.guideNews = this.guideNews.filter((t) => t !== e), this.focusPage();
	}
	renderGuideNews() {
		return this.guideNews.map((e) => P`
        <ha-alert
          class="guide-news"
          alert-type=${e.type}
          dismissable
          @alert-dismissed-clicked=${() => this.closeGuideNews(e)}
        >
          ${e.text}
        </ha-alert>
      `);
	}
	renderGuideHint(e) {
		return P`
      <ha-alert
        class="guide-news hint"
        alert-type=${e.type}
        dismissable
        @alert-dismissed-clicked=${() => this.closeGuideNews(e)}
      >
        <div class="hint-text" role="group" tabindex="0">${e.text}</div>
      </ha-alert>
    `;
	}
	closeDeliveryStatus() {
		this.deliveries.close(), this.focusPage();
	}
	closeLayoutNote() {
		this.layoutNote = void 0, this.focusPage();
	}
	renderLayoutNote() {
		let { layoutNote: e, current: t } = this;
		return e?.isCurrent(t?.items ?? []) ? P`
      <ha-alert alert-type="info" class="hint layout-note">
        <div class="hint-text" role="group" tabindex="0">
          ${A.layoutRules.looksDifferent(e.names.join(", "))}
        </div>
        <ha-button slot="action" @click=${this.closeLayoutNote}>
          ${A.common.close}
        </ha-button>
      </ha-alert>
    ` : F;
	}
	noteLostVersion({ id: e, name: t }) {
		this.versionsLostOf = new Map(this.versionsLostOf).set(e, t);
	}
	closeVersionLost() {
		this.versionsLostOf = /* @__PURE__ */ new Map(), this.focusPage();
	}
	async focusPage() {
		await this.updateComplete, this.gallery?.focus(), this.editor && zh(this.editor);
	}
	renderVersionLost() {
		return this.versionsLostOf.size === 0 ? F : P`
      <ha-alert
        class="version-lost"
        alert-type="warning"
        dismissable
        @alert-dismissed-clicked=${this.closeVersionLost}
      >
        ${A.versions.lost([...this.versionsLostOf.values()])}
      </ha-alert>
    `;
	}
	keepClosedWarnings(e, t) {
		let n = !this.itemsReplaced && this.preview?.composedFrom.id === e;
		this.itemsReplaced = !1;
		let r = n ? t.map(Vb) : [];
		this.closedWarnings = this.closedWarnings.filter((e) => r.includes(e));
	}
	closeWarnings() {
		this.closedWarnings = (this.preview?.warnings ?? []).map(Vb), this.focusPage();
	}
	renderNarrowWarning() {
		if (this.view !== "design") return F;
		let e = (this.preview?.warnings ?? []).filter((e) => !this.closedWarnings.includes(Vb(e))), [t] = e;
		return t ? P`
      <div class="hint narrow-warning">
        <ha-alert
          alert-type="warning"
          dismissable
          @alert-dismissed-clicked=${this.closeWarnings}
        >
          <div class="hint-text" role="group" tabindex="0">
            ${e.length === 1 ? Bb(t) : A.warnings.several(e.length)}
          </div>
        </ha-alert>
      </div>
    ` : F;
	}
	renderHints() {
		return P`
      <div class="hints" style=${this.layoutStyle()}>
        <ods-delivery-status
          .message=${this.deliveries.message(this.hass)}
          @delivery-status-close=${this.closeDeliveryStatus}
        ></ods-delivery-status>
        ${this.guideNews.map((e) => this.renderGuideHint(e))}
        ${this.renderRefusal()} ${this.renderLayoutNote()}
        ${this.renderNarrowWarning()}
      </div>
    `;
	}
	renderEditorBody(e) {
		return e.mode === "basic" ? this.renderBasicDesign(e) : this.renderDesign(e);
	}
	renderTab(e) {
		return this.view === "yaml" ? this.renderYaml() : this.view === "code" ? P`
        <ods-code-view
          .preview=${this.preview}
          .automatic=${l(e.items).some(r)}
        ></ods-code-view>
      ` : this.renderEditorBody(e);
	}
	renderEditor(e) {
		return P`
      <div class="shell">
        <ods-header
          .dashboard=${e}
          .deviceName=${this.deviceName}
          .view=${this.view}
          .dirty=${this.dirty}
          .saving=${this.saving}
          .sending=${this.sending}
          @show-dashboards=${this.showGallery}
          @dashboard-name-change=${this.onNameChange}
          @dashboard-settings-open=${this.openDashboardSettings}
          @view-change=${this.onViewChange}
          @toggle-ready=${this.toggleReady}
          @dashboard-save=${this.saveDashboard}
          @send-to-device=${this.sendToDevice}
          @dashboard-export=${this.exportDashboard}
          @dashboard-import=${this.onImport}
          @help-open=${() => {
			this.shortcutsOpen = !0;
		}}
        ></ods-header>
        ${this.renderError()} ${this.renderVersionLost()} ${this.renderNotice()}
        ${this.renderMisfit(e)} ${this.renderTab(e)}
        ${this.renderHints()} ${this.renderImportDialog()}
        ${this.renderShortcutsDialog()} ${this.renderSettingsDialog()}
      </div>
    `;
	}
	render() {
		return P`
      ${this.renderView()} ${this.renderConflictDialog()}
    `;
	}
	renderView() {
		if (this.loading) return P`
        <div class="dashboard-empty">
          <p>${A.app.loading}</p>
        </div>
      `;
		if (this.view === "settings") return this.renderSettings();
		let e = this.current;
		return this.view === "dashboards" || !e ? this.renderGallery() : this.renderEditor(e);
	}
};
q([R({ attribute: !1 })], $.prototype, "hass", void 0), q([z()], $.prototype, "dashboards", void 0), q([z()], $.prototype, "brokenDashboards", void 0), q([z()], $.prototype, "view", void 0), q([z()], $.prototype, "closedWarnings", void 0), q([z()], $.prototype, "widgets", void 0), q([z()], $.prototype, "widgetErrors", void 0), q([z()], $.prototype, "notice", void 0), q([z()], $.prototype, "sending", void 0), q([z()], $.prototype, "importing", void 0), q([z()], $.prototype, "yamlDraft", void 0), q([z()], $.prototype, "yamlProblem", void 0), q([z()], $.prototype, "applyingYaml", void 0), q([z()], $.prototype, "leavingYaml", void 0), q([z()], $.prototype, "primitives", void 0), q([z()], $.prototype, "current", void 0), q([z()], $.prototype, "selection", void 0), q([z()], $.prototype, "enteredGroupId", void 0), q([z()], $.prototype, "menu", void 0), q([z()], $.prototype, "shortcutsOpen", void 0), q([z()], $.prototype, "renameRequestId", void 0), q([z()], $.prototype, "preview", void 0), q([z()], $.prototype, "loading", void 0), q([z()], $.prototype, "saving", void 0), q([z()], $.prototype, "dirty", void 0), q([z()], $.prototype, "conflict", void 0), q([z()], $.prototype, "conflictError", void 0), q([z()], $.prototype, "error", void 0), q([z()], $.prototype, "galleryFailure", void 0), q([z()], $.prototype, "draggingCatalog", void 0), q([z()], $.prototype, "undoCount", void 0), q([z()], $.prototype, "redoCount", void 0), q([z()], $.prototype, "pendingDeleteIds", void 0), q([z()], $.prototype, "pendingLayout", void 0), q([z()], $.prototype, "pendingLayoutChoice", void 0), q([z()], $.prototype, "pendingSettings", void 0), q([z()], $.prototype, "refusal", void 0), q([z()], $.prototype, "layoutNote", void 0), q([z()], $.prototype, "leftCollapsed", void 0), q([z()], $.prototype, "rightCollapsed", void 0), q([z()], $.prototype, "inspectorWidth", void 0), q([z()], $.prototype, "snapEnabled", void 0), q([z()], $.prototype, "alignTo", void 0), q([z()], $.prototype, "viewport", void 0), q([z()], $.prototype, "newDashboardOpen", void 0), q([z()], $.prototype, "newDashboard", void 0), q([z()], $.prototype, "newStarter", void 0), q([z()], $.prototype, "settingsDialog", void 0), q([z()], $.prototype, "displayDevices", void 0), q([z()], $.prototype, "unavailableDisplays", void 0), q([z()], $.prototype, "uploadSettings", void 0), q([z()], $.prototype, "guideNews", void 0), q([z()], $.prototype, "dashboardDialog", void 0), q([z()], $.prototype, "dashboardDraft", void 0), q([z()], $.prototype, "deleting", void 0), q([z()], $.prototype, "versionsOf", void 0), q([z()], $.prototype, "versionsNotice", void 0), q([z()], $.prototype, "versionsLostOf", void 0), q([z()], $.prototype, "versionsError", void 0), q([z()], $.prototype, "dashboardLanguages", void 0), q([z()], $.prototype, "layoutLimits", void 0), q([z()], $.prototype, "layoutFrames", void 0), q([z()], $.prototype, "basicStep", void 0), q([z()], $.prototype, "selectedRegionId", void 0), q([z()], $.prototype, "moveMessage", void 0), q([B("ods-canvas")], $.prototype, "canvas", void 0), q([B("ods-gallery")], $.prototype, "gallery", void 0), q([B("ods-header")], $.prototype, "header", void 0), q([B(".shell")], $.prototype, "editor", void 0), q([B("ods-inspector")], $.prototype, "inspector", void 0), $ = q([L("ods-app")], $);
//#endregion
export { $ as OdsApp };
