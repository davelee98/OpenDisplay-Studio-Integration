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
		_ && (c.add(e.id), e.locked && l.add(e.id)), (_ || h && !p) && (d.place.add(e.id), d.size.add(e.id), _ || d.fields.add(e.id)), _ || d.request.add(e.id), h && d.align.add(e.id), n(e) && o.has(e.id) && d.size.add(e.id), (!t(e) || n(e)) && d.rules.add(e.id);
	}
	let m = (e) => s.has(e), h = (e) => !o.has(e), g = (e) => !e.some(m) || e.length === 1 && !e.some((e) => l.has(e) || u.has(e));
	return {
		withoutFrame: (e) => u.has(e),
		isInOrder: (e) => c.has(e),
		isArranged: m,
		isAbsolute: h,
		allows(e, t) {
			if (je(e)) return t.every((t) => !d[e].has(t));
			if (De.has(e)) return !0;
			let n = ke.has(e) && t.length > 0 && t.every((e) => c.has(e));
			return Oe.has(e) || n ? t.every((e) => !l.has(e)) : e === "drag" ? g(t) : Ae.has(e) ? !t.some(m) : t.every(h);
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
}, S = (e, t, n) => Math.max(t, Math.min(n, e)), Ke = (e, t, n = 0) => n + Math.round((e - n) / t) * t, qe = (e) => e.reduce((e, t) => e + t, 0), Je = (e, t) => t === 0 ? e : Je(t, e % t), Ye = (e) => {
	let t = Math.floor(e);
	return e - t === .5 ? t % 2 == 0 ? t : t + 1 : Math.round(e);
}, Xe = [
	"nw",
	"n",
	"ne",
	"e",
	"se",
	"s",
	"sw",
	"w"
], Ze = (e) => e.includes("e") || e.includes("w"), Qe = (e) => e.includes("n") || e.includes("s"), $e = (e, t, n, r) => r ? Ke(e, t, n) : Math.round(e), et = (e) => {
	if (e.startHandle) return e.originalEnd - e.areaStart;
	if (e.endHandle) return e.areaEnd - e.originalStart;
	let t = Math.min(e.originalCenter - e.areaStart, e.areaEnd - e.originalCenter);
	return Math.max(1, t * 2);
}, tt = (e, t, n, r, i) => e ? n + r - i : t ? n : n + (r - i) / 2, nt = ({ bounds: e, handle: t, deltaX: n, deltaY: r, minimumWidth: i, minimumHeight: a, area: o, snapOrigin: s = o, maximumSize: c, preserveAspect: l, snapSize: u, snapEnabled: d }) => {
	let f = c?.width ?? Infinity, p = c?.height ?? Infinity, m = o.x + o.width, h = o.y + o.height, g = e.x, _ = e.y, v = e.x + e.width, y = e.y + e.height, ee = g + e.width / 2, b = _ + e.height / 2, x = g, te = _, ne = v, re = y;
	if (t.includes("w") && (x = $e(g + n, u, s.x, d)), t.includes("e") && (ne = $e(v + n, u, s.x, d)), t.includes("n") && (te = $e(_ + r, u, s.y, d)), t.includes("s") && (re = $e(y + r, u, s.y, d)), t.includes("w") && (x = S(x, Math.max(o.x, v - f), v - i)), t.includes("e") && (ne = S(ne, g + i, Math.min(m, g + f))), t.includes("n") && (te = S(te, Math.max(o.y, y - p), y - a)), t.includes("s") && (re = S(re, _ + a, Math.min(h, _ + p))), !l) return {
		x: Math.round(x),
		y: Math.round(te),
		width: Math.round(ne - x),
		height: Math.round(re - te)
	};
	let ie = e.width / Math.max(1, e.height), ae = Math.max(i, ne - x), oe = Math.max(a, re - te), se = Math.abs(ae - e.width) / Math.max(1, e.width), ce = Math.abs(oe - e.height) / Math.max(1, e.height), le, ue;
	Ze(t) && (!Qe(t) || se >= ce) ? (le = ae, ue = le / ie) : (ue = oe, le = ue * ie);
	let de = Math.min(f, et({
		startHandle: t.includes("w"),
		endHandle: t.includes("e"),
		originalStart: g,
		originalEnd: v,
		originalCenter: ee,
		areaStart: o.x,
		areaEnd: m
	})), fe = Math.min(p, et({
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
}, rt = (e, t, n, r) => {
	let i = tt(r.includes("w"), r.includes("e"), e.x, e.width, t), a = tt(r.includes("n"), r.includes("s"), e.y, e.height, n);
	return {
		x: Math.round(i),
		y: Math.round(a),
		width: t,
		height: n
	};
}, it = {
	l: 0,
	m: .5,
	r: 1
}, at = {
	a: 0,
	t: 0,
	m: .5,
	s: .8,
	b: 1,
	d: 1
}, ot = (e, t) => {
	let n = e && e.length === 2 ? e : t;
	return {
		x: it[n[0]] ?? 0,
		y: at[n[1]] ?? 0
	};
}, st = (e, t, n, r) => ({
	x: Math.round(e - n.width * r.x),
	y: Math.round(t - n.height * r.y),
	width: n.width,
	height: n.height
}), ct = (e) => "x_end" in e, lt = 21, ut = "lt", dt = "lm", ft = "la", pt = .62, mt = 1.25, ht = (e) => [
	"text",
	"multiline",
	"qrcode",
	"debug_grid"
].includes(e.type), gt = (e, t) => {
	let n = e.split("\n"), r = Math.max(...n.map((e) => e.length));
	return {
		width: Math.max(t, Math.round(r * t * pt)),
		height: Math.max(1, Math.round(n.length * t * mt))
	};
}, _t = (e, t) => {
	let n = gt(e.value, e.size), r = t ?? {
		width: e.max_width ? Math.min(n.width, e.max_width) : n.width,
		height: n.height
	};
	return st(e.x, e.y, r, ot(e.anchor, ut));
}, vt = (e, t) => {
	let n = e.value.replaceAll("\n", "").split(e.delimiter), r = (n.length - 1) * e.offset_y, i = Math.max(...n.map((e) => e.length)), a = t ?? {
		width: Math.max(e.size, Math.round(i * e.size * pt)),
		height: Math.round(e.size * mt) + r
	}, o = ot(e.anchor, dt), s = a.height - r;
	return {
		x: Math.round(e.x - a.width * o.x),
		y: Math.round(e.y - s * o.y),
		width: a.width,
		height: a.height
	};
}, yt = (e) => st(e.x, e.y, {
	width: e.size,
	height: e.size
}, ot(e.anchor, ft)), bt = (e) => e.size + (e.spacing ?? Math.floor(e.size / 4)), xt = {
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
}, St = (e) => {
	let t = xt[e.direction], n = bt(e), r = ot(e.anchor, ft), i = {
		width: e.size,
		height: e.size
	}, a = st(e.x, e.y, i, r), o = st(e.x + t.x * n * (e.icons.length - 1), e.y + t.y * n * (e.icons.length - 1), i, r), s = Math.min(a.x, o.x), c = Math.min(a.y, o.y);
	return {
		x: s,
		y: c,
		width: Math.max(a.x, o.x) + e.size - s,
		height: Math.max(a.y, o.y) + e.size - c
	};
}, Ct = (e) => ({
	x: Math.min(e.x_start, e.x_end),
	y: Math.min(e.y_start, e.y_end),
	width: Math.abs(e.x_end - e.x_start) + 1,
	height: Math.abs(e.y_end - e.y_start) + 1
}), wt = (e) => ({
	x: e.x - e.radius,
	y: e.y - e.radius,
	width: e.radius * 2 + 1,
	height: e.radius * 2 + 1
}), Tt = (e) => ({
	x: e.x_start,
	y: e.y_start,
	width: (e.x_repeat - 1) * (e.x_size + e.x_offset) + e.x_size + 1,
	height: (e.y_repeat - 1) * (e.y_size + e.y_offset) + e.y_size + 1
}), Et = (e) => {
	let t = e.points.map(([e]) => e), n = e.points.map(([, e]) => e), r = Math.min(...t), i = Math.min(...n);
	return {
		x: r,
		y: i,
		width: Math.max(...t) - r + 1,
		height: Math.max(...n) - i + 1
	};
}, Dt = (e, t) => {
	let n = t?.width ?? (lt + e.border * 2) * e.boxsize;
	return {
		x: e.x,
		y: e.y,
		width: n,
		height: n
	};
}, Ot = (e, t) => ({
	...e,
	width: Math.max(1, Math.round(e.width * t)),
	height: Math.max(1, Math.round(e.height * t))
}), kt = (e, t, n) => {
	if ((e.type === "text" || e.type === "multiline") && t.type === e.type) return Ot(n, t.size / e.size);
	if (e.type === "qrcode" && t.type === "qrcode") {
		let r = (n.width / e.boxsize - 2 * e.border + 2 * t.border) * t.boxsize;
		return {
			...n,
			width: r,
			height: r
		};
	}
	return n;
}, At = (e, t) => {
	switch (e.type) {
		case "text": return _t(e, t);
		case "multiline": return vt(e, t);
		case "rectangle":
		case "ellipse":
		case "line":
		case "progress_bar":
		case "plot": return Ct(e);
		case "rectangle_pattern": return Tt(e);
		case "polygon": return Et(e);
		case "circle":
		case "arc": return wt(e);
		case "icon": return yt(e);
		case "icon_sequence": return St(e);
		case "qrcode": return Dt(e, t);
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
}, jt = (e, t, n) => {
	if (!("anchor" in e) || !("x" in e)) return;
	let r = At(e, n);
	e.anchor = t;
	let i = At(e, n);
	Mt(e, r.x - i.x, r.y - i.y);
}, Mt = (e, t, n) => {
	if (ct(e)) {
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
}, Nt = 6, Pt = 256, Ft = 8, It = (e, t) => t ? Math.max(1, Math.round(t.width / e.boxsize)) : 21 + e.border * 2, Lt = (e, t, n) => {
	let r = t / e.size, i = At(e, n);
	return {
		x: i.x,
		y: i.y,
		width: Math.max(1, Math.round(i.width * r)),
		height: Math.max(1, Math.round(i.height * r))
	};
}, Rt = (e, t) => {
	switch (e.type) {
		case "circle":
		case "arc": return {
			minimumWidth: 3,
			minimumHeight: 3,
			intrinsicAspect: !0
		};
		case "qrcode": {
			let n = It(e, t);
			return {
				minimumWidth: n,
				minimumHeight: n,
				intrinsicAspect: !0
			};
		}
		case "icon":
		case "icon_sequence": return {
			minimumWidth: Ft,
			minimumHeight: Ft,
			intrinsicAspect: !0
		};
		case "text":
		case "multiline": {
			let n = Lt(e, Nt, t);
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
}, zt = (e) => e.type !== "debug_grid", Bt = (e, { requested: t }, n) => {
	let r = t.x + t.width - 1, i = t.y + t.height - 1;
	if (e.type !== "line") {
		e.x_start = t.x, e.y_start = t.y, e.x_end = r, e.y_end = i;
		return;
	}
	let a = e.x_start <= e.x_end, o = e.y_start <= e.y_end;
	e.x_start = a ? t.x : r, e.x_end = a ? r : t.x, e.y_start = o ? t.y : i, e.y_end = o ? i : t.y, e.x_start === e.x_end && e.y_start === e.y_end && (e.x_end = Math.min(n - 1, e.x_start + 1));
}, Vt = (e, { requested: t, handle: n }) => {
	let r = Math.max(1, Math.floor((Math.min(t.width, t.height) - 1) / 2)), i = r * 2 + 1, a = rt(t, i, i, n);
	e.x = a.x + r, e.y = a.y + r, e.radius = r;
}, Ht = (e, { requested: t, handle: n, measured: r }) => {
	let i = It(e, r);
	e.boxsize = S(Math.floor(Math.min(t.width, t.height) / i), 1, 16);
	let a = i * e.boxsize, o = rt(t, a, a, n);
	e.x = o.x, e.y = o.y;
}, Ut = (e, t, n) => Mt(e, n.x - t.x, n.y - t.y), Wt = (e, { requested: t, before: n, handle: r }) => {
	let i = e.size, a = e.type === "icon" ? Math.min(t.width, t.height) / Math.max(1, i) : t.width / Math.max(1, n.width);
	e.size = S(Math.round(i * a), Ft, 256), e.type === "icon_sequence" && e.spacing !== null && (e.spacing = Math.round(e.spacing * e.size / i));
	let o = At(e);
	Ut(e, o, rt(t, o.width, o.height, r));
}, Gt = (e, { requested: t, before: n, handle: r, measured: i }) => {
	let a = e.size, o = S(Math.round(a * t.width / Math.max(1, n.width)), Nt, Pt), s = Lt(e, o, i);
	e.size = o, e.type === "multiline" && (e.offset_y = Math.max(1, Math.round(e.offset_y * o / a)));
	let c = At(e, s);
	Ut(e, c, rt(t, c.width, c.height, r));
}, Kt = (e, t, n) => Math.max(1, Math.floor((e - 1 - (t - 1) * n) / t)), qt = (e, { requested: t }) => {
	e.x_start = t.x, e.y_start = t.y, e.x_size = Kt(t.width, e.x_repeat, e.x_offset), e.y_size = Kt(t.height, e.y_repeat, e.y_offset);
}, Jt = (e, { requested: t, before: n }) => {
	let r = (t.width - 1) / Math.max(1, n.width - 1), i = (t.height - 1) / Math.max(1, n.height - 1);
	e.points = e.points.map(([e, a]) => [Math.round(t.x + (e - n.x) * r), Math.round(t.y + (a - n.y) * i)]);
}, Yt = (e, t) => {
	if (ct(e)) {
		Bt(e, t, t.displayWidth);
		return;
	}
	switch (e.type) {
		case "circle":
		case "arc":
			Vt(e, t);
			return;
		case "qrcode":
			Ht(e, t);
			return;
		case "icon":
		case "icon_sequence":
			Wt(e, t);
			return;
		case "text":
		case "multiline":
			Gt(e, t);
			return;
		case "rectangle_pattern":
			qt(e, t);
			return;
		case "polygon":
			Jt(e, t);
			return;
		case "dlimg":
			e.x = t.requested.x, e.y = t.requested.y, e.xsize = t.requested.width, e.ysize = t.requested.height;
			return;
		case "debug_grid": return;
	}
}, Xt = (e) => 2 * e, Zt = (e) => [-e, 2 * e], Qt = (e, t, n, r) => e === "display_width" ? r(t.width) : e === "display_height" ? r(t.height) : e === "display_shorter_side" ? r(Math.min(t.width, t.height)) : e ?? n, $t = (e, t, n) => Qt(e, t, n, Xt), en = (e, t, n) => Qt(e, t, n, (e) => e), tn = (e, t) => e.default === void 0 ? e.nullable || e.optional ? null : 0 : e.shape !== "number" || typeof e.default != "number" ? structuredClone(e.default) : S(e.default, en(e.min, t, -Infinity), en(e.max, t, Infinity)), nn = (e, t, n) => {
	if (!Array.isArray(e)) return;
	let [r] = e, [i, a] = Array.isArray(r) ? r : [0, 0];
	e.forEach((r, o) => {
		Array.isArray(r) && (e[o] = [t + r[0] - i, n + r[1] - a]);
	});
}, rn = (e, t, n) => {
	let { x: r, y: i, displayWidth: a, displayHeight: o } = n;
	switch (e.geometry) {
		case "canvas": return;
		case "pattern":
			t.x_start = r, t.y_start = i;
			return;
		case "points":
			nn(t.points, r, i);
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
}, an = (e, t) => {
	if (!e) return;
	let n = {
		width: t.displayWidth,
		height: t.displayHeight
	}, r = { type: e.type };
	for (let t of e.fields) r[t.key] = tn(t, n);
	return rn(e, r, t), r;
}, on = (e) => Math.sqrt(e.sx * e.sy), sn = (e, t, n) => Math.max(n, Math.round(e * t)), cn = (e, t) => {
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
				let i = e.min === 0 && n === 0 ? 0 : 1, a = $t(e.max, t.display, Infinity);
				r[e.key] = S(sn(n, on(t), i), i, a);
			}
		}
	}
	Object.assign(e.primitive, r), ln(e);
}, ln = (e) => {
	let t = e.primitive;
	if (ct(t)) {
		if (t.type === "line") {
			t.x_start === t.x_end && t.y_start === t.y_end && (t.x_end += 1);
			return;
		}
		t.x_end <= t.x_start && (t.x_end = t.x_start + 1), t.y_end <= t.y_start && (t.y_end = t.y_start + 1);
	}
}, un = (e, t) => {
	e.x = Math.round(e.x * t.sx), e.y = Math.round(e.y * t.sy), e.width = sn(e.width, t.sx, 1), e.height = sn(e.height, t.sy, 1);
}, dn = (e, t) => {
	if (e.kind === "primitive") {
		cn(e, t);
		return;
	}
	if (e.kind === "widget") {
		un(e.frame, t), e.layout.padding = sn(e.layout.padding, on(t), 0);
		return;
	}
	un(e, t);
	for (let n of e.children) dn(n, t);
}, fn = (e, t, n, r, i) => {
	let a = {
		sx: t,
		sy: n,
		definitions: r,
		display: i
	};
	for (let t of e.children) dn(t, a);
}, C = (e, t) => e.kind === "widget" ? e.frame : e.kind === "container" ? {
	x: e.x,
	y: e.y,
	width: e.width,
	height: e.height
} : At(e.primitive, ht(e.primitive) ? t : void 0), pn = (e) => {
	let t = e.display.padding;
	return {
		x: t,
		y: t,
		width: e.display.width - t * 2,
		height: e.display.height - t * 2
	};
}, mn = (e, t, n) => n ? Ke(e, t.display.snapSize, t.display.padding) : Math.round(e), w = (e, t, n) => {
	if (e.kind === "widget") {
		e.frame.x += t, e.frame.y += n;
		return;
	}
	if (e.kind === "container") {
		e.x += t, e.y += n;
		return;
	}
	Mt(e.primitive, t, n);
}, hn = (e, t, n) => {
	let r = pn(t), i = C(e, n);
	w(e, S(i.x, r.x, Math.max(r.x, r.x + r.width - i.width)) - i.x, S(i.y, r.y, Math.max(r.y, r.y + r.height - i.height)) - i.y), e.kind === "widget" && (e.frame.width = Math.min(e.frame.width, r.width), e.frame.height = Math.min(e.frame.height, r.height)), e.kind === "container" && (e.width = Math.min(e.width, r.width), e.height = Math.min(e.height, r.height));
}, gn = (e, t) => {
	if (e.kind === "primitive") return;
	let n = e.kind === "widget" ? e.frame : e;
	n.x = S(n.x, ...Zt(t.width)), n.y = S(n.y, ...Zt(t.height));
}, _n = (e, t, n) => [e - n, e + t], vn = (e, t) => {
	let [n, r] = Zt(e.width), [i, a] = Zt(e.height), o = Math.min(n, t.x), s = Math.min(i, t.y), c = Math.max(r, t.x + t.width), l = Math.max(a, t.y + t.height);
	return {
		x: o,
		y: s,
		width: c - o,
		height: l - s
	};
}, yn = {
	width: 60,
	height: 48
}, bn = (e, t, n) => e.kind === "widget" ? {
	minimumWidth: t.width,
	minimumHeight: t.height,
	intrinsicAspect: !1
} : e.kind === "container" ? {
	minimumWidth: 8,
	minimumHeight: 8,
	intrinsicAspect: !1
} : Rt(e.primitive, n), xn = {
	n: "ne",
	e: "se",
	s: "se",
	w: "sw"
}, Sn = (e, t, n, r, i, a, o) => {
	let s = C(e, o.measured), { minimumWidth: c, minimumHeight: l, intrinsicAspect: u } = bn(e, o.minSize ?? yn, o.measured), d = u ? xn[t] ?? t : t, f = nt({
		bounds: s,
		handle: d,
		deltaX: n,
		deltaY: r,
		minimumWidth: c,
		minimumHeight: l,
		area: vn(a.display, s),
		snapOrigin: pn(a),
		maximumSize: {
			width: Xt(a.display.width),
			height: Xt(a.display.height)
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
		}), e.grouped && fn(e, f.width / Math.max(1, s.width), f.height / Math.max(1, s.height), o.definitions ?? [], a.display);
		return;
	}
	zt(e.primitive) && Yt(e.primitive, {
		requested: f,
		before: s,
		handle: d,
		measured: o.measured,
		displayWidth: a.display.width,
		displayHeight: a.display.height
	});
}, Cn = (e, t, n, r, i, a) => {
	let o = structuredClone(e);
	if (o.locked) return o;
	let s = a.offset ?? {
		x: 0,
		y: 0
	};
	return w(o, s.x, s.y), wn(o, t, n, r, i, a), w(o, -s.x, -s.y), o;
}, wn = (e, t, n, r, i, a) => {
	if (t.mode === "resize") {
		Sn(e, t.handle, n, r, t.shiftKey, i, a);
		return;
	}
	let o = C(e, a.measured), s = pn(i), c = S(mn(o.x + n, i, a.snapEnabled), ..._n(s.x, s.width, o.width)), l = S(mn(o.y + r, i, a.snapEnabled), ..._n(s.y, s.height, o.height));
	w(e, c - o.x, l - o.y);
}, Tn = "{\n  \"bw\": {\n    \"schemes\": [\n      \"MONO\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  },\n  \"bwr\": {\n    \"schemes\": [\n      \"BWR\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      }\n    ]\n  },\n  \"bwy\": {\n    \"schemes\": [\n      \"BWY\"\n    ],\n    \"accent\": \"yellow\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      }\n    ]\n  },\n  \"bwry\": {\n    \"schemes\": [\n      \"BWRY\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      }\n    ]\n  },\n  \"spectra6\": {\n    \"schemes\": [\n      \"BWGBRY\",\n      \"BWGBRY_SPLIT\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      },\n      {\n        \"id\": \"blue\",\n        \"value\": \"blue\",\n        \"hex\": \"#0000ff\"\n      },\n      {\n        \"id\": \"green\",\n        \"value\": \"green\",\n        \"hex\": \"#00ff00\"\n      }\n    ]\n  },\n  \"seven_color\": {\n    \"schemes\": [\n      \"SEVEN_COLOR\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      },\n      {\n        \"id\": \"blue\",\n        \"value\": \"blue\",\n        \"hex\": \"#0000ff\"\n      },\n      {\n        \"id\": \"green\",\n        \"value\": \"green\",\n        \"hex\": \"#00ff00\"\n      },\n      {\n        \"id\": \"orange\",\n        \"value\": \"#ff8000\",\n        \"hex\": \"#ff8000\"\n      }\n    ]\n  },\n  \"grayscale4\": {\n    \"schemes\": [\n      \"GRAYSCALE_4\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"gray1\",\n        \"value\": \"#555555\",\n        \"hex\": \"#555555\"\n      },\n      {\n        \"id\": \"gray2\",\n        \"value\": \"#aaaaaa\",\n        \"hex\": \"#aaaaaa\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  },\n  \"grayscale16\": {\n    \"schemes\": [\n      \"GRAYSCALE_16\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"gray1\",\n        \"value\": \"#111111\",\n        \"hex\": \"#111111\"\n      },\n      {\n        \"id\": \"gray2\",\n        \"value\": \"#222222\",\n        \"hex\": \"#222222\"\n      },\n      {\n        \"id\": \"gray3\",\n        \"value\": \"#333333\",\n        \"hex\": \"#333333\"\n      },\n      {\n        \"id\": \"gray4\",\n        \"value\": \"#444444\",\n        \"hex\": \"#444444\"\n      },\n      {\n        \"id\": \"gray5\",\n        \"value\": \"#555555\",\n        \"hex\": \"#555555\"\n      },\n      {\n        \"id\": \"gray6\",\n        \"value\": \"#666666\",\n        \"hex\": \"#666666\"\n      },\n      {\n        \"id\": \"gray7\",\n        \"value\": \"#777777\",\n        \"hex\": \"#777777\"\n      },\n      {\n        \"id\": \"gray8\",\n        \"value\": \"#888888\",\n        \"hex\": \"#888888\"\n      },\n      {\n        \"id\": \"gray9\",\n        \"value\": \"#999999\",\n        \"hex\": \"#999999\"\n      },\n      {\n        \"id\": \"gray10\",\n        \"value\": \"#aaaaaa\",\n        \"hex\": \"#aaaaaa\"\n      },\n      {\n        \"id\": \"gray11\",\n        \"value\": \"#bbbbbb\",\n        \"hex\": \"#bbbbbb\"\n      },\n      {\n        \"id\": \"gray12\",\n        \"value\": \"#cccccc\",\n        \"hex\": \"#cccccc\"\n      },\n      {\n        \"id\": \"gray13\",\n        \"value\": \"#dddddd\",\n        \"hex\": \"#dddddd\"\n      },\n      {\n        \"id\": \"gray14\",\n        \"value\": \"#eeeeee\",\n        \"hex\": \"#eeeeee\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  }\n}\n", En = Symbol.for("yaml.alias"), Dn = Symbol.for("yaml.document"), On = Symbol.for("yaml.map"), kn = Symbol.for("yaml.pair"), An = Symbol.for("yaml.scalar"), jn = Symbol.for("yaml.seq"), Mn = Symbol.for("yaml.node.type"), Nn = (e) => !!e && typeof e == "object" && e[Mn] === En, Pn = (e) => !!e && typeof e == "object" && e[Mn] === Dn, Fn = (e) => !!e && typeof e == "object" && e[Mn] === On, T = (e) => !!e && typeof e == "object" && e[Mn] === kn, E = (e) => !!e && typeof e == "object" && e[Mn] === An, In = (e) => !!e && typeof e == "object" && e[Mn] === jn;
function D(e) {
	if (e && typeof e == "object") switch (e[Mn]) {
		case On:
		case jn: return !0;
	}
	return !1;
}
function O(e) {
	if (e && typeof e == "object") switch (e[Mn]) {
		case En:
		case On:
		case An:
		case jn: return !0;
	}
	return !1;
}
var Ln = (e) => (E(e) || D(e)) && !!e.anchor, Rn = Symbol("break visit"), zn = Symbol("skip children"), Bn = Symbol("remove node");
function Vn(e, t) {
	let n = Un(t);
	Pn(e) ? Hn(null, e.contents, n, Object.freeze([e])) === Bn && (e.contents = null) : Hn(null, e, n, Object.freeze([]));
}
Vn.BREAK = Rn, Vn.SKIP = zn, Vn.REMOVE = Bn;
function Hn(e, t, n, r) {
	let i = Wn(e, t, n, r);
	if (O(i) || T(i)) return Gn(e, r, i), Hn(e, i, n, r);
	if (typeof i != "symbol") {
		if (D(t)) {
			r = Object.freeze(r.concat(t));
			for (let e = 0; e < t.items.length; ++e) {
				let i = Hn(e, t.items[e], n, r);
				if (typeof i == "number") e = i - 1;
				else if (i === Rn) return Rn;
				else i === Bn && (t.items.splice(e, 1), --e);
			}
		} else if (T(t)) {
			r = Object.freeze(r.concat(t));
			let e = Hn("key", t.key, n, r);
			if (e === Rn) return Rn;
			e === Bn && (t.key = null);
			let i = Hn("value", t.value, n, r);
			if (i === Rn) return Rn;
			i === Bn && (t.value = null);
		}
	}
	return i;
}
function Un(e) {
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
function Wn(e, t, n, r) {
	if (typeof n == "function") return n(e, t, r);
	if (Fn(t)) return n.Map?.(e, t, r);
	if (In(t)) return n.Seq?.(e, t, r);
	if (T(t)) return n.Pair?.(e, t, r);
	if (E(t)) return n.Scalar?.(e, t, r);
	if (Nn(t)) return n.Alias?.(e, t, r);
}
function Gn(e, t, n) {
	let r = t[t.length - 1];
	if (D(r)) r.items[e] = n;
	else if (T(r)) e === "key" ? r.key = n : r.value = n;
	else if (Pn(r)) r.contents = n;
	else {
		let e = Nn(r) ? "alias" : "scalar";
		throw Error(`Cannot replace node with ${e} parent`);
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/doc/directives.js
var Kn = {
	"!": "%21",
	",": "%2C",
	"[": "%5B",
	"]": "%5D",
	"{": "%7B",
	"}": "%7D"
}, qn = (e) => e.replace(/[!,[\]{}]/g, (e) => Kn[e]), Jn = class e {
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
		for (let [t, n] of Object.entries(this.tags)) if (e.startsWith(n)) return t + qn(e.substring(n.length));
		return e[0] === "!" ? e : `!<${e}>`;
	}
	toString(e) {
		let t = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [], n = Object.entries(this.tags), r;
		if (e && n.length > 0 && O(e.contents)) {
			let t = {};
			Vn(e.contents, (e, n) => {
				O(n) && n.tag && (t[n.tag] = !0);
			}), r = Object.keys(t);
		} else r = [];
		for (let [i, a] of n) (i !== "!!" || a !== "tag:yaml.org,2002:") && (!e || r.some((e) => e.startsWith(a))) && t.push(`%TAG ${i} ${a}`);
		return t.join("\n");
	}
};
Jn.defaultYaml = {
	explicit: !1,
	version: "1.2"
}, Jn.defaultTags = { "!!": "tag:yaml.org,2002:" };
//#endregion
//#region node_modules/yaml/browser/dist/doc/anchors.js
function Yn(e) {
	if (/[\x00-\x19\s,[\]{}]/.test(e)) {
		let t = `Anchor must not contain whitespace or control characters: ${JSON.stringify(e)}`;
		throw Error(t);
	}
	return !0;
}
function Xn(e) {
	let t = /* @__PURE__ */ new Set();
	return Vn(e, { Value(e, n) {
		n.anchor && t.add(n.anchor);
	} }), t;
}
function Zn(e, t) {
	for (let n = 1;; ++n) {
		let r = `${e}${n}`;
		if (!t.has(r)) return r;
	}
}
function Qn(e, t) {
	let n = [], r = /* @__PURE__ */ new Map(), i = null;
	return {
		onAnchor: (r) => {
			n.push(r), i ??= Xn(e);
			let a = Zn(t, i);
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
function $n(e, t, n, r) {
	if (r && typeof r == "object") {
		if (Array.isArray(r)) for (let t = 0, n = r.length; t < n; ++t) {
			let n = r[t], i = $n(e, r, String(t), n);
			i === void 0 ? delete r[t] : i !== n && (r[t] = i);
		}
		else if (r instanceof Map) for (let t of Array.from(r.keys())) {
			let n = r.get(t), i = $n(e, r, t, n);
			i === void 0 ? r.delete(t) : i !== n && r.set(t, i);
		}
		else if (r instanceof Set) for (let t of Array.from(r)) {
			let n = $n(e, r, t, t);
			n === void 0 ? r.delete(t) : n !== t && (r.delete(t), r.add(n));
		}
		else for (let [t, n] of Object.entries(r)) {
			let i = $n(e, r, t, n);
			i === void 0 ? delete r[t] : i !== n && (r[t] = i);
		}
	}
	return e.call(t, n, r);
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/toJS.js
function er(e, t, n) {
	if (Array.isArray(e)) return e.map((e, t) => er(e, String(t), n));
	if (e && typeof e.toJSON == "function") {
		if (!n || !Ln(e)) return e.toJSON(t, n);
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
var tr = class {
	constructor(e) {
		Object.defineProperty(this, Mn, { value: e });
	}
	clone() {
		let e = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
		return this.range && (e.range = this.range.slice()), e;
	}
	toJS(e, { mapAsMap: t, maxAliasCount: n, onAnchor: r, reviver: i } = {}) {
		if (!Pn(e)) throw TypeError("A document argument is required");
		let a = {
			anchors: /* @__PURE__ */ new Map(),
			doc: e,
			keep: !0,
			mapAsMap: t === !0,
			mapKeyWarned: !1,
			maxAliasCount: typeof n == "number" ? n : 100
		}, o = er(this, "", a);
		if (typeof r == "function") for (let { count: e, res: t } of a.anchors.values()) r(t, e);
		return typeof i == "function" ? $n(i, { "": o }, "", o) : o;
	}
}, nr = class extends tr {
	constructor(e) {
		super(En), this.source = e, Object.defineProperty(this, "tag", { set() {
			throw Error("Alias nodes cannot have tags");
		} });
	}
	resolve(e, t) {
		if (t?.maxAliasCount === 0) throw ReferenceError("Alias resolution is disabled");
		let n;
		t?.aliasResolveCache ? n = t.aliasResolveCache : (n = [], Vn(e, { Node: (e, t) => {
			(Nn(t) || Ln(t)) && n.push(t);
		} }), t && (t.aliasResolveCache = n));
		let r;
		for (let e of n) {
			if (e === this) break;
			e.anchor === this.source && (r = e);
		}
		if (r && t) {
			let { anchors: e, doc: n, maxAliasCount: i } = t, a = e.get(r);
			/* istanbul ignore if */
			if (a ||= (er(r, null, t), e.get(r)), a?.res === void 0) throw ReferenceError("This should not happen: Alias anchor was not resolved?");
			if (i >= 0 && (a.count += 1, a.aliasCount === 0 && (a.aliasCount = rr(n, r, e)), a.count * a.aliasCount > i)) throw ReferenceError("Excessive alias count indicates a resource exhaustion attack");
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
			if (Yn(this.source), e.options.verifyAliasOrder && !e.anchors.has(this.source)) {
				let e = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
				throw Error(e);
			}
			if (e.implicitKey) return `${r} `;
		}
		return r;
	}
};
function rr(e, t, n) {
	if (Nn(t)) {
		let r = t.resolve(e), i = n && r && n.get(r);
		return i ? i.count * i.aliasCount : 0;
	}
	if (D(t)) {
		let r = 0;
		for (let i of t.items) {
			let t = rr(e, i, n);
			t > r && (r = t);
		}
		return r;
	}
	if (T(t)) {
		let r = rr(e, t.key, n), i = rr(e, t.value, n);
		return Math.max(r, i);
	}
	return 1;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Scalar.js
var ir = (e) => !e || typeof e != "function" && typeof e != "object", k = class extends tr {
	constructor(e) {
		super(An), this.value = e;
	}
	toJSON(e, t) {
		return t?.keep ? this.value : er(this.value, e, t);
	}
	toString() {
		return String(this.value);
	}
};
k.BLOCK_FOLDED = "BLOCK_FOLDED", k.BLOCK_LITERAL = "BLOCK_LITERAL", k.PLAIN = "PLAIN", k.QUOTE_DOUBLE = "QUOTE_DOUBLE", k.QUOTE_SINGLE = "QUOTE_SINGLE";
//#endregion
//#region node_modules/yaml/browser/dist/doc/createNode.js
var ar = "tag:yaml.org,2002:";
function or(e, t, n) {
	if (t) {
		let e = n.filter((e) => e.tag === t), r = e.find((e) => !e.format) ?? e[0];
		if (!r) throw Error(`Tag ${t} not found`);
		return r;
	}
	return n.find((t) => t.identify?.(e) && !t.format);
}
function sr(e, t, n) {
	if (Pn(e) && (e = e.contents), O(e)) return e;
	if (T(e)) {
		let t = n.schema[On].createNode?.(n.schema, null, n);
		return t.items.push(e), t;
	}
	(e instanceof String || e instanceof Number || e instanceof Boolean || typeof BigInt < "u" && e instanceof BigInt) && (e = e.valueOf());
	let { aliasDuplicateObjects: r, onAnchor: i, onTagObj: a, schema: o, sourceObjects: s } = n, c;
	if (r && e && typeof e == "object") {
		if (c = s.get(e), c) return c.anchor ?? (c.anchor = i(e)), new nr(c.anchor);
		c = {
			anchor: null,
			node: null
		}, s.set(e, c);
	}
	t?.startsWith("!!") && (t = ar + t.slice(2));
	let l = or(e, t, o.tags);
	if (!l) {
		if (e && typeof e.toJSON == "function" && (e = e.toJSON()), !e || typeof e != "object") {
			let t = new k(e);
			return c && (c.node = t), t;
		}
		l = e instanceof Map ? o[On] : Symbol.iterator in Object(e) ? o[jn] : o[On];
	}
	a && (a(l), delete n.onTagObj);
	let u = l?.createNode ? l.createNode(n.schema, e, n) : typeof l?.nodeClass?.from == "function" ? l.nodeClass.from(n.schema, e, n) : new k(e);
	return t ? u.tag = t : l.default || (u.tag = l.tag), c && (c.node = u), u;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Collection.js
function cr(e, t, n) {
	let r = n;
	for (let e = t.length - 1; e >= 0; --e) {
		let n = t[e];
		if (typeof n == "number" && Number.isInteger(n) && n >= 0) {
			let e = [];
			e[n] = r, r = e;
		} else r = /* @__PURE__ */ new Map([[n, r]]);
	}
	return sr(r, void 0, {
		aliasDuplicateObjects: !1,
		keepUndefined: !1,
		onAnchor: () => {
			throw Error("This should not happen, please report a bug.");
		},
		schema: e,
		sourceObjects: /* @__PURE__ */ new Map()
	});
}
var lr = (e) => e == null || typeof e == "object" && !!e[Symbol.iterator]().next().done, ur = class extends tr {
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
		if (lr(e)) this.add(t);
		else {
			let [n, ...r] = e, i = this.get(n, !0);
			if (D(i)) i.addIn(r, t);
			else if (i === void 0 && this.schema) this.set(n, cr(this.schema, r, t));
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
			else if (e === void 0 && this.schema) this.set(n, cr(this.schema, r, t));
			else throw Error(`Expected YAML collection at ${n}. Remaining path: ${r}`);
		}
	}
}, dr = (e) => e.replace(/^(?!$)(?: $)?/gm, "#");
function fr(e, t) {
	return /^\n+$/.test(e) ? e.substring(1) : t ? e.replace(/^(?! *$)/gm, t) : e;
}
var pr = (e, t, n) => e.endsWith("\n") ? fr(n, t) : n.includes("\n") ? "\n" + fr(n, t) : (e.endsWith(" ") ? "" : " ") + n, mr = "flow", hr = "block", gr = "quoted";
function _r(e, t, n = "flow", { indentAtStart: r, lineWidth: i = 80, minContentWidth: a = 20, onFold: o, onOverflow: s } = {}) {
	if (!i || i < 0) return e;
	i < a && (a = 0);
	let c = Math.max(1 + a, 1 + i - t.length);
	if (e.length <= c) return e;
	let l = [], u = {}, d = i - t.length;
	typeof r == "number" && (r > i - Math.max(2, a) ? l.push(0) : d = i - r);
	let f, p, m = !1, h = -1, g = -1, _ = -1;
	n === "block" && (h = vr(e, h, t.length), h !== -1 && (d = h + c));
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
		if (r === "\n") n === "block" && (h = vr(e, h, t.length)), d = h + t.length + c, f = void 0;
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
function vr(e, t, n) {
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
var yr = (e, t) => ({
	indentAtStart: t ? e.indent.length : e.indentAtStart,
	lineWidth: e.options.lineWidth,
	minContentWidth: e.options.minContentWidth
}), br = (e) => /^(%|---|\.\.\.)/m.test(e);
function xr(e, t, n) {
	if (!t || t < 0) return !1;
	let r = t - n, i = e.length;
	if (i <= r) return !1;
	for (let t = 0, n = 0; t < i; ++t) if (e[t] === "\n") {
		if (t - n > r) return !0;
		if (n = t + 1, i - n <= r) return !1;
	}
	return !0;
}
function Sr(e, t) {
	let n = JSON.stringify(e);
	if (t.options.doubleQuotedAsJSON) return n;
	let { implicitKey: r } = t, i = t.options.doubleQuotedMinMultiLineLength, a = t.indent || (br(e) ? "  " : ""), o = "", s = 0;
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
	return o = s ? o + n.slice(s) : n, r ? o : _r(o, a, gr, yr(t, !1));
}
function Cr(e, t) {
	if (t.options.singleQuote === !1 || t.implicitKey && e.includes("\n") || /[ \t]\n|\n[ \t]/.test(e)) return Sr(e, t);
	let n = t.indent || (br(e) ? "  " : ""), r = "'" + e.replace(/'/g, "''").replace(/\n+/g, `$&\n${n}`) + "'";
	return t.implicitKey ? r : _r(r, n, mr, yr(t, !1));
}
function wr(e, t) {
	let { singleQuote: n } = t.options, r;
	if (n === !1) r = Sr;
	else {
		let t = e.includes("\""), i = e.includes("'");
		r = t && !i ? Cr : i && !t ? Sr : n ? Cr : Sr;
	}
	return r(e, t);
}
var Tr;
try {
	Tr = /* @__PURE__ */ RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch {
	Tr = /\n+(?!\n|$)/g;
}
function Er({ comment: e, type: t, value: n }, r, i, a) {
	let { blockQuote: o, commentString: s, lineWidth: c } = r.options;
	if (!o || /\n[\t ]+$/.test(n)) return wr(n, r);
	let l = r.indent || (r.forceBlockIndent || br(n) ? "  " : ""), u = o === "literal" ? !0 : o === "folded" || t === k.BLOCK_FOLDED ? !1 : t === k.BLOCK_LITERAL || !xr(n, c, l.length);
	if (!n) return u ? "|\n" : ">\n";
	let d, f;
	for (f = n.length; f > 0; --f) {
		let e = n[f - 1];
		if (e !== "\n" && e !== "	" && e !== " ") break;
	}
	let p = n.substring(f), m = p.indexOf("\n");
	m === -1 ? d = "-" : n === p || m !== p.length - 1 ? (d = "+", a && a()) : d = "", p &&= (n = n.slice(0, -p.length), p[p.length - 1] === "\n" && (p = p.slice(0, -1)), p.replace(Tr, `$&${l}`));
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
		let e = n.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${l}`), i = !1, a = yr(r, !0);
		o !== "folded" && t !== k.BLOCK_FOLDED && (a.onOverflow = () => {
			i = !0;
		});
		let s = _r(`${v}${e}${p}`, l, hr, a);
		if (!i) return `>${y}\n${l}${s}`;
	}
	return n = n.replace(/\n+/g, `$&${l}`), `|${y}\n${l}${v}${n}${p}`;
}
function Dr(e, t, n, r) {
	let { type: i, value: a } = e, { actualString: o, implicitKey: s, indent: c, indentStep: l, inFlow: u } = t;
	if (s && a.includes("\n") || u && /[[\]{},]/.test(a)) return wr(a, t);
	if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(a)) return s || u || !a.includes("\n") ? wr(a, t) : Er(e, t, n, r);
	if (!s && !u && i !== k.PLAIN && a.includes("\n")) return Er(e, t, n, r);
	if (br(a)) {
		if (c === "") return t.forceBlockIndent = !0, Er(e, t, n, r);
		if (s && c === l) return wr(a, t);
	}
	let d = a.replace(/\n+/g, `$&\n${c}`);
	if (o) {
		let e = (e) => e.default && e.tag !== "tag:yaml.org,2002:str" && e.test?.test(d), { compat: n, tags: r } = t.doc.schema;
		if (r.some(e) || n?.some(e)) return wr(a, t);
	}
	return s ? d : _r(d, c, mr, yr(t, !1));
}
function Or(e, t, n, r) {
	let { implicitKey: i, inFlow: a } = t, o = typeof e.value == "string" ? e : Object.assign({}, e, { value: String(e.value) }), { type: s } = e;
	s !== k.QUOTE_DOUBLE && /[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(o.value) && (s = k.QUOTE_DOUBLE);
	let c = (e) => {
		switch (e) {
			case k.BLOCK_FOLDED:
			case k.BLOCK_LITERAL: return i || a ? wr(o.value, t) : Er(o, t, n, r);
			case k.QUOTE_DOUBLE: return Sr(o.value, t);
			case k.QUOTE_SINGLE: return Cr(o.value, t);
			case k.PLAIN: return Dr(o, t, n, r);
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
function kr(e, t) {
	let n = Object.assign({
		blockQuote: !0,
		commentString: dr,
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
function Ar(e, t) {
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
function jr(e, t, { anchors: n, doc: r }) {
	if (!r.directives) return "";
	let i = [], a = (E(e) || D(e)) && e.anchor;
	a && Yn(a) && (n.add(a), i.push(`&${a}`));
	let o = e.tag ?? (t.default ? null : t.tag);
	return o && i.push(r.directives.tagString(o)), i.join(" ");
}
function Mr(e, t, n, r) {
	if (T(e)) return e.toString(t, n, r);
	if (Nn(e)) {
		if (t.doc.directives) return e.toString(t);
		if (t.resolvedAliases?.has(e)) throw TypeError("Cannot stringify circular structure without alias nodes");
		t.resolvedAliases ? t.resolvedAliases.add(e) : t.resolvedAliases = /* @__PURE__ */ new Set([e]), e = e.resolve(t.doc);
	}
	let i, a = O(e) ? e : t.doc.createNode(e, { onTagObj: (e) => i = e });
	i ??= Ar(t.doc.schema.tags, a);
	let o = jr(a, i, t);
	o.length > 0 && (t.indentAtStart = (t.indentAtStart ?? 0) + o.length + 1);
	let s = typeof i.stringify == "function" ? i.stringify(a, t, n, r) : E(a) ? Or(a, t, n, r) : a.toString(t, n, r);
	return o ? E(a) || s[0] === "{" || s[0] === "[" ? `${o} ${s}` : `${o}\n${t.indent}${s}` : s;
}
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyPair.js
function Nr({ key: e, value: t }, n, r, i) {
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
	let m = !1, h = !1, g = Mr(e, n, () => m = !0, () => h = !0);
	if (!p && !n.inFlow && g.length > 1024) {
		if (d) throw Error("With simple keys, single line scalar must not span more than 1024 characters");
		p = !0;
	}
	if (n.inFlow) {
		if (a || t == null) return m && r && r(), g === "" ? "?" : p ? `? ${g}` : g;
	} else if (a && !d || t == null && p) return g = `? ${g}`, f && !m ? g += pr(g, n.indent, l(f)) : h && i && i(), g;
	m && (f = null), p ? (f && (g += pr(g, n.indent, l(f))), g = `? ${g}\n${s}:`) : (g = `${g}:`, f && (g += pr(g, n.indent, l(f))));
	let _, v, y;
	O(t) ? (_ = !!t.spaceBefore, v = t.commentBefore, y = t.comment) : (_ = !1, v = null, y = null, t && typeof t == "object" && (t = o.createNode(t))), n.implicitKey = !1, !p && !f && E(t) && (n.indentAtStart = g.length + 1), h = !1, !u && c.length >= 2 && !n.inFlow && !p && In(t) && !t.flow && !t.tag && !t.anchor && (n.indent = n.indent.substring(2));
	let ee = !1, b = Mr(t, n, () => ee = !0, () => h = !0), x = " ";
	if (f || _ || v) {
		if (x = _ ? "\n" : "", v) {
			let e = l(v);
			x += `\n${fr(e, n.indent)}`;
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
	return g += x + b, n.inFlow ? ee && r && r() : y && !ee ? g += pr(g, n.indent, l(y)) : h && i && i(), g;
}
//#endregion
//#region node_modules/yaml/browser/dist/log.js
function Pr(e, t) {
	(e === "debug" || e === "warn") && console.warn(t);
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
var Fr = "<<", Ir = {
	identify: (e) => e === Fr || typeof e == "symbol" && e.description === Fr,
	default: "key",
	tag: "tag:yaml.org,2002:merge",
	test: /^<<$/,
	resolve: () => Object.assign(new k(Symbol(Fr)), { addToJSMap: Rr }),
	stringify: () => Fr
}, Lr = (e, t) => (Ir.identify(t) || E(t) && (!t.type || t.type === k.PLAIN) && Ir.identify(t.value)) && e?.doc.schema.tags.some((e) => e.tag === Ir.tag && e.default);
function Rr(e, t, n) {
	let r = Br(e, n);
	if (In(r)) for (let n of r.items) zr(e, t, n);
	else if (Array.isArray(r)) for (let n of r) zr(e, t, n);
	else zr(e, t, r);
}
function zr(e, t, n) {
	let r = Br(e, n);
	if (!Fn(r)) throw Error("Merge sources must be maps or map aliases");
	let i = r.toJSON(null, e, Map);
	for (let [e, n] of i) t instanceof Map ? t.has(e) || t.set(e, n) : t instanceof Set ? t.add(e) : Object.prototype.hasOwnProperty.call(t, e) || Object.defineProperty(t, e, {
		value: n,
		writable: !0,
		enumerable: !0,
		configurable: !0
	});
	return t;
}
function Br(e, t) {
	return e && Nn(t) ? t.resolve(e.doc, e) : t;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function Vr(e, t, { key: n, value: r }) {
	if (O(n) && n.addToJSMap) n.addToJSMap(e, t, r);
	else if (Lr(e, n)) Rr(e, t, r);
	else {
		let i = er(n, "", e);
		if (t instanceof Map) t.set(i, er(r, i, e));
		else if (t instanceof Set) t.add(i);
		else {
			let a = Hr(n, i, e), o = er(r, a, e);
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
function Hr(e, t, n) {
	if (t === null) return "";
	if (typeof t != "object") return String(t);
	if (O(e) && n?.doc) {
		let t = kr(n.doc, {});
		t.anchors = /* @__PURE__ */ new Set();
		for (let e of n.anchors.keys()) t.anchors.add(e.anchor);
		t.inFlow = !0, t.inStringifyKey = !0;
		let r = e.toString(t);
		if (!n.mapKeyWarned) {
			let e = JSON.stringify(r);
			e.length > 40 && (e = e.substring(0, 36) + "...\""), Pr(n.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${e}. Set mapAsMap: true to use object keys.`), n.mapKeyWarned = !0;
		}
		return r;
	}
	return JSON.stringify(t);
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Pair.js
function Ur(e, t, n) {
	return new Wr(sr(e, void 0, n), sr(t, void 0, n));
}
var Wr = class e {
	constructor(e, t = null) {
		Object.defineProperty(this, Mn, { value: kn }), this.key = e, this.value = t;
	}
	clone(t) {
		let { key: n, value: r } = this;
		return O(n) && (n = n.clone(t)), O(r) && (r = r.clone(t)), new e(n, r);
	}
	toJSON(e, t) {
		return Vr(t, t?.mapAsMap ? /* @__PURE__ */ new Map() : {}, this);
	}
	toString(e, t, n) {
		return e?.doc ? Nr(this, e, t, n) : JSON.stringify(this);
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function Gr(e, t, n) {
	return (t.inFlow ?? e.flow ? qr : Kr)(e, t, n);
}
function Kr({ comment: e, items: t }, n, { blockItemPrefix: r, flowChars: i, itemIndent: a, onChompKeep: o, onComment: s }) {
	let { indent: c, options: { commentString: l } } = n, u = Object.assign({}, n, {
		indent: a,
		type: null
	}), d = !1, f = [];
	for (let e = 0; e < t.length; ++e) {
		let i = t[e], o = null;
		if (O(i)) !d && i.spaceBefore && f.push(""), Jr(n, f, i.commentBefore, d), i.comment && (o = i.comment);
		else if (T(i)) {
			let e = O(i.key) ? i.key : null;
			e && (!d && e.spaceBefore && f.push(""), Jr(n, f, e.commentBefore, d));
		}
		d = !1;
		let s = Mr(i, u, () => o = null, () => d = !0);
		o && (s += pr(s, a, l(o))), d && o && (d = !1), f.push(r + s);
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
	return e ? (p += "\n" + fr(l(e), c), s && s()) : d && o && o(), p;
}
function qr({ items: e }, t, { flowChars: n, itemIndent: r }) {
	let { indent: i, indentStep: a, flowCollectionPadding: o, options: { commentString: s } } = t;
	r += a;
	let c = Object.assign({}, t, {
		indent: r,
		inFlow: !0,
		type: null
	}), l = !1, u = 0, d = [];
	for (let n = 0; n < e.length; ++n) {
		let i = e[n], a = null;
		if (O(i)) i.spaceBefore && d.push(""), Jr(t, d, i.commentBefore, !1), i.comment && (a = i.comment);
		else if (T(i)) {
			let e = O(i.key) ? i.key : null;
			e && (e.spaceBefore && d.push(""), Jr(t, d, e.commentBefore, !1), e.comment && (l = !0));
			let n = O(i.value) ? i.value : null;
			n ? (n.comment && (a = n.comment), n.commentBefore && (l = !0)) : i.value == null && e?.comment && (a = e.comment);
		}
		a && (l = !0);
		let o = Mr(i, c, () => a = null);
		l ||= d.length > u || o.includes("\n"), n < e.length - 1 ? o += "," : t.options.trailingComma && (t.options.lineWidth > 0 && (l ||= d.reduce((e, t) => e + t.length + 2, 2) + (o.length + 2) > t.options.lineWidth), l && (o += ",")), a && (o += pr(o, r, s(a))), d.push(o), u = d.length;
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
function Jr({ indent: e, options: { commentString: t } }, n, r, i) {
	if (r && i && (r = r.replace(/^\n+/, "")), r) {
		let i = fr(t(r), e);
		n.push(i.trimStart());
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/YAMLMap.js
function Yr(e, t) {
	let n = E(t) ? t.value : t;
	for (let r of e) if (T(r) && (r.key === t || r.key === n || E(r.key) && r.key.value === n)) return r;
}
var Xr = class extends ur {
	static get tagName() {
		return "tag:yaml.org,2002:map";
	}
	constructor(e) {
		super(On, e), this.items = [];
	}
	static from(e, t, n) {
		let { keepUndefined: r, replacer: i } = n, a = new this(e), o = (e, o) => {
			if (typeof i == "function") o = i.call(t, e, o);
			else if (Array.isArray(i) && !i.includes(e)) return;
			(o !== void 0 || r) && a.items.push(Ur(e, o, n));
		};
		if (t instanceof Map) for (let [e, n] of t) o(e, n);
		else if (t && typeof t == "object") for (let e of Object.keys(t)) o(e, t[e]);
		return typeof e.sortMapEntries == "function" && a.items.sort(e.sortMapEntries), a;
	}
	add(e, t) {
		let n;
		n = T(e) ? e : !e || typeof e != "object" || !("key" in e) ? new Wr(e, e?.value) : new Wr(e.key, e.value);
		let r = Yr(this.items, n.key), i = this.schema?.sortMapEntries;
		if (r) {
			if (!t) throw Error(`Key ${n.key} already set`);
			E(r.value) && ir(n.value) ? r.value.value = n.value : r.value = n.value;
		} else if (i) {
			let e = this.items.findIndex((e) => i(n, e) < 0);
			e === -1 ? this.items.push(n) : this.items.splice(e, 0, n);
		} else this.items.push(n);
	}
	delete(e) {
		let t = Yr(this.items, e);
		return t ? this.items.splice(this.items.indexOf(t), 1).length > 0 : !1;
	}
	get(e, t) {
		let n = Yr(this.items, e)?.value;
		return (!t && E(n) ? n.value : n) ?? void 0;
	}
	has(e) {
		return !!Yr(this.items, e);
	}
	set(e, t) {
		this.add(new Wr(e, t), !0);
	}
	toJSON(e, t, n) {
		let r = n ? new n() : t?.mapAsMap ? /* @__PURE__ */ new Map() : {};
		t?.onCreate && t.onCreate(r);
		for (let e of this.items) Vr(t, r, e);
		return r;
	}
	toString(e, t, n) {
		if (!e) return JSON.stringify(this);
		for (let e of this.items) if (!T(e)) throw Error(`Map items must all be pairs; found ${JSON.stringify(e)} instead`);
		return !e.allNullValues && this.hasAllNullValues(!1) && (e = Object.assign({}, e, { allNullValues: !0 })), Gr(this, e, {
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
}, Zr = {
	collection: "map",
	default: !0,
	nodeClass: Xr,
	tag: "tag:yaml.org,2002:map",
	resolve(e, t) {
		return Fn(e) || t("Expected a mapping for this tag"), e;
	},
	createNode: (e, t, n) => Xr.from(e, t, n)
}, Qr = class extends ur {
	static get tagName() {
		return "tag:yaml.org,2002:seq";
	}
	constructor(e) {
		super(jn, e), this.items = [];
	}
	add(e) {
		this.items.push(e);
	}
	delete(e) {
		let t = $r(e);
		return typeof t == "number" && this.items.splice(t, 1).length > 0;
	}
	get(e, t) {
		let n = $r(e);
		if (typeof n != "number") return;
		let r = this.items[n];
		return !t && E(r) ? r.value : r;
	}
	has(e) {
		let t = $r(e);
		return typeof t == "number" && t < this.items.length;
	}
	set(e, t) {
		let n = $r(e);
		if (typeof n != "number") throw Error(`Expected a valid index, not ${e}.`);
		let r = this.items[n];
		E(r) && ir(t) ? r.value = t : this.items[n] = t;
	}
	toJSON(e, t) {
		let n = [];
		t?.onCreate && t.onCreate(n);
		let r = 0;
		for (let e of this.items) n.push(er(e, String(r++), t));
		return n;
	}
	toString(e, t, n) {
		return e ? Gr(this, e, {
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
				i.items.push(sr(a, void 0, n));
			}
		}
		return i;
	}
};
function $r(e) {
	let t = E(e) ? e.value : e;
	return t && typeof t == "string" && (t = Number(t)), typeof t == "number" && Number.isInteger(t) && t >= 0 ? t : null;
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/common/seq.js
var ei = {
	collection: "seq",
	default: !0,
	nodeClass: Qr,
	tag: "tag:yaml.org,2002:seq",
	resolve(e, t) {
		return In(e) || t("Expected a sequence for this tag"), e;
	},
	createNode: (e, t, n) => Qr.from(e, t, n)
}, ti = {
	identify: (e) => typeof e == "string",
	default: !0,
	tag: "tag:yaml.org,2002:str",
	resolve: (e) => e,
	stringify(e, t, n, r) {
		return t = Object.assign({ actualString: !0 }, t), Or(e, t, n, r);
	}
}, ni = {
	identify: (e) => e == null,
	createNode: () => new k(null),
	default: !0,
	tag: "tag:yaml.org,2002:null",
	test: /^(?:~|[Nn]ull|NULL)?$/,
	resolve: () => new k(null),
	stringify: ({ source: e }, t) => typeof e == "string" && ni.test.test(e) ? e : t.options.nullStr
}, ri = {
	identify: (e) => typeof e == "boolean",
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
	resolve: (e) => new k(e[0] === "t" || e[0] === "T"),
	stringify({ source: e, value: t }, n) {
		return e && ri.test.test(e) && t === (e[0] === "t" || e[0] === "T") ? e : t ? n.options.trueStr : n.options.falseStr;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function ii({ format: e, minFractionDigits: t, tag: n, value: r }) {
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
var ai = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (e) => e.slice(-3).toLowerCase() === "nan" ? NaN : e[0] === "-" ? -Infinity : Infinity,
	stringify: ii
}, oi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
	resolve: (e) => parseFloat(e),
	stringify(e) {
		let t = Number(e.value);
		return isFinite(t) ? t.toExponential() : ii(e);
	}
}, si = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
	resolve(e) {
		let t = new k(parseFloat(e)), n = e.indexOf(".");
		return n !== -1 && e[e.length - 1] === "0" && (t.minFractionDigits = e.length - n - 1), t;
	},
	stringify: ii
}, ci = (e) => typeof e == "bigint" || Number.isInteger(e), li = (e, t, n, { intAsBigInt: r }) => r ? BigInt(e) : parseInt(e.substring(t), n);
function ui(e, t, n) {
	let { value: r } = e;
	return ci(r) && r >= 0 ? n + r.toString(t) : ii(e);
}
var di = {
	identify: (e) => ci(e) && e >= 0,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^0o[0-7]+$/,
	resolve: (e, t, n) => li(e, 2, 8, n),
	stringify: (e) => ui(e, 8, "0o")
}, fi = {
	identify: ci,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9]+$/,
	resolve: (e, t, n) => li(e, 0, 10, n),
	stringify: ii
}, pi = {
	identify: (e) => ci(e) && e >= 0,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^0x[0-9a-fA-F]+$/,
	resolve: (e, t, n) => li(e, 2, 16, n),
	stringify: (e) => ui(e, 16, "0x")
}, mi = [
	Zr,
	ei,
	ti,
	ni,
	ri,
	di,
	fi,
	pi,
	ai,
	oi,
	si
];
//#endregion
//#region node_modules/yaml/browser/dist/schema/json/schema.js
function hi(e) {
	return typeof e == "bigint" || Number.isInteger(e);
}
var gi = ({ value: e }) => JSON.stringify(e), _i = [
	{
		identify: (e) => typeof e == "string",
		default: !0,
		tag: "tag:yaml.org,2002:str",
		resolve: (e) => e,
		stringify: gi
	},
	{
		identify: (e) => e == null,
		createNode: () => new k(null),
		default: !0,
		tag: "tag:yaml.org,2002:null",
		test: /^null$/,
		resolve: () => null,
		stringify: gi
	},
	{
		identify: (e) => typeof e == "boolean",
		default: !0,
		tag: "tag:yaml.org,2002:bool",
		test: /^true$|^false$/,
		resolve: (e) => e === "true",
		stringify: gi
	},
	{
		identify: hi,
		default: !0,
		tag: "tag:yaml.org,2002:int",
		test: /^-?(?:0|[1-9][0-9]*)$/,
		resolve: (e, t, { intAsBigInt: n }) => n ? BigInt(e) : parseInt(e, 10),
		stringify: ({ value: e }) => hi(e) ? e.toString() : JSON.stringify(e)
	},
	{
		identify: (e) => typeof e == "number",
		default: !0,
		tag: "tag:yaml.org,2002:float",
		test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
		resolve: (e) => parseFloat(e),
		stringify: gi
	}
], vi = [Zr, ei].concat(_i, {
	default: !0,
	tag: "",
	test: /^/,
	resolve(e, t) {
		return t(`Unresolved plain scalar ${JSON.stringify(e)}`), e;
	}
}), yi = {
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
		return Or({
			comment: e,
			type: t,
			value: s
		}, r, i, a);
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function bi(e, t) {
	if (In(e)) for (let n = 0; n < e.items.length; ++n) {
		let r = e.items[n];
		if (!T(r)) {
			if (Fn(r)) {
				r.items.length > 1 && t("Each pair must have its own sequence indicator");
				let e = r.items[0] || new Wr(new k(null));
				if (r.commentBefore && (e.key.commentBefore = e.key.commentBefore ? `${r.commentBefore}\n${e.key.commentBefore}` : r.commentBefore), r.comment) {
					let t = e.value ?? e.key;
					t.comment = t.comment ? `${r.comment}\n${t.comment}` : r.comment;
				}
				r = e;
			}
			e.items[n] = T(r) ? r : new Wr(r);
		}
	}
	else t("Expected a sequence for this tag");
	return e;
}
function xi(e, t, n) {
	let { replacer: r } = n, i = new Qr(e);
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
		i.items.push(Ur(o, s, n));
	}
	return i;
}
var Si = {
	collection: "seq",
	default: !1,
	tag: "tag:yaml.org,2002:pairs",
	resolve: bi,
	createNode: xi
}, Ci = class e extends Qr {
	constructor() {
		super(), this.add = Xr.prototype.add.bind(this), this.delete = Xr.prototype.delete.bind(this), this.get = Xr.prototype.get.bind(this), this.has = Xr.prototype.has.bind(this), this.set = Xr.prototype.set.bind(this), this.tag = e.tag;
	}
	toJSON(e, t) {
		if (!t) return super.toJSON(e);
		let n = /* @__PURE__ */ new Map();
		t?.onCreate && t.onCreate(n);
		for (let e of this.items) {
			let r, i;
			if (T(e) ? (r = er(e.key, "", t), i = er(e.value, r, t)) : r = er(e, "", t), n.has(r)) throw Error("Ordered maps must not include duplicate keys");
			n.set(r, i);
		}
		return n;
	}
	static from(e, t, n) {
		let r = xi(e, t, n), i = new this();
		return i.items = r.items, i;
	}
};
Ci.tag = "tag:yaml.org,2002:omap";
var wi = {
	collection: "seq",
	identify: (e) => e instanceof Map,
	nodeClass: Ci,
	default: !1,
	tag: "tag:yaml.org,2002:omap",
	resolve(e, t) {
		let n = bi(e, t), r = [];
		for (let { key: e } of n.items) E(e) && (r.includes(e.value) ? t(`Ordered maps must not include duplicate keys: ${e.value}`) : r.push(e.value));
		return Object.assign(new Ci(), n);
	},
	createNode: (e, t, n) => Ci.from(e, t, n)
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function Ti({ value: e, source: t }, n) {
	return t && (e ? Ei : Di).test.test(t) ? t : e ? n.options.trueStr : n.options.falseStr;
}
var Ei = {
	identify: (e) => e === !0,
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
	resolve: () => new k(!0),
	stringify: Ti
}, Di = {
	identify: (e) => e === !1,
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
	resolve: () => new k(!1),
	stringify: Ti
}, Oi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (e) => e.slice(-3).toLowerCase() === "nan" ? NaN : e[0] === "-" ? -Infinity : Infinity,
	stringify: ii
}, ki = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
	resolve: (e) => parseFloat(e.replace(/_/g, "")),
	stringify(e) {
		let t = Number(e.value);
		return isFinite(t) ? t.toExponential() : ii(e);
	}
}, Ai = {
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
	stringify: ii
}, ji = (e) => typeof e == "bigint" || Number.isInteger(e);
function Mi(e, t, n, { intAsBigInt: r }) {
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
function Ni(e, t, n) {
	let { value: r } = e;
	if (ji(r)) {
		let e = r.toString(t);
		return r < 0 ? "-" + n + e.substr(1) : n + e;
	}
	return ii(e);
}
var Pi = {
	identify: ji,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "BIN",
	test: /^[-+]?0b[0-1_]+$/,
	resolve: (e, t, n) => Mi(e, 2, 2, n),
	stringify: (e) => Ni(e, 2, "0b")
}, Fi = {
	identify: ji,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^[-+]?0[0-7_]+$/,
	resolve: (e, t, n) => Mi(e, 1, 8, n),
	stringify: (e) => Ni(e, 8, "0")
}, Ii = {
	identify: ji,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9][0-9_]*$/,
	resolve: (e, t, n) => Mi(e, 0, 10, n),
	stringify: ii
}, Li = {
	identify: ji,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^[-+]?0x[0-9a-fA-F_]+$/,
	resolve: (e, t, n) => Mi(e, 2, 16, n),
	stringify: (e) => Ni(e, 16, "0x")
}, Ri = class e extends Xr {
	constructor(t) {
		super(t), this.tag = e.tag;
	}
	add(e) {
		let t;
		t = T(e) ? e : e && typeof e == "object" && "key" in e && "value" in e && e.value === null ? new Wr(e.key, null) : new Wr(e, null), Yr(this.items, t.key) || this.items.push(t);
	}
	get(e, t) {
		let n = Yr(this.items, e);
		return !t && T(n) ? E(n.key) ? n.key.value : n.key : n;
	}
	set(e, t) {
		if (typeof t != "boolean") throw Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof t}`);
		let n = Yr(this.items, e);
		n && !t ? this.items.splice(this.items.indexOf(n), 1) : !n && t && this.items.push(new Wr(e));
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
		if (t && Symbol.iterator in Object(t)) for (let e of t) typeof r == "function" && (e = r.call(t, e, e)), i.items.push(Ur(e, null, n));
		return i;
	}
};
Ri.tag = "tag:yaml.org,2002:set";
var zi = {
	collection: "map",
	identify: (e) => e instanceof Set,
	nodeClass: Ri,
	default: !1,
	tag: "tag:yaml.org,2002:set",
	createNode: (e, t, n) => Ri.from(e, t, n),
	resolve(e, t) {
		if (Fn(e)) {
			if (e.hasAllNullValues(!0)) return Object.assign(new Ri(), e);
			t("Set items must all have null values");
		} else t("Expected a mapping for this tag");
		return e;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
function Bi(e, t) {
	let n = e[0], r = n === "-" || n === "+" ? e.substring(1) : e, i = (e) => t ? BigInt(e) : Number(e), a = r.replace(/_/g, "").split(":").reduce((e, t) => e * i(60) + i(t), i(0));
	return n === "-" ? i(-1) * a : a;
}
function Vi(e) {
	let { value: t } = e, n = (e) => e;
	if (typeof t == "bigint") n = (e) => BigInt(e);
	else if (isNaN(t) || !isFinite(t)) return ii(e);
	let r = "";
	t < 0 && (r = "-", t *= n(-1));
	let i = n(60), a = [t % i];
	return t < 60 ? a.unshift(0) : (t = (t - a[0]) / i, a.unshift(t % i), t >= 60 && (t = (t - a[0]) / i, a.unshift(t))), r + a.map((e) => String(e).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
var Hi = {
	identify: (e) => typeof e == "bigint" || Number.isInteger(e),
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
	resolve: (e, t, { intAsBigInt: n }) => Bi(e, n),
	stringify: Vi
}, Ui = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
	resolve: (e) => Bi(e, !1),
	stringify: Vi
}, Wi = {
	identify: (e) => e instanceof Date,
	default: !0,
	tag: "tag:yaml.org,2002:timestamp",
	test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
	resolve(e) {
		let t = e.match(Wi.test);
		if (!t) throw Error("!!timestamp expects a date, starting with yyyy-mm-dd");
		let [, n, r, i, a, o, s] = t.map(Number), c = t[7] ? Number((t[7] + "00").substr(1, 3)) : 0, l = Date.UTC(n, r - 1, i, a || 0, o || 0, s || 0, c), u = t[8];
		if (u && u !== "Z") {
			let e = Bi(u, !1);
			Math.abs(e) < 30 && (e *= 60), l -= 6e4 * e;
		}
		return new Date(l);
	},
	stringify: ({ value: e }) => e?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
}, Gi = [
	Zr,
	ei,
	ti,
	ni,
	Ei,
	Di,
	Pi,
	Fi,
	Ii,
	Li,
	Oi,
	ki,
	Ai,
	yi,
	Ir,
	wi,
	Si,
	zi,
	Hi,
	Ui,
	Wi
], Ki = /* @__PURE__ */ new Map([
	["core", mi],
	["failsafe", [
		Zr,
		ei,
		ti
	]],
	["json", vi],
	["yaml11", Gi],
	["yaml-1.1", Gi]
]), qi = {
	binary: yi,
	bool: ri,
	float: si,
	floatExp: oi,
	floatNaN: ai,
	floatTime: Ui,
	int: fi,
	intHex: pi,
	intOct: di,
	intTime: Hi,
	map: Zr,
	merge: Ir,
	null: ni,
	omap: wi,
	pairs: Si,
	seq: ei,
	set: zi,
	timestamp: Wi
}, Ji = {
	"tag:yaml.org,2002:binary": yi,
	"tag:yaml.org,2002:merge": Ir,
	"tag:yaml.org,2002:omap": wi,
	"tag:yaml.org,2002:pairs": Si,
	"tag:yaml.org,2002:set": zi,
	"tag:yaml.org,2002:timestamp": Wi
};
function Yi(e, t, n) {
	let r = Ki.get(t);
	if (r && !e) return n && !r.includes(Ir) ? r.concat(Ir) : r.slice();
	let i = r;
	if (!i) {
		if (Array.isArray(e)) i = [];
		else {
			let e = Array.from(Ki.keys()).filter((e) => e !== "yaml11").map((e) => JSON.stringify(e)).join(", ");
			throw Error(`Unknown schema "${t}"; use one of ${e} or define customTags array`);
		}
	}
	if (Array.isArray(e)) for (let t of e) i = i.concat(t);
	else typeof e == "function" && (i = e(i.slice()));
	return n && (i = i.concat(Ir)), i.reduce((e, t) => {
		let n = typeof t == "string" ? qi[t] : t;
		if (!n) {
			let e = JSON.stringify(t), n = Object.keys(qi).map((e) => JSON.stringify(e)).join(", ");
			throw Error(`Unknown custom tag ${e}; use one of ${n}`);
		}
		return e.includes(n) || e.push(n), e;
	}, []);
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/Schema.js
var Xi = (e, t) => e.key < t.key ? -1 : +(e.key > t.key), Zi = class e {
	constructor({ compat: e, customTags: t, merge: n, resolveKnownTags: r, schema: i, sortMapEntries: a, toStringDefaults: o }) {
		this.compat = Array.isArray(e) ? Yi(e, "compat") : e ? Yi(null, e) : null, this.name = typeof i == "string" && i || "core", this.knownTags = r ? Ji : {}, this.tags = Yi(t, this.name, n), this.toStringOptions = o ?? null, Object.defineProperty(this, On, { value: Zr }), Object.defineProperty(this, An, { value: ti }), Object.defineProperty(this, jn, { value: ei }), this.sortMapEntries = typeof a == "function" ? a : a === !0 ? Xi : null;
	}
	clone() {
		let t = Object.create(e.prototype, Object.getOwnPropertyDescriptors(this));
		return t.tags = this.tags.slice(), t;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function Qi(e, t) {
	let n = [], r = t.directives === !0;
	if (t.directives !== !1 && e.directives) {
		let t = e.directives.toString(e);
		t ? (n.push(t), r = !0) : e.directives.docStart && (r = !0);
	}
	r && n.push("---");
	let i = kr(e, t), { commentString: a } = i.options;
	if (e.commentBefore) {
		n.length !== 1 && n.unshift("");
		let t = a(e.commentBefore);
		n.unshift(fr(t, ""));
	}
	let o = !1, s = null;
	if (e.contents) {
		if (O(e.contents)) {
			if (e.contents.spaceBefore && r && n.push(""), e.contents.commentBefore) {
				let t = a(e.contents.commentBefore);
				n.push(fr(t, ""));
			}
			i.forceBlockIndent = !!e.comment, s = e.contents.comment;
		}
		let t = s ? void 0 : () => o = !0, c = Mr(e.contents, i, () => s = null, t);
		s && (c += pr(c, "", a(s))), (c[0] === "|" || c[0] === ">") && n[n.length - 1] === "---" ? n[n.length - 1] = `--- ${c}` : n.push(c);
	} else n.push(Mr(e.contents, i));
	if (e.directives?.docEnd) {
		if (e.comment) {
			let t = a(e.comment);
			t.includes("\n") ? (n.push("..."), n.push(fr(t, ""))) : n.push(`... ${t}`);
		} else n.push("...");
	} else {
		let t = e.comment;
		t && o && (t = t.replace(/^\n+/, "")), t && ((!o || s) && n[n.length - 1] !== "" && n.push(""), n.push(fr(a(t), "")));
	}
	return n.join("\n") + "\n";
}
//#endregion
//#region node_modules/yaml/browser/dist/doc/Document.js
var $i = class e {
	constructor(e, t, n) {
		this.commentBefore = null, this.comment = null, this.errors = [], this.warnings = [], Object.defineProperty(this, Mn, { value: Dn });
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
		n?._directives ? (this.directives = n._directives.atDocument(), this.directives.yaml.explicit && (a = this.directives.yaml.version)) : this.directives = new Jn({ version: a }), this.setSchema(a, n), this.contents = e === void 0 ? null : this.createNode(e, r, n);
	}
	clone() {
		let t = Object.create(e.prototype, { [Mn]: { value: Dn } });
		return t.commentBefore = this.commentBefore, t.comment = this.comment, t.errors = this.errors.slice(), t.warnings = this.warnings.slice(), t.options = Object.assign({}, this.options), this.directives && (t.directives = this.directives.clone()), t.schema = this.schema.clone(), t.contents = O(this.contents) ? this.contents.clone(t.schema) : this.contents, this.range && (t.range = this.range.slice()), t;
	}
	add(e) {
		ea(this.contents) && this.contents.add(e);
	}
	addIn(e, t) {
		ea(this.contents) && this.contents.addIn(e, t);
	}
	createAlias(e, t) {
		if (!e.anchor) {
			let n = Xn(this);
			e.anchor = !t || n.has(t) ? Zn(t || "a", n) : t;
		}
		return new nr(e.anchor);
	}
	createNode(e, t, n) {
		let r;
		if (typeof t == "function") e = t.call({ "": e }, "", e), r = t;
		else if (Array.isArray(t)) {
			let e = t.filter((e) => typeof e == "number" || e instanceof String || e instanceof Number).map(String);
			e.length > 0 && (t = t.concat(e)), r = t;
		} else n === void 0 && t && (n = t, t = void 0);
		let { aliasDuplicateObjects: i, anchorPrefix: a, flow: o, keepUndefined: s, onTagObj: c, tag: l } = n ?? {}, { onAnchor: u, setAnchors: d, sourceObjects: f } = Qn(this, a || "a"), p = {
			aliasDuplicateObjects: i ?? !0,
			keepUndefined: s ?? !1,
			onAnchor: u,
			onTagObj: c,
			replacer: r,
			schema: this.schema,
			sourceObjects: f
		}, m = sr(e, l, p);
		return o && D(m) && (m.flow = !0), d(), m;
	}
	createPair(e, t, n = {}) {
		return new Wr(this.createNode(e, null, n), this.createNode(t, null, n));
	}
	delete(e) {
		return ea(this.contents) ? this.contents.delete(e) : !1;
	}
	deleteIn(e) {
		return lr(e) ? this.contents != null && (this.contents = null, !0) : ea(this.contents) ? this.contents.deleteIn(e) : !1;
	}
	get(e, t) {
		return D(this.contents) ? this.contents.get(e, t) : void 0;
	}
	getIn(e, t) {
		return lr(e) ? !t && E(this.contents) ? this.contents.value : this.contents : D(this.contents) ? this.contents.getIn(e, t) : void 0;
	}
	has(e) {
		return D(this.contents) ? this.contents.has(e) : !1;
	}
	hasIn(e) {
		return lr(e) ? this.contents !== void 0 : D(this.contents) ? this.contents.hasIn(e) : !1;
	}
	set(e, t) {
		this.contents == null ? this.contents = cr(this.schema, [e], t) : ea(this.contents) && this.contents.set(e, t);
	}
	setIn(e, t) {
		lr(e) ? this.contents = t : this.contents == null ? this.contents = cr(this.schema, Array.from(e), t) : ea(this.contents) && this.contents.setIn(e, t);
	}
	setSchema(e, t = {}) {
		typeof e == "number" && (e = String(e));
		let n;
		switch (e) {
			case "1.1":
				this.directives ? this.directives.yaml.version = "1.1" : this.directives = new Jn({ version: "1.1" }), n = {
					resolveKnownTags: !1,
					schema: "yaml-1.1"
				};
				break;
			case "1.2":
			case "next":
				this.directives ? this.directives.yaml.version = e : this.directives = new Jn({ version: e }), n = {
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
		else if (n) this.schema = new Zi(Object.assign(n, t));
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
		}, s = er(this.contents, t ?? "", o);
		if (typeof i == "function") for (let { count: e, res: t } of o.anchors.values()) i(t, e);
		return typeof a == "function" ? $n(a, { "": s }, "", s) : s;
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
		return Qi(this, e);
	}
};
function ea(e) {
	if (D(e)) return !0;
	throw Error("Expected a YAML collection as document contents");
}
//#endregion
//#region node_modules/yaml/browser/dist/errors.js
var ta = class extends Error {
	constructor(e, t, n, r) {
		super(), this.name = e, this.code = n, this.message = r, this.pos = t;
	}
}, na = class extends ta {
	constructor(e, t, n) {
		super("YAMLParseError", e, t, n);
	}
}, ra = class extends ta {
	constructor(e, t, n) {
		super("YAMLWarning", e, t, n);
	}
}, ia = (e, t) => (n) => {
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
function aa(e, { flow: t, indicator: n, next: r, offset: i, onError: a, parentIndent: o, startOnNewline: s }) {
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
function oa(e) {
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
				if (oa(t.key) || oa(t.value)) return !0;
			}
			return !1;
		default: return !0;
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function sa(e, t, n) {
	if (t?.type === "flow-collection") {
		let r = t.end[0];
		r.indent === e && (r.source === "]" || r.source === "}") && oa(t) && n(r, "BAD_INDENT", "Flow end indicator should be more indented than parent", !0);
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-map-includes.js
function ca(e, t, n) {
	let { uniqueKeys: r } = e.options;
	if (r === !1) return !1;
	let i = typeof r == "function" ? r : (e, t) => e === t || E(e) && E(t) && e.value === t.value;
	return t.some((e) => i(e.key, n));
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-block-map.js
var la = "All mapping items must start at the same column";
function ua({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = new ((a?.nodeClass) ?? Xr)(n.schema);
	n.atRoot &&= !1;
	let s = r.offset, c = null;
	for (let a of r.items) {
		let { start: l, key: u, sep: d, value: f } = a, p = aa(l, {
			indicator: "explicit-key-ind",
			next: u ?? d?.[0],
			offset: s,
			onError: i,
			parentIndent: r.indent,
			startOnNewline: !0
		}), m = !p.found;
		if (m) {
			if (u && (u.type === "block-seq" ? i(s, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key") : "indent" in u && u.indent !== r.indent && i(s, "BAD_INDENT", la)), !p.anchor && !p.tag && !d) {
				c = p.end, p.comment && (o.comment ? o.comment += "\n" + p.comment : o.comment = p.comment);
				continue;
			}
			(p.newlineAfterProp || oa(u)) && i(u ?? l[l.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
		} else p.found?.indent !== r.indent && i(s, "BAD_INDENT", la);
		n.atKey = !0;
		let h = p.end, g = u ? e(n, u, p, i) : t(n, h, l, null, p, i);
		n.schema.compat && sa(r.indent, u, i), n.atKey = !1, ca(n, o.items, g) && i(h, "DUPLICATE_KEY", "Map keys must be unique");
		let _ = aa(d ?? [], {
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
			n.schema.compat && sa(r.indent, f, i), s = c.range[2];
			let l = new Wr(g, c);
			n.options.keepSourceTokens && (l.srcToken = a), o.items.push(l);
		} else {
			m && i(g.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values"), _.comment && (g.comment ? g.comment += "\n" + _.comment : g.comment = _.comment);
			let e = new Wr(g);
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
function da({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = new ((a?.nodeClass) ?? Qr)(n.schema);
	n.atRoot &&= !1, n.atKey &&= !1;
	let s = r.offset, c = null;
	for (let { start: a, value: l } of r.items) {
		let u = aa(a, {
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
		n.schema.compat && sa(r.indent, l, i), s = d.range[2], o.items.push(d);
	}
	return o.range = [
		r.offset,
		s,
		c ?? s
	], o;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-end.js
function fa(e, t, n, r) {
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
var pa = "Block collections are not allowed within flow collections", ma = (e) => e && (e.type === "block-map" || e.type === "block-seq");
function ha({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = r.start.source === "{", s = o ? "flow map" : "flow sequence", c = new ((a?.nodeClass) ?? (o ? Xr : Qr))(n.schema);
	c.flow = !0;
	let l = n.atRoot;
	l && (n.atRoot = !1), n.atKey &&= !1;
	let u = r.offset + r.start.source.length;
	for (let a = 0; a < r.items.length; ++a) {
		let l = r.items[a], { start: d, key: f, sep: p, value: m } = l, h = aa(d, {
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
			!o && n.options.strict && oa(f) && i(f, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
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
			c.items.push(r), u = r.range[2], ma(m) && i(r.range, "BLOCK_IN_FLOW", pa);
		} else {
			n.atKey = !0;
			let a = h.end, g = f ? e(n, f, h, i) : t(n, a, d, null, h, i);
			ma(f) && i(g.range, "BLOCK_IN_FLOW", pa), n.atKey = !1;
			let _ = aa(p ?? [], {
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
			v ? ma(m) && i(v.range, "BLOCK_IN_FLOW", pa) : _.comment && (g.comment ? g.comment += "\n" + _.comment : g.comment = _.comment);
			let y = new Wr(g, v);
			if (n.options.keepSourceTokens && (y.srcToken = l), o) {
				let e = c;
				ca(n, e.items, g) && i(a, "DUPLICATE_KEY", "Map keys must be unique"), e.items.push(y);
			} else {
				let e = new Xr(n.schema);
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
		let e = fa(p, m, n.options.strict, i);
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
function ga(e, t, n, r, i, a) {
	let o = n.type === "block-map" ? ua(e, t, n, r, a) : n.type === "block-seq" ? da(e, t, n, r, a) : ha(e, t, n, r, a), s = o.constructor;
	return i === "!" || i === s.tagName ? (o.tag = s.tagName, o) : (i && (o.tag = i), o);
}
function _a(e, t, n, r, i) {
	let a = r.tag, o = a ? t.directives.tagName(a.source, (e) => i(a, "TAG_RESOLVE_FAILED", e)) : null;
	if (n.type === "block-seq") {
		let { anchor: e, newlineAfterProp: t } = r, n = e && a ? e.offset > a.offset ? e : a : e ?? a;
		n && (!t || t.offset < n.offset) && i(n, "MISSING_CHAR", "Missing newline after block sequence props");
	}
	let s = n.type === "block-map" ? "map" : n.type === "block-seq" ? "seq" : n.start.source === "{" ? "map" : "seq";
	if (!a || !o || o === "!" || o === Xr.tagName && s === "map" || o === Qr.tagName && s === "seq") return ga(e, t, n, i, o);
	let c = t.schema.tags.find((e) => e.tag === o && e.collection === s);
	if (!c) {
		let r = t.schema.knownTags[o];
		if (r?.collection === s) t.schema.tags.push(Object.assign({}, r, { default: !1 })), c = r;
		else return r ? i(a, "BAD_COLLECTION_TYPE", `${r.tag} used for ${s} collection, but expects ${r.collection ?? "scalar"}`, !0) : i(a, "TAG_RESOLVE_FAILED", `Unresolved tag: ${o}`, !0), ga(e, t, n, i, o);
	}
	let l = ga(e, t, n, i, o, c), u = c.resolve?.(l, (e) => i(a, "TAG_RESOLVE_FAILED", e), t.options) ?? l, d = O(u) ? u : new k(u);
	return d.range = l.range, d.tag = o, c?.format && (d.format = c.format), d;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function va(e, t, n) {
	let r = t.offset, i = ya(t, e.options.strict, n);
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
	let a = i.mode === ">" ? k.BLOCK_FOLDED : k.BLOCK_LITERAL, o = t.source ? ba(t.source) : [], s = o.length;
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
function ya({ offset: e, props: t }, n, r) {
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
function ba(e) {
	let t = e.split(/\n( *)/), n = t[0], r = n.match(/^( *)/), i = [r?.[1] ? [r[1], n.slice(r[1].length)] : ["", n]];
	for (let e = 1; e < t.length; e += 2) i.push([t[e], t[e + 1]]);
	return i;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function xa(e, t, n) {
	let { offset: r, type: i, source: a, end: o } = e, s, c, l = (e, t, i) => n(r + e, t, i);
	switch (i) {
		case "scalar":
			s = k.PLAIN, c = Sa(a, l);
			break;
		case "single-quoted-scalar":
			s = k.QUOTE_SINGLE, c = Ca(a, l);
			break;
		case "double-quoted-scalar":
			s = k.QUOTE_DOUBLE, c = Ta(a, l);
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
	let u = r + a.length, d = fa(o, u, t, n);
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
function Sa(e, t) {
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
	return n && t(0, "BAD_SCALAR_START", `Plain value cannot start with ${n}`), wa(e);
}
function Ca(e, t) {
	return (e[e.length - 1] !== "'" || e.length === 1) && t(e.length, "MISSING_CHAR", "Missing closing 'quote"), wa(e.slice(1, -1)).replace(/''/g, "'");
}
function wa(e) {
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
function Ta(e, t) {
	let n = "";
	for (let r = 1; r < e.length - 1; ++r) {
		let i = e[r];
		if (i !== "\r" || e[r + 1] !== "\n") {
			if (i === "\n") {
				let { fold: t, offset: i } = Ea(e, r);
				n += t, r = i;
			} else if (i === "\\") {
				let i = e[++r], a = Da[i];
				if (a) n += a;
				else if (i === "\n") for (i = e[r + 1]; i === " " || i === "	";) i = e[++r + 1];
				else if (i === "\r" && e[r + 1] === "\n") for (i = e[++r + 1]; i === " " || i === "	";) i = e[++r + 1];
				else if (i === "x" || i === "u" || i === "U") {
					let a = i === "x" ? 2 : i === "u" ? 4 : 8;
					n += Oa(e, r + 1, a, t), r += a;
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
function Ea(e, t) {
	let n = "", r = e[t + 1];
	for (; (r === " " || r === "	" || r === "\n" || r === "\r") && (r !== "\r" || e[t + 2] === "\n");) r === "\n" && (n += "\n"), t += 1, r = e[t + 1];
	return n ||= " ", {
		fold: n,
		offset: t
	};
}
var Da = {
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
function Oa(e, t, n, r) {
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
function ka(e, t, n, r) {
	let { value: i, type: a, comment: o, range: s } = t.type === "block-scalar" ? va(e, t, r) : xa(t, e.options.strict, r), c = n ? e.directives.tagName(n.source, (e) => r(n, "TAG_RESOLVE_FAILED", e)) : null, l;
	l = e.options.stringKeys && e.atKey ? e.schema[An] : c ? Aa(e.schema, i, c, n, r) : t.type === "scalar" ? ja(e, i, t, r) : e.schema[An];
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
function Aa(e, t, n, r, i) {
	if (n === "!") return e[An];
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
	})), o) : (i(r, "TAG_RESOLVE_FAILED", `Unresolved tag: ${n}`, n !== "tag:yaml.org,2002:str"), e[An]);
}
function ja({ atKey: e, directives: t, schema: n }, r, i, a) {
	let o = n.tags.find((t) => (t.default === !0 || e && t.default === "key") && t.test?.test(r)) || n[An];
	if (n.compat) {
		let e = n.compat.find((e) => e.default && e.test?.test(r)) ?? n[An];
		o.tag !== e.tag && a(i, "TAG_RESOLVE_FAILED", `Value may be parsed as either ${t.tagString(o.tag)} or ${t.tagString(e.tag)}`, !0);
	}
	return o;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function Ma(e, t, n) {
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
var Na = {
	composeNode: Pa,
	composeEmptyNode: Fa
};
function Pa(e, t, n, r) {
	let i = e.atKey, { spaceBefore: a, comment: o, anchor: s, tag: c } = n, l, u = !0;
	switch (t.type) {
		case "alias":
			l = Ia(e, t, r), (s || c) && r(t, "ALIAS_PROPS", "An alias node must not specify any properties");
			break;
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "block-scalar":
			l = ka(e, t, c, r), s && (l.anchor = s.source.substring(1));
			break;
		case "block-map":
		case "block-seq":
		case "flow-collection":
			try {
				l = _a(Na, e, t, n, r), s && (l.anchor = s.source.substring(1));
			} catch (e) {
				r(t, "RESOURCE_EXHAUSTION", e instanceof Error ? e.message : String(e));
			}
			break;
		default: r(t, "UNEXPECTED_TOKEN", t.type === "error" ? t.message : `Unsupported token (type: ${t.type})`), u = !1;
	}
	return l ??= Fa(e, t.offset, void 0, null, n, r), s && l.anchor === "" && r(s, "BAD_ALIAS", "Anchor cannot be an empty string"), i && e.options.stringKeys && (!E(l) || typeof l.value != "string" || l.tag && l.tag !== "tag:yaml.org,2002:str") && r(c ?? t, "NON_STRING_KEY", "With stringKeys, all keys must be strings"), a && (l.spaceBefore = !0), o && (t.type === "scalar" && t.source === "" ? l.comment = o : l.commentBefore = o), e.options.keepSourceTokens && u && (l.srcToken = t), l;
}
function Fa(e, t, n, r, { spaceBefore: i, comment: a, anchor: o, tag: s, end: c }, l) {
	let u = ka(e, {
		type: "scalar",
		offset: Ma(t, n, r),
		indent: -1,
		source: ""
	}, s, l);
	return o && (u.anchor = o.source.substring(1), u.anchor === "" && l(o, "BAD_ALIAS", "Anchor cannot be an empty string")), i && (u.spaceBefore = !0), a && (u.comment = a, u.range[2] = c), u;
}
function Ia({ options: e }, { offset: t, source: n, end: r }, i) {
	let a = new nr(n.substring(1));
	a.source === "" && i(t, "BAD_ALIAS", "Alias cannot be an empty string"), a.source.endsWith(":") && i(t + n.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", !0);
	let o = t + n.length, s = fa(r, o, e.strict, i);
	return a.range = [
		t,
		o,
		s.offset
	], s.comment && (a.comment = s.comment), a;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/compose-doc.js
function La(e, t, { offset: n, start: r, value: i, end: a }, o) {
	let s = new $i(void 0, Object.assign({ _directives: t }, e)), c = {
		atKey: !1,
		atRoot: !0,
		directives: s.directives,
		options: s.options,
		schema: s.schema
	}, l = aa(r, {
		indicator: "doc-start",
		next: i ?? a?.[0],
		offset: n,
		onError: o,
		parentIndent: 0,
		startOnNewline: !0
	});
	l.found && (s.directives.docStart = !0, i && (i.type === "block-map" || i.type === "block-seq") && !l.hasNewline && o(l.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker")), s.contents = i ? Pa(c, i, l, o) : Fa(c, l.end, r, null, l, o);
	let u = s.contents.range[2], d = fa(a, u, !1, o);
	return d.comment && (s.comment = d.comment), s.range = [
		n,
		u,
		d.offset
	], s;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/composer.js
function Ra(e) {
	if (typeof e == "number") return [e, e + 1];
	if (Array.isArray(e)) return e.length === 2 ? e : [e[0], e[1]];
	let { offset: t, source: n } = e;
	return [t, t + (typeof n == "string" ? n.length : 1)];
}
function za(e) {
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
var Ba = class {
	constructor(e = {}) {
		this.doc = null, this.atDirectives = !1, this.prelude = [], this.errors = [], this.warnings = [], this.onError = (e, t, n, r) => {
			let i = Ra(e);
			r ? this.warnings.push(new ra(i, t, n)) : this.errors.push(new na(i, t, n));
		}, this.directives = new Jn({ version: e.version || "1.2" }), this.options = e;
	}
	decorate(e, t) {
		let { comment: n, afterEmptyLine: r } = za(this.prelude);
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
			comment: za(this.prelude).comment,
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
					let i = Ra(e);
					i[0] += t, this.onError(i, "BAD_DIRECTIVE", n, r);
				}), this.prelude.push(e.source), this.atDirectives = !0;
				break;
			case "document": {
				let t = La(this.options, this.directives, e, this.onError);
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
				let t = e.source ? `${e.message}: ${JSON.stringify(e.source)}` : e.message, n = new na(Ra(e), "UNEXPECTED_TOKEN", t);
				this.atDirectives || !this.doc ? this.errors.push(n) : this.doc.errors.push(n);
				break;
			}
			case "doc-end": {
				if (!this.doc) {
					this.errors.push(new na(Ra(e), "UNEXPECTED_TOKEN", "Unexpected doc-end without preceding document"));
					break;
				}
				this.doc.directives.docEnd = !0;
				let t = fa(e.end, e.offset + e.source.length, this.doc.options.strict, this.onError);
				if (this.decorate(this.doc, !0), t.comment) {
					let e = this.doc.comment;
					this.doc.comment = e ? `${e}\n${t.comment}` : t.comment;
				}
				this.doc.range[2] = t.offset;
				break;
			}
			default: this.errors.push(new na(Ra(e), "UNEXPECTED_TOKEN", `Unsupported token ${e.type}`));
		}
	}
	*end(e = !1, t = -1) {
		if (this.doc) this.decorate(this.doc, !0), yield this.doc, this.doc = null;
		else if (e) {
			let e = new $i(void 0, Object.assign({ _directives: this.directives }, this.options));
			this.atDirectives && this.onError(t, "MISSING_CHAR", "Missing directives-end indicator line"), e.range = [
				0,
				t,
				t
			], this.decorate(e, !1), yield e;
		}
	}
}, Va = Symbol("break visit"), Ha = Symbol("skip children"), Ua = Symbol("remove item");
function Wa(e, t) {
	"type" in e && e.type === "document" && (e = {
		start: e.start,
		value: e.value
	}), Ga(Object.freeze([]), e, t);
}
Wa.BREAK = Va, Wa.SKIP = Ha, Wa.REMOVE = Ua, Wa.itemAtPath = (e, t) => {
	let n = e;
	for (let [e, r] of t) {
		let t = n?.[e];
		if (t && "items" in t) n = t.items[r];
		else return;
	}
	return n;
}, Wa.parentCollection = (e, t) => {
	let n = Wa.itemAtPath(e, t.slice(0, -1)), r = t[t.length - 1][0], i = n?.[r];
	if (i && "items" in i) return i;
	throw Error("Parent collection not found");
};
function Ga(e, t, n) {
	let r = n(t, e);
	if (typeof r == "symbol") return r;
	for (let i of ["key", "value"]) {
		let a = t[i];
		if (a && "items" in a) {
			for (let t = 0; t < a.items.length; ++t) {
				let r = Ga(Object.freeze(e.concat([[i, t]])), a.items[t], n);
				if (typeof r == "number") t = r - 1;
				else if (r === Va) return Va;
				else r === Ua && (a.items.splice(t, 1), --t);
			}
			typeof r == "function" && i === "key" && (r = r(t, e));
		}
	}
	return typeof r == "function" ? r(t, e) : r;
}
function Ka(e) {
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
function qa(e) {
	switch (e) {
		case void 0:
		case " ":
		case "\n":
		case "\r":
		case "	": return !0;
		default: return !1;
	}
}
var Ja = /* @__PURE__ */ new Set("0123456789ABCDEFabcdef"), Ya = /* @__PURE__ */ new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()"), Xa = /* @__PURE__ */ new Set(",[]{}"), Za = /* @__PURE__ */ new Set(" ,[]{}\n\r	"), Qa = (e) => !e || Za.has(e), $a = class {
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
			if ((t === "---" || t === "...") && qa(this.buffer[e + 3])) return -1;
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
			if ((e === "---" || e === "...") && qa(this.charAt(3))) return yield* this.pushCount(3), this.indentValue = 0, this.indentNext = 0, e === "---" ? "doc" : "stream";
		}
		return this.indentValue = yield* this.pushSpaces(!1), this.indentNext > this.indentValue && !qa(this.charAt(1)) && (this.indentNext = this.indentValue), yield* this.parseBlockStart();
	}
	*parseBlockStart() {
		let [e, t] = this.peek(2);
		if (!t && !this.atEnd) return this.setNext("block-start");
		if ((e === "-" || e === "?" || e === ":") && qa(t)) {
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
			case "*": return yield* this.pushUntil(Qa), "doc";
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
		if ((n !== -1 && n < this.indentNext && r[0] !== "#" || n === 0 && (r.startsWith("---") || r.startsWith("...")) && qa(r[3])) && (n !== this.indentNext - 1 || this.flowLevel !== 1 || r[0] !== "]" && r[0] !== "}")) return this.flowLevel = 0, yield "", yield* this.parseLineStart();
		let i = 0;
		for (; r[i] === ",";) i += yield* this.pushCount(1), i += yield* this.pushSpaces(!0), this.flowKey = !1;
		switch (i += yield* this.pushIndicators(), r[i]) {
			case void 0: return "flow";
			case "#": return yield* this.pushCount(r.length - i), "flow";
			case "{":
			case "[": return yield* this.pushCount(1), this.flowKey = !1, this.flowLevel += 1, "flow";
			case "}":
			case "]": return yield* this.pushCount(1), this.flowKey = !0, --this.flowLevel, this.flowLevel ? "flow" : "doc";
			case "*": return yield* this.pushUntil(Qa), "flow";
			case "\"":
			case "'": return this.flowKey = !0, yield* this.parseQuotedScalar();
			case ":": {
				let e = this.charAt(1);
				if (this.flowKey || qa(e) || e === ",") return this.flowKey = !1, yield* this.pushCount(1), yield* this.pushSpaces(!0), "flow";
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
		return yield* this.pushUntil((e) => qa(e) || e === "#");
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
			if (qa(r) || e && Xa.has(r)) break;
			t = n;
		} else if (qa(r)) {
			let i = this.buffer[n + 1];
			if (r === "\r" && (i === "\n" ? (n += 1, r = "\n", i = this.buffer[n + 1]) : t = n), i === "#" || e && Xa.has(i)) break;
			if (r === "\n") {
				let e = this.continueScalar(n + 1);
				if (e === -1) break;
				n = Math.max(n, e - 2);
			}
		} else {
			if (e && Xa.has(r)) break;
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
					e += yield* this.pushUntil(Qa), e += yield* this.pushSpaces(!0);
					continue loop;
				case "-":
				case "?":
				case ":": {
					let t = this.flowLevel > 0, n = this.charAt(1);
					if (qa(n) || t && Xa.has(n)) {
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
			for (; !qa(t) && t !== ">";) t = this.buffer[++e];
			return yield* this.pushToIndex(t === ">" ? e + 1 : e, !1);
		}
		{
			let e = this.pos + 1, t = this.buffer[e];
			for (; t;) if (Ya.has(t)) t = this.buffer[++e];
			else if (t === "%" && Ja.has(this.buffer[e + 1]) && Ja.has(this.buffer[e + 2])) t = this.buffer[e += 3];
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
}, eo = class {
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
function to(e, t) {
	for (let n = 0; n < e.length; ++n) if (e[n].type === t) return !0;
	return !1;
}
function no(e) {
	for (let t = 0; t < e.length; ++t) switch (e[t].type) {
		case "space":
		case "comment":
		case "newline": break;
		default: return t;
	}
	return -1;
}
function ro(e) {
	switch (e?.type) {
		case "alias":
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "flow-collection": return !0;
		default: return !1;
	}
}
function io(e) {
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
function ao(e) {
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
function oo(e, t) {
	if (t.length < 1e5) Array.prototype.push.apply(e, t);
	else for (let n = 0; n < t.length; ++n) e.push(t[n]);
}
function so(e) {
	if (e.start.type === "flow-seq-start") for (let t of e.items) t.sep && !t.value && !to(t.start, "explicit-key-ind") && !to(t.sep, "map-value-ind") && (t.key && (t.value = t.key), delete t.key, ro(t.value) ? t.value.end ? oo(t.value.end, t.sep) : t.value.end = t.sep : oo(t.start, t.sep), delete t.sep);
}
var co = class {
	constructor(e) {
		this.atNewLine = !0, this.atScalar = !1, this.indent = 0, this.offset = 0, this.onKeyLine = !1, this.stack = [], this.source = "", this.type = "", this.lexer = new $a(), this.onNewLine = e;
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
		let t = Ka(e);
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
			switch (t.type === "block-scalar" ? t.indent = "indent" in e ? e.indent : 0 : t.type === "flow-collection" && e.type === "document" && (t.indent = 0), t.type === "flow-collection" && so(t), e.type) {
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
				n && !n.sep && !n.value && n.start.length > 0 && no(n.start) === -1 && (t.indent === 0 || n.start.every((e) => e.type !== "comment" || e.indent < t.indent)) && (e.type === "document" ? e.end = n.start : e.items.push({ start: n.start }), t.items.splice(-1, 1));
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
				no(e.start) === -1 ? e.start.push(this.sourceToken) : (yield* this.pop(), yield* this.step());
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
			let t = ao(io(this.peek(2))), n;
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
							oo(n, t.start), n.push(this.sourceToken), e.items.pop();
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
							if (to(t.start, "newline")) Object.assign(t, {
								key: null,
								sep: [this.sourceToken]
							});
							else {
								let e = ao(t.start);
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
						else if (to(t.sep, "map-value-ind")) this.stack.push({
							type: "block-map",
							offset: this.offset,
							indent: this.indent,
							items: [{
								start: i,
								key: null,
								sep: [this.sourceToken]
							}]
						});
						else if (ro(t.key) && !to(t.sep, "newline")) {
							let e = ao(t.start), n = t.key, r = t.sep;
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
					}) : to(t.sep, "map-value-ind") ? this.stack.push({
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
							if (!t.explicitKey && t.sep && !to(t.sep, "newline")) {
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
							oo(n, t.start), n.push(this.sourceToken), e.items.pop();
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
				t.value || to(t.start, "seq-item-ind") ? e.items.push({ start: [this.sourceToken] }) : t.start.push(this.sourceToken);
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
				let n = ao(io(t));
				so(e);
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
				let t = ao(io(e));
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
				let t = ao(io(e));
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
function lo(e) {
	let t = e.prettyErrors !== !1;
	return {
		lineCounter: e.lineCounter || t && new eo() || null,
		prettyErrors: t
	};
}
function uo(e, t = {}) {
	let { lineCounter: n, prettyErrors: r } = lo(t), i = new co(n?.addNewLine), a = new Ba(t), o = null;
	for (let t of a.compose(i.parse(e), !0, e.length)) if (!o) o = t;
	else if (o.options.logLevel !== "silent") {
		o.errors.push(new na(t.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
		break;
	}
	return r && n && (o.errors.forEach(ia(e, n)), o.warnings.forEach(ia(e, n))), o;
}
function fo(e, t, n) {
	let r;
	typeof t == "function" ? r = t : n === void 0 && t && typeof t == "object" && (n = t);
	let i = uo(e, n);
	if (!i) return null;
	if (i.warnings.forEach((e) => Pr(i.options.logLevel, e)), i.errors.length > 0) {
		if (i.options.logLevel !== "silent") throw i.errors[0];
		i.errors = [];
	}
	return i.toJS(Object.assign({ reviver: r }, n));
}
//#endregion
//#region src/time-ago.ts
var po = 60, mo = 3600, ho = (e, t) => {
	let n = new Intl.RelativeTimeFormat(t);
	return e < mo ? n.format(-Math.max(1, Math.floor(e / po)), "minute") : n.format(-Math.floor(e / mo), "hour");
}, go = (e, t) => `${e} × ${t}`, A = {
	common: {
		increase: "Increase",
		decrease: "Decrease",
		cancel: "Cancel",
		close: "Close",
		apply: "Apply",
		applying: "Applying…",
		auto: "Auto",
		size: go,
		sizeInPixels: (e, t) => `${go(e, t)} px`,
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
		split: {
			columns: "Side by side",
			rows: "One above the other"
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
		useSize: (e, t) => `Use ${go(e, t)}`,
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
		sourceFailedWithOldData: (e, t, n) => `${e}: ${t}, showing data from ${ho(n, "en")}`,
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
	split: {
		selectFirst: "Select a region to split it into two.",
		title: (e) => `Split region ${e} into two`,
		tooNarrow: (e, t, n) => `Region ${e} is ${t} px wide. Side by side needs ${n} px.`,
		tooLow: (e, t, n) => `Region ${e} is ${t} px high. One above the other needs ${n} px.`,
		gridTooLarge: "The grid is larger than the display. To split a region, use fewer columns or rows, or a smaller Gap or Outer padding.",
		tooManySplits: "There are as many split regions as Studio can keep."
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
		regionsHint: "Click a region to choose it. Click another region to join it with this one, or press Escape to choose a different one. Double-click a joined or split region to undo that. Drag a line between regions to change their size.",
		joinStarted: "Click another region to join it with this one, or press Escape to choose a different one. To split this one, use the buttons under Regions.",
		joinInvalid: "That would cut a region in two.",
		cancelJoin: "Cancel",
		regionCount: (e) => `${e} ${e === 1 ? "region" : "regions"}`,
		cell: (e, t) => `Cell in row ${e} and column ${t}`,
		regionSize: (e, t) => `${e}×${t} region`,
		regionPixels: (e, t) => `${e}×${t} px`,
		betweenColumns: (e, t) => `Line between columns ${e} and ${t}`,
		betweenRows: (e, t) => `Line between rows ${e} and ${t}`,
		betweenRegions: (e, t) => `Line between regions ${e} and ${t}`,
		leftAndRight: (e, t) => `Left ${e} px, right ${t} px`,
		aboveAndBelow: (e, t) => `Above ${e} px, below ${t} px`,
		widgetNeeds: (e, t) => `${e} needs at least ${t} px`,
		partNeeds: (e) => `Every part needs at least ${e} px`,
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
}, _o = Object.values(/* @__PURE__ */ Object.assign({ "../../custom_components/opendisplay_studio/palettes.json": Tn })).map((e) => fo(String(e)))[0], vo = Object.keys(_o), yo = A.palettes, bo = Object.fromEntries(vo.map((e) => [e, _o[e].colors.map((e) => e.value)])), xo = Object.fromEntries(vo.map((e) => [e, _o[e].colors])), So = "accent", Co = (e, t) => [...vo].sort((e, n) => Number(n === t) - Number(e === t)).flatMap((e) => _o[e].colors).find((t) => t.value === e || t.id === e), wo = (e) => Co(e)?.hex ?? (e.startsWith("#") ? e : void 0), To = (e, t) => {
	let n = e === "accent" ? _o[t].accent : e;
	return _o[t].colors.find((e) => e.value === n || e.id === n)?.hex;
}, Eo = (e) => {
	if (e === "accent") return A.colors.accent;
	let t = /^gray(\d+)$/.exec(e);
	return t ? A.colors.gray(Number(t[1])) : A.colors.names[e] ?? e;
}, Do = (e, t) => Eo(Co(e, t)?.id ?? e), j = (e, t, n, r, i = !1) => ({
	id: `solum-${e}`,
	manufacturer: "SOLUM",
	name: `Newton Pro ${t}`,
	width: n,
	height: r,
	palettes: i ? ["bw"] : ["bw", "bwry"],
	defaultPalette: i ? "bw" : "bwry"
}), Oo = [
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
		palettes: vo,
		defaultPalette: "bw"
	}
], ko = (e) => Oo.find((t) => t.id === e) ?? Oo[0], Ao = (e) => e in yo, jo = Symbol("unchanged"), Mo = "transparent", No = /^\s*(-?\d+)\s*[,;\s]\s*(-?\d+)\s*$/, Po = (e) => typeof e == "object" && !!e && Object.keys(e).length === 0, Fo = {
	flags: {
		toForm: (e) => typeof e == "string" && e !== "" ? e.split(",") : [],
		fromForm: (e) => Array.isArray(e) && e.length > 0 ? e.join(",") : null
	},
	points: {
		toForm: (e) => Array.isArray(e) ? e.map((e) => String(e).replace(",", ", ")).join("\n") : "",
		fromForm: (e) => {
			if (typeof e != "string") return jo;
			let t = e.split("\n").filter((e) => e.trim() !== ""), n = [];
			for (let e of t) {
				let t = No.exec(e);
				if (!t) return jo;
				n.push([Number(t[1]), Number(t[2])]);
			}
			return n;
		}
	},
	icons: {
		toForm: (e) => Array.isArray(e) ? e.join("\n") : "",
		fromForm: (e) => typeof e == "string" ? e.split("\n").map((e) => e.trim()).filter((e) => e !== "") : jo
	},
	object: {
		toForm: (e) => e ?? {},
		fromForm: (e) => Po(e) ? null : e
	}
}, Io = (e) => e === void 0 || e === "" || Number.isNaN(e), Lo = (e, t) => {
	if (e.nullable && e.shape === "color" && t === null) return Mo;
	if (!(t === null && e.optional && !Fo[e.shape])) return Fo[e.shape]?.toForm(t) ?? t;
}, Ro = (e, t) => {
	if (e.nullable && e.shape === "color" && t === Mo) return null;
	let n = Fo[e.shape];
	return n ? n.fromForm(t) : e.optional && Io(t) ? null : t;
}, zo = {
	grid: [],
	extra: []
}, Bo = "transparent", Vo = (e, t) => t.find((t) => t.type === e.primitive.type), Ho = (e, t, n, r, i, a = !1) => ({
	label: e,
	key: t,
	value: n,
	min: r,
	max: i,
	stored: a
}), Uo = (e, t) => {
	let { width: n, height: r } = t.display, i = A.fields;
	return {
		grid: [
			Ho(i.x, "x", e.frame.x, 0, n),
			Ho(i.y, "y", e.frame.y, 0, r),
			Ho(i.width, "width", e.frame.width, 1, n),
			Ho(i.height, "height", e.frame.height, 1, r)
		],
		extra: [Ho(i.innerPadding, "padding", e.layout.padding, 0, 128)]
	};
}, Wo = (e, t) => {
	let { width: n, height: i } = t.display, a = A.fields, o = r(e), [s, c] = o ? Zt(n) : [-n, n], [l, u] = o ? Zt(i) : [-i, i], d = o ? Xt(n) : n, f = o ? Xt(i) : i;
	return {
		grid: [
			Ho(a.x, "x", e.x, s, c),
			Ho(a.y, "y", e.y, l, u),
			Ho(a.width, "width", e.width, 1, d),
			Ho(a.height, "height", e.height, 1, f)
		],
		extra: []
	};
}, Go = (e, t) => {
	let n = e.primitive;
	if (!ct(n)) return zo;
	let { width: r, height: i } = t.display, a = A.fields, o = At(n);
	return {
		grid: [
			Ho(a.x, "x", o.x, 0, r),
			Ho(a.y, "y", o.y, 0, i),
			Ho(a.width, "width", o.width, 1, r),
			Ho(a.height, "height", o.height, 1, i)
		],
		extra: []
	};
}, Ko = (e, t, n) => {
	let r = n.display, i = e.axis === "x" ? r.width : r.height, a = e.shape === "coordinate";
	return Ho(e.label, e.key, Number(t[e.key]), a ? 0 : $t(e.min, r, 0), a ? i : $t(e.max, r, i), !0);
}, qo = (e) => e.shape === "coordinate" || e.shape === "number", Jo = (e) => qo(e) && !e.optional, Yo = (e, t, n) => {
	let r = { ...e.primitive };
	return {
		grid: t.fields.filter((e) => e.section === "layout" && Jo(e)).map((e) => Ko(e, r, n)),
		extra: []
	};
}, Xo = (e) => e.geometry === "box" || e.geometry === "line", Zo = (e, t) => {
	if (e.kind !== "primitive") return !1;
	let n = Vo(e, t);
	return n !== void 0 && Xo(n);
}, Qo = (e, t, n, r = !1) => {
	if (e.kind === "widget") return Uo(e, t);
	if (e.kind === "container") return Wo(e, t);
	let i = Vo(e, n);
	return i ? Xo(i) && !r ? Go(e, t) : Yo(e, i, t) : zo;
}, $o = (e, t) => Object.fromEntries((e.nested ?? []).map((e) => [e.key, {
	label: e.label,
	selector: ts(e, t)
}])), es = (e) => (e.options ?? []).map((t) => {
	let n = e.optionLabels?.[t];
	return n === void 0 ? t : {
		value: t,
		label: n
	};
}), ts = (e, t) => {
	switch (e.shape) {
		case "boolean": return { boolean: {} };
		case "enum": return { select: { options: es(e) } };
		case "flags": return { select: {
			options: e.options ?? [],
			multiple: !0
		} };
		case "font": return { select: {
			options: e.options ?? [],
			custom_value: !0
		} };
		case "color": return { select: { options: e.nullable ? [Bo, ...t] : t } };
		case "number": return { number: {
			min: typeof e.min == "number" ? e.min : void 0,
			max: typeof e.max == "number" ? e.max : void 0,
			step: e.decimal ? "any" : void 0,
			mode: e.decimal ? "box" : void 0
		} };
		case "entity": return { entity: {} };
		case "points":
		case "icons": return { text: { multiline: !0 } };
		case "object": return { object: { fields: $o(e, t) } };
		case "objects": return { object: {
			multiple: !0,
			label_field: e.nested?.[0]?.key,
			fields: $o(e, t)
		} };
		default: return { text: {} };
	}
}, ns = (e, t) => ({
	name: e.key,
	label: e.label,
	selector: ts(e, [...bo[t], "accent"])
}), rs = (e, t, n) => (Vo(e, t)?.fields ?? []).filter((e) => e.visible !== !1 && e.section === n && (n === "appearance" || !Jo(e))), is = (e, t) => {
	let n = { ...e };
	for (let e of t?.fields ?? []) {
		if (!(e.key in n)) continue;
		let t = Ro(e, n[e.key]);
		t === jo ? delete n[e.key] : n[e.key] = t;
	}
	return n;
}, as = [
	"absolute",
	"row",
	"column",
	"grid",
	"masonry"
], os = 1e4, ss = 100, cs = 2, ls = {
	gap: 8,
	padding: 8
}, us = {
	row: "flex",
	column: "flex",
	grid: "grid",
	masonry: "masonry"
}, ds = {
	direction: !0,
	wrap: !0,
	justify: !0,
	align: !0
}, fs = {
	columns: !0,
	rows: !0
}, ps = (e) => e.layoutRules ?? {}, ms = (e) => e.display === "grid" || e.display === "masonry" ? e.display : e.direction === "column" ? "column" : "row", hs = (e) => e.display === void 0 ? "absolute" : ms(e), gs = (e, t) => ({
	key: e,
	label: t,
	shape: "number",
	section: "layout",
	unit: "px",
	min: 0,
	max: os,
	decimal: !0
}), _s = (e, t, n, r) => ({
	key: e,
	label: t,
	shape: "enum",
	section: "layout",
	options: Object.keys(n),
	optionLabels: n,
	default: r
}), vs = () => ({
	key: "layout",
	label: A.layoutRules.layout,
	shape: "enum",
	section: "layout",
	options: [...as],
	optionLabels: A.layoutRules.choices
}), ys = () => [{
	...gs("gap", A.layoutRules.gap),
	default: 0
}, {
	...gs("padding", A.layoutRules.padding),
	default: 0
}], bs = (e) => {
	let t = String(e.gap ?? 0), { rowGap: n, columnGap: r } = A.layoutRules;
	return [{
		...gs("row_gap", n),
		optional: !0,
		placeholder: t
	}, {
		...gs("column_gap", r),
		optional: !0,
		placeholder: t
	}];
}, xs = (e, t, n, r) => _s("justify", e, {
	start: t,
	center: n,
	end: r,
	"space-between": A.layoutRules.spread
}, "start"), Ss = (e, t, n, r) => _s("align", e, {
	start: t,
	center: n,
	end: r,
	stretch: A.layoutRules.stretch
}, "stretch"), Cs = () => ({
	key: "columns",
	label: A.layoutRules.columns,
	shape: "number",
	section: "layout",
	required: !0,
	min: 1,
	max: ss,
	default: cs
}), ws = (e) => {
	if (e === "grid" || e === "masonry") return [Cs()];
	let t = A.layoutRules, n = e === "row" ? xs : Ss, r = e === "row" ? Ss : xs;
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
}, Ts = {
	w: "auto",
	h: "auto",
	min_w: "auto",
	min_h: "auto",
	max_w: "auto",
	max_h: "auto",
	grow: 0,
	span: 1,
	row_span: 1
}, Es = (e, t) => ({
	key: e,
	label: t,
	shape: "number",
	section: "layout",
	min: 1,
	max: ss,
	default: Ts[e]
}), Ds = () => ({
	key: "grow",
	label: A.layoutRules.fill,
	shape: "boolean",
	section: "layout",
	default: Ts.grow
}), Os = (e, t) => {
	if (e === "masonry") return [];
	if (e === "grid") {
		let { span: e, rowSpan: t } = A.layoutRules;
		return [Es("span", e), Es("row_span", t)];
	}
	return Ms(t).some(({ key: e }) => e === "grow") ? [] : [Ds()];
}, ks = [
	"rows",
	"aspect_ratio",
	"grow",
	"shrink",
	"align_self"
], As = (e) => e !== "grow" && ks.some((t) => t === e), js = (e) => Array.isArray(e) ? e.join(" ") : String(e), Ms = (e) => {
	let t = ps(e), { columns: n, padding: r } = t, i = [];
	if (Array.isArray(n)) {
		let e = n.length;
		i.push({
			key: "columns",
			text: js(n),
			replacement: e
		});
	}
	if (Array.isArray(r)) {
		let [e] = r;
		i.push({
			key: "padding",
			text: js(r),
			replacement: e
		});
	}
	for (let e of ks) {
		let n = t[e];
		n !== void 0 && (e !== "grow" || n !== 0 && n !== 1) && i.push({
			key: e,
			text: js(n)
		});
	}
	return i;
}, Ns = (e, t) => {
	if (Se(t)) return Ts[t];
	let n = ps(e), r = [...ys(), ...ws(ms(n))].find((e) => e.key === t);
	return r?.required ? void 0 : r?.default;
}, Ps = (e, t, n) => {
	if (n != null && n !== Ns(e, t)) {
		e.layoutRules = {
			...e.layoutRules,
			[t]: n
		};
		return;
	}
	e.layoutRules && (Reflect.deleteProperty(e.layoutRules, t), Object.keys(e.layoutRules).length === 0 && delete e.layoutRules);
}, Fs = (e, { columns: t = cs }) => e === "masonry" && Array.isArray(t) ? t.length : t, Is = (e) => {
	let t = Object.entries(e.layoutRules ?? {}).filter(([e]) => Se(e));
	return t.length > 0 ? Object.fromEntries(t) : void 0;
}, Ls = (e, t) => {
	if (t === "absolute") return Is(e);
	let n = {
		...r(e) ? {} : ls,
		...structuredClone(e.layoutRules)
	}, i = us[t] === "flex";
	for (let e of Object.keys(i ? fs : ds)) Reflect.deleteProperty(n, e);
	return Object.assign(n, { display: us[t] }), t === "row" && Reflect.deleteProperty(n, "direction"), t === "column" && Object.assign(n, { direction: "column" }), t === "masonry" && Reflect.deleteProperty(n, "rows"), (t === "grid" || t === "masonry") && Object.assign(n, { columns: Fs(t, ps(e)) }), n;
}, Rs = (e, t) => {
	let n = Ls(e, t), r = t === "absolute" ? void 0 : us[t], i = ({ key: e }) => !(n && e in n) || e === "columns" && t === "masonry", a = (e, t) => Ms(e).filter(t).map((t) => ({
		item: e.name,
		rule: t
	}));
	return {
		rules: n,
		discarded: [...a(e, i), ...e.children.flatMap((e) => a(e, ({ key: e }) => Ce(e, r)))]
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
}, ic = (e, t, n, r) => t === "auto" ? null : Qs(e, t, (t === "%" ? nc : rc)(e, n, r), r), ac = ({ layoutRules: e }) => {
	let t = e && "padding" in e ? e.padding ?? 0 : 0;
	if (!Array.isArray(t)) return [2 * t, 2 * t];
	let [n, r, i = n, a = r] = t;
	return [a + r, n + i];
}, oc = (e, t, n) => {
	let { columns: r, gap: i = 0, column_gap: a = i } = t.layoutRules ?? {};
	if (typeof r != "number") return;
	let { span: o = 1 } = e.layoutRules ?? {}, s = Math.min(o, r);
	return s * (Math.max(0, n - a * (r - 1)) / r) + (s - 1) * a;
}, sc = (e, t, n, { width: r, height: i }) => {
	let [a, o] = ac(t), s = r - a;
	return {
		width: n === "grid" || n === "masonry" ? oc(e, t, s) : s,
		height: n === "grid" ? void 0 : i - o
	};
}, cc = (e) => e.kind === "widget" || e.kind === "primitive" && e.primitive.type === "dlimg", lc = (e, t) => cc(e) ? {
	width: Xt(t.width),
	height: Xt(t.height)
} : {
	width: os,
	height: os
}, uc = (e, t, n, r, i = {}) => {
	let a = i[t.id], o = i[e.id];
	return {
		layout: n,
		frame: o && a && {
			...o,
			x: o.x - a.x,
			y: o.y - a.y
		},
		whole: a ? sc(e, t, n, a) : {},
		limits: lc(e, r)
	};
}, dc = (e, t, n = !0) => {
	let r = n ? Ge : We;
	for (let n of e) {
		let e = r(n, t);
		if (!e) continue;
		let { field: i } = e, a = n.kind === "primitive" && Vo(n, t)?.fields, o = a && a.find((e) => e.key === i);
		return {
			name: n.name,
			label: o ? o.label : i,
			blocker: e
		};
	}
}, fc = (e, t) => e.box.x - t.box.x || e.box.y - t.box.y, pc = (e, t) => e.box.y - t.box.y || e.box.x - t.box.x, mc = (e, { box: t }) => t.y + t.height / 2 < e.box.y + e.box.height, hc = (e) => {
	let t = [];
	for (let n of e.toSorted(pc)) {
		let e = t.at(-1);
		e && mc(e[0], n) ? e.push(n) : t.push([n]);
	}
	return t.flatMap((e) => e.toSorted(fc));
}, gc = (e, t, n = {}) => {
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
		row: () => a.toSorted(fc),
		column: () => a.toSorted(pc),
		grid: () => hc(a),
		masonry: () => hc(a),
		absolute: () => a
	}[t]().map(({ item: e }) => e);
}, _c = (e, t) => e.kind === "container" ? r(e) : e.kind === "widget" || Vo(e, t)?.geometry === "box", vc = (e, t, n, r) => {
	if (n === "absolute") return;
	let i = lc(e, r), a = Math.min(t.width, i.width), o = Math.min(t.height, i.height);
	e.layoutRules = {
		...n !== "grid" && n !== "masonry" && a > 0 && { w: a },
		...o > 0 && { h: o },
		...e.layoutRules
	};
}, yc = (e, t, n, r) => {
	_c(e, n) && vc(e, C(e), t, r);
}, bc = (e, t, n, r, i) => {
	e.children = gc(e, t, i);
	for (let i of e.children) yc(i, t, n, r);
}, xc = (e) => e.kind === "widget" ? e.widget.type : e.kind === "container" ? "container" : e.primitive.type, Sc = (e, t) => {
	let n = new Set(e.map((e) => e.name)), r = e.filter((e) => xc(e) === t).length + 1;
	for (; n.has(`${t}_${r}`);) r += 1;
	return `${t}_${r}`;
}, Cc = () => Math.floor(Math.random() * 256), wc = () => {
	let e = globalThis.crypto;
	if (typeof e?.randomUUID == "function") return e.randomUUID();
	let t = /* @__PURE__ */ new Uint8Array(16);
	typeof e?.getRandomValues == "function" ? e.getRandomValues(t) : t.forEach((e, n) => {
		t[n] = Cc();
	}), t[6] = t[6] & 15 | 64, t[8] = t[8] & 63 | 128;
	let n = [...t].map((e) => e.toString(16).padStart(2, "0"));
	return `${n.slice(0, 4).join("")}-${n.slice(4, 6).join("")}-${n.slice(6, 8).join("")}-${n.slice(8, 10).join("")}-${n.slice(10).join("")}`;
}, Tc = "container", Ec = () => ({
	fill: "white",
	outline: "black",
	width: 1,
	radius: 0
}), Dc = (e, t, n) => ({
	id: wc(),
	name: Sc(l(e.items), Tc),
	kind: "container",
	locked: !1,
	hidden: !1,
	x: Math.round(t - 50),
	y: Math.round(n - 50),
	width: 100,
	height: 100,
	grouped: !1,
	background: Ec(),
	children: []
}), Oc = (e) => {
	let t = Math.min(...e.map((e) => e.x)), n = Math.min(...e.map((e) => e.y)), r = Math.max(...e.map((e) => e.x + e.width)), i = Math.max(...e.map((e) => e.y + e.height));
	return {
		x: t,
		y: n,
		width: r - t,
		height: i - n
	};
}, kc = (e, n) => {
	if (!y(e.items, n)) return !1;
	let [i] = n, a = i ? s(e.items, i)?.item : void 0;
	return n.length === 1 && a && t(a) ? !a.grouped && !r(a) : n.every((t) => !s(e.items, t)?.item.locked);
}, Ac = (e, n) => {
	let r = s(e.items, n)?.item;
	return r !== void 0 && t(r) && r.grouped;
}, jc = (e, n, r = () => void 0) => {
	if (!kc(e, n)) return;
	let [i] = n, a = i ? s(e.items, i)?.item : void 0;
	if (n.length === 1 && a && t(a)) return a.savedBackground = a.background, a.grouped = !0, a.background = null, a.id;
	let o = ee(e.items, n), c = o.flatMap((t) => s(e.items, t)?.item ?? []), u = Oc(c.map((e) => C(e, r(e)))), d = s(e.items, o[0] ?? ""), f = s(e.items, o[o.length - 1] ?? "");
	if (!d || !f) return;
	let p = d.siblings, m = f.index - (c.length - 1), h = {
		id: wc(),
		name: Sc(l(e.items), Tc),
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
}, Mc = (e, n) => {
	let r = s(e.items, n);
	if (!r || !t(r.item) || !r.item.grouped) return [];
	let i = r.item;
	if (i.savedBackground !== void 0) return i.background = i.savedBackground, i.grouped = !1, delete i.savedBackground, [i.id];
	for (let e of i.children) w(e, i.x, i.y);
	return r.siblings.splice(r.index, 1, ...i.children), i.children.map((e) => e.id);
}, Nc = w, Pc = (e, t, n, r = {}) => {
	let { x: i, y: a } = ae(e.items, n, r);
	Nc(t, -i, -a), v(e, t, n);
}, Fc = (e, t, n) => {
	let r = s(e.items, t);
	if (!r || r.parent?.id === n) return;
	let i = n === void 0 ? Ic(e, t) : Lc(e, t, n);
	if (g(e, t, n, Nc), !i) return;
	let a = s(e.items, t), o = s(e.items, i.id);
	if (!a || !o || a.siblings !== o.siblings) return;
	a.siblings.splice(a.index, 1);
	let c = s(e.items, i.id);
	c?.siblings.splice((c?.index ?? 0) + 1, 0, a.item);
}, Ic = (e, t) => {
	let n = d(e.items, t);
	return n[n.length - 1];
}, Lc = (e, t, n) => {
	let r = d(e.items, t), i = r.findIndex((e) => e.id === n);
	return i > 0 ? r[i - 1] : void 0;
}, Rc = (e, n, r) => {
	let i = s(e.items, n)?.item;
	i && t(i) && !i.grouped && !i.locked && (i.background = r);
}, zc = "opendisplay_color", Bc = "opendisplay_ranges", Vc = "opendisplay_font", Hc = (e, t) => zc in e ? { select: { options: [...bo[t], So] } } : e, Uc = (e) => typeof e == "object" && !!e, Wc = (e) => {
	let t = Array.isArray(e.options) ? e.options : [], n = {};
	return {
		options: t.flatMap((e) => typeof e == "string" ? [e] : !Uc(e) || typeof e.value != "string" ? [] : (typeof e.label == "string" && (n[e.value] = e.label), [e.value])),
		labels: n
	};
}, Gc = (e) => typeof e == "number" ? e : void 0, Kc = (e) => {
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
	if (zc in n) return e.optional ? {
		...t,
		shape: "color",
		nullable: !0,
		emptyLabel: A.common.auto
	} : {
		...t,
		shape: "color"
	};
	if (Vc in n) return {
		...t,
		shape: "font"
	};
	let r = n[Bc];
	if (Uc(r)) return {
		...t,
		shape: "ranges",
		max: Gc(r.max)
	};
	let i = n.number;
	if (Uc(i)) return {
		...t,
		shape: "number",
		min: Gc(i.min),
		max: Gc(i.max),
		decimal: i.step === "any" || void 0,
		unit: typeof i.unit_of_measurement == "string" ? i.unit_of_measurement : void 0
	};
	let a = n.select;
	if (Uc(a) && a.multiple !== !0) {
		let { options: e, labels: n } = Wc(a);
		return {
			...t,
			shape: "enum",
			options: e,
			optionLabels: n
		};
	}
	let o = n.text;
	if (Uc(o)) return {
		...t,
		shape: o.multiline === !0 ? "text" : "string"
	};
}, qc = (e) => typeof e == "string" || typeof e == "number" || typeof e == "boolean" || Array.isArray(e), Jc = (e) => e.default === void 0 ? e.optional ? null : "boolean" in e.selector ? !1 : "number" in e.selector ? 0 : "" : e.default, Yc = (e) => Object.fromEntries(e.options.flatMap((e) => e.fields).map((e) => [e.key, Jc(e)])), Xc = (e, t) => {
	let n = new Set(t.options.flatMap((e) => e.fields.map((e) => e.key)));
	return Object.fromEntries(Object.entries(e).filter((e) => n.has(e[0]) && qc(e[1])));
}, Zc = (e) => Object.values(e.selector).some((e) => typeof e == "object" && !!e && "multiple" in e), Qc = (e, t) => {
	let n = t.map((e) => e.id);
	return Zc(e) ? n : n[0] ?? "";
}, $c = (e, t) => (Array.isArray(t) ? t : [t]).filter((e) => typeof e == "string" && e !== "").map((t) => e.find((e) => e.id === t) ?? { id: t }), el = (e, t, n, r) => {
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
}, tl = (e, t) => t ? e.map((e) => ({
	...e,
	fields: e.fields.filter((e) => e.key !== "use24h")
})).filter((e) => e.fields.length) : e, nl = (e, t, n) => S(t, $t(e.min, n, t), $t(e.max, n, t)), rl = (e, t, n, r, i, a) => {
	let o = e.primitive, s = a?.fields.find((e) => e.key === t);
	if (s?.shape === "coordinate") {
		let i = C(e), a = { ...o }, c = Number(Reflect.get(a, t)), l = s.axis === "x", u = (l ? i.x : i.y) - c, [d, f] = _n(l ? r.x : r.y, l ? r.width : r.height, l ? i.width : i.height);
		Object.assign(o, { [t]: S(n, d - u, f - u) });
		return;
	}
	s?.shape === "number" && s.section === "layout" && Object.assign(o, { [t]: nl(s, n, i) });
}, il = (e, t, n, r, i) => {
	t === "x" && (e.x = S(n, ..._n(r.x, r.width, e.width))), t === "y" && (e.y = S(n, ..._n(r.y, r.height, e.height))), t === "width" && (e.width = S(n, 1, Xt(i.width))), t === "height" && (e.height = S(n, 1, Xt(i.height)));
}, al = (e, t, n, r, i) => {
	if (t === "x") {
		let t = e.x_end - e.x_start;
		e.x_start = S(n, ..._n(r.x, r.width, t + 1)), e.x_end = e.x_start + t;
	}
	if (t === "y") {
		let t = e.y_end - e.y_start;
		e.y_start = S(n, ..._n(r.y, r.height, t + 1)), e.y_end = e.y_start + t;
	}
	t === "width" && (e.x_end = S(e.x_start + Math.max(1, n) - 1, e.x_start + 1, e.x_start + Xt(i.width) - 1)), t === "height" && (e.y_end = S(e.y_start + Math.max(1, n) - 1, e.y_start + 1, e.y_start + Xt(i.height) - 1));
}, ol = (e, t, n, r, i) => {
	let a = pn(r);
	if (e.kind === "widget") {
		t === "padding" && (e.layout.padding = S(n, 0, 128)), il(e.frame, t, n, a, r.display);
		return;
	}
	if (e.kind === "container") {
		let o = {
			width: e.width,
			height: e.height
		};
		il(e, t, n, a, r.display), e.grouped && Ne(t) === "size" && fn(e, e.width / Math.max(1, o.width), e.height / Math.max(1, o.height), i, r.display);
		return;
	}
	let o = e.primitive;
	ct(o) ? al(o, t, n, a, r.display) : rl(e, t, n, a, r.display, Vo(e, i));
}, sl = (e, n, i, a, o) => {
	let c = s(e.items, n);
	if (!c || c.item.locked) return;
	let { item: l, offset: u } = c;
	if (t(l) && r(l) && (i === "x" || i === "y")) {
		l[i] = a, gn(l, e.display);
		return;
	}
	w(l, u.x, u.y), ol(l, i, cl(i, a, u), e, o), w(l, -u.x, -u.y), gn(l, e.display);
}, cl = (e, t, n) => e === "x" ? t + n.x : e === "y" ? t + n.y : t, ll = (e, t, n) => {
	t === "padding" && (e.display.padding = S(n, 0, Math.floor((Math.min(e.display.width, e.display.height) - 1) / 2))), t === "snapSize" && (e.display.snapSize = S(n, 1, 256));
	let r = Fe(e.items);
	for (let t of e.items) r.isAbsolute(t.id) && hn(t, e);
}, ul = (e, t) => {
	bo[e.display.palette].includes(t) && (e.display.background = t);
}, dl = (e, t, n) => {
	let r = c(e.items, t);
	r && (r[n] = !r[n]);
}, fl = (e, t) => {
	_(e, t);
}, pl = (e, t, n, r) => {
	if (r === "inside") {
		g(e, t, n || void 0, w);
		return;
	}
	te(e, t, n, r, w);
}, ml = (e, t, n) => {
	let r = c(e.items, t), i = n.trim();
	r && i && (r.name = i.slice(0, 100));
}, hl = (e, t, n) => {
	let r = c(e.items, t);
	r?.kind === "widget" && (r.widget.options = {
		...r.widget.options,
		...n
	});
}, gl = (e, t, n, r) => {
	let i = c(e.items, t);
	i?.kind === "widget" && (i.widget.sources = {
		...i.widget.sources,
		[n]: r
	});
}, _l = (e, t, n, i, a) => {
	let o = s(e.items, t);
	if (o?.item.kind !== "primitive" || o.item.locked) return;
	let c = o.item, l = ["x", "y"].some((e) => c.expressions?.[e]), u = o.parent !== void 0 && r(o.parent);
	if (n === "anchor" && typeof i == "string" && !l && !u) {
		jt(c.primitive, i, a);
		return;
	}
	c.primitive = {
		...c.primitive,
		[n]: i
	};
}, vl = (e, t, n) => {
	let r = c(e.items, t);
	if (!(r?.kind !== "primitive" || r.locked) && (r.primitive = {
		...r.primitive,
		...n
	}, r.expressions)) {
		for (let e of Object.keys(n)) delete r.expressions[e];
		Object.keys(r.expressions).length === 0 && delete r.expressions;
	}
}, yl = (e, t, n, r) => {
	let i = c(e.items, t);
	if (i?.kind !== "primitive") return;
	let a = Vo(i, r), o = is(n, a);
	for (let t of a?.fields ?? []) {
		let n = o[t.key];
		t.shape === "number" && typeof n == "number" && (o[t.key] = nl(t, n, e.display));
	}
	i.primitive = {
		...i.primitive,
		...o
	};
}, bl = (e, t, n, r) => {
	let i = pn(r), a = Math.min(e.layout.defaultSize?.width ?? 240, i.width), o = Math.min(e.layout.defaultSize?.height ?? 144, i.height);
	return {
		id: wc(),
		name: Sc(l(r.items), e.id),
		kind: "widget",
		locked: !1,
		hidden: !1,
		widget: {
			type: e.id,
			version: e.version,
			sources: Object.fromEntries(e.sources.map((e) => [e.key, []])),
			options: Yc(e)
		},
		frame: {
			x: S(Math.round(t - a / 2), i.x, i.x + i.width - a),
			y: S(Math.round(n - o / 2), i.y, i.y + i.height - o),
			width: a,
			height: o
		},
		layout: { padding: 0 }
	};
}, xl = (e, t, n, r, i) => {
	let { width: a, height: o } = i.display, s = an(e.find((e) => e.type === t.trim()), {
		x: Math.round(a / 2),
		y: Math.round(o / 2),
		displayWidth: a,
		displayHeight: o
	});
	if (!s) return;
	let c = {
		id: wc(),
		name: Sc(l(i.items), s.type),
		kind: "primitive",
		locked: !1,
		hidden: !1,
		primitive: s
	}, u = C(c);
	return w(c, Math.round(n - (u.x + u.width / 2)), Math.round(r - (u.y + u.height / 2))), hn(c, i), c;
}, Sl = (e, t) => {
	let n = pn(e), r = l(e.items).length * Math.max(e.display.snapSize, 5) * 3 % Math.max(1, Math.min(n.width, n.height) / 3);
	return {
		x: mn(n.x + Math.min(24 + r, Math.max(0, n.width - 1)), e, t),
		y: mn(n.y + Math.min(24 + r, Math.max(0, n.height - 1)), e, t)
	};
}, Cl = (e, n) => {
	let r = c(e.items, n);
	return r && t(r) && !r.locked ? r : void 0;
}, wl = (e, t, n, r) => {
	let i = c(e.items, t);
	i && !i.locked && Ps(i, n, r);
}, Tl = (e, t) => {
	let { rules: n } = Rs(e, t);
	n ? e.layoutRules = n : delete e.layoutRules;
}, El = (e, t, i, a, o) => {
	let c = Cl(e, t);
	if (!c || n(c)) return;
	let { children: l } = c;
	if (!r(c)) {
		if (dc(l, a)) return;
		bc(c, i, a, e.display, o);
		let n = s(e.items, t)?.parent;
		n && r(n) && vc(c, o?.[t] ?? c, hs(n.layoutRules ?? {}), e.display);
	}
	Tl(c, i);
}, Dl = (e, t) => {
	let n = Cl(e, t.id);
	if (!n) return;
	let { x: r, y: i, width: a, height: o, children: s } = t;
	Object.assign(n, {
		x: r,
		y: i,
		width: a,
		height: o,
		children: s
	}), Tl(n, "absolute");
}, Ol = (e, t) => {
	if (t === "visible") return !e.hidden;
	if (e.kind === "primitive") return Object.entries(e.primitive).find(([e]) => e === t)?.[1];
}, kl = (e, t, n, r) => {
	let i = c(e.items, t);
	if (!i || i.locked) return;
	let a = { ...i.expressions };
	r === null ? delete a[n] : a[n] = r ?? He(Ol(i, n)), Object.keys(a).length === 0 ? delete i.expressions : i.expressions = a;
}, Al = (e) => Array.isArray(e) && e.length === 2 && e.every((e) => typeof e == "number"), jl = (e) => Array.isArray(e) ? e.filter(Al).map(([e, t]) => [e, t]) : [], Ml = (e) => e.length < 256, Nl = (e) => e.length > 3, Pl = (e) => {
	if (!Ml(e) || e.length === 0) return e;
	let [t, n] = e[e.length - 1], [r, i] = e[0];
	return [...e, [Math.round((t + r) / 2), Math.round((n + i) / 2)]];
}, Fl = (e, t) => Nl(e) ? e.filter((e, n) => n !== t) : e, Il = (e, t, n, r) => e.map((e, i) => i === t ? n === 0 ? [r, e[1]] : [e[0], r] : e), Ll = (e, t, n) => e.map((e, r) => r === t ? n : e), Rl = (e, t, n) => Ml(e) ? [
	...e.slice(0, t + 1),
	n,
	...e.slice(t + 1)
] : e, zl = (e, t) => [Math.round((e[0] + t[0]) / 2), Math.round((e[1] + t[1]) / 2)], Bl = (e) => {
	if (e.type === "polygon") return jl(e.points);
	if (e.type === "line") return [[e.x_start, e.y_start], [e.x_end, e.y_end]];
}, Vl = (e, t) => {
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
}, Hl = (e, n) => {
	let r = n ? s(e, n)?.item : void 0;
	return r && t(r) ? r : void 0;
}, Ul = (e) => t(e) ? 1 + Math.max(0, ...e.children.map(Ul)) : 0, Wl = (e, t, n) => {
	let r = dc(e, n, t !== "absolute");
	return r && {
		reason: "placement",
		element: r,
		layout: t
	};
}, Gl = (e, t, n, i) => {
	let { items: a } = e, o = Hl(a, n);
	if (!o) return;
	let s = r(o);
	if (s && o.locked) return {
		reason: "locked",
		container: o.name
	};
	let c = Wl(t, hs(o.layoutRules ?? {}), i);
	if (c || !s) return c;
	let l = d(a, o.id).length + 1, u = t.find((e) => l + Ul(e) > 8);
	return u && {
		reason: "depth",
		name: u.name
	};
}, Kl = ({ items: e }, n, r) => {
	let i = n.flatMap((t) => s(e, t)?.item ?? []);
	if (!(i.length === 1 && t(i[0]))) return Wl(i, "absolute", r);
}, ql = ({ label: e, blocker: { field: t } }, n) => {
	let { notSingle: r, refusedBecause: i } = A.layoutRules;
	return n === "absolute" && t !== "points" && t !== "visible" ? r(e) : i(t, e);
}, Jl = (e, t, n = !1) => {
	let r = A.layoutRules, { name: i, blocker: a } = e, o = n ? r.groupOutside : r.groupFirst;
	return [
		r.refused(i, t),
		ql(e, t),
		...a.wrapperHelps ? [o] : []
	].join(" ");
}, Yl = (e, t = !1) => e.reason === "locked" ? A.layoutRules.lockedContainer(e.container) : e.reason === "depth" ? A.layoutRules.tooDeep(e.name, 8) : Jl(e.element, e.layout, t), Xl = (e, t, n, r, i) => {
	let a = t.map(({ item: e }) => e), o = Gl(e, a, n, i), s = Hl(e.items, n);
	if (o || !s) return o;
	let c = hs(s.layoutRules ?? {});
	for (let { item: n, hasSize: r } of t) r || yc(n, c, i, e.display), au(n, e.display, i);
	s.children.splice(r ?? s.children.length, 0, ...a);
}, Zl = (e, t) => {
	if (e.kind !== "widget") return {
		item: e,
		hasSize: !1
	};
	let n = t.find(({ id: t }) => t === e.widget.type)?.layout.defaultSize;
	return n && (e.widget.fallbackSize = { ...n }), {
		item: e,
		hasSize: !0
	};
}, Ql = (e, t) => d(e, t).some(r), $l = (e, t) => {
	let n = s(e, t)?.parent;
	return n !== void 0 && r(n);
}, eu = (e, t) => t.some((t) => Ql(e, t)), tu = async ({ items: e }, t, n, i) => {
	let a = t.flatMap((t) => {
		let n = s(e, t)?.parent;
		return n && r(n) ? [n.id] : [];
	}), [o, c] = await Promise.all([n(), Promise.all([...new Set(a)].map(i))]);
	return o && {
		bounds: o.itemBounds,
		freed: c
	};
}, nu = (e, t, { bounds: n, freed: r }) => {
	let i = s(e, t);
	if (!i) return;
	let { parent: a } = i, o = r.find(({ container: e }) => e.id === a?.id)?.container.children.find((e) => e.id === t), c = structuredClone(o ?? i.item), l = ae(e, a?.id, n);
	return w(c, l.x, l.y), c;
}, ru = (e, t, n) => {
	if (e.kind === "widget") return [e.frame[t]];
	if (e.kind === "container") return [e[t]];
	let { primitive: r } = e, i = { ...r }, { fields: a = [] } = n.find(({ type: e }) => e === r.type) ?? {};
	return a.flatMap((e) => {
		let n = i[e.key];
		return e.shape === "points" ? jl(n).map(([e, n]) => t === "x" ? e : n) : e.shape === "coordinate" && e.axis === t && typeof n == "number" ? [n] : [];
	});
}, iu = (e, t) => {
	let [n, r] = Zt(t);
	return Math.max(0, n - Math.min(...e)) || Math.min(0, r - Math.max(...e));
}, au = (e, { width: t, height: n }, r) => w(e, iu(ru(e, "x", r), t), iu(ru(e, "y", r), n)), ou = (e, t, n, r) => {
	Fc(e, t, n);
	let i = s(e.items, t)?.item;
	i && au(i, e.display, r);
}, su = (e, { itemId: t, targetId: n, edge: r }) => {
	let i = s(e, t), a = Hl(e, Ie(e, n, r));
	if (!(!i || i.parent?.id === a?.id)) return {
		from: i.parent,
		to: a
	};
}, cu = (e, t, n) => {
	let r = s(e.items, t.itemId)?.item, i = su(e.items, t)?.to;
	if (!(!r || !i)) return Gl(e, [r], i.id, n);
}, lu = (e, t) => {
	let n = t && we(t);
	return e.flatMap((e) => Ms(e).filter(({ key: e }) => Ce(e, n)).map((t) => ({
		item: e.name,
		rule: t
	})));
}, uu = (e, t) => {
	let n = s(e, t.itemId)?.item, r = su(e, t);
	return !n || !r?.from ? [] : lu([n], r.to);
}, du = (e, t) => {
	let n = su(e, t);
	return !n || n.to && r(n.to) ? !1 : eu(e, n.to ? [t.itemId, n.to.id] : [t.itemId]);
}, fu = (e, { targetId: t, edge: n }) => n === "inside" ? void 0 : x(e, t, n)?.index, pu = (e, t, n, r) => {
	let { items: i } = e, a = s(i, t.itemId)?.item;
	if (!a || cu(e, t, r)) return;
	let o = $l(i, a.id);
	_(e, a.id);
	let c = fu(i, t);
	Xl(e, [{
		item: a,
		hasSize: o
	}], n, c, r);
}, mu = (e, t, n, r, i) => {
	let { items: a } = e, o = nu(a, t.itemId, r);
	if (!o) return;
	let s = ae(a, n, r.bounds), { by: c = {
		x: 0,
		y: 0
	} } = t;
	w(o, c.x - s.x, c.y - s.y), au(o, e.display, i), _(e, o.id), v(e, o, n, fu(a, t));
}, hu = (e, t, n, i) => {
	let { items: a } = e;
	if (t.targetId && f(a, t.targetId, t.itemId) || cu(e, t, n)) return;
	let o = su(a, t);
	if (o?.to && r(o.to)) pu(e, t, o.to.id, n);
	else if (o && i) mu(e, t, o.to?.id, i, n);
	else if (!o && t.by) {
		let r = s(a, t.itemId)?.item;
		if (!r) return;
		w(r, t.by.x, t.by.y), au(r, e.display, n);
	} else {
		pl(e, t.itemId, t.targetId, t.edge);
		let r = o && s(a, t.itemId)?.item;
		r && au(r, e.display, n);
	}
}, gu = "partial-panel-resolver", _u = "lovelace", vu = async (e, t) => {
	if (!e.get("ha-form")) {
		await e.whenDefined(gu);
		try {
			let e = t(gu), n = {
				component_name: _u,
				url_path: _u
			};
			await e._getRoutes?.({ [_u]: n }).routes[_u].load?.();
		} catch {}
	}
}, yu = {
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
		split: {
			columns: "Nebeneinander",
			rows: "Übereinander"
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
		sourceFailedWithOldData: (e, t, n) => `${e}: ${t}, es werden Daten von ${ho(n, "de")} gezeigt`,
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
	split: {
		selectFirst: "Wähle einen Bereich aus, um ihn in zwei zu teilen.",
		title: (e) => `Bereich ${e} in zwei teilen`,
		tooNarrow: (e, t, n) => `Bereich ${e} ist ${t} px breit. Nebeneinander braucht ${n} px.`,
		tooLow: (e, t, n) => `Bereich ${e} ist ${t} px hoch. Übereinander braucht ${n} px.`,
		gridTooLarge: "Das Raster ist größer als das Display. Um einen Bereich zu teilen, verwende weniger Spalten oder Zeilen oder einen kleineren Abstand oder äußeren Rand.",
		tooManySplits: "Es gibt so viele geteilte Bereiche, wie Studio speichern kann."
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
		regionsHint: "Klicke einen Bereich an, um ihn auszuwählen. Klicke einen anderen Bereich an, um ihn mit diesem zu verbinden, oder drücke Escape, um einen anderen auszuwählen. Klicke einen verbundenen oder geteilten Bereich doppelt an, um das rückgängig zu machen. Ziehe eine Linie zwischen Bereichen, um ihre Größe zu ändern.",
		joinStarted: "Klicke einen anderen Bereich an, um ihn mit diesem zu verbinden, oder drücke Escape, um einen anderen auszuwählen. Teilen kannst du diesen mit den Knöpfen unter „Bereiche“.",
		joinInvalid: "Das würde einen Bereich zerschneiden.",
		cancelJoin: "Abbrechen",
		regionCount: (e) => `${e} ${e === 1 ? "Bereich" : "Bereiche"}`,
		cell: (e, t) => `Zelle in Zeile ${e} und Spalte ${t}`,
		regionSize: (e, t) => `Bereich ${e}×${t}`,
		regionPixels: (e, t) => `${e}×${t} px`,
		betweenColumns: (e, t) => `Linie zwischen Spalte ${e} und ${t}`,
		betweenRows: (e, t) => `Linie zwischen Zeile ${e} und ${t}`,
		betweenRegions: (e, t) => `Linie zwischen Bereich ${e} und ${t}`,
		leftAndRight: (e, t) => `Links ${e} px, rechts ${t} px`,
		aboveAndBelow: (e, t) => `Oben ${e} px, unten ${t} px`,
		widgetNeeds: (e, t) => `${e} braucht mindestens ${t} px`,
		partNeeds: (e) => `Jeder Teil braucht mindestens ${e} px`,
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
}, bu = (e, t, n, r) => {
	if (e === 1) return t;
	let i = e % 10, a = e % 100;
	return i >= 2 && i <= 4 && (a < 12 || a > 14) ? n : r;
}, xu = {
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
		split: {
			columns: "Obok siebie",
			rows: "Jeden nad drugim"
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
		deleteElementsTitle: (e) => `Usunąć ${e} ${bu(e, "element", "elementy", "elementów")}?`,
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
		count: (e) => `${e} ${bu(e, "dashboard", "dashboardy", "dashboardów")}`,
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
			count: (e) => `${e} ${bu(e, "uszkodzony", "uszkodzone", "uszkodzonych")}`,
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
		widgetErrors: (e) => `Nie udało się załadować ${e} ${bu(e, "pakietu", "pakietów", "pakietów")} widżetów`,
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
		root: (e) => `Główny poziom (${e} ${bu(e, "widget", "widgety", "widgetów")})`,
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
		selectedElements: (e) => `${e} ${bu(e, "element", "elementy", "elementów")}`,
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
		replaceColumns: (e) => `Użyj ${e} ${bu(e, "kolumny", "równych kolumn", "równych kolumn")}`,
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
		layers: (e) => `${e} ${bu(e, "warstwa", "warstwy", "warstw")}`,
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
		sourceFailedWithOldData: (e, t, n) => `${e}: ${t}, pokazano dane odczytane ${ho(n, "pl")}`,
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
	split: {
		selectFirst: "Wybierz region, aby podzielić go na dwa.",
		title: (e) => `Podziel region ${e} na dwa`,
		tooNarrow: (e, t, n) => `Region ${e} ma ${t} px szerokości. Podział obok siebie wymaga ${n} px.`,
		tooLow: (e, t, n) => `Region ${e} ma ${t} px wysokości. Podział jeden nad drugim wymaga ${n} px.`,
		gridTooLarge: "Siatka jest większa niż wyświetlacz. Aby podzielić region, użyj mniejszej liczby kolumn lub wierszy albo mniejszego odstępu lub marginesu zewnętrznego.",
		tooManySplits: "Jest już tyle podzielonych regionów, ile Studio może zapisać."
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
		leftOutTitle: (e) => `${e} ${bu(e, "widżet się nie mieści", "widżety się nie mieszczą", "widżetów się nie mieści")}`,
		leftOutBody: (e) => e === 1 ? "Nowy układ ma za mało regionów. Ten widżet zostanie usunięty. Możesz go przywrócić poleceniem Cofnij." : "Nowy układ ma za mało regionów. Te widżety zostaną usunięte. Możesz je przywrócić poleceniem Cofnij.",
		changeLayout: "Zmień układ",
		gridHeading: "Siatka",
		columns: "Kolumny",
		rows: "Wiersze",
		gap: "Odstęp",
		regionsHeading: "Regiony",
		regionsHint: "Kliknij region, aby go wybrać. Kliknij inny region, aby połączyć go z tym, albo naciśnij Escape, aby wybrać inny. Kliknij dwukrotnie połączony lub podzielony region, aby to cofnąć. Przeciągnij linię między regionami, aby zmienić ich rozmiar.",
		joinStarted: "Kliknij inny region, aby połączyć go z tym, albo naciśnij Escape, aby wybrać inny. Ten region podzielisz przyciskami w sekcji „Regiony”.",
		joinInvalid: "To przecięłoby region na pół.",
		cancelJoin: "Anuluj",
		regionCount: (e) => `${e} ${bu(e, "region", "regiony", "regionów")}`,
		cell: (e, t) => `Komórka w wierszu ${e} i kolumnie ${t}`,
		regionSize: (e, t) => `region ${e}×${t}`,
		regionPixels: (e, t) => `${e}×${t} px`,
		betweenColumns: (e, t) => `Linia między kolumnami ${e} i ${t}`,
		betweenRows: (e, t) => `Linia między wierszami ${e} i ${t}`,
		betweenRegions: (e, t) => `Linia między regionami ${e} i ${t}`,
		leftAndRight: (e, t) => `Z lewej ${e} px, z prawej ${t} px`,
		aboveAndBelow: (e, t) => `U góry ${e} px, u dołu ${t} px`,
		widgetNeeds: (e, t) => `${e}: potrzeba co najmniej ${t} px`,
		partNeeds: (e) => `Każda część potrzebuje co najmniej ${e} px`,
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
}, Su = "en", Cu = {
	de: yu,
	pl: xu
}, wu = (e) => typeof e == "object" && !!e, Tu = (e, t) => {
	for (let [n, r] of Object.entries(t)) {
		let t = e[n];
		wu(r) && wu(t) ? Tu(t, r) : e[n] = r;
	}
}, Eu = (e) => Object.fromEntries(Object.entries(e).map(([e, t]) => [e, wu(t) ? Eu(t) : t])), Du = Eu(A), Ou = (e) => e.split("-", 1)[0]?.toLowerCase() || Su, ku = (e) => {
	Tu(A, Du);
	let t = Cu[Ou(e)];
	t && Tu(A, t);
}, Au = 32, ju = 256, Mu = () => {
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
			max: Au,
			default: 1
		},
		{
			key: "radius",
			label: e.backgroundRadius,
			shape: "number",
			section: "appearance",
			unit: "px",
			min: 0,
			max: ju,
			default: 0
		}
	];
}, Nu = (e) => {
	let t = e.background ?? Ec();
	return {
		enabled: e.background !== null,
		fill: t.fill,
		outline: t.outline,
		width: t.width,
		radius: t.radius
	};
}, Pu = (e, t, n) => typeof e != "number" || !Number.isFinite(e) ? t : Math.min(n, Math.max(0, Math.round(e))), Fu = (e) => {
	if (e.enabled !== !0) return null;
	let t = Ec(), n = "fill" in e ? e.fill : t.fill;
	return {
		fill: typeof n == "string" ? n : null,
		outline: typeof e.outline == "string" ? e.outline : t.outline,
		width: Pu(e.width, t.width, Au),
		radius: Pu(e.radius, t.radius, ju)
	};
}, Iu = (e, t) => ee(e.items, t).filter((n) => !d(e.items, n).some((e) => t.includes(e.id))), Lu = (e, t) => {
	let n = Iu(e, t), r = n.flatMap((t) => {
		let n = s(e.items, t);
		if (!n) return [];
		let r = structuredClone(n.item);
		return $l(e.items, t) || w(r, n.offset.x, n.offset.y), [r];
	});
	return eu(e.items, n) ? {
		items: r,
		source: structuredClone(e)
	} : { items: r };
}, Ru = ({ items: e, source: t }, n) => ({ items: t ? e.flatMap(({ id: e }) => nu(t.items, e, n) ?? []) : e }), zu = (e, n) => {
	if (e.id = wc(), e.name = Sc(n, xc(e)), n.push(e), t(e)) for (let t of e.children) zu(t, n);
}, Bu = (e, t) => {
	let n = t.at(-1), r = n ? s(e.items, n) : void 0;
	return r ? r.item.kind === "container" && !r.item.grouped ? { parentId: r.item.id } : {
		parentId: r.parent?.id,
		afterId: r.item.id
	} : {};
}, Vu = (e, n) => {
	let r = n ? s(e.items, n)?.item : void 0;
	return r && t(r) ? r.children : e.items;
}, Hu = (e, { afterId: t }) => {
	let n = e.findIndex(({ id: e }) => e === t);
	return n >= 0 ? n + 1 : e.length;
}, Uu = (e, t, { parentId: n }) => {
	if (!n) return t.source !== void 0;
	let i = s(e.items, n)?.item;
	return i && r(i) ? !1 : t.source !== void 0 || eu(e.items, [n]);
}, Wu = (e) => e.items.length > 0 ? Oc(e.items.map((e) => C(e))) : void 0, Gu = (e, t, n, r, i, a = {}) => {
	let o = Wu(t);
	if (!o) return [];
	let s = "anchor" in r ? {
		x: r.anchor.x - o.x,
		y: r.anchor.y - o.y
	} : r.delta, c = ae(e.items, n.parentId, a), u = l(e.items), d = t.items.map((t) => {
		let n = structuredClone(t);
		return w(n, s.x - c.x, s.y - c.y), au(n, e.display, i), zu(n, u), n;
	}), f = Vu(e, n.parentId);
	return f.splice(Hu(f, n), 0, ...d), d.map(({ id: e }) => e);
}, Ku = (e, { items: t, source: n }, r, i) => {
	if (!r.parentId) return [];
	let a = l(e.items), o = t.map((e) => {
		let t = structuredClone(e);
		return zu(t, a), {
			item: t,
			hasSize: n !== void 0 && $l(n.items, e.id)
		};
	}), s = Hu(Vu(e, r.parentId), r);
	return Xl(e, o, r.parentId, s, i) ? [] : o.map(({ item: e }) => e.id);
}, qu = (e, t, n) => {
	let r = l(e.items);
	return Iu(e, t).flatMap((t) => {
		let i = s(e.items, t);
		if (!i) return [];
		let a = structuredClone(i.item);
		return $l(e.items, t) || (w(a, 8, 8), au(a, e.display, n)), zu(a, r), i.siblings.splice(i.siblings.indexOf(i.item) + 1, 0, a), [a.id];
	});
}, Ju = (e, t, n, r, i, a) => {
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
}, Yu = 180, Xu = 360, Zu = (e) => e.type !== "debug_grid", Qu = (e) => e.kind !== "primitive" || !Zu(e.primitive) ? 0 : e.primitive.rotation ?? 0, $u = (e) => ({
	x: e.x + e.width / 2,
	y: e.y + e.height / 2
}), ed = (e, t) => {
	let n = $u(e);
	if (!t) return n;
	let r = $u(t.box);
	return {
		x: n.x + t.pivot.x - r.x,
		y: n.y + t.pivot.y - r.y
	};
}, td = (e, t) => ({
	x: e.width > 0 ? (t.x - e.x) / e.width * 100 : 50,
	y: e.height > 0 ? (t.y - e.y) / e.height * 100 : 50
}), nd = (e) => {
	let t = ((e + Yu) % Xu + Xu) % Xu - Yu;
	return t === -180 ? Yu : t;
}, rd = (e, t) => Math.atan2(t.y - e.y, t.x - e.x) * Yu / Math.PI, id = (e, t, n, r, i) => {
	let a = e + rd(t, r) - rd(t, n);
	return nd(i ? Math.round(a / 15) * 15 : Math.round(a));
}, ad = (e) => e === 0 ? null : e, od = (e, t) => Zu(e.primitive) ? {
	...e,
	primitive: {
		...e.primitive,
		rotation: ad(t)
	}
} : e, sd = {
	position: [],
	handles: [],
	scalingBlockedBy: []
}, cd = (e, t, n) => {
	let r = e.primitive;
	if (!ct(r)) return t;
	let i = t === "x" ? r.x_start > r.x_end : r.y_start > r.y_end;
	return `${t}_${(n === "start" ? !i : i) ? "start" : "end"}`;
}, ld = (e, t) => [
	...t.includes("w") ? [cd(e, "x", "start")] : [],
	...t.includes("e") ? [cd(e, "x", "end")] : [],
	...t.includes("n") ? [cd(e, "y", "start")] : [],
	...t.includes("s") ? [cd(e, "y", "end")] : []
], ud = (e) => e.geometry === "box" || e.geometry === "line", dd = (e, t) => {
	let n = new Set(Object.keys(e.expressions ?? {}));
	n.delete(Le);
	let r = t.fields.filter((e) => e.section === "layout" && e.key !== "rotation" && n.has(e.key)), i = t.fields.filter((e) => e.shape === "points" && n.has(e.key)), a = [...r.filter((e) => e.shape === "coordinate"), ...i].map((e) => e.key);
	return ud(t) ? {
		position: a,
		handles: Xe.filter((t) => ld(e, t).some((e) => n.has(e))),
		scalingBlockedBy: []
	} : {
		position: a,
		handles: r.some((e) => e.shape !== "coordinate") || i.length > 0 ? [...Xe] : [],
		scalingBlockedBy: []
	};
}, fd = (e, t) => {
	let n = md(e, t);
	return n.position.length > 0 || n.handles.length > 0;
}, pd = (e, n) => {
	let r = l(e.children).filter((e) => !t(e) && fd(e, n));
	return {
		position: [],
		handles: r.length > 0 ? [...Xe] : [],
		scalingBlockedBy: r.map((e) => e.name)
	};
}, md = (e, t) => {
	if (e.kind === "container") return e.grouped ? pd(e, t) : sd;
	if (e.kind !== "primitive") return sd;
	let n = Vo(e, t);
	return n ? dd(e, n) : sd;
}, hd = .25, gd = .95, _d = 32, vd = 1.2, yd = {
	zoom: 1,
	panX: 0,
	panY: 0
}, bd = (e, t) => ({
	...e,
	zoom: S(t, hd, 5)
}), xd = (e, t, n) => {
	let r = S(e.zoom * t, hd, 5), i = r / e.zoom;
	return {
		zoom: r,
		panX: n.x - i * (n.x - e.panX),
		panY: n.y - i * (n.y - e.panY)
	};
}, Sd = (e, t) => xd(e, t === 1 ? vd : 1 / vd, {
	x: 0,
	y: 0
}), Cd = (e, t, n) => ({
	...e,
	panX: e.panX + t,
	panY: e.panY + n
}), wd = (e, t) => ({
	zoom: S(gd * Math.min((e.width - _d) / t.width, (e.height - _d) / t.height), hd, 5),
	panX: 0,
	panY: 0
}), Td = (e, t) => Math.abs(e.zoom - t.zoom) < .005 && Math.abs(e.panX - t.panX) < 1 && Math.abs(e.panY - t.panY) < 1, Ed = (e, t, n) => {
	let r = wd(t, n);
	return Td(e, r) ? yd : r;
}, Dd = 16, Od = 800, kd = (e, t) => t === 1 ? e * Dd : t === 2 ? e * Od : e, Ad = .0032, jd = 120, Md = 1.2, Nd = (e) => Math.exp(-e * Ad * (1 + Math.min(Md, Math.abs(e) / jd))), Pd = (e, t, n, r = !0) => {
	let i = kd(t.deltaY, t.deltaMode ?? 0);
	return t.ctrlKey || t.metaKey || !r ? xd(e, Nd(i), n) : Cd(e, -kd(t.deltaX, t.deltaMode ?? 0), -i);
}, Fd = 6e4, Id = (e) => e.split(".", 1)[0] ?? "", Ld = (e, t) => [.../* @__PURE__ */ new Set([...Object.keys(e), ...Object.keys(t)])].filter((n) => e[n] !== t[n]), Rd = (e, t, n) => {
	if (!t || !n || t === n) return !1;
	let r = Ld(t, n);
	return e.allStates ? r.length > 0 : r.some((t) => e.entities.includes(t) || e.domains.includes(Id(t)));
}, zd = globalThis, Bd = zd.ShadowRoot && (zd.ShadyCSS === void 0 || zd.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, Vd = Symbol(), Hd = /* @__PURE__ */ new WeakMap(), Ud = class {
	constructor(e, t, n) {
		if (this._$cssResult$ = !0, n !== Vd) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, t = this.t;
		if (Bd && e === void 0) {
			let n = t !== void 0 && t.length === 1;
			n && (e = Hd.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), n && Hd.set(t, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, Wd = (e) => new Ud(typeof e == "string" ? e : e + "", void 0, Vd), M = (e, ...t) => new Ud(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, Vd), Gd = (e, t) => {
	if (Bd) e.adoptedStyleSheets = t.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let n of t) {
		let t = document.createElement("style"), r = zd.litNonce;
		r !== void 0 && t.setAttribute("nonce", r), t.textContent = n.cssText, e.appendChild(t);
	}
}, Kd = Bd ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return Wd(t);
})(e) : e, { is: qd, defineProperty: Jd, getOwnPropertyDescriptor: Yd, getOwnPropertyNames: Xd, getOwnPropertySymbols: Zd, getPrototypeOf: Qd } = Object, $d = globalThis, ef = $d.trustedTypes, tf = ef ? ef.emptyScript : "", nf = $d.reactiveElementPolyfillSupport, rf = (e, t) => e, af = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? tf : null;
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
}, of = (e, t) => !qd(e, t), sf = {
	attribute: !0,
	type: String,
	converter: af,
	reflect: !1,
	useDefault: !1,
	hasChanged: of
};
Symbol.metadata ??= Symbol("metadata"), $d.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var cf = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = sf) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && Jd(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = Yd(this.prototype, e) ?? {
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
		return this.elementProperties.get(e) ?? sf;
	}
	static _$Ei() {
		if (this.hasOwnProperty(rf("elementProperties"))) return;
		let e = Qd(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(rf("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(rf("properties"))) {
			let e = this.properties, t = [...Xd(e), ...Zd(e)];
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
			for (let e of n) t.unshift(Kd(e));
		} else e !== void 0 && t.push(Kd(e));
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
		return Gd(e, this.constructor.elementStyles), e;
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
			let i = (n.converter?.toAttribute === void 0 ? af : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? af : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? of)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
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
cf.elementStyles = [], cf.shadowRootOptions = { mode: "open" }, cf[rf("elementProperties")] = /* @__PURE__ */ new Map(), cf[rf("finalized")] = /* @__PURE__ */ new Map(), nf?.({ ReactiveElement: cf }), ($d.reactiveElementVersions ??= []).push("2.1.2");
//#endregion
//#region node_modules/lit-html/lit-html.js
var lf = globalThis, uf = (e) => e, df = lf.trustedTypes, ff = df ? df.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, pf = "$lit$", mf = `lit$${Math.random().toFixed(9).slice(2)}$`, hf = "?" + mf, gf = `<${hf}>`, _f = document, vf = () => _f.createComment(""), yf = (e) => e === null || typeof e != "object" && typeof e != "function", bf = Array.isArray, xf = (e) => bf(e) || typeof e?.[Symbol.iterator] == "function", Sf = "[ 	\n\f\r]", Cf = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, wf = /-->/g, Tf = />/g, Ef = RegExp(`>|${Sf}(?:([^\\s"'>=/]+)(${Sf}*=${Sf}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), Df = /'/g, Of = /"/g, kf = /^(?:script|style|textarea|title)$/i, Af = (e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}), N = Af(1), jf = Af(2), Mf = Symbol.for("lit-noChange"), P = Symbol.for("lit-nothing"), Nf = /* @__PURE__ */ new WeakMap(), Pf = _f.createTreeWalker(_f, 129);
function Ff(e, t) {
	if (!bf(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return ff === void 0 ? t : ff.createHTML(t);
}
var If = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = Cf;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === Cf ? c[1] === "!--" ? o = wf : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = Ef) : (kf.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = Ef) : o = Tf : o === Ef ? c[0] === ">" ? (o = i ?? Cf, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? Ef : c[3] === "\"" ? Of : Df) : o === Of || o === Df ? o = Ef : o === wf || o === Tf ? o = Cf : (o = Ef, i = void 0);
		let d = o === Ef && e[t + 1].startsWith("/>") ? " " : "";
		a += o === Cf ? n + gf : l >= 0 ? (r.push(s), n.slice(0, l) + pf + n.slice(l) + mf + d) : n + mf + (l === -2 ? t : d);
	}
	return [Ff(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, Lf = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = If(t, n);
		if (this.el = e.createElement(l, r), Pf.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = Pf.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(pf)) {
					let t = u[o++], n = i.getAttribute(e).split(mf), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? Hf : r[1] === "?" ? Uf : r[1] === "@" ? Wf : Vf
					}), i.removeAttribute(e);
				} else e.startsWith(mf) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (kf.test(i.tagName)) {
					let e = i.textContent.split(mf), t = e.length - 1;
					if (t > 0) {
						i.textContent = df ? df.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], vf()), Pf.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], vf());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === hf) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(mf, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += mf.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = _f.createElement("template");
		return n.innerHTML = e, n;
	}
};
function Rf(e, t, n = e, r) {
	if (t === Mf) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = yf(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = Rf(e, i._$AS(e, t.values), i, r)), t;
}
var zf = class {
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
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? _f).importNode(t, !0);
		Pf.currentNode = r;
		let i = Pf.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new Bf(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new Gf(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = Pf.nextNode(), a++);
		}
		return Pf.currentNode = _f, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, Bf = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = P, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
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
		e = Rf(this, e, t), yf(e) ? e === P || e == null || e === "" ? (this._$AH !== P && this._$AR(), this._$AH = P) : e !== this._$AH && e !== Mf && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? xf(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== P && yf(this._$AH) ? this._$AA.nextSibling.data = e : this.T(_f.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = Lf.createElement(Ff(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new zf(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = Nf.get(e.strings);
		return t === void 0 && Nf.set(e.strings, t = new Lf(e)), t;
	}
	k(t) {
		bf(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(vf()), this.O(vf()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = uf(e).nextSibling;
			uf(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, Vf = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = P, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = P;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = Rf(this, e, t, 0), a = !yf(e) || e !== this._$AH && e !== Mf, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = Rf(this, r[n + o], t, o), s === Mf && (s = this._$AH[o]), a ||= !yf(s) || s !== this._$AH[o], s === P ? e = P : e !== P && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === P ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, Hf = class extends Vf {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === P ? void 0 : e;
	}
}, Uf = class extends Vf {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== P);
	}
}, Wf = class extends Vf {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = Rf(this, e, t, 0) ?? P) === Mf) return;
		let n = this._$AH, r = e === P && n !== P || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== P && (n === P || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, Gf = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		Rf(this, e);
	}
}, Kf = {
	M: pf,
	P: mf,
	A: hf,
	C: 1,
	L: If,
	R: zf,
	D: xf,
	V: Rf,
	I: Bf,
	H: Vf,
	N: Uf,
	U: Wf,
	B: Hf,
	F: Gf
}, qf = lf.litHtmlPolyfillSupport;
qf?.(Lf, Bf), (lf.litHtmlVersions ??= []).push("3.3.3");
var Jf = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new Bf(t.insertBefore(vf(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, Yf = globalThis, F = class extends cf {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Jf(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return Mf;
	}
};
F._$litElement$ = !0, F.finalized = !0, Yf.litElementHydrateSupport?.({ LitElement: F });
var Xf = Yf.litElementPolyfillSupport;
Xf?.({ LitElement: F }), (Yf.litElementVersions ??= []).push("4.2.2");
//#endregion
//#region node_modules/@lit/reactive-element/decorators/custom-element.js
var I = (e) => (t, n) => {
	n === void 0 ? customElements.define(e, t) : n.addInitializer(() => {
		customElements.define(e, t);
	});
}, Zf = {
	attribute: !0,
	type: String,
	converter: af,
	reflect: !1,
	hasChanged: of
}, Qf = (e = Zf, t, n) => {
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
function L(e) {
	return (t, n) => typeof n == "object" ? Qf(e, t, n) : ((e, t, n) => {
		let r = t.hasOwnProperty(n);
		return t.constructor.createProperty(n, e), r ? Object.getOwnPropertyDescriptor(t, n) : void 0;
	})(e, t, n);
}
//#endregion
//#region node_modules/@lit/reactive-element/decorators/state.js
function R(e) {
	return L({
		...e,
		state: !0,
		attribute: !1
	});
}
//#endregion
//#region node_modules/@lit/reactive-element/decorators/base.js
var $f = (e, t, n) => (n.configurable = !0, n.enumerable = !0, Reflect.decorate && typeof t != "object" && Object.defineProperty(e, t, n), n);
//#endregion
//#region node_modules/@lit/reactive-element/decorators/query.js
function z(e, t) {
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
			return $f(n, r, { get() {
				let n = e.call(this);
				return n === void 0 && (n = a(this), (n !== null || this.hasUpdated) && t.call(this, n)), n;
			} });
		}
		return $f(n, r, { get() {
			return a(this);
		} });
	};
}
//#endregion
//#region node_modules/@lit/reactive-element/decorators/query-all.js
var ep;
function tp(e) {
	return (t, n) => $f(t, n, { get() {
		return (this.renderRoot ?? (ep ??= document.createDocumentFragment())).querySelectorAll(e);
	} });
}
//#endregion
//#region node_modules/lit-html/directive.js
var np = {
	ATTRIBUTE: 1,
	CHILD: 2,
	PROPERTY: 3,
	BOOLEAN_ATTRIBUTE: 4,
	EVENT: 5,
	ELEMENT: 6
}, rp = (e) => (...t) => ({
	_$litDirective$: e,
	values: t
}), ip = class {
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
}, ap = "important", op = " !" + ap, B = rp(class extends ip {
	constructor(e) {
		if (super(e), e.type !== np.ATTRIBUTE || e.name !== "style" || e.strings?.length > 2) throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.");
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
				let t = typeof r == "string" && r.endsWith(op);
				e.includes("-") || t ? n.setProperty(e, t ? r.slice(0, -11) : r, t ? ap : "") : n[e] = r;
			}
		}
		return Mf;
	}
}), sp = {
	align: {
		selection: 2,
		parent: 1
	},
	distribute: {
		selection: 3,
		parent: 2
	}
}, cp = (e, t) => t === 1 ? "parent" : e, lp = {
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
}, up = (e, t) => t === "x" ? e.x : e.y, dp = (e, t) => t === "x" ? e.width : e.height, fp = (e, t) => up(e, t) + dp(e, t), pp = (e, t, n) => ({
	id: e,
	dx: t === "x" ? n : 0,
	dy: t === "y" ? n : 0
}), mp = (e, t) => {
	let { parent: n, offset: r } = t;
	return n ? {
		x: r.x,
		y: r.y,
		width: n.width,
		height: n.height
	} : pn(e);
}, hp = (e, t, n) => {
	let r = new Set(t);
	return [...r].flatMap((t) => {
		let i = s(e.items, t);
		return !i || i.item.locked || !n.movable(i.item) || gp(e, t, r) ? [] : [{
			id: t,
			box: p(C(i.item, n.measure(i.item)), i.offset),
			area: mp(e, i)
		}];
	});
}, gp = (e, t, n) => {
	let r = s(e.items, t)?.parent;
	for (; r;) {
		if (n.has(r.id)) return !0;
		r = s(e.items, r.id)?.parent;
	}
	return !1;
}, _p = (e) => e.filter((e) => e.dx !== 0 || e.dy !== 0), vp = (e, t, n, r) => {
	let i = hp(e, t, r), a = cp(r.target, i.length);
	if (i.length < sp.align[a]) return [];
	let { axis: o, fraction: s } = lp[n], c = Oc(i.map((e) => e.box));
	return _p(i.map((e) => {
		let t = a === "parent" ? e.area : c, n = dp(t, o) - dp(e.box, o), r = up(t, o) + n * s;
		return pp(e.id, o, Math.round(r - up(e.box, o)));
	}));
}, yp = (e, t) => {
	let [n, ...r] = t.map((e) => e.area);
	return r.every((e) => e.x === n.x && e.y === n.y && e.width === n.width && e.height === n.height) ? n : pn(e);
}, bp = (e, t, n, r) => {
	let i = hp(e, t, r);
	if (i.length < sp.distribute[r.target]) return [];
	let a = n === "horizontal" ? "x" : "y", o = [...i].sort((e, t) => up(e.box, a) - up(t.box, a) || fp(e.box, a) - fp(t.box, a)), s = r.target === "parent" ? yp(e, i) : Oc(i.map((e) => e.box)), c = o.reduce((e, t) => e + dp(t.box, a), 0), l = (dp(s, a) - c) / (o.length - 1), u = 0;
	return _p(o.map((e, t) => {
		let n = Math.round(up(s, a) + u + l * t);
		return u += dp(e.box, a), pp(e.id, a, n - up(e.box, a));
	}));
}, xp = (e, t) => {
	for (let n of t) {
		let t = s(e.items, n.id);
		t && w(t.item, n.dx, n.dy);
	}
}, Sp = (e) => ({
	canUndo: !1,
	canRedo: !1,
	item: e,
	targets: [e],
	canGroup: e.kind === "container" && !e.grouped,
	canUngroup: e.kind === "container" && e.grouped,
	canEnter: e.kind === "container" && e.grouped
}), Cp = (e) => e.targets ?? (e.item ? [e.item] : []), wp = (e) => Cp(e).length > 0, Tp = ({ item: e, policy: t }) => e !== void 0 && !!t?.isInOrder(e.id), Ep = (e) => Cp(e).filter((e) => !e.locked).length, Dp = (e) => {
	let t = Ep(e), n = cp(e.alignTo ?? "selection", t);
	return t >= sp.align[n];
}, Op = (e) => Ep(e) >= sp.distribute[e.alignTo ?? "selection"], kp = (e, t) => {
	let n = Cp(e).map((e) => e.id);
	n.length > 0 && t(n);
}, Ap = {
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
}, jp = () => Object.keys(Ap).flatMap((e) => [!1, !0].map((t) => ({
	id: t ? `nudge-${e}-snap` : `nudge-${e}`,
	group: "arrange",
	label: ({ basic: n }) => n && !t ? A.commands.moveToRegion[e] : A.commands.nudge[e],
	icon: () => Ap[e].icon,
	shortcuts: [{
		key: Ap[e].key,
		shift: t
	}],
	isEnabled: (e) => wp(e) && (!e.basic || !!e.fillingRegions),
	ignoresRepeat: ({ basic: e }) => !!e,
	isRelevant: () => !1,
	run: (n, r) => kp(n, (n) => r.nudge(n, e, t))
}))), Mp = {
	left: "mdi:align-horizontal-left",
	center: "mdi:align-horizontal-center",
	right: "mdi:align-horizontal-right",
	top: "mdi:align-vertical-top",
	middle: "mdi:align-vertical-center",
	bottom: "mdi:align-vertical-bottom"
}, Np = {
	horizontal: "mdi:arrow-expand-horizontal",
	vertical: "mdi:arrow-expand-vertical"
}, Pp = () => Object.keys(Mp).map((e) => ({
	id: `align-${e}`,
	group: "arrange",
	label: () => A.commands.align[e],
	icon: () => Mp[e],
	shortcuts: [],
	isEnabled: Dp,
	run: (t, n) => kp(t, (t) => n.align(t, e))
})), Fp = () => Object.keys(Np).map((e) => ({
	id: `distribute-${e}`,
	group: "arrange",
	label: () => A.commands.distribute[e],
	icon: () => Np[e],
	shortcuts: [],
	isEnabled: Op,
	run: (t, n) => kp(t, (t) => n.distribute(t, e))
})), Ip = {
	columns: "mdi:view-split-vertical",
	rows: "mdi:view-split-horizontal"
}, Lp = () => Object.keys(Ip).map((e) => ({
	id: `split-${e}`,
	group: "arrange",
	label: () => A.commands.split[e],
	icon: () => Ip[e],
	shortcuts: [],
	isEnabled: ({ splitting: t }) => t !== void 0 && !t.refusals[e],
	run: (t, n) => n.split(e)
})), Rp = [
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
		isEnabled: wp,
		run: (e, t) => kp(e, (e) => t.requestDelete(e))
	},
	{
		id: "toggle-hidden",
		group: "edit",
		label: ({ item: e }) => e?.hidden ? A.commands.show : A.commands.hide,
		icon: ({ item: e }) => e?.hidden ? "mdi:eye-off-outline" : "mdi:eye-outline",
		shortcuts: [],
		isEnabled: wp,
		run: (e, t) => kp(e, (e) => t.toggleFlag(e, "hidden"))
	},
	{
		id: "toggle-locked",
		group: "edit",
		label: ({ item: e }) => e?.locked ? A.commands.unlock : A.commands.lock,
		icon: ({ item: e }) => e?.locked ? "mdi:lock" : "mdi:lock-open-variant-outline",
		shortcuts: [],
		isEnabled: wp,
		run: (e, t) => kp(e, (e) => t.toggleFlag(e, "locked"))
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
		isEnabled: wp,
		run: (e, t) => kp(e, (e) => t.copy(e))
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
		isEnabled: wp,
		run: (e, t) => kp(e, (e) => t.cut(e))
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
		isEnabled: wp,
		run: (e, t) => kp(e, (e) => t.duplicate(e))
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
		label: (e) => Tp(e) ? A.commands.moveToEnd : A.commands.bringToFront,
		icon: (e) => Tp(e) ? "mdi:page-last" : "mdi:arrange-bring-to-front",
		shortcuts: [],
		isEnabled: wp,
		run: (e, t) => kp(e, (e) => t.arrange(e, "front"))
	},
	{
		id: "send-to-back",
		group: "arrange",
		label: (e) => Tp(e) ? A.commands.moveToStart : A.commands.sendToBack,
		icon: (e) => Tp(e) ? "mdi:page-first" : "mdi:arrange-send-to-back",
		shortcuts: [],
		isEnabled: wp,
		run: (e, t) => kp(e, (e) => t.arrange(e, "back"))
	},
	{
		id: "move-up",
		group: "arrange",
		label: (e) => Tp(e) ? A.commands.moveUpInOrder : A.commands.moveUp,
		icon: () => "mdi:arrow-up",
		shortcuts: [{
			key: "ArrowUp",
			alt: !0
		}],
		isEnabled: wp,
		run: (e, t) => kp(e, (e) => t.arrange(e, "up"))
	},
	{
		id: "move-down",
		group: "arrange",
		label: (e) => Tp(e) ? A.commands.moveDownInOrder : A.commands.moveDown,
		icon: () => "mdi:arrow-down",
		shortcuts: [{
			key: "ArrowDown",
			alt: !0
		}],
		isEnabled: wp,
		run: (e, t) => kp(e, (e) => t.arrange(e, "down"))
	},
	...Pp(),
	...Fp(),
	...jp(),
	...Lp(),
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
		run: (e, t) => kp(e, (e) => t.group(e))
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
		isEnabled: wp,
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
], zp = /* @__PURE__ */ new Set([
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
	"nudge-down",
	"split-columns",
	"split-rows"
]), Bp = (e, t) => t.basic ? zp.has(e) : t.policy?.allows(e, Cp(t).map((e) => e.id)) ?? !0, Vp = Rp.map((e) => ({
	...e,
	isEnabled: (t) => Bp(e.id, t) && e.isEnabled(t),
	run: (t, n) => {
		Bp(e.id, t) && e.run(t, n);
	}
})), Hp = (e) => Vp.some((t) => t.id === e), Up = (e) => {
	let t = Vp.find((t) => t.id === e);
	if (!t) throw Error(`Unknown command ${e}`);
	return t;
}, Wp = (e, t) => {
	let n = t.ctrlKey || t.metaKey;
	return t.key.toLowerCase() === e.key.toLowerCase() && n === !!e.mod && (t.shiftKey === !!e.shift || Gp(e)) && t.altKey === !!e.alt;
}, Gp = (e) => e.key === "?" || e.key === "+", Kp = (e, t) => {
	let n = Vp.filter((t) => t.shortcuts.some((t) => Wp(t, e)));
	return t ? n.find((e) => e.isEnabled(t)) : n[0];
}, qp = {
	Delete: "Del",
	Backspace: "⌫",
	Escape: "Esc",
	ArrowLeft: "←",
	ArrowRight: "→",
	ArrowUp: "↑",
	ArrowDown: "↓"
}, Jp = (e, t) => {
	let n = qp[e.key] ?? e.key.toUpperCase();
	return t ? `${e.alt ? "⌥" : ""}${e.mod ? "⌘" : ""}${e.shift ? "⇧" : ""}${n}` : [
		e.mod ? "Ctrl" : "",
		e.alt ? "Alt" : "",
		e.shift ? "Shift" : "",
		n
	].filter(Boolean).join("+");
}, Yp = (e, t, n = !1) => {
	let r = e.label(t), [i] = e.shortcuts, a = i ? Jp(i, n) : "";
	return {
		label: r,
		icon: e.icon(t),
		title: a ? `${r} (${a})` : r,
		shortcut: a,
		enabled: e.isEnabled(t)
	};
}, Xp = [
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
], Zp = [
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
], Qp = [["paste", "paste-here"]], $p = (e, t, n) => e.flatMap((e, r) => e.map((e) => Up(e)).filter((e) => e.isRelevant?.(t) ?? !0).map((e, i) => {
	let a = Yp(e, t, n);
	return {
		id: e.id,
		label: a.label,
		icon: a.icon,
		shortcut: a.shortcut,
		disabled: !a.enabled,
		danger: e.id === "delete-item",
		separatorBefore: i === 0 && r > 0
	};
})), em = "default", tm = "sending", nm = (e) => ({
	ditherMode: e.ditherMode ?? em,
	refreshMode: e.refreshMode ?? em
}), rm = (e = "") => Object.hasOwn(A.sending.ditherModes, e), im = (e = "") => Object.hasOwn(A.sending.refreshModes, e), am = (e, { ditherMode: t, refreshMode: n }) => {
	let r = { ...e };
	return delete r.ditherMode, delete r.refreshMode, rm(t) && (r.ditherMode = t), im(n) && (r.refreshMode = n), r;
}, om = (e, t, n, r, i = Object.keys(n)) => {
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
				value: em,
				label: a
			}, ...s]
		} }
	};
}, sm = (e, t) => {
	let n = A.sending;
	return [{
		name: tm,
		type: "expandable",
		flatten: !0,
		title: n.title,
		expanded: !1,
		schema: [om("ditherMode", n.ditherMode, n.ditherModes, e.ditherMode, t?.ditherMode), om("refreshMode", n.refreshMode, n.refreshModes, e.refreshMode, t?.refreshMode)]
	}];
}, cm = (e) => {
	let { help: t, ditherModeHelp: n, refreshModeHelp: r } = A.sending;
	return {
		[tm]: t,
		ditherMode: n,
		refreshMode: r
	}[e] ?? "";
}, lm = [
	0,
	90,
	180,
	270
], um = (e, t) => lm[(lm.indexOf(e) + t + lm.length) % lm.length], dm = [
	1,
	2,
	3,
	4
], fm = (e) => lm[e - 1], pm = (e) => lm.some((t) => t === e), mm = (e) => e === 90 || e === 270, hm = (e, t) => mm(t) ? {
	width: e.height,
	height: e.width
} : {
	width: e.width,
	height: e.height
}, gm = (e, t) => e.width === t.width && e.height === t.height, _m = (e, t, n) => mm(t) === mm(n) ? e : {
	width: e.height,
	height: e.width
}, vm = (e, t) => {
	let n = Number(e);
	return pm(n) ? n : t;
}, ym = (e) => {
	if (!e) return "24";
	if (e.time_format === "12" || e.time_format === "24") return e.time_format;
	let t = e.time_format === "language" ? e.language : void 0;
	return new Intl.DateTimeFormat(t, { hour: "numeric" }).resolvedOptions().hour12 ? "12" : "24";
}, bm = (e) => e.locale?.time_zone === "server" ? e.config?.time_zone : void 0, xm = (e, t = "custom", n) => {
	let r = ko(t);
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
}, Sm = (e) => ({
	width: e.width,
	height: e.height,
	palette: e.palette,
	background: e.background,
	rotation: String(e.rotation),
	padding: e.padding,
	snapSize: e.snapSize,
	mediaAsDesigned: e.mediaAsDesigned,
	...nm(e)
}), Cm = (e) => ({
	name: e.name,
	language: e.language,
	timeFormat: e.timeFormat,
	...Sm(e.display)
}), wm = (e, t) => t === "accent" || bo[e].includes(t) ? t : "white", Tm = (e, t) => {
	let n = {
		...Sm(e),
		...t
	}, r = {
		width: Math.round(Number(n.width) || 0),
		height: Math.round(Number(n.height) || 0)
	}, i = !gm(r, e), a = vm(n.rotation, e.rotation), o = i ? r : _m(r, e.rotation, a), s = n.palette in yo ? n.palette : "bw", c = s === e.palette && n.background === e.background;
	return {
		...am(e, n),
		...i ? {
			profileId: "custom",
			deviceId: null
		} : {},
		...o,
		rotation: a,
		palette: s,
		background: c ? e.background : wm(s, n.background),
		padding: Math.round(Number(n.padding) || 0),
		snapSize: Math.round(Number(n.snapSize) || 0),
		mediaAsDesigned: n.mediaAsDesigned === !0
	};
}, Em = (e, t) => {
	let n = {
		...Cm(e),
		...t
	}, r = structuredClone(e);
	return r.name = String(n.name), n.language && (r.language = n.language), (n.timeFormat === "12" || n.timeFormat === "24") && (r.timeFormat = n.timeFormat), r.display = Tm(e.display, t), r;
}, Dm = (e) => {
	let { name: t, language: n, timeFormat: r, display: i } = e;
	return {
		name: t,
		language: n,
		...r ? { timeFormat: r } : {},
		display: i
	};
}, Om = ({ width: e, height: t }, n) => n * 2 < Math.min(e, t), km = ({ width: e, height: t }) => Math.ceil(Math.min(e, t) / 2) - 1, Am = (e) => {
	let { width: t, height: n, padding: r, snapSize: i } = e;
	return t >= 64 && t <= 4096 && n >= 64 && n <= 4096 && r >= 0 && Om(e, r) && i >= 1 && i <= 256;
}, jm = (e) => {
	let t = km(e);
	return t < 0 || Om(e, e.padding) ? "" : A.dashboardSettings.paddingTooLarge(t);
}, Mm = (e) => !Am(e) && Am({
	...e,
	padding: 0,
	snapSize: 1
}), Nm = (e) => !!e.name.trim() && Am(e.display), Pm = (e, t, n, r) => {
	let i = t.trim().toLocaleLowerCase(r);
	return e.filter((e) => !i || e.name.toLocaleLowerCase(r).includes(i)).sort((e, t) => n === "name" ? e.name.localeCompare(t.name, r) : t.updatedAt.localeCompare(e.updatedAt) || e.name.localeCompare(t.name, r));
}, Fm = (e, t) => new Set(e.map(({ name: e }) => e.toLocaleLowerCase(t))), Im = (e, t) => `${Array.from(e).slice(0, 100 - t.length).join("").trimEnd()}${t}`, Lm = (e, t, n) => {
	let r = Fm(t, n), i = Im(e.name, " copy"), a = 2;
	for (; r.has(i.toLocaleLowerCase(n));) i = Im(e.name, ` copy ${a++}`);
	return i;
}, Rm = (e, t, n) => Fm(t, n).has(e.name.toLocaleLowerCase(n)) ? Lm(e, t, n) : e.name, zm = (e, t) => ({
	...structuredClone(e),
	id: "",
	name: t,
	status: "draft",
	createdAt: "",
	updatedAt: ""
}), Bm = (e, t) => JSON.stringify({
	...e,
	updatedAt: ""
}) === JSON.stringify({
	...t,
	updatedAt: ""
}), Vm = (e, t) => {
	let { name: n, status: r } = t;
	return Bm({
		...e,
		name: n,
		status: r
	}, t);
}, Hm = (e, t, n) => ({
	...xm(n),
	...e,
	name: Rm(e, t, n)
}), Um = Object.keys(yo).filter(Ao), Wm = Oo.filter((e) => e.id !== "custom"), Gm = (e, t) => [.../* @__PURE__ */ new Set([...e, t])].map((e) => {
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
}), Km = (e, t) => ({
	name: e,
	label: t,
	required: !0,
	selector: { number: {
		mode: "box",
		min: 64,
		max: 4096,
		unit_of_measurement: "px"
	} }
}), qm = () => [{
	name: "dimensions",
	type: "grid",
	flatten: !0,
	schema: [Km("width", A.fields.width), Km("height", A.fields.height)]
}], Jm = (e) => [{
	name: "palette",
	label: A.fields.palette,
	required: !0,
	selector: { select: {
		mode: "dropdown",
		options: e.map((e) => ({
			value: e,
			label: yo[e]
		}))
	} }
}], Ym = (e) => [{
	name: "background",
	label: A.fields.background,
	required: !0,
	selector: { select: {
		mode: "dropdown",
		options: e.map((e) => ({
			value: e,
			label: Eo(e)
		}))
	} }
}], Xm = "mediaAsDesigned", Zm = () => [{
	name: Xm,
	label: A.fields.mediaAsDesigned,
	selector: { boolean: {} }
}], Qm = (e, t) => (n) => n.name === "timeFormat" && !t ? A.fields.timeFormatHelp : n.name === "mediaAsDesigned" ? A.fields.mediaAsDesignedHelp(e) : cm(n.name), $m = (e = !1) => [{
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
}], eh = (e = !0) => [{
	name: "name",
	label: A.fields.name,
	required: e,
	selector: { text: {} }
}], th = (e) => [{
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
}], nh = (e, t) => [...eh(), ...th(Gm(e, t))], rh = (e) => [
	...Ym(bo[e.palette]),
	...Zm(),
	...$m(!Om(e, e.padding))
], ih = (e) => "label" in e ? e.label : e.title ?? "", ah = {
	bwr: "#d32f2f",
	bwry: "#d32f2f",
	bwy: "#d6a800",
	spectra6: "#246bfd",
	seven_color: "#ff8000"
}, oh = (e) => ah[e] ?? "#202124", sh = (e, t, n) => {
	let r = new Date(e.updatedAt);
	return Number.isNaN(r.getTime()) ? "" : new Intl.DateTimeFormat(t, n).format(r);
}, ch = (e, t) => sh(e, t, { dateStyle: "medium" }), lh = (e, t) => sh(e, t, {
	dateStyle: "medium",
	timeStyle: "short"
}), uh = (e, t) => sh(e, t, {
	dateStyle: "medium",
	timeStyle: "medium"
}) || A.versions.noTime, dh = {
	profileId: "custom",
	deviceId: null
}, fh = (e, t) => ({
	...e,
	...t,
	background: wm(t.palette, e.background)
}), ph = (e, t) => fh(e, {
	...dh,
	deviceId: t.id,
	...hm(t, e.rotation),
	palette: t.palette
}), mh = (e, t) => ({
	...e,
	...dh,
	deviceId: t.id,
	...hm(t, e.rotation)
}), hh = (e, t, n = t.defaultPalette) => fh(e, {
	profileId: t.id,
	deviceId: null,
	...hm(t, e.rotation),
	palette: t.palettes.includes(n) ? n : t.defaultPalette
}), gh = (e, t) => {
	let [n] = t;
	return n ? ph(e, n) : hh(e, Wm[0]);
}, _h = (e) => ({
	...e,
	...dh
}), vh = (e, t) => fh(t, {
	profileId: e.profileId,
	deviceId: e.deviceId,
	..._m({
		width: e.width,
		height: e.height
	}, e.rotation, t.rotation),
	palette: e.palette
}), yh = (e) => Wm.find(({ id: t }) => t === e), bh = (e) => e.deviceId ? "device" : yh(e.profileId) ? "preset" : "custom", xh = (e, t, n) => {
	if (t === "custom") return Um;
	if (t === "device") return n ? Um : [];
	let { palettes: r } = ko(e.profileId);
	return !n || r.includes(n.palette) ? r : [...r, n.palette];
}, Sh = (e, t) => {
	let n = t.find(({ id: t }) => t === e.deviceId);
	if (n) return gm(hm(n, e.rotation), e) ? void 0 : n;
}, Ch = (e, t) => !gm(e, t) || e.palette !== t.palette || e.padding !== t.padding, wh = (e) => e.target.value, Th = (e) => e.composedPath().some((e) => e instanceof HTMLElement && (e.matches("input, textarea, select") || e.isContentEditable)), Eh = [
	"dialog",
	"[role='dialog']",
	"[role='alertdialog']",
	"[role='listbox']",
	"[role='menu']"
].join(), Dh = (e) => e.composedPath().some((e) => e instanceof HTMLElement && e.matches(Eh)), Oh = [
	"button",
	"summary",
	"[role='button']"
], kh = [
	...Oh,
	"[role='checkbox']",
	"[role='menuitem']",
	"[role='menuitemcheckbox']",
	"[role='menuitemradio']",
	"[role='option']",
	"[role='radio']",
	"[role='switch']",
	"[role='tab']",
	"[role='treeitem']"
], Ah = (e, t) => {
	let [n] = e.composedPath();
	return n instanceof HTMLElement && n.matches(t.join());
}, jh = (e, t) => e.key === "Enter" && !t && Ah(e, Oh), Mh = (e, t) => e.defaultPrevented || Th(e) || Dh(e) ? !0 : !t && Ah(e, kh), Nh = () => /Mac|iPhone|iPad/.test(navigator.platform), Ph = (e) => e.shiftKey || e.ctrlKey || e.metaKey, Fh = (e, t, n) => {
	let r = URL.createObjectURL(new Blob([t], { type: n })), i = document.createElement("a");
	i.href = r, i.download = e, i.click(), URL.revokeObjectURL(r);
}, Ih = (e) => new Promise((t) => {
	let n = document.createElement("input");
	n.type = "file", n.accept = e, n.addEventListener("change", () => t(n.files?.[0])), n.addEventListener("cancel", () => t(void 0)), n.click();
}), Lh = (e) => {
	e.tabIndex = -1, e.addEventListener("blur", () => e.removeAttribute("tabindex"), { once: !0 }), e.focus({ preventScroll: !0 });
}, Rh = (e, t) => {
	let n = document.elementFromPoint(e, t), r = n?.shadowRoot?.elementFromPoint(e, t);
	for (; r && r !== n;) n = r, r = n.shadowRoot?.elementFromPoint(e, t);
	return n ?? void 0;
}, zh = () => {
	let e = document.activeElement;
	for (; e?.shadowRoot?.activeElement;) e = e.shadowRoot.activeElement;
	return e instanceof HTMLElement ? e : void 0;
}, Bh = () => {
	let e = zh(), t = "[role='treeitem']";
	e?.matches(`${t}, ${t} button`) && e.blur();
}, Vh = "1.2", Hh = 2e6, Uh = /^Missing closing ['"]quote/, Wh = /^[^'"]*[-:,[] *\{[{%]/, Gh = /^\S(?:.*\S)?(?:\n+ *\S(?:.*\S)?)+\n?$/, Kh = /[\u007f-\u009f\u2028\u2029\ufeff\ufffe\uffff]/g, qh = [
	/^(?:on|off|yes|no|=|<<)$/i,
	/^[-+]?\.?\d[\d_.:]*(?:e[-+]?\d+)?$/i,
	/^[-+]?0[bx][\da-f_]+$/i,
	/^\d{4}-\d/
], Jh = (e) => {
	let t = e.charCodeAt(0).toString(16);
	return t.length > 2 ? `\\u${t.padStart(4, "0")}` : `\\x${t.padStart(2, "0")}`;
}, Yh = (e) => Gh.test(e) && e.search(Kh) < 0 ? k.BLOCK_LITERAL : /[\t\n\r]/.test(e) || e.search(Kh) >= 0 || qh.some((t) => t.test(e)) ? k.QUOTE_DOUBLE : void 0, Xh = (e) => {
	let t = new $i(e, {
		aliasDuplicateObjects: !1,
		version: Vh
	});
	return Vn(t, { Scalar: (e, t) => {
		typeof t.value == "string" && (t.type = Yh(t.value));
	} }), t.toString({
		doubleQuotedMinMultiLineLength: Infinity,
		lineWidth: 0
	}).replace(Kh, Jh);
}, Zh = class extends Error {
	constructor(e, t) {
		super(e), this.line = t;
	}
}, Qh = (e, t) => {
	let n = /* @__PURE__ */ new Map();
	for (let { key: r, value: i } of e.items) {
		let a = $h(r, t), o = E(r) ? r : e;
		if (typeof a != "string") return t(A.yamlFile.keyIsNotText, o);
		n.has(a) && t(A.yamlFile.repeatedKey, o), n.set(a, $h(i, t));
	}
	return Object.fromEntries(n);
}, $h = (e, t) => Nn(e) ? t(A.yamlFile.reference, e) : O(e) && e.tag ? t(A.yamlFile.tag, e) : Fn(e) ? Qh(e, t) : In(e) ? e.items.map((e) => $h(e, t)) : E(e) ? e.value : null, eg = (e) => {
	let t = 0, n = "";
	for (let r of new $a().lex(e)) {
		if (t += 1, t > Hh) throw Error(A.yamlFile.tooManyValues);
		/^['"]/.test(r) && (n = r);
	}
	return e.length - n.length;
}, tg = (e, t, n) => {
	switch (e) {
		case "MULTIPLE_DOCS": return A.yamlFile.severalDocuments;
		case "RESOURCE_EXHAUSTION": return A.app.fileTooDeep;
		default: return n ? A.yamlFile.templateWithoutQuotes(t) : A.yamlFile.invalid(t);
	}
}, ng = (e) => {
	let t = eg(e), n = new eo(), r = uo(e, {
		lineCounter: n,
		prettyErrors: !1,
		schema: "core",
		uniqueKeys: !1,
		version: Vh
	}), i = (e) => n.linePos(e).line, a = (t) => {
		let [r, i] = n.lineStarts.slice(t - 1, t + 1);
		return Wh.test(e.slice(r, i));
	}, [o] = r.errors;
	if (o) {
		let e = Uh.test(o.message), n = i(e ? t : o.pos[0]), r = !e && a(n);
		throw new Zh(tg(o.code, n, r), n);
	}
	if (r.directives.yaml.version !== Vh) throw Error(A.yamlFile.otherVersion);
	return $h(r.contents, (e, t) => {
		let n = i(t.range?.[0] ?? 0);
		throw new Zh(e === A.yamlFile.keyIsNotText && a(n) ? A.yamlFile.templateWithoutQuotes(n) : e(n), n);
	});
}, rg = (e) => typeof e == "string" && e !== "" ? e : void 0, ig = (e) => {
	if (typeof e == "object" && e && "code" in e) return rg(e.code);
}, ag = /* @__PURE__ */ new Map([
	["layout_does_not_fit", () => A.app.layoutDoesNotFit],
	["mode_is_fixed", () => A.app.modeIsFixed],
	["save_unconfirmed", () => A.app.saveUnconfirmed]
]), V = (e, t) => {
	let n = ag.get(ig(e) ?? "");
	return n ? n() : e instanceof Error || typeof e == "object" && e && "message" in e ? rg(e.message) ?? t : rg(e) ?? t;
}, og = (e) => ig(e) === void 0, sg = class extends Error {
	constructor(e) {
		let { mayBeCreated: t, mayBeCreatedListOld: n } = A.app;
		super(e ? n : t), this.isListOld = e;
	}
}, cg = (e) => ig(e) === "save_unconfirmed", lg = [".ttf", ".otf"], ug = lg.join(","), dg = 2097152, fg = (e) => lg.some((t) => e.toLowerCase().endsWith(t)), pg = async (e) => {
	let t = new Uint8Array(await e.arrayBuffer()), n = 32768, r = "";
	for (let e = 0; e < t.length; e += n) r += String.fromCharCode(...t.subarray(e, e + n));
	return btoa(r);
}, mg = (e) => e < 1048576 ? `${Math.max(1, Math.round(e / 1024))} KB` : `${(e / 1048576).toFixed(1)} MB`, hg = "dashboard", gg = /\.ya?ml$/i, _g = [
	"application/yaml",
	"application/x-yaml",
	"text/yaml",
	"text/x-yaml"
], vg = [
	".json",
	"application/json",
	".yaml",
	".yml",
	..._g
].join(","), yg = 16777216, bg = 3670016, xg = 201, Sg = /(?<!\\)(?:\\\\)*\\ud[89a-f]/, Cg = (e, t) => `${e.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || hg}.${t}`, wg = (e, t) => t === "yaml" ? {
	text: Xh(e),
	type: "application/yaml"
} : {
	text: JSON.stringify(e, null, 2),
	type: "application/json"
}, Tg = (e) => Object.fromEntries(e.map((e) => [e.source, e.suggestion])), Eg = (e) => {
	try {
		return JSON.parse(e);
	} catch {
		return;
	}
}, Dg = (e) => {
	let t = [e];
	for (let e = 0; e < xg; e += 1) if (t = t.flatMap((e) => typeof e == "object" && e ? Object.values(e) : []), t.length === 0) return !1;
	return !0;
}, Og = (e) => typeof e == "number" ? !Number.isFinite(e) : typeof e == "object" && !!e && Object.values(e).some(Og), kg = (e) => typeof e == "number" && Number.isInteger(e) && e >= 1 && e <= 4096, Ag = (e) => Uc(e) && Object.keys(e).length === 2 && kg(e.width) && kg(e.height), jg = (e, t) => [e.name, e.id].filter((e) => typeof e == "string").map((e) => e.trim()).find((e) => e !== "" && [...e].length <= 100) ?? t, Mg = (e, t) => {
	if (Array.isArray(e)) for (let [n, r] of e.entries()) {
		if (!Uc(r)) continue;
		let e = jg(r, `${t}[${n}]`);
		if (r.kind === "container" && Mg(r.children, `${e}.children`), r.kind !== "widget") continue;
		let { widget: i } = r;
		if (Uc(i) && "fallbackSize" in i && !Ag(i.fallbackSize)) throw Error(A.app.invalidFallbackSize(e));
	}
}, Ng = ({ name: e = "", type: t }) => gg.test(e) || _g.includes(t), Pg = (e) => {
	let t = Eg(e);
	if (t === void 0) throw Error(A.app.notAJsonFile);
	return t;
}, Fg = async (e) => {
	if (e.size > 16777216) throw Error(A.app.fileTooLarge(mg(yg)));
	let t = Ng(e), n = await e.text(), r = t ? ng(n) : Pg(n);
	if (Dg(r)) throw Error(A.app.fileTooDeep);
	if (Og(r)) throw Error(A.app.numberNotFinite);
	Uc(r) && Uc(r.dashboard) && Mg(r.dashboard.items, "items");
	let i = JSON.stringify(r);
	if (new TextEncoder().encode(i).length > 3670016) throw Error(A.app.contentTooLarge(mg(bg)));
	if (Sg.test(i)) throw Error(t ? A.app.notAYamlFile : A.app.notAJsonFile);
	return r;
}, Ig = (e) => {
	switch (ig(e)) {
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
		default: return V(e, A.app.importFailed);
	}
}, Lg = (e) => e.callWS({
	type: "opendisplay_studio/bootstrap",
	language: e.language
}), Rg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/layout_frames",
	width: t.width,
	height: t.height,
	padding: t.padding,
	layout: n
}), zg = (e) => e.callWS({
	type: "opendisplay_studio/reload_widgets",
	language: e.language
}), Bg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/migrate_widgets",
	widgets: t
})).widgets, Vg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/create_dashboard",
	dashboard: t
})).dashboard, Hg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/create_dashboard",
	dashboard: t,
	as_advanced: !0
})).dashboard, Ug = (e, t, n = !1) => e.callWS({
	type: "opendisplay_studio/update_dashboard",
	dashboard_id: t.id,
	dashboard: t,
	overwrite: n
}), Wg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/change_display",
	dashboard: t,
	display: t.display,
	...n && { colorMap: n }
}), Gg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/free_container",
	dashboard: t,
	container_id: n
}), Kg = (e, t) => e.callWS({
	type: "opendisplay_studio/get_dashboard",
	dashboard_id: t
}), qg = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/list_versions",
	dashboard_id: t
})).versions, Jg = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/preview_version",
	dashboard_id: t,
	version: n
})).imageUrl, Yg = (e, t, n) => e.callWS({
	type: "opendisplay_studio/dashboard_picture",
	dashboard_id: t,
	draw: n
}), Xg = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/restore_version",
	dashboard_id: t.id,
	version: n,
	updated_at: t.updatedAt
})).dashboard, Zg = async (e, t) => {
	await e.callWS({
		type: "opendisplay_studio/delete_dashboard",
		dashboard_id: t
	});
}, Qg = (e, t) => e.callWS({
	type: "opendisplay_studio/compose_preview",
	dashboard: structuredClone(t)
}), $g = (e, t) => e.callWS({
	type: "opendisplay_studio/preview_sending",
	dashboard: structuredClone(t)
}), e_ = (e) => e.callWS({ type: "opendisplay_studio/list_devices" }), t_ = async (e, t) => {
	await e.callWS({
		type: "opendisplay_studio/send_orientation_card",
		device_id: t
	});
}, n_ = (e, t) => e.callWS({
	type: "opendisplay_studio/send_to_device",
	dashboard: structuredClone(t)
}), r_ = (e, t, n) => e.subscribeMessage(n, {
	type: "opendisplay_studio/subscribe_delivery",
	device_id: t
}, { resubscribe: !1 }), i_ = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/export_dashboard",
	dashboard: structuredClone(t)
})).file, a_ = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/export_broken_dashboard",
	dashboard_id: t
})).record, o_ = (e, t, n, r) => e.callWS({
	type: "opendisplay_studio/prepare_import",
	file: t,
	mode: n.mode,
	display: n.display,
	...r && { choices: r }
}), s_ = (e, t, n, r) => {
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
}, c_ = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/list_starters",
	...t
})).starters, l_, u_ = (e) => (l_ ??= e.callWS({ type: "opendisplay_studio/list_icons" }).then((e) => ({
	names: e.icons,
	glyphs: Object.fromEntries(Object.entries(e.glyphs).map(([e, t]) => [e, String.fromCodePoint(t)]))
})), l_), d_ = async (e) => (await e.callWS({ type: "opendisplay_studio/list_fonts" })).fonts, f_ = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/install_font",
	filename: t,
	data: n
})).fonts, p_ = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/delete_font",
	name: t,
	force: n
})).fonts, m_, h_ = (e) => (m_ ??= d_(e).catch((e) => {
	throw m_ = void 0, e;
}), m_), g_ = (e) => {
	m_ = Promise.resolve(e);
}, __ = (e) => [e.family, e.style].filter((e) => e !== "" && e !== "Regular").join(" "), v_ = (e, t) => e.find((e) => e.name === t), H = (e, t, ...n) => {
	e.dispatchEvent(new CustomEvent(t, {
		detail: n[0],
		bubbles: !0,
		composed: !0
	}));
}, y_ = .01, b_ = (e) => e.splits ?? [], x_ = (e) => [...e.regions.map(({ id: e }) => e), ...b_(e).map(({ newRegion: e }) => e)], S_ = (e, t) => {
	let n = new Set(e);
	for (let { region: e, newRegion: r } of t) n.has(e) && n.add(r);
	return n;
}, C_ = (e, t) => S_(t.map(({ id: e }) => e), b_(e)), w_ = (e, t) => b_(e).some(({ region: e }) => e === t.id), T_ = (e) => e.columnSizes !== void 0 || e.rowSizes !== void 0 || b_(e).length > 0, E_ = (e, t) => {
	let n = {
		...e,
		splits: t
	};
	return t.length === 0 && delete n.splits, n;
}, D_ = (e) => {
	let t = C_(e, e.regions);
	return E_(e, b_(e).filter(({ region: e }) => t.has(e)));
}, O_ = (e, t) => (t === "columns" ? e.columnSizes : e.rowSizes) ?? Array.from({ length: e[t] }, () => 1), k_ = (e) => {
	let t = qe(e), n = 0;
	return [0, ...e.map((e) => (n += e) / t)];
}, A_ = (e, { direction: t, sizes: [n, r] }) => {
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
}, j_ = (e) => {
	let t = k_(O_(e, "columns")), n = k_(O_(e, "rows")), r = new Map(e.regions.map(({ id: e, row: r, column: i, rowSpan: a, columnSpan: o }) => [e, {
		left: t[i],
		top: n[r],
		right: t[i + o],
		bottom: n[r + a]
	}]));
	for (let t of b_(e)) {
		let e = r.get(t.region);
		if (!e) continue;
		let [n, i] = A_(e, t);
		r.set(t.region, n).set(t.newRegion, i);
	}
	return r;
}, M_ = (e) => {
	let t = [...new Set(e.flat())].sort((e, t) => e - t), n = t.map((e) => [e]), r = (e) => t[e + 1] - t[e], i = t.slice(1).map((e, t) => t).sort((e, t) => r(e) - r(t));
	for (let r of i) {
		let i = n.findIndex((e) => e.includes(t[r])), a = [...n[i], ...n[i + 1]], o = a[a.length - 1] - a[0] < y_, s = e.some(([e, t]) => a.includes(e) && a.includes(t));
		o && !s && (n = [
			...n.slice(0, i),
			a,
			...n.slice(i + 2)
		]);
	}
	return new Map(n.flatMap((e, t) => e.map((e) => [e, t])));
}, N_ = (e) => {
	let t = [...j_(e)], n = M_(t.map(([, { left: e, right: t }]) => [e, t])), r = M_(t.map(([, { top: e, bottom: t }]) => [e, t])), i = (e, t) => e.get(t) ?? 0;
	return new Map(t.map(([e, { left: t, top: a, right: o, bottom: s }]) => [e, {
		left: i(n, t),
		top: i(r, a),
		right: i(n, o),
		bottom: i(r, s)
	}]));
}, P_ = (e, t, n) => {
	let r = j_(t);
	if (r.has(n)) return n;
	let i = j_(e).get(n);
	if (!i) return;
	let a = (i.left + i.right) / 2, o = (i.top + i.bottom) / 2, s = ({ left: e, top: t, right: n, bottom: r }) => a > e && a < n && o > t && o < r;
	return [...r].find(([, e]) => s(e))?.[0];
}, F_ = (e, t) => e.top - t.top || e.left - t.left, I_ = (e) => [...N_(e)].sort(([, e], [, t]) => F_(e, t)).map(([e]) => e), L_ = (e, t, n) => {
	let r = N_(e), i = r.get(t);
	if (!i) return;
	let { left: a, top: o, right: s, bottom: c } = i, [l, u] = {
		left: [a - .5, o + .5],
		right: [s + .5, o + .5],
		up: [a + .5, o - .5],
		down: [a + .5, c + .5]
	}[n];
	return [...r].find(([, e]) => l > e.left && l < e.right && u > e.top && u < e.bottom)?.[0];
}, R_ = (e, t, n) => {
	let r = I_(e).filter((e) => t.has(e));
	return r.find((e) => n.has(e)) ?? r[0];
}, z_ = (e, t, n) => {
	let r = b_(e), i = r.findLastIndex(({ region: e, newRegion: n }) => e === t || n === t);
	if (i < 0) return;
	let { region: a, newRegion: o } = r[i], s = r.slice(i + 1), c = S_([a, o], s), l = R_(e, c, n), u = (e) => e === a ? l : e, d = r.slice(0, i).map((e) => ({
		...e,
		region: u(e.region),
		newRegion: u(e.newRegion)
	})), f = s.filter(({ region: e }) => !c.has(e)), p = e.regions.map((e) => ({
		...e,
		id: u(e.id)
	}));
	return E_({
		...e,
		regions: p
	}, [...d, ...f]);
}, B_ = 26, V_ = (e) => {
	let t = String.fromCharCode(65 + e % B_);
	return e < B_ ? t : V_(Math.floor(e / B_) - 1) + t;
}, H_ = "region-", U_ = (e) => {
	let t = 1;
	for (; e.has(`${H_}${t}`);) t += 1;
	let n = `${H_}${t}`;
	return e.add(n), n;
}, W_ = (e) => e.rowSpan > 1 || e.columnSpan > 1, G_ = (e, t) => e.row - t.row || e.column - t.column, K_ = (e) => {
	let t = [];
	for (let n = e.row; n < e.row + e.rowSpan; n += 1) for (let r = e.column; r < e.column + e.columnSpan; r += 1) t.push({
		row: n,
		column: r
	});
	return t;
}, q_ = (e, t) => e.regions.find((e) => K_(e).some((e) => e.row === t.row && e.column === t.column)), J_ = (e, t) => {
	let n = Math.min(e.row, t.row), r = Math.min(e.column, t.column), i = Math.max(e.row + e.rowSpan, t.row + t.rowSpan), a = Math.max(e.column + e.columnSpan, t.column + t.columnSpan);
	return {
		row: n,
		column: r,
		rowSpan: i - n,
		columnSpan: a - r
	};
}, Y_ = (e, t = new Set(x_(e))) => {
	let n = [...e.regions];
	for (let r = 0; r < e.rows; r += 1) for (let i = 0; i < e.columns; i += 1) q_({
		...e,
		regions: n
	}, {
		row: r,
		column: i
	}) || n.push({
		id: U_(t),
		row: r,
		column: i,
		rowSpan: 1,
		columnSpan: 1
	});
	return X_(n);
}, X_ = (e) => [...e.filter(W_), ...e.filter((e) => !W_(e)).sort(G_)], Z_ = (e, t, n) => ({
	columns: e,
	rows: t,
	gap: n,
	regions: Y_({
		columns: e,
		rows: t,
		gap: n,
		regions: []
	})
}), Q_ = (e, t) => e.row >= t.row && e.column >= t.column && e.row + e.rowSpan <= t.row + t.rowSpan && e.column + e.columnSpan <= t.column + t.columnSpan, $_ = (e, t) => e.row < t.row + t.rowSpan && e.row + e.rowSpan > t.row && e.column < t.column + t.columnSpan && e.column + e.columnSpan > t.column, ev = (e, t) => e.regions.filter((e) => $_(e, t)).sort(G_), tv = (e, t) => {
	let n = {
		row: 0,
		column: 0,
		rowSpan: e.rows,
		columnSpan: e.columns
	}, r = ev(e, t);
	return Q_(t, n) && C_(e, r).size > 1 && r.every((e) => Q_(e, t));
}, nv = (e, t, n) => {
	let r = ev(e, t), i = R_(e, C_(e, r), n), a = e.regions.filter((e) => !r.includes(e)), o = D_({
		...e,
		regions: a
	}), s = X_([...a, {
		id: i,
		...t
	}]);
	return {
		...o,
		regions: s
	};
}, rv = (e, t) => w_(e, t) || W_(t), iv = (e, t, n) => z_(e, t, n) ?? ov(e, t), av = (e, t, n) => {
	let r = new Set(x_(e));
	if (!r.has(t)) return e;
	let i = {
		region: t,
		newRegion: U_(r),
		direction: n,
		sizes: [1, 1]
	};
	return {
		...e,
		splits: [...e.splits ?? [], i]
	};
}, ov = (e, t) => {
	let n = e.regions.find((e) => e.id === t);
	if (!n) return e;
	let r = e.regions.filter((e) => e !== n), i = {
		id: n.id,
		row: n.row,
		column: n.column,
		rowSpan: 1,
		columnSpan: 1
	}, a = Y_({
		...e,
		regions: [...r, i]
	});
	return {
		...e,
		regions: a
	};
}, sv = (e, t, n) => {
	let r = {
		row: 0,
		column: 0,
		rowSpan: n,
		columnSpan: t
	}, i = e.regions.filter((e) => Q_(e, r)), a = D_({
		...e,
		columns: t,
		rows: n,
		regions: i
	});
	t !== e.columns && delete a.columnSizes, n !== e.rows && delete a.rowSizes;
	let o = new Set(x_(e));
	return {
		...a,
		regions: Y_(a, o)
	};
}, cv = (e, { columns: t, rows: n, regions: r }) => {
	let i = new Set(x_(e)), a = r.map((e) => ({
		id: U_(i),
		...e
	}));
	return {
		columns: t,
		rows: n,
		gap: e.gap,
		regions: X_(a)
	};
}, lv = (e, t) => e.regions.find((e) => t.x >= e.x && t.x < e.x + e.width && t.y >= e.y && t.y < e.y + e.height)?.id, uv = (e, t, n, r) => {
	let i = structuredClone(e);
	return i.mode = t, t === "basic" ? i.layout ??= r ?? Z_(2, 2, n) : delete i.layout, i;
}, dv = (e) => e.items.filter((e) => e.kind === "widget"), fv = (e, t) => dv(e).find((e) => e.region === t), pv = (e) => new Set(dv(e).flatMap((e) => e.region ?? [])), mv = (e, t, n) => {
	let r = pv(e), i = x_(t).filter((e) => !r.has(e));
	return i.includes(n) ? n : i[0];
}, hv = (e, t, n, r) => {
	let i = bl(t, 0, 0, e);
	return i.region = n, r && (i.frame = { ...r }), e.items.push(i), i;
}, gv = (e, t, n) => {
	let r = dv(e).find((e) => e.id === t), { layout: i } = e;
	if (!r || !i || !x_(i).includes(n)) return;
	let a = fv(e, n);
	a && (a.region = r.region), r.region = n;
}, _v = (e, t) => I_(t).flatMap((t) => fv(e, t) ?? []), vv = (e, t, n) => {
	let r = new Set(x_(n)), i = pv(e), a = I_(n).filter((e) => !i.has(e)), o = _v(e, t).filter((e) => !r.has(e.region ?? "")), s = o.slice(a.length);
	return o.slice(0, a.length).forEach((e, t) => {
		e.region = a[t];
	}), e.items = e.items.filter((e) => e.kind !== "widget" || !s.includes(e)), e.layout = n, s;
}, yv = (e, t) => {
	let { layout: n } = e;
	return n ? vv(e, n, nv(n, t, pv(e))) : [];
}, bv = (e, t) => {
	let { layout: n } = e;
	return n ? vv(e, n, iv(n, t, pv(e))) : [];
}, xv = (e, t, n) => {
	e.layout &&= av(e.layout, t, n);
}, Sv = (e, t) => {
	let { layout: n } = e;
	return n ? vv(e, n, sv(n, t.columns, t.rows)) : [];
}, Cv = (e, t) => {
	let { layout: n } = e;
	return n ? vv(e, n, cv(n, t)) : [];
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
].join()).sort().join(";"), Nv = (e) => Tv.find((t) => !T_(e) && t.columns === e.columns && t.rows === e.rows && Mv(t.regions) === Mv(e.regions)), Pv = (e, t, n, r) => (e + n) / t * r - n, Fv = (e, { width: t, height: n, padding: r }, i) => e.regions.every((a) => {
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
	let t = ms(e.rules);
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
	let { dashboard: i, definitions: a } = e, { items: o } = i, c = ce(o, n.x, n.y, [t.id], e.enteredGroupId, e.measure, e.edge), l = s(o, t.id)?.parent, u = c && c.id !== l?.id ? Gl(i, [t], c.id, a) : void 0;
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
	if (!Am(e)) return;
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
}, Ty = (e, t, n) => e.find(({ id: e }) => e === t?.id) ?? (n ? e[0] : void 0), Ey = (e, t, n) => t.name.trim() ? t.name : Rm(e, n, t.language), Dy = (e, t, n) => ({
	...xm(t.language),
	...e,
	...Dm(t),
	name: Ey(e, t, n)
}), Oy = async (e, t, n, r, i) => {
	let { design: a } = await s_(e, t.file, n);
	return Dy(a, r, i);
}, ky = (e) => {
	switch (ig(e)) {
		case "entity_does_not_fit":
		case "too_many_choices": return A.starters.sourceDoesNotFit;
		case "entity_not_here": return A.starters.sourceNotHere;
		default: return V(e, A.app.createFailed);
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
	timeZone: bm(e),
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
		hourCycle: ym(n) === "12" ? "h12" : "h23"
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
			this.subscription = e, r_(this.connection, this.subject.deviceId, (t) => {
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
	let e = zh(), t = $y.source?.isPointer;
	return () => {
		e && ($y.source ? $y.source.moveTo(e, t) : e.focus({ preventScroll: !0 }));
	};
}, tb = class {
	constructor(e) {
		this.fromPointer = !1, this.lastInput = "key", this.onPointerDown = () => {
			this.fromPointer = !0, this.lastInput = "pointer";
		}, this.onKeyDown = () => {
			let e = zh();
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
}, ub = (e, t, n, r = gh(t.display, n)) => ({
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
	return t.deviceId ? _b(e, gh(t, [])) : e;
}, yb = (e, t) => !Sh(e, [t]) && e.palette === t.palette, bb = (e, t, n) => {
	let { display: r } = e.draft, i = t.find(({ id: e }) => e === r.deviceId), a = !n && t.length > 0;
	return (r.deviceId ? i !== void 0 && yb(r, i) : !a) ? e : {
		..._b(e, i ? ph(r, i) : gh(r, t)),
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
	let { display: t } = e, n = !Am(t);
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
}, Db = (e, t) => t === "redraw" ? Sb(e) : t === "look-again" ? e.step === "display" : t === "choose-sources" ? Cb(e) : Eb(e).some((e) => e.action === t && !e.isDisabled), Ob = (e) => og(e) ? {
	result: {
		type: "warning",
		text: A.guide.maybeSentHint
	},
	error: "",
	isSendUnsure: !0
} : { error: V(e, A.app.sendFailed) }, kb = ({ name: e }, { isListOld: t }) => {
	let { maybeStored: n, maybeStoredListOld: r } = A.guide;
	return {
		type: "warning",
		text: (t ? r : n)(e)
	};
}, Ab = ({ name: e }, t) => {
	let n = A.guide, r = V(t, A.app.createFailed), i = [n.notStored(e)];
	return cg(t) || i.push(n.reason(r)), {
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
		let t = await this.ask("reading", (t) => s_(t, e.file), ky);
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
		let n = this.ask("drawing", (e) => $g(e, t), (e) => V(e, A.app.previewFailed));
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
		let { prepared: t, error: n } = e, r = Rm(t, this.owner.dashboards(), t.language);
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
				if (n instanceof sg) {
					this.endUnsure(e), this.owner.tell(kb(t, n));
					return;
				}
				let r = V(n, A.app.createFailed), i = this.guide?.id === e;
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
			let e = await n_(n, t);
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
}, Rb = 2, U = (e, t) => t === "x" ? e.x : e.y, zb = (e, t) => t === "x" ? e.width : e.height, Bb = (e, t) => {
	let n = U(e, t), r = zb(e, t);
	return [
		n,
		n + r / 2,
		n + r
	];
}, Vb = (e, t, n) => {
	let r = [], i = (t, i, a) => {
		for (let o of Bb(t, n)) Bb(e, n).forEach((e, t) => {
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
	return t.siblings.forEach((e) => i(e, 5, "sibling")), i(t.parent, 8, "parent"), r.push(...Ub(e, t.siblings, n)), r.sort(Gb)[0];
}, Hb = (e, t, n) => U(e, n) < U(t, n) + zb(t, n) && U(t, n) < U(e, n) + zb(e, n), Ub = (e, t, n) => {
	let r = n === "x" ? "y" : "x", i = t.filter((t) => Hb(t, e, r)), a = [];
	for (let t of i) for (let r of i) {
		let i = U(r, n) - (U(t, n) + zb(t, n)) - zb(e, n);
		if (i < 0) continue;
		let o = U(t, n) + zb(t, n) + i / 2, s = Math.abs(o - U(e, n));
		s <= 8 && a.push({
			offset: Math.round(o - U(e, n)),
			distance: s,
			source: "spacing"
		});
	}
	return a;
}, Wb = (e) => e.distance - (e.source === "parent" ? Rb : 0), Gb = (e, t) => Wb(e) - Wb(t) || Number(t.source === "parent") - Number(e.source === "parent"), Kb = (e, t, n) => ({
	dx: qb(e, t, "x", n),
	dy: qb(e, t, "y", n)
}), qb = (e, t, n, r) => {
	let i = Vb(e, t, n), a = r?.[n];
	if (a) {
		let t = Bb(e, n)[a.own], r = Math.abs(a.line - t);
		if (r <= 12 && (!i || i.distance >= r)) return Math.round(a.line - t);
	}
	return r && (i?.source === "parent" && i.own !== void 0 && i.line !== void 0 ? r[n] = {
		own: i.own,
		line: i.line
	} : delete r[n]), i?.offset ?? 0;
}, Jb = (e, t, n) => {
	let r = [], i = (t, i, a) => {
		for (let o of Bb(t, n)) {
			let t = Math.abs(o - e);
			t <= i && r.push({
				offset: Math.round(o - e),
				distance: t,
				source: a
			});
		}
	};
	return t.siblings.forEach((e) => i(e, 5, "sibling")), i(t.parent, 8, "parent"), r;
}, Yb = (e, t, n) => {
	let [r, i] = n === "x" ? ["w", "e"] : ["n", "s"];
	if (t.includes(r)) return U(e, n);
	if (t.includes(i)) return U(e, n) + zb(e, n);
}, Xb = (e, t, n) => {
	let r = (r) => {
		let i = Yb(e, t, r);
		return i === void 0 ? 0 : Jb(i, n, r).sort(Gb)[0]?.offset ?? 0;
	};
	return {
		dx: r("x"),
		dy: r("y")
	};
}, Zb = .5, Qb = (e, t) => {
	let n = [], r = [...t.siblings, t.parent];
	for (let t of ["x", "y"]) {
		let i = t === "x" ? "y" : "x";
		for (let a of Bb(e, t)) {
			let o = r.filter((e) => Bb(e, t).some((e) => Math.abs(e - a) <= Zb));
			if (o.length === 0) continue;
			let s = [e, ...o].map((e) => [U(e, i), U(e, i) + zb(e, i)]);
			n.push({
				axis: t,
				position: a,
				from: Math.min(...s.map(([e]) => e)),
				to: Math.max(...s.map(([, e]) => e))
			});
		}
	}
	return tx(n);
}, $b = (e, t, n) => {
	let r = n === "x" ? "y" : "x", i = t.filter((t) => Hb(t, e, r)), a = (e) => U(e, n) + zb(e, n);
	return {
		before: i.filter((t) => a(t) <= U(e, n)).sort((e, t) => a(t) - a(e))[0],
		after: i.filter((t) => U(t, n) >= U(e, n) + zb(e, n)).sort((e, t) => U(e, n) - U(t, n))[0]
	};
}, ex = (e, t) => {
	let n = [];
	for (let r of ["x", "y"]) {
		let { before: i, after: a } = $b(e, t, r);
		if (!i || !a) continue;
		let o = U(i, r) + zb(i, r), s = U(a, r), c = U(e, r) - o, l = s - (U(e, r) + zb(e, r));
		if (Math.abs(c - l) > 3) continue;
		let u = r === "x" ? "y" : "x", d = U(e, u) + zb(e, u) / 2;
		n.push({
			axis: r,
			from: o,
			to: U(e, r),
			across: d
		}, {
			axis: r,
			from: U(e, r) + zb(e, r),
			to: s,
			across: d
		});
	}
	return n;
}, tx = (e) => e.filter((t, n) => e.findIndex((e) => e.axis === t.axis && Math.abs(e.position - t.position) <= Zb) === n), nx = 27720, rx = [
	{
		numerator: 1,
		denominator: 4
	},
	{
		numerator: 1,
		denominator: 3
	},
	{
		numerator: 1,
		denominator: 2
	},
	{
		numerator: 2,
		denominator: 3
	},
	{
		numerator: 3,
		denominator: 4
	}
], ix = (e) => "line" in e ? `${e.direction} ${e.line}` : `split ${e.newRegion}`, ax = (e, t) => t === "columns" ? e.width : e.height, ox = (e) => "line" in e ? e.line : 1, sx = (e, t) => {
	let [n] = e.pieces;
	return (e.direction === "columns" ? n.x : n.y) - e.start - t * (ox(e) - 1);
}, cx = ({ cells: e, layout: t }, n) => (n === "columns" ? e.slice(0, t.columns) : e.filter((e, n) => n % t.columns === 0)).map((e) => ax(e, n)), lx = (e, t) => ["columns", "rows"].every((n) => {
	let r = cx(e, n), i = e.layout.gap * (r.length - 1);
	return qe(r) + i === ax(t, n) - 2 * t.padding;
}), ux = (e, t, n, r) => {
	let i = new Set(e), a = [];
	for (let e of t) if (i.has(e.region)) {
		if (e.direction !== n) {
			i.add(e.newRegion);
			continue;
		}
		a.push(e), r && (i.delete(e.region), i.add(e.newRegion));
	}
	return {
		isBefore: r,
		regionIds: i,
		splits: a
	};
}, dx = (e, t) => {
	let { direction: n } = t, r = e.splits ?? [];
	if ("line" in t) {
		let { line: i } = t, a = e.regions.map(({ id: e, row: t, column: r, rowSpan: i, columnSpan: a }) => n === "columns" ? {
			id: e,
			start: r,
			end: r + a
		} : {
			id: e,
			start: t,
			end: t + i
		}), o = a.filter(({ end: e }) => e === i), s = a.filter(({ start: e }) => e === i);
		return [ux(o.map(({ id: e }) => e), r, n, !0), ux(s.map(({ id: e }) => e), r, n, !1)];
	}
	let i = r.findIndex(({ newRegion: e }) => e === t.newRegion), a = r.slice(i + 1);
	return [ux([r[i].region], a, n, !0), ux([t.newRegion], a, n, !1)];
}, fx = (e, t, n) => ({
	room: Math.max(0, e - t),
	need: {
		pixels: t,
		name: n
	}
}), px = ({ regions: e }, t, n, r, i) => {
	let a = e.filter(({ id: e }) => t.regionIds.has(e)).map((e) => {
		let t = ax(e, r), n = i(e.id), a = n ? ax(n, r) : 0;
		return a > 24 ? fx(t, a, n?.name) : fx(t, 24);
	});
	return a.push(fx(n, 24)), a.reduce((e, t) => t.room < e.room ? t : e);
}, mx = (e, t) => {
	let n = {
		numerator: ox(e),
		denominator: t
	}, r = rx.some(({ numerator: e, denominator: r }) => e * t === n.numerator * r), i = Je(n.numerator, t);
	return (r ? rx : [...rx, {
		numerator: n.numerator / i,
		denominator: t / i
	}]).map(({ numerator: t, denominator: n }) => ({
		numerator: t,
		denominator: n,
		position: Ye(e.available * t / n)
	})).sort((e, t) => e.position - t.position);
}, hx = (e, t, n) => {
	let { layout: r } = e, { direction: i, available: a } = t, o = sx(t, r.gap), s = "line" in t ? cx(e, i) : [o, a - o], c = ox(t), [l, u] = [s[c - 1], s[c]], [d, f] = dx(r, t), p = px(e, d, l, i, n), m = px(e, f, u, i, n);
	return {
		placed: e,
		divider: t,
		position: o,
		before: l,
		after: u,
		lowest: {
			position: o - p.room,
			need: p.need
		},
		highest: {
			position: o + m.room,
			need: m.need
		},
		stops: mx(t, s.length)
	};
}, gx = ({ lowest: e, highest: t }, n) => n < e.position ? e : n > t.position ? t : { position: n }, _x = (e, t, n) => {
	let r = (e) => Math.abs(e.position - t), [i] = e.stops.filter((t) => r(t) <= 8 && !gx(e, t.position).need).sort((e, t) => r(e) - r(t));
	return gx(e, n && i ? i.position : Math.round(t));
}, vx = (e, t, n, r) => {
	if (!r) return gx(e, t + n);
	let i = e.stops.filter((e) => (e.position - t) * n > 0);
	return gx(e, (n > 0 ? i[0] : i.at(-1))?.position ?? n * Infinity);
}, yx = ({ stops: e }, t) => e.find((e) => e.position === t), bx = (e) => {
	let t = e.reduce(Je);
	return e.map((e) => e / t);
}, xx = (e, t, { numerator: n, denominator: r }, i) => {
	let a = qe(e), o = i ? r / Je(a, r) : 1, s = Math.ceil(nx / a / o) * o, c = e.map((e) => e * s), l = qe(c.slice(0, t - 1)), u = l + c[t - 1] + c[t], d = Math.round(a * s * n / r);
	return c[t - 1] = d - l, c[t] = u - d, bx(c);
}, Sx = (e, t, n) => {
	let { placed: r, divider: i } = e, a = ox(i), { direction: o, available: s } = i, c = "line" in i, l = c ? O_(r.layout, o) : Cx(r.layout, i.newRegion)?.sizes ?? [1, 1], u = c ? cx(r, o) : [e.before, e.after], d = t - e.position;
	u[a - 1] += d, u[a] -= d;
	let f = yx(e, t), p = {
		numerator: t,
		denominator: s
	};
	return [...f ? [xx(l, a, f, !0)] : [], xx(l, a, p, !1)].find((e) => e.every((e) => e <= n)) ?? bx(u);
}, Cx = (e, t) => e.splits?.find((e) => e.newRegion === t), wx = ({ dividers: e, layout: t }, { newRegion: n, sizes: r }, i, a) => {
	let o = e.find((e) => "newRegion" in e && e.newRegion === n);
	if (!o) return r;
	let s = sx(o, t.gap), c = o.available - s, [l, u] = bx(i ? [s, c + a] : [s - a, c]);
	return [l, u];
}, Tx = (e, t, n) => {
	let r = t === "columns" ? "columnSizes" : "rowSizes", i = {
		...e,
		[r]: n
	};
	return n.every((e) => e === n[0]) && delete i[r], i;
}, Ex = (e, t, n) => {
	let { placed: r, divider: i } = e, { layout: a } = r, o = t - e.position;
	if (o === 0) return a;
	let s = Sx(e, t, n), c = /* @__PURE__ */ new Map();
	for (let { splits: e, isBefore: t } of dx(a, i)) for (let n of e) {
		let e = wx(r, n, t, o);
		c.set(n.newRegion, e);
	}
	"newRegion" in i && c.set(i.newRegion, [s[0], s[1]]);
	let l = "line" in i ? Tx(a, i.direction, s) : { ...a };
	return a.splits && (l.splits = a.splits.map((e) => ({
		...e,
		sizes: c.get(e.newRegion) ?? e.sizes
	}))), l;
}, Dx = ({ regions: e }, { direction: t }, n) => {
	let r = t === "columns", i = r ? n.height : n.width, a = e.filter((e) => r ? e.y === n.y && (e.x + e.width === n.x || e.x === n.x + n.width) : e.x === n.x && (e.y + e.height === n.y || e.y === n.y + n.height)).map((e) => r ? e.height : e.width);
	return Math.min(i, ...a) / 2;
}, Ox = (e, t) => e.pieces.map((n) => e.direction === "columns" ? {
	...n,
	x: n.x + t
} : {
	...n,
	y: n.y + t
}), kx = (e, t, n, r, i) => {
	let { layout: a, regions: o } = e;
	if ((a.splits?.length ?? 0) >= n) return { reason: "many" };
	if (!lx(e, t)) return { reason: "grid" };
	let s = o.find(({ id: e }) => e === r);
	if (!s) return;
	let c = i === "columns" ? s.width : s.height, l = 48 + a.gap;
	return c < l ? {
		reason: "small",
		pixels: c,
		needed: l
	} : void 0;
}, Ax = (e) => A.warnings.unknown(e.itemName, e.code), jx = (e) => {
	let t = A.warnings, { itemName: n, axis: r, excess: i, required: a, available: o } = e;
	if (r !== "width" && r !== "height") return Ax(e);
	switch (e.code) {
		case "content_overflow": return t.contentOverflow[r](n, i);
		case "below_minimum_size": return t.belowMinimumSize[r](n, a, o);
		case "text_overflow": return t.textOverflow[r](n, i);
	}
}, Mx = (e) => {
	let t = A.warnings;
	switch (e.code) {
		case "content_overflow":
		case "below_minimum_size":
		case "text_overflow": return e.partsDropped ? t.withDroppedParts(jx(e)) : jx(e);
		case "elements_dropped": return t.elementsDropped(e.itemName);
		case "frame_empty": return t.frameEmpty[e.axis]?.(e.itemName) ?? Ax(e);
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
		default: return Ax(e);
	}
}, Nx = (e) => JSON.stringify(e, [
	"code",
	"itemId",
	"axis",
	"field",
	"source",
	"url",
	"font"
]), Px = (e, t) => {
	let n = s(e.items, t);
	if (!n) return;
	let { parent: r } = n;
	return r ? {
		x: 0,
		y: 0,
		width: r.width,
		height: r.height
	} : pn(e);
}, Fx = (e, t, n, r) => {
	let i = s(e.items, t), a = Px(e, t);
	if (!i || !a || i.item.locked) return;
	let o = C(i.item, r), c = ot(n, "lt"), l = a.x + (a.width - o.width) * c.x, u = a.y + (a.height - o.height) * c.y;
	w(i.item, Math.round(l - o.x), Math.round(u - o.y)), gn(i.item, e.display);
}, Ix = .5, Lx = (e, t) => e.x >= -.5 && e.y >= -.5 && e.x + e.width <= t.width + Ix && e.y + e.height <= t.height + Ix, Rx = (e, t) => e.x >= t.width || e.y >= t.height || e.x + e.width <= 0 || e.y + e.height <= 0, zx = (e, t) => e.width >= t.width && e.height >= t.height, Bx = (e, t, n) => {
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
}, Vx = (e, t) => {
	let n = t.itemBounds[e.id];
	if (!n || n.width <= 0 || n.height <= 0) return;
	let r = Qu(e);
	if (r === 0) return n;
	let i = t.itemPivots?.[e.id];
	return Bx(n, ed(n, i && {
		pivot: i,
		box: n
	}), r);
}, Hx = (e) => e.kind === "primitive" && e.primitive.type === "debug_grid", Ux = (e, t) => r(e) && t?.kind === "container" && (e.width !== t.width || e.height !== t.height), Wx = (e, n, r, i) => {
	let a = (t) => Lx(t, e.display) ? !Lx(t, n) : !Rx(t, e.display) && Rx(t, n), o = (e, r) => e.flatMap((e, s) => {
		if (Hx(e)) return [];
		let c = Vx(e, i), l = c !== void 0 && a(c), u = l ? [e.name.trim() || e.id] : [], d = r[s];
		if (!t(e) || Ux(e, d) || l && Rx(c, n)) return u;
		let f = d?.kind === "container" ? d.children : [];
		return [...u, ...o(e.children, f)];
	});
	return o(e.items, r);
}, Gx = (e, t, n) => {
	let r = xo[n].map(({ value: e }) => e), i = e.map(({ source: e }) => [e, t[e]]).filter(([, e]) => r.includes(e));
	return {
		...Tg(e),
		...Object.fromEntries(i)
	};
}, Kx = ({ outside: e, moved: t }) => {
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
}, qx = (e) => e.colors.length > 0 || Kx(e).length > 0, Jx = async (e, { display: t }, { content: n, colorsToMap: r, moved: i }, a) => {
	let o = {
		of: e,
		colors: e.display.palette === t.palette ? [] : r,
		outside: [],
		moved: i
	};
	if (e.mode === "basic" || zx(t, e.display)) return o;
	let s = await a(e), c = s && Wx(e, t, n.items, s);
	return {
		...o,
		outside: c
	};
}, Yx = async (e, t, n) => {
	let { now: r, draw: i, agreed: a } = n, o = r();
	if (!o) return;
	if (!Ch(o.display, t.display)) return { content: {} };
	let s = a !== void 0 && Bm(a.of, o), c = await Wg(e, {
		...o,
		...t
	}, s ? a.colorMap : void 0);
	if (!r()) return;
	let l = s ? void 0 : await Jx(o, t, c, i), u = r();
	if (!u) return;
	if (!Bm(o, u)) return Yx(e, t, n);
	let { content: d } = c;
	return l && qx(l) ? {
		content: d,
		review: l
	} : { content: d };
}, Xx = (e) => {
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
}, Zx = (e) => Xx(e).length > 0 || e.webAddresses.length > 0, Qx = /* @__PURE__ */ new Set([
	"dashboard_changed",
	"not_found",
	"version_not_found"
]), $x = async (e, t, n) => {
	if (Qx.has(ig(n) ?? "")) try {
		let n = await Kg(e, t);
		return "dashboard" in n ? {
			kind: "newer",
			dashboard: n.dashboard
		} : {
			kind: "broken",
			dashboard: n.brokenDashboard
		};
	} catch (e) {
		if (ig(e) === "not_found") return { kind: "deleted" };
		throw e;
	}
}, eS = (e, t) => ig(e) === "version_not_kept" ? A.versions.notKept : V(e, t), tS = (e, t) => e.some(({ id: e }) => e === t.id) ? e.map((e) => e.id === t.id ? t : e) : [...e, t], nS = (e, t) => e.filter(({ id: e }) => e !== t), rS = ({ dashboards: e, brokenDashboards: t }, n) => ({
	dashboards: tS(e, n),
	brokenDashboards: nS(t, n.id)
}), iS = (e, t, n) => {
	if (n.kind === "newer") return rS(e, n.dashboard);
	let { dashboards: r, brokenDashboards: i } = e;
	return {
		dashboards: nS(r, t),
		brokenDashboards: n.kind === "broken" ? tS(i, n.dashboard) : nS(i, t)
	};
}, aS = (e, { id: t, createdAt: n, updatedAt: r }) => ({
	...e,
	id: t,
	createdAt: n,
	updatedAt: r
}), oS = (e, t, n) => ({
	...aS(e, n),
	name: n.name === t.name ? e.name : n.name
}), sS = (e, t, n) => e.updatedAt === t.updatedAt ? aS(oS(n, t, e), n) : e, W = M`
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
`, G = M`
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
`, cS = M`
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
`, lS = M`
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
`, uS = M`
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
`, dS = M`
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
`, fS = M`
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
`, pS = M`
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
`, mS = (e, t) => typeof t == "object" && t && !Array.isArray(t) ? Object.fromEntries(Object.entries(t).sort(([e], [t]) => e < t ? -1 : 1)) : t, hS = (e) => JSON.stringify(e, mS), gS = "opendisplay-studio-dashboard", _S = 2, vS = (e) => {
	let { name: t, mode: n, language: r, timeFormat: i, layout: a, items: o } = e;
	return {
		format: gS,
		version: _S,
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
}, yS = (e) => Xh(vS(e)), bS = (e) => new File([e], "dashboard.yaml", { type: "application/yaml" }), xS = (e, t, n) => {
	let { dashboard: r } = vS({
		...t,
		name: n
	});
	return Uc(e) && hS(e.dashboard) === hS(r);
}, SS = (e, t) => gm(hm(e, e.rotation), hm(t, t.rotation)), CS = (e, t, n) => {
	let { deviceId: r, profileId: i } = e.display, a = SS(e.display, t.display);
	return e.display = {
		...t.display,
		deviceId: r
	}, a || (e.display.deviceId = null, t.display.profileId === i && (e.display.profileId = "custom")), t.name !== n.trim() && (e.name = t.name), e.language = t.language ?? e.language, e.items = t.items, t.timeFormat ? e.timeFormat = t.timeFormat : delete e.timeFormat, t.layout ? e.layout = t.layout : delete e.layout, e;
}, wS = (e, t) => {
	let n = new Map(t.map(({ id: e, uses: t }) => [e, t]));
	return e.filter(({ id: e, uses: t }) => !t.every((t) => n.get(e)?.includes(t)));
}, TS = (e) => ({
	missingWidgets: [],
	missingFonts: [],
	webAddresses: e,
	gridLost: !1
}), ES = (e) => {
	switch (ig(e)) {
		case "file_is_basic":
		case "file_is_advanced": return A.app.modeIsFixed;
		case "address_stays": return A.yaml.addressStays;
		default: return Ig(e);
	}
}, DS = (e) => ({
	message: ES(e),
	line: e instanceof Zh ? e.line : void 0
}), OS = (e) => hS(e) ?? "", kS = (e, t) => `${e}@${t}`, AS = (e, t) => e.length === 0 ? [] : [e.slice(0, t), ...AS(e.slice(t), t)], jS = class {
	constructor() {
		this.catalog = [], this.seen = /* @__PURE__ */ new Map(), this.answers = /* @__PURE__ */ new Map();
	}
	useCatalog(e) {
		this.catalog = e, this.answers = /* @__PURE__ */ new Map();
		for (let t of e) this.seen.set(kS(t.id, t.version), t);
	}
	definitionOf({ type: e, version: t }) {
		return this.catalog.find(({ id: t }) => t === e) && this.seen.get(kS(e, t));
	}
	outdated(e) {
		let t = /* @__PURE__ */ new Map();
		for (let { items: n } of e) for (let e of l(n)) {
			if (e.kind !== "widget" || !this.isOutdated(e.widget)) continue;
			let n = OS(e.widget);
			this.answerFor(n) || t.set(n, e.widget);
		}
		return [...t.values()];
	}
	unasked(e) {
		return this.outdated(e).filter((e) => !this.answers.has(OS(e)));
	}
	async ask(e, t) {
		let { answers: n } = this;
		for (let t of e) n.set(OS(t), void 0);
		let r = AS(e, 256);
		return (await Promise.allSettled(r.map(async (e) => {
			let r = await t(e);
			e.forEach((e, t) => n.set(OS(e), r[t]));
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
		return this.outdated([e]).map((e) => this.answers.get(OS(e))?.error).find((e) => e !== void 0);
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
		let t = this.answerFor(OS(e.widget));
		return t ? {
			...e,
			widget: structuredClone(t)
		} : e;
	}
}, MS = rp(class extends ip {
	constructor(e) {
		if (super(e), e.type !== np.ATTRIBUTE || e.name !== "class" || e.strings?.length > 2) throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.");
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
		return Mf;
	}
}), { I: NS } = Kf, PS = (e) => e, FS = (e) => e.strings === void 0, IS = () => document.createComment(""), LS = (e, t, n) => {
	let r = e._$AA.parentNode, i = t === void 0 ? e._$AB : t._$AA;
	if (n === void 0) n = new NS(r.insertBefore(IS(), i), r.insertBefore(IS(), i), e, e.options);
	else {
		let t = n._$AB.nextSibling, a = n._$AM, o = a !== e;
		if (o) {
			let t;
			n._$AQ?.(e), n._$AM = e, n._$AP !== void 0 && (t = e._$AU) !== a._$AU && n._$AP(t);
		}
		if (t !== i || o) {
			let e = n._$AA;
			for (; e !== t;) {
				let t = PS(e).nextSibling;
				PS(r).insertBefore(e, i), e = t;
			}
		}
	}
	return n;
}, RS = (e, t, n = e) => (e._$AI(t, n), e), zS = {}, BS = (e, t = zS) => e._$AH = t, VS = (e) => e._$AH, HS = (e) => {
	e._$AR(), e._$AA.remove();
}, US = rp(class extends ip {
	constructor() {
		super(...arguments), this.key = P;
	}
	render(e, t) {
		return this.key = e, t;
	}
	update(e, [t, n]) {
		return t !== this.key && (BS(e), this.key = t), n;
	}
}), WS = (e, t, n) => n?.absolute ? {
	x: n.x,
	y: n.y,
	width: n.width,
	height: n.height
} : p(C(e, n), t), GS = (e, t) => e.arranged ? ie(e, t) : WS(e.item, e.offset, t(e.item)), KS = (e, t) => e.arranged && (t.width <= 0 || t.height <= 0), qS = (e, t, n) => t.flatMap((t) => {
	let r = s(e.items, t);
	return r ? [{
		original: structuredClone(r.item),
		offset: r.offset,
		measured: n(r.item)
	}] : [];
}), JS = (e) => Oc(e.map((e) => p(C(e.original, e.measured), e.offset))), YS = (e, t, n, r) => p(C(t, n && e.kind === "primitive" && t.kind === "primitive" ? kt(e.primitive, t.primitive, n) : n), r), XS = (e, t, n, r, i, a, o) => {
	let s = a.offset ?? {
		x: 0,
		y: 0
	}, c = (r, o, s) => Cn(e, {
		mode: "resize",
		handle: t,
		shiftKey: n
	}, r, o, i, {
		...a,
		snapEnabled: s
	}), l = (t) => YS(e, t, a.measured, s), u = c(r.dx, r.dy, a.snapEnabled);
	if (!o || !a.snapEnabled) return {
		item: u,
		guides: []
	};
	let d = l(u), f = Xb(d, t, o);
	if (f.dx === 0 && f.dy === 0) return {
		item: u,
		guides: Qb(d, o)
	};
	let p = l(e), m = (e) => (Yb(d, t, e) ?? 0) - (Yb(p, t, e) ?? 0), h = c(m("x") + f.dx, m("y") + f.dy, !1);
	return {
		item: h,
		guides: Qb(l(h), o)
	};
}, ZS = (e, t, n, r) => {
	let i = s(e.items, n);
	if (!i) return;
	let a = i.parent?.id, o = ne(e.items).filter((e) => e.parent?.id === a).filter((e) => !e.item.hidden).filter((e) => !t.includes(e.item.id)).map((e) => p(C(e.item, r(e.item)), e.offset)), c = i.parent ? QS(e, i.parent.id) : pn(e);
	return c ? {
		siblings: o,
		parent: c
	} : void 0;
}, QS = (e, n) => {
	let r = s(e.items, n);
	return r && t(r.item) ? p(C(r.item), r.offset) : void 0;
}, $S = (e, t, n, r, i, a, o, s) => {
	let c = e.find((e) => e.original.id === t);
	if (!c) return [];
	let l = Cn(c.original, { mode: "move" }, n, r, i, {
		snapEnabled: a,
		offset: c.offset,
		measured: c.measured
	}), u = C(c.original, c.measured), d = C(l, c.measured), f = d.x - u.x, p = d.y - u.y;
	if (o && a && !c.original.locked) {
		let t = JS(e), i = Kb({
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
}, eC = (e, t, n) => {
	let r = e.flatMap((e) => {
		let n = t.find((t) => t.id === e.original.id);
		return n ? [p(C(n, e.measured), e.offset)] : [];
	});
	return r.length > 0 ? Qb(Oc(r), n) : [];
}, tC = (e, t, n) => {
	let r = e.flatMap((e) => {
		let n = t.find((t) => t.id === e.original.id);
		return n ? [p(C(n, e.measured), e.offset)] : [];
	});
	return r.length > 0 ? ex(Oc(r), n.siblings) : [];
}, nC = (e, t, n) => {
	let r = ne(e.items).find((e) => e.item.id === t);
	return r && GS(r, n);
}, rC = (e, t, n) => {
	let r = t.flatMap((t) => nC(e, t, n) ?? []);
	return r.length > 0 ? Oc(r) : void 0;
}, iC = (e, n, r, i) => {
	let a = r ? s(e.items, r)?.item : void 0, o = a && t(a) ? a.id : void 0;
	return ne(e.items).filter((e) => (e.parent?.id ?? void 0) === o).filter((e) => !e.item.hidden).filter((e) => {
		let t = GS(e, i);
		return !t || KS(e, t) ? !1 : h(t, n);
	}).map((e) => e.item.id);
}, aC = (e, t) => ({
	x: Math.min(e.x, t.x),
	y: Math.min(e.y, t.y),
	width: Math.abs(t.x - e.x),
	height: Math.abs(t.y - e.y)
}), oC = (e) => {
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
}, sC = (e, t, n) => {
	let r = /* @__PURE__ */ new Map();
	for (let i = t; i <= n; i++) r.set(e[i], i);
	return r;
}, cC = rp(class extends ip {
	constructor(e) {
		if (super(e), e.type !== np.CHILD) throw Error("repeat() can only be used in text expressions");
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
		let i = VS(e), { values: a, keys: o } = this.dt(t, n, r);
		if (!Array.isArray(i)) return this.ut = o, a;
		let s = this.ut ??= [], c = [], l, u, d = 0, f = i.length - 1, p = 0, m = a.length - 1;
		for (; d <= f && p <= m;) if (i[d] === null) d++;
		else if (i[f] === null) f--;
		else if (s[d] === o[p]) c[p] = RS(i[d], a[p]), d++, p++;
		else if (s[f] === o[m]) c[m] = RS(i[f], a[m]), f--, m--;
		else if (s[d] === o[m]) c[m] = RS(i[d], a[m]), LS(e, c[m + 1], i[d]), d++, m--;
		else if (s[f] === o[p]) c[p] = RS(i[f], a[p]), LS(e, i[d], i[f]), f--, p++;
		else if (l === void 0 && (l = sC(o, p, m), u = sC(s, d, f)), l.has(s[d])) {
			if (l.has(s[f])) {
				let t = u.get(o[p]), n = t === void 0 ? null : i[t];
				if (n === null) {
					let t = LS(e, i[d]);
					RS(t, a[p]), c[p] = t;
				} else c[p] = RS(n, a[p]), LS(e, i[d], n), i[t] = null;
				p++;
			} else HS(i[f]), f--;
		} else HS(i[d]), d++;
		for (; p <= m;) {
			let t = LS(e, c[m + 1]);
			RS(t, a[p]), c[p++] = t;
		}
		for (; d <= f;) {
			let e = i[d++];
			e !== null && HS(e);
		}
		return this.ut = o, BS(e, c), Mf;
	}
});
//#endregion
//#region \0@oxc-project+runtime@0.146.0/helpers/esm/decorate.js
function K(e, t, n, r) {
	var i = arguments.length, a = i < 3 ? t : r === null ? r = Object.getOwnPropertyDescriptor(t, n) : r, o;
	if (typeof Reflect == "object" && typeof Reflect.decorate == "function") a = Reflect.decorate(e, t, n, r);
	else for (var s = e.length - 1; s >= 0; s--) (o = e[s]) && (a = (i < 3 ? o(a) : i > 3 ? o(t, n, a) : o(t, n)) || a);
	return i > 3 && a && Object.defineProperty(t, n, a), a;
}
//#endregion
//#region src/ods-divider-layer.ts
var lC = 3, uC = {
	columns: {
		ArrowLeft: -1,
		ArrowRight: 1
	},
	rows: {
		ArrowUp: -1,
		ArrowDown: 1
	}
}, dC = (e, t) => e === t || JSON.stringify(e) === JSON.stringify(t), fC = class extends F {
	constructor(...e) {
		super(...e), this.widgets = [], this.maxSize = 0, this.focusedKey = "", this.plans = /* @__PURE__ */ new Map(), this.wasActive = !1, this.needOf = (e) => {
			let t = fv(this.dashboard, e), n = this.widgets.find(({ id: e }) => e === t?.widget.type);
			return t && n ? {
				name: t.name,
				...n.layout.minSize
			} : void 0;
		}, this.cancelDragOnEscape = (e) => {
			e.key !== "Escape" || !this.move?.isDrag || (e.preventDefault(), this.cancelDrag());
		};
	}
	static {
		this.styles = [W, M`
      :host {
        --grip: calc(12px * var(--ui, 1));
        position: absolute;
        inset: 0;
        pointer-events: none;
      }
      .divider {
        position: absolute;
        inset: 0;
        outline: none;
      }
      .piece {
        position: absolute;
        pointer-events: auto;
        touch-action: none;
      }
      .columns .piece {
        min-width: var(--grip);
        transform: translateX(-50%);
        cursor: col-resize;
      }
      .rows .piece {
        min-height: var(--grip);
        transform: translateY(-50%);
        cursor: row-resize;
      }
      .line,
      .handle,
      .stop {
        position: absolute;
        transform: translate(-50%, -50%);
      }
      .columns .line,
      .columns .handle,
      .columns .stop {
        top: var(--handle-at);
        left: 50%;
      }
      .rows .line,
      .rows .handle,
      .rows .stop {
        top: 50%;
        left: var(--handle-at);
      }
      .handle {
        border-radius: 999px;
        background: var(--studio-accent);
      }
      .columns .handle {
        width: calc(4px * var(--ui, 1));
        height: min(calc(28px * var(--ui, 1)), var(--handle-at));
      }
      .rows .handle {
        width: min(calc(28px * var(--ui, 1)), var(--handle-at));
        height: calc(4px * var(--ui, 1));
      }
      /* The whole line shows which regions move with it. */
      .line {
        background: var(--studio-accent);
        opacity: 0;
      }
      .columns .line {
        top: 50%;
        width: calc(4px * var(--ui, 1));
        height: 100%;
      }
      .rows .line {
        left: 50%;
        width: 100%;
        height: calc(4px * var(--ui, 1));
      }
      .divider:hover .line,
      .divider:focus .line,
      .divider.dragged .line {
        opacity: 1;
      }
      .divider:focus-visible .line {
        outline: calc(2px * var(--ui, 1)) solid var(--studio-text);
        outline-offset: calc(1px * var(--ui, 1));
      }
      .stop,
      .status {
        padding: calc(4px * var(--ui, 1)) calc(10px * var(--ui, 1));
        border-radius: calc(12px * var(--ui, 1));
        font-size: calc(12px * var(--ui, 1));
      }
      .stop {
        background: var(--studio-accent);
        color: var(--studio-on-accent, #fff);
        white-space: nowrap;
      }
      /* At the top, because the zoom bar can cover the bottom of the display. */
      .status {
        position: absolute;
        z-index: 3;
        top: calc(8px * var(--ui, 1));
        left: 50%;
        box-sizing: border-box;
        width: max-content;
        max-width: calc(100% - 16px * var(--ui, 1));
        overflow-wrap: anywhere;
        text-align: center;
        background: var(--studio-text);
        color: var(--studio-surface);
        transform: translateX(-50%);
      }
      /* It stays there for screen readers, which only tell what changes in it. */
      .status:empty {
        opacity: 0;
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("keydown", this.cancelDragOnEscape, !0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), window.removeEventListener("keydown", this.cancelDragOnEscape, !0), this.cancelDrag();
	}
	willUpdate(e) {
		e.has("dashboard") && this.endOutdatedMove(), (e.has("placed") || e.has("dashboard") || e.has("widgets")) && (this.plans = new Map(this.placed.dividers.map((e) => [ix(e), hx(this.placed, e, this.needOf)])));
	}
	updated() {
		let e = this.activeKey !== "";
		e !== this.wasActive && (this.wasActive = e, H(this, "divider-active", { active: e }));
	}
	get activeKey() {
		return this.move?.isDrag ? this.move.key : this.focusedKey;
	}
	isStillOf({ layout: e, items: t, display: n }) {
		let { dashboard: r } = this;
		return dC(e, r.layout) && dC(t, r.items) && dC(n, r.display);
	}
	endOutdatedMove() {
		this.pressedOn && !this.isStillOf(this.pressedOn) && this.cancelDrag();
		let { move: e } = this;
		if (!e || e.isDrag) return;
		let t = {
			...e.from,
			layout: e.layout
		};
		this.isStillOf(t) || (this.move = void 0);
	}
	planFor(e) {
		return this.move?.key === e ? this.move.plan : dC(this.placed.layout, this.dashboard.layout) ? this.plans.get(e) : void 0;
	}
	positionNow(e, t) {
		return this.move?.key === e ? this.move.position : t.position;
	}
	moveOf(e, t, { position: n, need: r }, i) {
		return {
			key: e,
			plan: t,
			position: n,
			need: r,
			layout: Ex(t, n, this.maxSize),
			from: this.move?.key === e ? this.move.from : this.dashboard,
			isDrag: i
		};
	}
	onKeyDown(e, t) {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		let n = uC[t.direction][e.key];
		if (!n) return;
		e.preventDefault();
		let r = ix(t), i = this.planFor(r);
		if (!i || this.move?.isDrag) return;
		let a = this.positionNow(r, i), o = vx(i, a, n, e.shiftKey);
		if (this.move = this.moveOf(r, i, o, !1), o.position === a) return;
		let { layout: s } = this.move, c = {
			divider: r,
			isHeld: e.repeat
		};
		H(this, "divider-move", {
			layout: s,
			press: c
		});
	}
	onPointerDown(e, t) {
		if (e.button !== 0 || this.movesView(e)) return;
		let n = ix(t), r = this.planFor(n);
		if (!r) return;
		let i = this.positionNow(n, r);
		e.currentTarget instanceof Element && e.currentTarget.setPointerCapture(e.pointerId), this.stopGesture?.(), this.pressedOn = this.dashboard, this.stopGesture = oC({
			origin: e,
			threshold: lC,
			onActivate: () => {
				this.move = {
					...this.moveOf(n, r, { position: i }, !0),
					from: this.dashboard
				};
			},
			onMove: (n) => {
				let a = i + this.distance(e, n, t), o = n.altKey || n.ctrlKey || n.metaKey;
				this.dragTo(_x(r, a, !o));
			},
			onEnd: (e, t) => {
				this.pressedOn = void 0, t && this.drop();
			},
			onCancel: () => this.cancelDrag()
		});
	}
	distance(e, t, { direction: n }) {
		let r = this.getBoundingClientRect().width / this.offsetWidth;
		return (n === "columns" ? t.clientX - e.clientX : t.clientY - e.clientY) / r;
	}
	dragTo(e) {
		let { move: t } = this;
		t?.isDrag && (this.move = this.moveOf(t.key, t.plan, e, !0), e.position !== t.position && H(this, "divider-drag", { layout: this.move.layout }));
	}
	drop() {
		let { move: e } = this;
		if (!e?.isDrag) return;
		let { layout: t, from: n } = e;
		if (dC(t, n.layout)) {
			this.cancelDrag();
			return;
		}
		this.move = {
			...e,
			isDrag: !1,
			need: void 0
		}, H(this, "divider-move", { layout: t });
	}
	cancelDrag() {
		this.stopGesture?.(), this.stopGesture = void 0, this.pressedOn = void 0, this.move?.isDrag && (this.move = void 0, H(this, "divider-drag", {}));
	}
	labelOf(e) {
		let { betweenColumns: t, betweenRows: n, betweenRegions: r } = A.basic;
		if ("line" in e) return (e.direction === "columns" ? t : n)(e.line, e.line + 1);
		let { layout: i } = this.placed, a = x_(i), o = i.splits?.find(({ newRegion: t }) => t === e.newRegion);
		return r(V_(a.indexOf(o?.region ?? "")), V_(a.indexOf(e.newRegion)));
	}
	valueText({ divider: e, before: t, after: n, position: r }, i) {
		let { leftAndRight: a, aboveAndBelow: o } = A.basic, s = e.direction === "columns" ? a : o, c = i - r;
		return s(t + c, n - c);
	}
	pieceStyle(e, t, n) {
		let { x: r, y: i, width: a, height: o } = t, s = e.direction === "columns", c = Dx(this.placed, e, e.pieces[n]);
		return {
			left: `${s ? r + a / 2 : r}px`,
			top: `${s ? i : i + o / 2}px`,
			width: `${a}px`,
			height: `${o}px`,
			"--handle-at": `${c}px`
		};
	}
	renderStop(e, t) {
		let n = yx(e, t);
		return n ? N`
      <span class="stop">${n.numerator}/${n.denominator}</span>
    ` : P;
	}
	renderDivider(e) {
		let t = ix(e), n = this.move?.key === t ? this.move : void 0, r = n?.plan ?? this.plans.get(t);
		if (!r) return;
		let i = n?.position ?? r.position, a = Ox(e, i - sx(e, this.placed.layout.gap)), o = t === this.activeKey;
		return N`
      <div
        class="divider ${e.direction} ${n?.isDrag ? "dragged" : ""}"
        role="separator"
        tabindex="0"
        aria-label=${this.labelOf(e)}
        aria-orientation=${e.direction === "columns" ? "vertical" : "horizontal"}
        aria-valuemin=${r.lowest.position}
        aria-valuemax=${r.highest.position}
        aria-valuenow=${i}
        aria-valuetext=${this.valueText(r, i)}
        @keydown=${(t) => this.onKeyDown(t, e)}
        @focus=${() => this.onFocus(t)}
        @blur=${this.onBlur}
      >
        ${a.map((t, n) => N`
            <div
              class="piece"
              style=${B(this.pieceStyle(e, t, n))}
              @pointerdown=${(t) => this.onPointerDown(t, e)}
            >
              <span class="line"></span>
              <span class="handle"></span>
              ${o && n === 0 ? this.renderStop(r, i) : P}
            </div>
          `)}
      </div>
    `;
	}
	onFocus(e) {
		this.focusedKey = e;
	}
	onBlur() {
		this.focusedKey = "", this.move?.need && (this.move = {
			...this.move,
			need: void 0
		});
	}
	needMessage() {
		let e = this.move?.need;
		if (!e) return "";
		let { widgetNeeds: t, partNeeds: n } = A.basic;
		return e.name === void 0 ? n(e.pixels) : t(e.name, e.pixels);
	}
	render() {
		return N`
      ${cC(this.placed.dividers, ix, (e) => this.renderDivider(e))}
      <div class="status" role="status">${this.needMessage()}</div>
    `;
	}
};
K([L({ attribute: !1 })], fC.prototype, "dashboard", void 0), K([L({ attribute: !1 })], fC.prototype, "placed", void 0), K([L({ attribute: !1 })], fC.prototype, "widgets", void 0), K([L({ type: Number })], fC.prototype, "maxSize", void 0), K([L({ attribute: !1 })], fC.prototype, "movesView", void 0), K([R()], fC.prototype, "move", void 0), K([R()], fC.prototype, "focusedKey", void 0), fC = K([I("ods-divider-layer")], fC);
//#endregion
//#region src/ods-region-layer.ts
var pC = 4, mC = 64, hC = 56, gC = (e, t) => e?.row === t?.row && e?.column === t?.column && e?.partId === t?.partId, _C = ({ partId: e, row: t, column: n }) => e ?? `${t},${n}`, vC = (e) => ({
	left: `${e.x}px`,
	top: `${e.y}px`,
	width: `${e.width}px`,
	height: `${e.height}px`
}), q = class extends F {
	constructor(...e) {
		super(...e), this.widgets = [], this.step = "layout", this.zoom = 1, this.selectedRegionId = "", this.moveMessage = "", this.showsPixels = !1, this.suppressClick = !1, this.hadFocus = !1, this.onKeyDown = (e) => {
			e.key === "Escape" && this.corner && this.stopJoining();
		}, this.cancelDragOnEscape = (e) => {
			e.key !== "Escape" || !this.drag || (e.preventDefault(), this.cancelDrag());
		};
	}
	static {
		this.styles = [W, M`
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
        white-space: nowrap;
      }
      /* In a small region the size that changes counts more than the letter. */
      .cramped .letter {
        display: none;
      }
      .cramped .size {
        line-height: 1;
      }
      .upright .size {
        writing-mode: vertical-rl;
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
      /* At the top, because the zoom bar can cover the bottom of the display. */
      .status {
        position: absolute;
        z-index: 3;
        top: calc(8px * var(--ui, 1));
        left: 50%;
        box-sizing: border-box;
        width: max-content;
        max-width: calc(100% - 16px * var(--ui, 1));
        padding: calc(4px * var(--ui, 1)) calc(10px * var(--ui, 1));
        border-radius: calc(12px * var(--ui, 1));
        background: var(--studio-text);
        color: var(--studio-surface);
        font-size: calc(12px * var(--ui, 1));
        overflow-wrap: anywhere;
        text-align: center;
        transform: translateX(-50%);
      }
      /* It stays there for screen readers, which only tell what changes in it. */
      .status.idle {
        opacity: 0;
      }
      .cancel {
        position: static;
        margin-inline-start: calc(6px * var(--ui, 1));
        border: 0;
        color: inherit;
        font: inherit;
        font-weight: 700;
        text-decoration: underline;
        /* It can appear under the pointer, where the second press of a double click is
           still meant for the region below it. */
        animation: let-press-through 500ms;
      }
      @keyframes let-press-through {
        from,
        to {
          pointer-events: none;
        }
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
		(e.has("step") || this.gridChanged(e.get("dashboard"))) && this.stopJoining(), e.has("step") && this.cancelDrag(), this.showsDividers || (this.showsPixels = !1), this.framesMatchLayout() && (this.placed = this.dashboard);
		let t = this.shadowRoot?.activeElement;
		this.hadFocus = t?.matches(".cell, .cancel") ?? !1;
	}
	keepFocusOnRegion(e) {
		if (!this.hadFocus || this.shadowRoot?.activeElement && !this.gridChanged(e)) return;
		let t = [...this.renderRoot.querySelectorAll(".cell")].find(({ dataset: e }) => e.region === this.selectedRegionId);
		t && this.focusSource.moveTo(t);
	}
	updated(e) {
		if (this.refreshTarget(), this.keepFocusOnRegion(e.get("dashboard")), !e.has("selectedRegionId")) return;
		let t = this.shadowRoot?.activeElement, n = this.renderRoot.querySelector(".slot.selected");
		t?.matches(".slot") && n && t !== n && this.focusSource.moveTo(n);
	}
	framesMatchLayout() {
		let { frames: e, layout: t } = this;
		if (!e || !t) return !1;
		let n = new Set(e.regions.map((e) => e.id)), r = x_(t);
		return e.cells.length === t.columns * t.rows && n.size === r.length && r.every((e) => n.has(e));
	}
	gridChanged(e) {
		return e ? JSON.stringify(e.layout) !== JSON.stringify(this.layout) : !1;
	}
	get layout() {
		return this.dashboard.layout;
	}
	hoverTarget(e) {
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
	get joining() {
		if (!(!this.corner || !this.hover)) return J_(this.corner, this.hover);
	}
	isInJoin(e) {
		let t = this.joining;
		return gC(this.corner, this.hover) ? gC(this.corner, e) : t !== void 0 && Q_(e, t);
	}
	isInJoinedRegion(e, t) {
		let n = q_(t, e);
		return n !== void 0 && (n.rowSpan > 1 || n.columnSpan > 1);
	}
	joinIsInvalid(e) {
		let t = this.joining;
		return !t || gC(this.corner, this.hover) ? !1 : !tv(e, t);
	}
	regionIdAt(e, t) {
		return e.partId ?? q_(t, e)?.id;
	}
	onTargetClick(e, t) {
		if (!this.framesMatchLayout()) return;
		if (!this.corner) {
			let n = this.regionIdAt(e, t);
			this.dividers?.cancelDrag(), this.corner = e, n && H(this, "region-select", { regionId: n });
			return;
		}
		let n = J_(this.corner, e);
		if (gC(this.corner, e)) {
			this.stopJoining();
			return;
		}
		tv(t, n) && (this.stopJoining(), H(this, "regions-merge", { rectangle: n }));
	}
	onTargetDoubleClick(e, t) {
		if (!this.framesMatchLayout()) return;
		let n = q_(t, e), r = this.regionIdAt(e, t);
		n && r && rv(t, n) && (this.stopJoining(), H(this, "region-break-up", { regionId: r }));
	}
	cancelDrag() {
		this.drag || this.stopGesture?.(), this.drag = void 0, this.dividers?.cancelDrag();
	}
	onSlotPointerDown(e, t) {
		e.button !== 0 || this.movesView(e) || (this.stopGesture?.(), this.stopGesture = oC({
			origin: e,
			threshold: pC,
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
		let n = Rh(e.clientX, e.clientY);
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
		n && H(this, "region-move", {
			itemId: t.itemId,
			regionId: n
		});
	}
	onSlotClick(e) {
		if (this.suppressClick) return;
		let { layout: t } = this;
		!t || !x_(t).includes(e) || H(this, "region-select", { regionId: e });
	}
	renderTarget({ target: e, frame: t, label: n }, r) {
		let i = this.isInJoin(e), a = this.corner !== void 0 && gC(this.corner, e), o = e.partId !== void 0;
		return N`
      <button
        type="button"
        class=${[
			"cell",
			a ? "corner" : "",
			i ? "in-rectangle" : "",
			o || this.isInJoinedRegion(e, r) ? "joined" : "",
			i && this.joinIsInvalid(r) ? "invalid" : ""
		].join(" ")}
        style=${B(vC(t))}
        aria-label=${n}
        data-region=${this.regionIdAt(e, r) ?? P}
        @pointerenter=${() => this.hoverTarget(e)}
        @focus=${() => this.hoverTarget(e)}
        @click=${() => this.onTargetClick(e, r)}
        @dblclick=${() => this.onTargetDoubleClick(e, r)}
      ></button>
    `;
	}
	pixelsClass({ width: e, height: t }) {
		if (!this.showsPixels) return "";
		let n = e * this.zoom < mC, r = t * this.zoom < hC;
		return n && t > e ? "cramped upright" : n || r ? "cramped" : "";
	}
	placedParts(e, t, n) {
		let { row: r, column: i, rowSpan: a, columnSpan: o } = e, s = x_(n), c = C_(n, [e]);
		return t.regions.filter(({ id: e }) => c.has(e)).sort((e, t) => e.y - t.y || e.x - t.x).map((e) => {
			let t = {
				row: r,
				column: i,
				rowSpan: a,
				columnSpan: o,
				partId: e.id
			}, n = V_(s.indexOf(e.id));
			return {
				target: t,
				frame: e,
				label: A.basic.region(n)
			};
		});
	}
	placedTargets(e, t) {
		return e.cells.flatMap((n, r) => {
			let i = this.cellAt(r, t), { row: a, column: o } = i, s = q_(t, i);
			return s && w_(t, s) ? s.row === a && s.column === o ? this.placedParts(s, e, t) : [] : [{
				target: {
					row: a,
					column: o,
					rowSpan: 1,
					columnSpan: 1
				},
				frame: n,
				label: A.basic.cell(a + 1, o + 1)
			}];
		});
	}
	renderTargets(e, t) {
		return cC(this.placedTargets(e, t), ({ target: e }) => _C(e), (e) => this.renderTarget(e, t));
	}
	renderRegionSize(e, t, n) {
		if (this.showsPixels) return N`
        <span class="size">
          ${A.basic.regionPixels(n.width, n.height)}
        </span>
      `;
		let r = e.regions.find(({ id: e }) => e === t);
		return !r || w_(e, r) ? P : N`
      <span class="size">
        ${A.basic.regionSize(r.columnSpan, r.rowSpan)}
      </span>
    `;
	}
	renderOutline(e, t, n, r) {
		let i = e.regions.find(({ id: e }) => e === n);
		return i ? N`
      <div
        class="outline ${n === this.selectedRegionId ? "selected" : ""} ${this.pixelsClass(i)}"
        style=${B(vC(i))}
      >
        <span class="letter">${V_(r)}</span>
        ${this.renderRegionSize(t, n, i)}
      </div>
    ` : P;
	}
	onDividerActive(e) {
		this.showsPixels = e.detail.active;
	}
	get showsDividers() {
		let { frames: e, dashboard: t } = this;
		return this.step !== "layout" || this.corner || !e ? !1 : lx(e, t.display);
	}
	renderDividers(e) {
		return this.showsDividers ? N`
      <ods-divider-layer
        .dashboard=${this.dashboard}
        .placed=${e}
        .widgets=${this.widgets}
        .maxSize=${this.limits?.maxSize ?? 0}
        .movesView=${this.movesView}
        @divider-active=${this.onDividerActive}
      ></ods-divider-layer>
    ` : P;
	}
	renderLayoutStep(e, t) {
		let n = this.placed?.layout;
		return N`
      ${n && x_(n).map((t, r) => this.renderOutline(e, n, t, r))}
      ${this.renderTargets(e, t)} ${this.renderDividers(e)}
      ${this.renderStatus(t)}
    `;
	}
	statusMessage(e) {
		if (this.corner) return this.joinIsInvalid(e) ? A.basic.joinInvalid : A.basic.joinStarted;
	}
	renderCancelJoin() {
		return N`
      <button type="button" class="cancel" @click=${this.stopJoining}>
        ${A.basic.cancelJoin}
      </button>
    `;
	}
	renderStatus(e) {
		let t = this.statusMessage(e);
		return N`
      <div class="status ${t ? "" : "idle"}">
        <span role="status">${t}</span>
        ${t ? this.renderCancelJoin() : P}
      </div>
    `;
	}
	placedWidget(e) {
		return fv(this.placed ?? this.dashboard, e);
	}
	renderSlotContent(e, t) {
		let n = this.placedWidget(e);
		return n ? e === this.selectedRegionId ? N`
      <span class="slot-label">${n.name}</span>
    ` : P : N`
        <span class="slot-empty">
          <span class="letter">${t}</span>
          <span>${A.basic.emptyRegion}</span>
        </span>
      `;
	}
	renderDropHint(e) {
		let { moveHere: t, swapWith: n } = A.basic;
		return N`
      <span class="drop-hint">
        ${e ? n(e.name) : t}
      </span>
    `;
	}
	renderGhost(e) {
		let { drag: t } = this;
		if (!t) return P;
		let n = e.regions.find(({ id: e }) => this.placedWidget(e)?.id === t.itemId);
		return n ? N`
      <div class="ghost" style=${B(vC({
			...n,
			x: n.x + t.dx,
			y: n.y + t.dy
		}))}>
        <span class="slot-label">${this.placedWidget(n.id)?.name}</span>
      </div>
    ` : P;
	}
	renderSlot(e, t, n) {
		let r = this.placedWidget(t), i = !r, a = t === this.selectedRegionId, o = t === this.drag?.targetId;
		return N`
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
        style=${B(vC(e))}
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
		return N`
      ${e.regions.map((e, t) => this.renderSlot(e, e.id, V_(t)))}
      ${this.renderGhost(e)}
      <div class="only-spoken" role="status">${this.moveMessage}</div>
    `;
	}
	render() {
		let e = this.layout, t = this.frames;
		return !e || !t ? P : this.step === "layout" ? this.renderLayoutStep(t, e) : this.renderWidgetsStep(t);
	}
};
K([L({ attribute: !1 })], q.prototype, "dashboard", void 0), K([L({ attribute: !1 })], q.prototype, "frames", void 0), K([L({ attribute: !1 })], q.prototype, "limits", void 0), K([L({ attribute: !1 })], q.prototype, "widgets", void 0), K([L()], q.prototype, "step", void 0), K([L({ type: Number })], q.prototype, "zoom", void 0), K([L()], q.prototype, "selectedRegionId", void 0), K([L()], q.prototype, "moveMessage", void 0), K([L({ attribute: !1 })], q.prototype, "focusSource", void 0), K([L({ attribute: !1 })], q.prototype, "movesView", void 0), K([R()], q.prototype, "corner", void 0), K([R()], q.prototype, "hover", void 0), K([R()], q.prototype, "drag", void 0), K([R()], q.prototype, "showsPixels", void 0), K([z("ods-divider-layer")], q.prototype, "dividers", void 0), q = K([I("ods-region-layer")], q);
//#endregion
//#region src/ods-example-badge.ts
var yC = class extends F {
	static {
		this.styles = M`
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
		return N`
      ${A.inspector.exampleData}
    `;
	}
};
yC = K([I("ods-example-badge")], yC);
//#endregion
//#region src/ods-zoom-bar.ts
var bC = [
	.5,
	1,
	2,
	3
], xC = class extends F {
	constructor(...e) {
		super(...e), this.zoom = 1;
	}
	static {
		this.styles = [W, M`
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
		H(this, "zoom-change", { zoom: e });
	}
	step(e) {
		H(this, "zoom-step", { direction: e });
	}
	render() {
		return N`
      <div class="zoom-controls">
        <button aria-label=${A.zoom.out} @click=${() => this.step(-1)}>
          −
        </button>
        ${bC.map((e) => N`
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
          @click=${() => H(this, "zoom-reset")}
        >
          ${A.zoom.reset}
        </button>
        <button
          aria-label=${A.zoom.fit}
          @click=${() => H(this, "zoom-fit")}
        >
          ${A.zoom.fit}
        </button>
      </div>
    `;
	}
};
K([L({ type: Number })], xC.prototype, "zoom", void 0), xC = K([I("ods-zoom-bar")], xC);
//#endregion
//#region src/ods-canvas.ts
var SC = 3, CC = 1, wC = 8, TC = (e, t) => ({
	left: `${e.x / t.width * 100}%`,
	top: `${e.y / t.height * 100}%`,
	width: `${e.width / t.width * 100}%`,
	height: `${e.height / t.height * 100}%`
}), EC = [
	"align-left",
	"align-center",
	"align-right",
	"align-top",
	"align-middle",
	"align-bottom"
], DC = ["distribute-horizontal", "distribute-vertical"], OC = [
	"bring-to-front",
	"move-up",
	"move-down",
	"send-to-back"
], J = class extends F {
	constructor(...e) {
		super(...e), this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.snapEnabled = !0, this.alignTo = "selection", this.acceptingDrop = !1, this.canUndo = !1, this.canRedo = !1, this.basicStep = "layout", this.selectedRegionId = "", this.moveMessage = "", this.viewport = yd, this.dropContainerId = "", this.guides = [], this.spacing = [], this.panMode = !0, this.gridVisible = !0, this.spaceHeld = !1, this.changeEnded = Promise.resolve(), this.onSpaceDown = (e) => {
			e.key !== " " || Mh(e, this.focusSource.isPointer) || (e.preventDefault(), this.spaceHeld = !0);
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
		this.styles = [W, M`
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
		super.connectedCallback(), this.addEventListener("pointerdown", Bh, !0), window.addEventListener("keydown", this.onSpaceDown), window.addEventListener("keyup", this.onSpaceUp), window.addEventListener("blur", this.releaseSpace);
	}
	willUpdate(e) {
		this.ghostStart && e.has("dashboard") && (Vm(this.ghostStart, this.dashboard) || this.cancelDrag()), e.has("preview") && this.updateDropPlace?.();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.removeEventListener("pointerdown", Bh, !0), window.removeEventListener("keydown", this.onSpaceDown), window.removeEventListener("keyup", this.onSpaceUp), window.removeEventListener("blur", this.releaseSpace), this.stopGesture?.();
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
			edge: wC * this.dashboard.display.width / n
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
		H(this, "viewport-change", e);
	}
	resetView() {
		this.setViewport(yd);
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
		e && this.setViewport(wd(e, this.dashboard.display));
	}
	toggleFitView() {
		let e = this.stageSize;
		e && this.setViewport(Ed(this.viewport, e, this.dashboard.display));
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
		this.setViewport(Pd(this.viewport, e, t, this.panMode));
	}
	startsViewDrag(e, t = !1) {
		return e.button === CC ? !0 : e.button === 0 ? this.spaceHeld || t && (e.ctrlKey || e.metaKey) : !1;
	}
	onStagePointerDown(e) {
		if (!this.movesViewOnStage(e)) {
			this.releaseRegion(e);
			return;
		}
		e.preventDefault();
		let t = e;
		this.stopGesture?.(), this.stopGesture = oC({
			origin: e,
			onMove: (e) => {
				this.setViewport(Cd(this.viewport, e.clientX - t.clientX, e.clientY - t.clientY)), t = e;
			}
		});
	}
	releaseRegion(e) {
		if (!this.isBasic || e.button !== 0) return;
		let t = e.target;
		t instanceof Element && t.closest("ods-region-layer, ods-zoom-bar") || H(this, "region-select", { regionId: "" });
	}
	toggleGrid() {
		this.gridVisible = !this.gridVisible;
	}
	togglePan() {
		this.panMode = !this.panMode;
	}
	isPlacedByExpression(e) {
		let t = md(e, this.primitives);
		return t.position.length > 0 || t.handles.length > 0;
	}
	remeasure(e, t, n) {
		return !n || e?.kind !== "primitive" || t.kind !== "primitive" ? n : kt(e.primitive, t.primitive, n);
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
		if (Ph(e)) {
			H(this, "item-select", {
				itemId: n.id,
				additive: !0
			});
			return;
		}
		let r = this.selectedItemIds.includes(n.id);
		r || H(this, "item-select", { itemId: n.id });
		let i = r && this.selectedItemIds.length > 1 ? this.selectedItemIds : [n.id];
		this.beginMove(e, n, i);
	}
	onHandlePointerDown(e, t, n) {
		if (this.startsViewDrag(e)) return;
		e.stopPropagation(), e.preventDefault(), H(this, "item-select", { itemId: t.id });
		let r = md(t, this.primitives);
		t.locked || r.handles.includes(n) || this.beginResize(e, t, n);
	}
	beginMove(e, t, n) {
		let r = md(t, this.primitives);
		if (!this.policy.allows("drag", n) || t.locked || r.position.length > 0) return;
		if (this.policy.isArranged(t.id)) {
			this.beginDragInLayout(e, t);
			return;
		}
		this.stopGesture?.();
		let i = structuredClone(this.dashboard), a = () => {
			this.updateDropPlace = void 0, this.showDropPlace(), this.guides = [], this.spacing = [];
		}, o = this.watchEscape(a, i), s = {}, c = qS(this.dashboard, n, this.measure), l = ZS(this.dashboard, n, t.id, this.measure), u = e, d = oC({
			origin: e,
			threshold: SC,
			onMove: (r) => {
				u = r;
				let { dx: i, dy: a } = this.displayDelta(e, r), o = this.snapEnabled && !r.ctrlKey && !r.metaKey, d = $S(c, t.id, i, a, this.dashboard, o, l, s);
				this.guides = o && l ? eC(c, d, l) : [], this.spacing = o && l ? tC(c, d, l) : [], H(this, "items-transform", { items: d }), n.length === 1 && (this.updateDropPlace = () => this.showPlaceOfMoved(u, t), this.updateDropPlace());
			},
			onEnd: (e, r) => {
				if (o(), a(), !r) return;
				let s = n.length === 1 ? this.dropPlaceUnder(u, t) : void 0, c = s && {
					itemId: t.id,
					place: s
				};
				H(this, "item-transform-end", {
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
		this.stopGesture?.(), this.ghostStart = this.dashboard;
		let n = () => {
			this.ghostStart = void 0, this.ghost = void 0, this.updateDropPlace = void 0, this.showDropPlace();
		}, r = this.watchEscape(n), i = oC({
			origin: e,
			threshold: SC,
			onMove: (n) => {
				this.ghost = {
					itemId: t.id,
					by: this.reachBy(e, n, t)
				}, this.updateDropPlace = () => this.showDropPlace(this.dropPlaceUnder(n, t, !0), t.id), this.updateDropPlace();
			},
			onEnd: (i, a) => {
				if (r(), n(), !a) return;
				let o = this.dropPlaceUnder(i, t, !0), s = this.reachBy(e, i, t);
				H(this, "item-drop", {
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
		let o = pn(this.dashboard), { x: s, y: c, width: l, height: u } = a;
		return {
			x: S(s + r, ..._n(o.x, o.width, l)) - s,
			y: S(c + i, ..._n(o.y, o.height, u)) - c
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
			this.stopGesture?.(), e(), t && H(this, "gesture-cancel", { before: t });
		}, r = (e) => {
			e.key === "Escape" && (e.preventDefault(), n());
		}, i = () => void 0;
		return this.changeEnded = new Promise((e) => {
			i = e;
		}), this.cancelChange = n, window.addEventListener("keydown", r, !0), () => {
			i(), this.cancelChange = void 0, window.removeEventListener("keydown", r, !0);
		};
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
		let l = ZS(this.dashboard, [t.id], t.id, this.measure), u = t.kind === "widget" ? this.widgets.find((e) => e.id === t.widget.type)?.layout.minSize : void 0, d = oC({
			origin: e,
			threshold: SC,
			onMove: (t) => {
				let r = this.snapEnabled && !t.altKey && !t.ctrlKey && !t.metaKey, i = XS(a, n, t.shiftKey, this.displayDelta(e, t), this.dashboard, {
					snapEnabled: r,
					minSize: u,
					measured: c,
					definitions: this.primitives,
					offset: o?.offset
				}, l);
				this.guides = i.guides, H(this, "items-transform", { items: [i.item] });
			},
			onEnd: (e, t) => {
				i(), this.resizing = void 0, this.guides = [], t && H(this, "item-transform-end", { before: r });
			},
			onCancel: this.cancelChange
		});
		this.stopGesture = () => {
			d(), i();
		};
	}
	onRotateHandlePointerDown(e, t) {
		if (this.startsViewDrag(e)) return;
		e.stopPropagation(), e.preventDefault(), H(this, "item-select", { itemId: t.id });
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
		}, o = Qu(t), s = oC({
			origin: e,
			threshold: SC,
			onMove: (e) => {
				let r = {
					x: e.clientX,
					y: e.clientY
				}, i = id(o, n, a, r, e.shiftKey);
				H(this, "items-transform", { items: [od(t, i)] });
			},
			onEnd: (e, t) => {
				i(), t && H(this, "item-transform-end", { before: r });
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
		this.stopGesture?.(), this.stopGesture = oC({
			origin: e,
			threshold: SC,
			onMove: (e) => {
				let n = this.clampedPointAt(e.clientX, e.clientY);
				if (!n) return;
				let i = aC(t, n);
				this.marquee = i;
				let a = iC(this.dashboard, i, this.enteredGroupId || void 0, this.measure);
				H(this, "selection-change", { itemIds: [.../* @__PURE__ */ new Set([...r, ...a])] });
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
		e.preventDefault(), e.stopPropagation(), H(this, "context-menu", {
			source: "canvas",
			itemId: this.targetOf(t).id,
			clientX: e.clientX,
			clientY: e.clientY
		});
	}
	onCanvasContextMenu(e) {
		e.preventDefault(), !this.isBasic && H(this, "context-menu", {
			source: "empty",
			clientX: e.clientX,
			clientY: e.clientY,
			point: this.clampedPointAt(e.clientX, e.clientY)
		});
	}
	onItemDoubleClick(e, n) {
		e.stopPropagation();
		let r = this.targetOf(n);
		t(r) && r.grouped && H(this, "group-enter", { groupId: r.id });
	}
	runCommand(e) {
		H(this, "command", { id: e });
	}
	toggleSnap() {
		H(this, "snap-toggle");
	}
	deselect() {
		H(this, "item-select", { itemId: "" });
	}
	onStageDragOver(e) {
		this.acceptingDrop && e.preventDefault();
	}
	onStageDrop(e) {
		e.preventDefault();
	}
	onZoomChange(e) {
		e.stopPropagation(), this.setViewport(bd(this.viewport, e.detail.zoom));
	}
	onZoomReset(e) {
		e.stopPropagation(), this.resetView();
	}
	onZoomStep(e) {
		e.stopPropagation(), this.setViewport(Sd(this.viewport, e.detail.direction));
	}
	onZoomFit(e) {
		e.stopPropagation(), this.toggleFitView();
	}
	resizeHandleLabel(e, t) {
		return A.canvas.resizeHandle(e.name, A.canvas.sides[t]);
	}
	renderBadges(e) {
		return N`
      ${e.hidden ? N`
              <span class="hidden-label">${A.canvas.hidden}</span>
            ` : P}
      ${e.locked ? N`
              <ha-icon class="lock-badge" icon="mdi:lock"></ha-icon>
            ` : this.renderExpressionLock(e)}
    `;
	}
	renderExpressionLock(e) {
		let { position: t, scalingBlockedBy: n } = md(e, this.primitives), r = this.lockReason(t, n);
		return r ? N`
      <ha-icon
        class="lock-badge expression-lock"
        icon="mdi:function-variant"
        title=${r}
        aria-label=${r}
      ></ha-icon>
    ` : P;
	}
	lockReason(e, t) {
		return e.length > 0 ? A.expression.positionLocked(e.join(", ")) : t.length > 0 ? A.expression.scalingLocked(t.join(", ")) : "";
	}
	renderSelectionSize(e, t = 0) {
		let n = Math.round(e.width), r = Math.round(e.height), i = t === 0 ? "" : ` · ${t}°`;
		return N`
      <output class="selection-size" aria-live="off">
        ${A.common.size(n, r)}${i}
      </output>
    `;
	}
	renderHandles(e) {
		if (Qu(e) !== 0 || e.kind === "primitive" && !zt(e.primitive) || e.kind === "primitive" && e.primitive.type === "line") return [];
		let t = md(e, this.primitives).handles;
		return Xe.filter((e) => !t.includes(e)).map((t) => N`
        <button
          data-resize-handle=${t}
          class=${`resize-handle resize-${t}`}
          tabindex="-1"
          aria-label=${this.resizeHandleLabel(e, t)}
          @pointerdown=${(n) => this.onHandlePointerDown(n, e, t)}
        ></button>
      `);
	}
	isTurnableByHand(e) {
		return e.kind === "primitive" && Zu(e.primitive) && e.expressions?.rotation === void 0;
	}
	renderRotateHandle(e) {
		return this.isTurnableByHand(e) ? N`
      <button
        data-rotate-handle
        class="rotate-handle"
        tabindex="-1"
        aria-label=${A.canvas.rotateHandle(e.name)}
        title=${A.canvas.rotateHandle(e.name)}
        @pointerdown=${(t) => this.onRotateHandlePointerDown(t, e)}
      ></button>
    ` : P;
	}
	pivotFor(e, t) {
		let n = this.preview?.itemPivots?.[e.id], r = this.preview?.itemBounds[e.id];
		return ed(t, n && r ? {
			pivot: n,
			box: r
		} : void 0);
	}
	turnStyle(e, t) {
		let n = Qu(e);
		if (n === 0) return {};
		let r = td(t, this.pivotFor(e, t));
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
		if (e.arranged || n.kind !== "primitive" || Qu(n) !== 0) return [];
		let i = Bl(n.primitive);
		return !i || md(n, this.primitives).position.length > 0 ? [] : [...i.map((e, i) => N`
        <button
          data-point-handle=${i}
          class="point-handle"
          tabindex="-1"
          aria-label=${A.canvas.pointHandle(n.name, i + 1)}
          style=${B(this.pointPosition(e, r, t))}
          @pointerdown=${(e) => this.onPointHandlePointerDown(e, n, i)}
          @dblclick=${(e) => this.onPointHandleDoubleClick(e, n, i)}
        ></button>
      `), ...this.renderEdgeAdders(n, i, r, t)];
	}
	renderEdgeAdders(e, t, n, r) {
		return e.primitive.type !== "polygon" || !Ml(t) ? [] : t.map((i, a) => N`
        <button
          data-edge-add=${a}
          class="edge-add"
          tabindex="-1"
          aria-label=${A.canvas.addPoint(e.name, a + 1)}
          style=${B(this.pointPosition(zl(i, t[(a + 1) % t.length]), n, r))}
          @pointerdown=${this.stopHandlePress}
          @click=${() => this.addPointAfter(e, t, a)}
        ></button>
      `);
	}
	stopHandlePress(e) {
		this.startsViewDrag(e) || (e.stopPropagation(), e.preventDefault());
	}
	changePoints(e, t) {
		H(this, "item-select", { itemId: e.id }), H(this, "primitive-field-change", {
			key: "points",
			value: t
		});
	}
	addPointAfter(e, t, n) {
		let r = t[(n + 1) % t.length];
		this.changePoints(e, Rl(t, n, zl(t[n], r)));
	}
	onPointHandleDoubleClick(e, t, n) {
		if (e.stopPropagation(), t.kind !== "primitive" || t.locked) return;
		let r = Bl(t.primitive);
		!r || t.primitive.type !== "polygon" || this.changePoints(t, Fl(r, n));
	}
	onPointHandlePointerDown(e, t, n) {
		this.startsViewDrag(e) || (e.stopPropagation(), e.preventDefault(), H(this, "item-select", { itemId: t.id }), !(t.kind !== "primitive" || t.locked) && this.beginPointDrag(e, t, n));
	}
	beginPointDrag(e, t, n) {
		let r = Bl(t.primitive);
		if (!r) return;
		this.stopGesture?.();
		let i = structuredClone(this.dashboard), a = this.watchEscape(() => void 0, i), o = s(this.dashboard.items, t.id)?.offset ?? {
			x: 0,
			y: 0
		}, { width: c, height: l } = this.dashboard.display, u = oC({
			origin: e,
			threshold: SC,
			onMove: (i) => {
				let { dx: a, dy: s } = this.displayDelta(e, i), u = this.snapEnabled && !i.ctrlKey && !i.metaKey, d = (e, t, n) => S(mn(e + t, this.dashboard, u) - t, -n, 2 * n), f = [d(r[n][0] + a, o.x, c), d(r[n][1] + s, o.y, l)], p = {
					...t,
					primitive: Vl(t.primitive, Ll(r, n, f))
				};
				H(this, "items-transform", { items: [p] });
			},
			onEnd: (e, t) => {
				a(), t && H(this, "item-transform-end", { before: i });
			},
			onCancel: this.cancelChange
		});
		this.stopGesture = () => {
			u(), a();
		};
	}
	showsHandles(e, t) {
		return !t || e.locked || this.selectedItemIds.length !== 1 ? !1 : this.policy.allows("resize", [e.id]);
	}
	showsGroupHint(e, n) {
		return n && this.selectedItemIds.length === 1 && t(e) && e.grouped && this.enteredGroupId !== e.id;
	}
	renderGroupHint() {
		return N`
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
			turned: Qu(n) !== 0
		};
	}
	renderPlaced(e) {
		let { item: t } = e, n = GS(e, this.measure);
		if (!n) return P;
		let r = this.selectedItemIds.includes(t.id);
		if (KS(e, n)) return r ? this.renderZeroSized(t, n) : P;
		let i = this.selectedItemIds.length === 1;
		return N`
      <div
        data-item-id=${t.id}
        class=${MS(this.itemClasses(e))}
        style=${B({
			...TC(n, this.dashboard.display),
			...this.turnStyle(t, n)
		})}
        @pointerdown=${(e) => this.onItemPointerDown(e, t)}
        @dblclick=${(e) => this.onItemDoubleClick(e, t)}
        @contextmenu=${(e) => this.onItemContextMenu(e, t)}
      >
        ${this.renderBadges(t)}
        ${r && i ? this.renderSelectionSize(n, Qu(t)) : P}
        ${this.showsGroupHint(t, r) ? this.renderGroupHint() : P}
        ${this.showsHandles(t, r) ? this.renderHandles(t) : P}
        ${this.showsHandles(t, r) ? this.renderRotateHandle(t) : P}
        ${this.showsHandles(t, r) ? this.renderPointHandles(e, n) : P}
      </div>
    `;
	}
	renderZeroSized(e, t) {
		let n = this.selectedItemIds.length === 1;
		return N`
      <div
        data-item-id=${e.id}
        class="selection selected zero-sized"
        style=${B(TC(t, this.dashboard.display))}
      >
        ${n ? this.renderSelectionSize(t) : P}
      </div>
    `;
	}
	renderSelectionBox() {
		if (this.selectedItemIds.length < 2) return P;
		let e = rC(this.dashboard, this.selectedItemIds, this.measure);
		return e ? N`
      <div
        class="multi-selection"
        style=${B(TC(e, this.dashboard.display))}
      >
        ${this.renderSelectionSize(e)}
      </div>
    ` : P;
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
		return N`
      <div
        class="spacing ${r ? "horizontal" : "vertical"}"
        style=${B(i)}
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
		return N`
      <div
        class="guide ${r ? "vertical" : "horizontal"}"
        style=${B(i)}
      ></div>
    `;
	}
	renderGhost() {
		let { ghost: e } = this, t = ne(this.dashboard.items).find(({ item: t }) => t.id === e?.itemId), n = t && GS(t, this.measure);
		if (!e || !n) return P;
		let { x: r, y: i } = e.by;
		return N`
      <div
        class="drag-ghost"
        aria-hidden="true"
        style=${B({
			...TC({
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
		if (!e) return P;
		let { width: t, height: n } = this.dashboard.display, { x: r, y: i, length: a, isVertical: o } = e, s = o ? { height: `${a / n * 100}%` } : { width: `${a / t * 100}%` };
		return N`
      <div
        class="insertion-marker ${o ? "vertical" : "horizontal"}"
        aria-hidden="true"
        style=${B({
			left: `${r / t * 100}%`,
			top: `${i / n * 100}%`,
			...s
		})}
      ></div>
    `;
	}
	renderMarquee() {
		return this.marquee ? N`
      <div
        class="marquee"
        style=${B(TC(this.marquee, this.dashboard.display))}
      ></div>
    ` : P;
	}
	renderCommandButton(e, t) {
		let n = Yp(Up(e), t, Nh());
		return N`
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
		return N`
      <button
        aria-label=${n}
        title=${n}
        aria-pressed=${this.alignTo === e}
        @click=${() => H(this, "align-target-change", { target: e })}
      >
        <ha-icon icon=${t}></ha-icon>
      </button>
    `;
	}
	renderArrangeGroup(e) {
		let t = this.arrangeContext;
		return N`
      ${e.map((e) => this.renderCommandButton(e, t))}
    `;
	}
	renderArrangeBar() {
		return N`
      <div
        class="arrange-bar"
        role="toolbar"
        aria-label=${A.canvas.arrangeLabel}
      >
        ${this.renderArrangeGroup(EC)}
        <span class="separator"></span>
        ${this.renderArrangeGroup(DC)}
        <span class="separator"></span>
        ${this.renderAlignTargetButton("selection", "mdi:selection", A.canvas.alignToSelection)}
        ${this.renderAlignTargetButton("parent", "mdi:crop-free", A.canvas.alignToParent)}
        <span class="separator"></span>
        ${this.renderArrangeGroup(OC)}
      </div>
    `;
	}
	renderPanToggle() {
		return N`
      <button
        class=${MS({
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
		return N`
      <button
        class=${MS({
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
		return N`
      <button
        class=${MS({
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
		return N`
      <div class="history-controls">
        ${this.renderCommandButton("undo", this.historyContext)}
        ${this.renderCommandButton("redo", this.historyContext)}
      </div>
    `;
	}
	renderZoomReadout() {
		return N`
      <span class="zoom-readout">${Math.round(this.viewport.zoom * 100)}%</span>
    `;
	}
	renderToolbar() {
		let e = this.dashboard, { width: t, height: n, padding: r } = e.display;
		return N`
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
		return N`
      <div class="workspace-meta">
        <span>${A.common.sizeInPixels(e, t)}</span>
        <span>${A.canvas.padding(n)}</span>
        ${this.renderHistoryControls()} ${this.renderPanToggle()}
        ${this.renderZoomReadout()}
      </div>
    `;
	}
	renderPreview() {
		if (!this.preview) return N`
        <div class="canvas-placeholder">${A.canvas.rendering}</div>
      `;
		let e = this.preview, t = e.margin ?? 0;
		return N`
      ${US(e.imageUrl, N`
          <img
            draggable="false"
            src=${e.imageUrl}
            alt=${A.canvas.previewAlt}
            style=${B(this.pictureBox(t))}
          />
        `)}
      ${e.exampleItems.map((t) => {
			let n = e.itemBounds[t];
			return n ? N`
          <ods-example-badge style=${B({
				left: `${n.x}px`,
				top: `${n.y + n.height}px`
			})}></ods-example-badge>
        ` : P;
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
		return e === 0 ? P : N`
      <div class="clip-frame" aria-hidden="true"></div>
    `;
	}
	renderRegions() {
		return N`
      <ods-region-layer
        .dashboard=${this.dashboard}
        .frames=${this.layoutFrames}
        .limits=${this.layoutLimits}
        .widgets=${this.widgets}
        .step=${this.basicStep}
        .zoom=${this.viewport.zoom}
        .selectedRegionId=${this.selectedRegionId}
        .moveMessage=${this.moveMessage}
        .focusSource=${this.focusSource}
        .movesView=${this.movesViewOnStage}
      ></ods-region-layer>
    `;
	}
	renderItems() {
		let e = this.dashboard, t = B({
			...TC(pn(e), e.display),
			"--snap-size": `${e.display.snapSize * this.viewport.zoom}px`
		});
		return N`
      <div
        class="working-area ${this.gridVisible ? "" : "no-grid"}"
        aria-hidden="true"
        style=${t}
      ></div>
      ${ne(e.items).map((e) => this.renderPlaced(e))}
      ${this.renderSelectionBox()} ${this.renderMarquee()}
      ${this.guides.map((e) => this.renderGuide(e))}
      ${this.spacing.map((e) => this.renderSpacing(e))}
      ${this.renderGhost()} ${this.renderMarker()}
    `;
	}
	renderMoveMessage() {
		return N`
      <div class="only-spoken" role="status">${this.moveMessage}</div>
    `;
	}
	renderStage() {
		let { width: e, height: t } = this.dashboard.display, { zoom: n, panX: r, panY: i } = this.viewport, a = B({ transform: `translate(${r}px, ${i}px) scale(${n})` }), o = B({
			width: `${e}px`,
			height: `${t}px`,
			"--ui": String(1 / n)
		});
		return N`
      <section
        class=${MS({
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
		return N`
      <main class="workspace ${this.isBasic ? "basic" : ""}">
        ${this.isBasic ? this.renderBasicToolbar() : this.renderToolbar()}
        ${this.isBasic ? P : this.renderArrangeBar()}
        ${this.renderStage()}
        ${this.isBasic ? P : this.renderMoveMessage()}
      </main>
    `;
	}
};
K([L({ attribute: !1 })], J.prototype, "policy", void 0), K([L({ attribute: !1 })], J.prototype, "dashboard", void 0), K([L({ attribute: !1 })], J.prototype, "preview", void 0), K([L({ attribute: !1 })], J.prototype, "widgets", void 0), K([L({ attribute: !1 })], J.prototype, "primitives", void 0), K([L()], J.prototype, "selectedItemId", void 0), K([L({ attribute: !1 })], J.prototype, "selectedItemIds", void 0), K([L()], J.prototype, "enteredGroupId", void 0), K([L({ type: Boolean })], J.prototype, "snapEnabled", void 0), K([L()], J.prototype, "alignTo", void 0), K([L({ type: Boolean })], J.prototype, "acceptingDrop", void 0), K([L({ type: Boolean })], J.prototype, "canUndo", void 0), K([L({ type: Boolean })], J.prototype, "canRedo", void 0), K([L({ attribute: !1 })], J.prototype, "layoutFrames", void 0), K([L({ attribute: !1 })], J.prototype, "layoutLimits", void 0), K([L()], J.prototype, "basicStep", void 0), K([L()], J.prototype, "selectedRegionId", void 0), K([L()], J.prototype, "moveMessage", void 0), K([L({ attribute: !1 })], J.prototype, "focusSource", void 0), K([L({ attribute: !1 })], J.prototype, "viewport", void 0), K([z(".canvas")], J.prototype, "canvas", void 0), K([z(".canvas-stage")], J.prototype, "stage", void 0), K([z("ods-region-layer")], J.prototype, "regionLayer", void 0), K([R()], J.prototype, "dropContainerId", void 0), K([R()], J.prototype, "marker", void 0), K([R()], J.prototype, "ghost", void 0), K([R()], J.prototype, "marquee", void 0), K([R()], J.prototype, "guides", void 0), K([R()], J.prototype, "spacing", void 0), K([R()], J.prototype, "panMode", void 0), K([R()], J.prototype, "gridVisible", void 0), K([R()], J.prototype, "spaceHeld", void 0), J = K([I("ods-canvas")], J);
//#endregion
//#region src/ods-code-view.ts
var kC = {
	idle: "mdi:content-copy",
	copied: "mdi:check",
	failed: "mdi:alert-circle-outline"
}, AC = 2200, jC = class extends F {
	constructor(...e) {
		super(...e), this.automatic = !1, this.copyState = "idle";
	}
	static {
		this.styles = [
			W,
			G,
			pS,
			M`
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
			}, AC);
		}
	}
	renderAutomaticNotice() {
		return this.automatic ? N`
      <ha-alert alert-type="info">${A.code.automaticLayout}</ha-alert>
    ` : P;
	}
	render() {
		return N`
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
                .icon=${kC[this.copyState]}
              ></ha-icon>
              ${A.code.copy[this.copyState]}
            </ha-button>
          </header>
          ${this.renderAutomaticNotice()}
          ${this.preview?.warnings.map((e) => N`
                <ha-alert alert-type="warning">
                  ${Mx(e)}
                </ha-alert>
              `) ?? P}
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
K([L({ type: Boolean })], jC.prototype, "automatic", void 0), K([L({ attribute: !1 })], jC.prototype, "preview", void 0), K([R()], jC.prototype, "copyState", void 0), jC = K([I("ods-code-view")], jC);
//#endregion
//#region node_modules/lit-html/directives/live.js
var MC = rp(class extends ip {
	constructor(e) {
		if (super(e), e.type !== np.PROPERTY && e.type !== np.ATTRIBUTE && e.type !== np.BOOLEAN_ATTRIBUTE) throw Error("The `live` directive is not allowed on child or event bindings");
		if (!FS(e)) throw Error("`live` bindings can only contain a single expression");
	}
	render(e) {
		return e;
	}
	update(e, [t]) {
		if (t === Mf || t === P) return t;
		let n = e.element, r = e.name;
		if (e.type === np.PROPERTY) {
			if (t === n[r]) return Mf;
		} else if (e.type === np.BOOLEAN_ATTRIBUTE) {
			if (!!t === n.hasAttribute(r)) return Mf;
		} else if (e.type === np.ATTRIBUTE && n.getAttribute(r) === t + "") return Mf;
		return BS(e), t;
	}
}), NC = class extends F {
	constructor(...e) {
		super(...e), this.text = "", this.pending = !1, this.busy = !1;
	}
	static {
		this.styles = [
			W,
			G,
			pS,
			M`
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
		e.target instanceof HTMLTextAreaElement && H(this, "yaml-change", { text: e.target.value });
	}
	apply() {
		H(this, "yaml-apply");
	}
	cancel() {
		H(this, "yaml-cancel");
	}
	renderProblem() {
		return this.problem ? N`
      <ha-alert id="yaml-problem" alert-type="error">
        ${this.problem.message}
      </ha-alert>
    ` : P;
	}
	renderActions() {
		return N`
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
		return N`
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
            aria-describedby=${this.problem ? "yaml-problem" : P}
            spellcheck="false"
            autocapitalize="off"
            dir="ltr"
            ?readonly=${this.busy}
            .value=${MC(this.text)}
            @input=${this.onInput}
          ></textarea>
          <output class="code-status" aria-live="polite">
            ${this.pending ? A.yaml.pending : P}
          </output>
        </section>
      </main>
    `;
	}
};
K([L()], NC.prototype, "text", void 0), K([L({ type: Boolean })], NC.prototype, "pending", void 0), K([L({ type: Boolean })], NC.prototype, "busy", void 0), K([L({ attribute: !1 })], NC.prototype, "problem", void 0), K([z("textarea")], NC.prototype, "editor", void 0), NC = K([I("ods-yaml-view")], NC);
//#endregion
//#region src/modal-dialog.ts
var PC = M`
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
`, FC = M`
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
`, IC = class {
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
}, LC = class extends F {
	constructor(...e) {
		super(...e), this.eyebrow = "", this.heading = "", this.body = "", this.confirmLabel = "", this.discardLabel = "", this.cancelLabel = "", this.names = [], this.modal = new IC(this, () => this.cancel());
	}
	static {
		this.styles = [
			W,
			G,
			PC,
			FC,
			M`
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
		H(this, "confirm-cancel");
	}
	accept() {
		H(this, "confirm-accept");
	}
	discard() {
		H(this, "confirm-discard");
	}
	renderDiscard() {
		return this.discardLabel ? N`
      <ha-button variant="danger" appearance="plain" @click=${this.discard}>
        ${this.discardLabel}
      </ha-button>
    ` : P;
	}
	renderNames() {
		return this.names.length === 0 ? P : N`
      <ul class="names">
        ${this.names.map((e) => N`
            <li>${e}</li>
          `)}
      </ul>
    `;
	}
	render() {
		return N`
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
K([L()], LC.prototype, "eyebrow", void 0), K([L()], LC.prototype, "heading", void 0), K([L()], LC.prototype, "body", void 0), K([L()], LC.prototype, "confirmLabel", void 0), K([L()], LC.prototype, "discardLabel", void 0), K([L()], LC.prototype, "cancelLabel", void 0), K([L({ attribute: !1 })], LC.prototype, "names", void 0), LC = K([I("ods-confirm-dialog")], LC);
//#endregion
//#region src/series.ts
var RC = "entity", zC = (e) => e.shape === "objects" && (e.nested ?? []).some((e) => e.shape === "entity"), BC = (e) => typeof e == "object" && !!e && !Array.isArray(e), VC = (e) => Array.isArray(e) ? e.filter(BC) : [], HC = (e, t = "") => {
	let n = (e.nested ?? []).flatMap((e) => e.default === void 0 ? [] : [[e.key, e.default]]);
	return {
		...Object.fromEntries(n),
		[RC]: t
	};
}, UC = (e, t) => t.length < (typeof e.max == "number" ? e.max : t.length + 1), WC = (e, t) => t.length > (typeof e.min == "number" ? e.min : 1), GC = (e, t, n) => e.map((e, r) => r === t ? {
	...e,
	...n
} : e), KC = (e, t) => e.filter((e, n) => n !== t), qC = class extends F {
	constructor(...e) {
		super(...e), this.label = "", this.fieldKey = "", this.unit = "", this.placeholder = "", this.value = 0, this.min = 0, this.max = 4096, this.decimal = !1, this.disabled = !1, this.fixed = !1;
	}
	static {
		this.styles = [
			W,
			dS,
			M`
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
		return this.disabled || this.fixed ? P : N`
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
		let t = wh(e);
		this.input && (this.input.value = this.shownValue), H(this, "field-change", {
			key: this.fieldKey,
			value: t
		});
	}
	render() {
		return N`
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
        ${this.unit ? N`
                <span class="unit">${this.unit}</span>
              ` : P}
        ${this.renderSteppers()}
      </label>
    `;
	}
};
K([L()], qC.prototype, "label", void 0), K([L()], qC.prototype, "fieldKey", void 0), K([L()], qC.prototype, "unit", void 0), K([L()], qC.prototype, "placeholder", void 0), K([L({ attribute: !1 })], qC.prototype, "value", void 0), K([L({ type: Number })], qC.prototype, "min", void 0), K([L({ type: Number })], qC.prototype, "max", void 0), K([L({ type: Boolean })], qC.prototype, "decimal", void 0), K([L({ type: Boolean })], qC.prototype, "disabled", void 0), K([L({ type: Boolean })], qC.prototype, "fixed", void 0), K([z("input")], qC.prototype, "input", void 0), qC = K([I("ods-property-field")], qC);
//#endregion
//#region src/ods-anchor-picker.ts
var JC = [
	"lt",
	"mt",
	"rt",
	"lm",
	"mm",
	"rm",
	"lb",
	"mb",
	"rb"
], YC = (e) => JC.some((t) => t === e), XC = class extends F {
	constructor(...e) {
		super(...e), this.value = "", this.disabled = !1;
	}
	static {
		this.styles = [W, M`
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
		H(this, "anchor-change", { anchor: e });
	}
	renderPosition(e) {
		let t = A.anchors[e];
		return N`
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
		return N`
      <div class="grid" role="group" aria-label=${A.fields.anchor}>
        ${JC.map((e) => this.renderPosition(e))}
      </div>
    `;
	}
};
K([L()], XC.prototype, "value", void 0), K([L({ type: Boolean })], XC.prototype, "disabled", void 0), XC = K([I("ods-anchor-picker")], XC);
//#endregion
//#region src/ods-color-picker.ts
var ZC = class extends F {
	constructor(...e) {
		super(...e), this.palette = "bw", this.value = "", this.nullable = !1;
	}
	static {
		this.styles = [W, M`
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
		H(this, "color-change", { color: e });
	}
	renderChoice(e, t, n) {
		let r = (e ?? "") === this.value;
		return N`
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
		return this.nullable ? this.renderChoice(null, A.colors.none, N`
        <span class="swatch none"></span>
      `) : P;
	}
	render() {
		return N`
      <div class="grid">
        ${this.renderNone()}
        ${xo[this.palette].map((e) => this.renderChoice(e.value, Eo(e.id), N`
              <span class="swatch" style=${`background:${e.hex}`}></span>
            `))}
      </div>
    `;
	}
};
K([L()], ZC.prototype, "palette", void 0), K([L()], ZC.prototype, "value", void 0), K([L({ type: Boolean })], ZC.prototype, "nullable", void 0), ZC = K([I("ods-color-picker")], ZC);
//#endregion
//#region src/font-faces.ts
var QC = "/api/opendisplay_studio/fonts", $C = "/api/opendisplay_studio/icon-font", ew = "ods-mdi", tw = /* @__PURE__ */ new Map(), nw = (e) => `ods-font-${e.name.replace(/[^A-Za-z0-9_-]/g, "_")}-${e.version}`, rw = (e) => `${QC}/${encodeURIComponent(e.name)}?v=${e.version}`, iw = async (e, t, n) => {
	if (e.fetchWithAuth) try {
		let r = await e.fetchWithAuth(n);
		if (!r.ok) return;
		let i = new FontFace(t, await r.arrayBuffer());
		return await i.load(), document.fonts.add(i), t;
	} catch {
		return;
	}
}, aw = (e, t, n) => {
	let r = tw.get(t);
	return r || (r = iw(e, t, n), tw.set(t, r)), r;
}, ow = (e, t) => aw(e, nw(t), rw(t)), sw = (e) => aw(e, ew, $C), cw = "mdi:", lw = 36, uw = 288, dw = 6, fw = (e) => e.startsWith(cw) ? e.slice(4) : e, pw = (e, t) => {
	let n = t.trim().toLowerCase().split(/\s+/).filter(Boolean);
	if (n.length === 0) return e;
	let r = e.filter((e) => n.every((t) => e.includes(t))), i = n[0], a = r.filter((e) => e.startsWith(i)), o = r.filter((e) => !e.startsWith(i));
	return [...a, ...o];
}, mw = (e, t) => ({
	first: Math.max(0, Math.floor(e / lw) - dw),
	last: Math.min(t, Math.ceil((e + uw) / lw) + dw)
}), hw = class extends F {
	constructor(...e) {
		super(...e), this.icons = [], this.glyphs = {}, this.value = "", this.iconFontReady = !1, this.search = "", this.listScroll = 0;
	}
	static {
		this.styles = [
			W,
			dS,
			M`
      :host {
        display: block;
      }
      .list {
        position: relative;
        height: ${uw}px;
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
        height: ${lw}px;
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
        font-family: "${Wd(ew)}";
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
		this.iconFontReady = await sw(e) !== void 0;
	}
	onSearch(e) {
		e.target instanceof HTMLInputElement && (this.search = e.target.value, this.listScroll = 0, this.list?.scrollTo({ top: 0 }));
	}
	onScroll(e) {
		e.target instanceof HTMLElement && (this.listScroll = e.target.scrollTop);
	}
	choose(e) {
		H(this, "icon-change", { icon: e });
	}
	renderPicture(e) {
		let t = this.glyphs[e];
		return this.iconFontReady && t ? N`
        <span class="glyph" aria-hidden="true">${t}</span>
      ` : N`
      <ha-icon icon=${`${cw}${e}`}></ha-icon>
    `;
	}
	renderIcon(e) {
		return N`
      <button
        type="button"
        title=${e}
        aria-label=${e}
        aria-pressed=${e === fw(this.value) ? "true" : "false"}
        @click=${() => this.choose(e)}
      >
        ${this.renderPicture(e)}
        <span>${e}</span>
      </button>
    `;
	}
	renderResults() {
		let e = pw(this.icons, this.search);
		if (e.length === 0) return N`
        <p class="empty">${A.iconPicker.noMatch}</p>
      `;
		let { first: t, last: n } = mw(this.listScroll, e.length);
		return N`
      <div class="list" @scroll=${this.onScroll}>
        <div style=${B({ height: `${e.length * lw}px` })}>
          <div
            class="rows"
            style=${B({ top: `${t * lw}px` })}
          >
            ${e.slice(t, n).map((e) => this.renderIcon(e))}
          </div>
        </div>
      </div>
    `;
	}
	render() {
		return N`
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
K([L({ attribute: !1 })], hw.prototype, "hass", void 0), K([L({ attribute: !1 })], hw.prototype, "icons", void 0), K([L({ attribute: !1 })], hw.prototype, "glyphs", void 0), K([L()], hw.prototype, "value", void 0), K([R()], hw.prototype, "iconFontReady", void 0), K([R()], hw.prototype, "search", void 0), K([R()], hw.prototype, "listScroll", void 0), K([z(".list")], hw.prototype, "list", void 0), hw = K([I("ods-icon-picker")], hw);
//#endregion
//#region src/floating-part.ts
var gw = [], _w = () => {
	let e = zh();
	return e === void 0 || e === document.body;
}, vw = class {
	constructor(e, t) {
		this.onWindowKeyDown = (e) => {
			e.key === "Escape" && gw.at(-1) === this && (e.stopPropagation(), e.preventDefault(), this.onEscape());
		}, this.onDocumentKeyDown = (e) => {
			e.stopPropagation(), (e.ctrlKey || e.metaKey) && !Th(e) && Kp(e) && e.preventDefault();
		}, this.onEscape = t, e.addController(this);
	}
	hostConnected() {
		this.giveFocusBack = eb(), gw.push(this), window.addEventListener("keydown", this.onWindowKeyDown, !0), document.addEventListener("keydown", this.onDocumentKeyDown);
	}
	hostDisconnected() {
		window.removeEventListener("keydown", this.onWindowKeyDown, !0), document.removeEventListener("keydown", this.onDocumentKeyDown), gw.splice(gw.indexOf(this), 1), _w() && this.returnFocus();
	}
	returnFocus() {
		this.giveFocusBack?.(), this.keepFocus();
	}
	keepFocus() {
		this.giveFocusBack = void 0;
	}
}, yw = 6, bw = 8, xw = class extends F {
	constructor(...e) {
		super(...e), this.heading = "", this.width = 220, this.floating = new vw(this, () => this.close()), this.resizeObserver = new ResizeObserver(() => this.place()), this.onOutsidePointer = (e) => {
			e.composedPath().includes(this) || (this.floating.keepFocus(), this.close());
		};
	}
	static {
		this.styles = [W, M`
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
		H(this, "popover-close");
	}
	place() {
		let e = this.panel;
		if (!e || !this.anchor) return;
		let t = e.offsetHeight, n = this.anchor.bottom + yw, r = n + t + bw <= window.innerHeight ? n : this.anchor.top - yw - t, i = Math.min(this.width, window.innerWidth - 16), a = Math.min(Math.max(bw, this.anchor.left), window.innerWidth - i - bw);
		e.style.top = `${Math.max(bw, r)}px`, e.style.left = `${a}px`, e.style.width = `${i}px`;
	}
	render() {
		return this.anchor ? N`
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
    ` : P;
	}
};
K([L()], xw.prototype, "heading", void 0), K([L({ attribute: !1 })], xw.prototype, "anchor", void 0), K([L({ type: Number })], xw.prototype, "width", void 0), K([z(".popover")], xw.prototype, "panel", void 0), xw = K([I("ods-popover")], xw);
//#endregion
//#region src/ods-icon-field.ts
var Sw = "mdi:", Cw = -1, ww = class extends F {
	constructor(...e) {
		super(...e), this.disabled = !1, this.names = [], this.glyphs = {}, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			dS,
			M`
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
		H(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	async loadNames() {
		if (!(this.names.length > 0 || !this.hass)) try {
			let e = await u_(this.hass);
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
		this.openAt(Cw, e);
	}
	close() {
		this.closedAt = Date.now(), this.open = void 0;
	}
	onIconChange(e) {
		let t = fw(e.detail.icon), n = this.open?.index ?? 0;
		this.isList ? n === Cw ? this.change([...this.icons, t]) : this.change(this.icons.map((e, r) => r === n ? t : e)) : this.change(t), this.close();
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
		return N`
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
          <ha-icon icon=${`${Sw}${fw(e)}`}></ha-icon>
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
		return N`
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
		let e = fw(String(this.value ?? ""));
		return N`
      <button
        type="button"
        class="box trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        @click=${this.openSingle}
      >
        ${e ? N`
                <ha-icon icon=${`${Sw}${e}`}></ha-icon>
              ` : P}
        <span class="name">${e || A.iconPicker.empty}</span>
      </button>
    `;
	}
	renderPicker() {
		if (!this.open) return P;
		let e = this.isList ? this.icons[this.open.index] ?? "" : String(this.value ?? "");
		return N`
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
		return N`
      <span class="field-label">${this.field.label}</span>
      ${this.isList ? this.renderList() : this.renderSingle()}
      ${this.renderPicker()}
    `;
	}
};
K([L({ attribute: !1 })], ww.prototype, "hass", void 0), K([L({ attribute: !1 })], ww.prototype, "field", void 0), K([L({ attribute: !1 })], ww.prototype, "value", void 0), K([L({ type: Boolean })], ww.prototype, "disabled", void 0), K([R()], ww.prototype, "open", void 0), K([R()], ww.prototype, "names", void 0), K([R()], ww.prototype, "glyphs", void 0), ww = K([I("ods-icon-field")], ww);
//#endregion
//#region src/ods-points-field.ts
var Tw = class extends F {
	constructor(...e) {
		super(...e), this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			dS,
			M`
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
		return jl(this.value);
	}
	change(e) {
		H(this, "primitive-field-change", {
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
		this.change(Il(this.points, e, t, r));
	}
	onXChange(e, t) {
		this.onCoordinateChange(e, 0, t);
	}
	onYChange(e, t) {
		this.onCoordinateChange(e, 1, t);
	}
	removeAt(e) {
		this.change(Fl(this.points, e));
	}
	add() {
		this.change(Pl(this.points));
	}
	renderCoordinate(e, t, n) {
		return N`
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
		return N`
      <div class="row" data-point=${t}>
        <span class="index">${t + 1}</span>
        ${this.renderCoordinate(A.pointsField.x, e[0], (e) => this.onXChange(t, e))}
        ${this.renderCoordinate(A.pointsField.y, e[1], (e) => this.onYChange(t, e))}
        <button
          type="button"
          title=${n}
          aria-label=${n}
          .disabled=${this.disabled || !Nl(this.points)}
          @click=${() => this.removeAt(t)}
        >
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </div>
    `;
	}
	render() {
		let e = this.points;
		return N`
      <div class="rows" role="group" aria-label=${this.field.label}>
        ${e.map((e, t) => this.renderRow(e, t))}
      </div>
      <button
        type="button"
        class="add"
        .disabled=${this.disabled || !Ml(e)}
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${A.pointsField.add}
      </button>
    `;
	}
};
K([L({ attribute: !1 })], Tw.prototype, "field", void 0), K([L({ attribute: !1 })], Tw.prototype, "value", void 0), K([L({ type: Boolean })], Tw.prototype, "disabled", void 0), Tw = K([I("ods-points-field")], Tw);
//#endregion
//#region src/ods-series-field.ts
var Ew = class extends F {
	constructor(...e) {
		super(...e), this.palette = "bwr", this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			dS,
			M`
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
		return VC(this.value);
	}
	change(e) {
		H(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	onEntityChange(e, t) {
		t.stopPropagation(), this.change(GC(this.list, e, { [RC]: t.detail.value }));
	}
	onSettingsChange(e, t) {
		this.change(GC(this.list, e, t.detail.value));
	}
	removeAt(e) {
		this.change(KC(this.list, e));
	}
	add() {
		this.change([...this.list, HC(this.field)]);
	}
	get settingsSchema() {
		return (this.field.nested ?? []).filter((e) => e.key !== RC).map((e) => ns(e, this.palette));
	}
	get entityDomains() {
		return this.field.nested?.find(({ key: e }) => e === RC)?.domains;
	}
	renderSeries(e, t) {
		let n = A.seriesField.remove(t + 1);
		return N`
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
            .disabled=${this.disabled || !WC(this.field, this.list)}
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
		return N`
      ${e.map((e, t) => this.renderSeries(e, t))}
      <button
        type="button"
        class="add"
        .disabled=${this.disabled || !UC(this.field, e)}
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${A.seriesField.add}
      </button>
    `;
	}
};
K([L({ attribute: !1 })], Ew.prototype, "hass", void 0), K([L({ attribute: !1 })], Ew.prototype, "field", void 0), K([L({ attribute: !1 })], Ew.prototype, "value", void 0), K([L({ attribute: !1 })], Ew.prototype, "palette", void 0), K([L({ type: Boolean })], Ew.prototype, "disabled", void 0), Ew = K([I("ods-series-field")], Ew);
//#endregion
//#region src/ods-font-sample.ts
var Dw = class extends F {
	constructor(...e) {
		super(...e), this.failed = !1;
	}
	static {
		this.styles = M`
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
		let n = await ow(e, t);
		t === this.font && (this.family = n, this.failed = n === void 0);
	}
	render() {
		return this.font ? this.failed ? N`
        <span class="none">${A.settings.fonts.noPreview}</span>
      ` : N`
      <div
        class="sample ${this.family ? "" : "loading"}"
        style=${`font-family: "${this.family ?? "inherit"}"`}
      >
        ${A.settings.fonts.sample}
      </div>
    ` : P;
	}
};
K([L({ attribute: !1 })], Dw.prototype, "hass", void 0), K([L({ attribute: !1 })], Dw.prototype, "font", void 0), K([R()], Dw.prototype, "family", void 0), K([R()], Dw.prototype, "failed", void 0), Dw = K([I("ods-font-sample")], Dw);
//#endregion
//#region src/ods-font-field.ts
var Ow = 400, kw = class extends F {
	constructor(...e) {
		super(...e), this.disabled = !1, this.fonts = [], this.loaded = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			dS,
			M`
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
				this.fonts = await h_(this.hass);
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
		H(this, "primitive-field-change", {
			key: this.field.key,
			value: e.name
		}), this.close();
	}
	renderCurrent() {
		let e = v_(this.fonts, this.chosen);
		if (e) return N`
        <span class="name">${__(e)}</span>
      `;
		let t = this.loaded && this.chosen !== "", n = t ? A.fontField.missing(this.chosen) : this.chosen || A.fontField.choose;
		return N`
      <span class="name ${t ? "missing" : ""}">${n}</span>
    `;
	}
	renderOption(e) {
		let t = e.name === this.chosen;
		return N`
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
		return this.loaded ? N`
      <ul class="list" role="listbox" aria-label=${this.field.label}>
        ${this.fonts.map((e) => this.renderOption(e))}
      </ul>
    ` : N`
        <p class="message">${A.fontField.loading}</p>
      `;
	}
	renderPopover() {
		return this.anchor ? N`
      <ods-popover
        .heading=${this.field.label}
        .anchor=${this.anchor}
        .width=${Ow}
        @popover-close=${this.close}
      >
        ${this.renderList()}
      </ods-popover>
    ` : P;
	}
	render() {
		return N`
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
K([L({ attribute: !1 })], kw.prototype, "hass", void 0), K([L({ attribute: !1 })], kw.prototype, "field", void 0), K([L({ attribute: !1 })], kw.prototype, "value", void 0), K([L({ type: Boolean })], kw.prototype, "disabled", void 0), K([R()], kw.prototype, "fonts", void 0), K([R()], kw.prototype, "loaded", void 0), K([R()], kw.prototype, "anchor", void 0), kw = K([I("ods-font-field")], kw);
//#endregion
//#region src/ranges.ts
var Aw = 12, jw = [
	"green",
	"yellow",
	"orange",
	"red",
	"blue",
	"black"
], Mw = (e) => typeof e == "object" && !!e && !Array.isArray(e), Nw = (e) => Array.isArray(e) ? e.filter(Mw).map((e) => ({
	from: typeof e.from == "number" ? e.from : null,
	color: typeof e.color == "string" ? e.color : "black"
})) : [], Pw = (e, t) => {
	let n = bo[e], r = new Set(t.map((e) => e.color));
	return jw.find((e) => n.includes(e) && !r.has(e)) || (n.find((e) => !r.has(e)) ?? n[0] ?? "black");
}, Fw = (e, t) => ({
	from: null,
	color: Pw(e, t)
}), Iw = (e, t) => t.length < (typeof e.max == "number" ? e.max : Aw), Lw = (e, t, n) => e.map((e, r) => r === t ? {
	...e,
	...n
} : e), Rw = (e, t) => e.filter((e, n) => n !== t), zw = (e, t) => e[t].from === null && e.findIndex((e) => e.from === null) !== t, Bw = () => ({
	key: "from",
	label: A.rangesField.from,
	shape: "number",
	section: "appearance",
	decimal: !0,
	optional: !0
}), Vw = () => ({
	key: "color",
	label: A.rangesField.color,
	shape: "color",
	section: "appearance"
}), Hw = class extends F {
	constructor(...e) {
		super(...e), this.palette = "bwr", this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			dS,
			M`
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
		return Nw(this.value);
	}
	change(e) {
		H(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	onRangeChange(e, t) {
		t.stopPropagation();
		let { key: n, value: r } = t.detail;
		this.change(Lw(this.list, e, { [n]: r }));
	}
	removeAt(e) {
		this.change(Rw(this.list, e));
	}
	add() {
		this.change([...this.list, Fw(this.palette, this.list)]);
	}
	renderRange(e, t) {
		let n = A.rangesField.remove(t + 1);
		return N`
      <div
        class=${zw(this.list, t) ? "range idle" : "range"}
        data-range=${t}
      >
        <ods-value-field
          .field=${Bw()}
          .value=${e.from}
          .palette=${this.palette}
          .disabled=${this.disabled}
          @primitive-field-change=${(e) => this.onRangeChange(t, e)}
        ></ods-value-field>
        <ods-value-field
          .field=${Vw()}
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
		return N`
      <p class="hint">${A.rangesField.hint}</p>
      ${e.map((e, t) => this.renderRange(e, t))}
      <button
        type="button"
        class="add"
        .disabled=${this.disabled || !Iw(this.field, e)}
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${A.rangesField.add}
      </button>
    `;
	}
};
K([L({ attribute: !1 })], Hw.prototype, "hass", void 0), K([L({ attribute: !1 })], Hw.prototype, "field", void 0), K([L({ attribute: !1 })], Hw.prototype, "value", void 0), K([L({ attribute: !1 })], Hw.prototype, "palette", void 0), K([L({ type: Boolean })], Hw.prototype, "disabled", void 0), Hw = K([I("ods-ranges-field")], Hw);
//#endregion
//#region src/image-source.ts
var Uw = /^(camera|image)\.[a-z0-9_]+$/, Ww = /^media-source:\/\/media_source\/([^/]+)\/(.+)$/, Gw = "media-source://", Kw = (e) => Uw.test(e) ? "entity" : /^https?:\/\//.test(e) || e.startsWith("data:") ? "web" : e.startsWith("/local/") || e.startsWith("/media/") || e.startsWith(Gw) ? "file" : "other", qw = (e) => {
	let t = Ww.exec(e);
	return t ? `/media/${t[1]}/${decodeURIComponent(t[2])}` : e.startsWith(Gw) ? e : void 0;
}, Jw = class extends F {
	constructor(...e) {
		super(...e), this.value = "";
	}
	static {
		this.styles = [
			W,
			dS,
			M`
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
		H(this, "image-change", { image: e });
	}
	onAddress(e) {
		e.target instanceof HTMLInputElement && this.choose(e.target.value.trim());
	}
	onMedia(e) {
		e.stopPropagation();
		let t = e.detail.value.media, n = qw(typeof t == "object" && t && "media_content_id" in t ? String(t.media_content_id) : String(t ?? ""));
		n && this.choose(n);
	}
	onEntity(e) {
		e.stopPropagation();
		let t = e.detail.value.entity;
		typeof t == "string" && t !== "" && this.choose(t);
	}
	renderForm(e, t, n, r) {
		return N`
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
		let e = Kw(this.value);
		return N`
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
K([L({ attribute: !1 })], Jw.prototype, "hass", void 0), K([L()], Jw.prototype, "value", void 0), Jw = K([I("ods-image-picker")], Jw);
//#endregion
//#region src/ods-image-field.ts
var Yw = {
	entity: "mdi:cctv",
	web: "mdi:web",
	file: "mdi:file-image-outline",
	other: "mdi:image-off-outline"
}, Xw = class extends F {
	constructor(...e) {
		super(...e), this.value = "", this.disabled = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			dS,
			M`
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
		H(this, "primitive-field-change", {
			key: this.field.key,
			value: e.detail.image
		}), this.close();
	}
	renderPicker() {
		return this.anchor ? N`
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
    ` : P;
	}
	render() {
		let e = Kw(this.value);
		return N`
      <span class="field-label">${this.field.label}</span>
      <button
        type="button"
        class="box trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        title=${this.value}
        @click=${this.openPicker}
      >
        <ha-icon icon=${Yw[e]}></ha-icon>
        <span class="name">${this.value || A.imagePicker.empty}</span>
      </button>
      ${this.renderPicker()}
    `;
	}
};
K([L({ attribute: !1 })], Xw.prototype, "hass", void 0), K([L({ attribute: !1 })], Xw.prototype, "field", void 0), K([L()], Xw.prototype, "value", void 0), K([L({ type: Boolean })], Xw.prototype, "disabled", void 0), K([R()], Xw.prototype, "anchor", void 0), Xw = K([I("ods-image-field")], Xw);
//#endregion
//#region src/ods-value-field.ts
var Zw = 4, Qw = "lt", $w = class extends F {
	constructor(...e) {
		super(...e), this.palette = "bw", this.display = {
			width: 800,
			height: 480
		}, this.disabled = !1, this.compact = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
			W,
			dS,
			M`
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
		H(this, "primitive-field-change", {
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
		let n = $t(this.field.min, this.display, -Infinity), r = $t(this.field.max, this.display, Infinity), i = Number(t), a = this.field.decimal ? i : Math.round(i);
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
		let t = Ro(this.field, e.detail.value[this.field.key]);
		t !== jo && this.change(t);
	}
	renderNumber() {
		let { label: e, unit: t, key: n } = this.field, r = this.value === null || this.value === void 0;
		return N`
      <ods-property-field
        .label=${e}
        .fieldKey=${`value-${n}`}
        .unit=${t ?? ""}
        .placeholder=${this.field.placeholder ?? ""}
        .value=${r ? null : Number(this.value)}
        .min=${$t(this.field.min, this.display, -Infinity)}
        .max=${$t(this.field.max, this.display, Infinity)}
        .decimal=${!!this.field.decimal}
        .disabled=${this.disabled}
        @field-change=${this.onNumberChange}
      ></ods-property-field>
    `;
	}
	renderBoolean() {
		return N`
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
		return N`
      <div class="segmented" role="group" aria-label=${this.field.label}>
        ${e.map((e) => N`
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
		return N`
      <div class="box ${this.disabled ? "disabled" : ""}">
        <select
          aria-label=${this.field.label}
          .disabled=${this.disabled}
          @change=${this.onSelectChange}
        >
          ${r.map((e) => N`
              <option value=${e} .selected=${MC(e === n)}>
                ${this.optionLabel(e)}
              </option>
            `)}
        </select>
      </div>
    `;
	}
	renderAnchorMark(e) {
		return N`
      <span class="anchor-mark">
        ${JC.map((t) => N`
            <i class=${t === e ? "on" : ""}></i>
          `)}
      </span>
    `;
	}
	renderAnchor() {
		let e = String(this.value ?? "") || Qw, t = YC(e) ? A.anchors[e] : e;
		return N`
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
		return this.field.key === "anchor" ? this.renderAnchor() : e.length <= Zw && e.every((e) => this.optionLabel(e).length <= 10) ? this.renderSegmented(e) : this.renderSelect(e);
	}
	colorName() {
		let e = String(this.value ?? "");
		return Eo(xo[this.palette].find((t) => t.value === e)?.id ?? e);
	}
	renderColor() {
		let e = this.value === null || this.value === void 0 ? "" : String(this.value), t = e ? To(e, this.palette) : void 0, n = this.field.nullable && e !== "" && !this.disabled;
		return N`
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
        ${n ? N`
                <button
                  type="button"
                  class="clear"
                  aria-label=${A.colors.clear}
                  @click=${this.clearColor}
                >
                  <ha-icon icon="mdi:close"></ha-icon>
                </button>
              ` : P}
      </div>
    `;
	}
	onTriggerKey(e) {
		(e.key === "Enter" || e.key === " ") && (e.preventDefault(), this.openColorPicker(e));
	}
	renderText() {
		return this.field.shape === "text" ? N`
        <textarea
          class="compact"
          rows="3"
          aria-label=${this.field.label}
          .value=${String(this.value ?? "")}
          .disabled=${this.disabled}
          @change=${this.onTextChange}
        ></textarea>
      ` : N`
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
		return N`
      <ods-points-field
        .field=${this.field}
        .value=${this.value}
        .disabled=${this.disabled}
      ></ods-points-field>
    `;
	}
	renderIcon() {
		return N`
      <ods-icon-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${this.value}
        .disabled=${this.disabled}
      ></ods-icon-field>
    `;
	}
	renderImage() {
		return N`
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
		return N`
      <div class="chips" role="group" aria-label=${this.field.label}>
        ${(this.field.options ?? []).map((t) => N`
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
		return N`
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
		return N`
      <ods-font-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${this.value}
        .disabled=${this.disabled}
      ></ods-font-field>
    `;
	}
	renderRanges() {
		return N`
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
		return zC(this.field) ? this.renderSeries() : N`
      <ha-form
        .hass=${this.hass}
        .data=${{ [this.field.key]: Lo(this.field, this.value) }}
        .schema=${[ns(this.field, this.palette)]}
        .computeLabel=${(e) => e.label}
        @value-changed=${this.onFormChange}
      ></ha-form>
    `;
	}
	isLabelledInside() {
		return this.compact || this.field.shape === "icon" || this.field.shape === "icons" || this.field.shape === "font" || this.field.shape === "image" || this.field.shape === "number" || this.field.shape === "coordinate" || this.field.shape === "boolean" || this.field.shape === "object" || this.field.shape === "objects" && !zC(this.field);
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
		if (!e) return P;
		let t = e.kind === "color";
		return N`
      <ods-popover
        .heading=${this.field.label}
        .anchor=${e.anchor}
        .width=${t ? 232 : 96}
        @popover-close=${this.closePicker}
      >
        ${t ? N`
                <ods-color-picker
                  .palette=${this.palette}
                  .value=${String(this.value ?? "")}
                  .nullable=${!!this.field.nullable}
                  @color-change=${this.onColorChange}
                ></ods-color-picker>
              ` : N`
                <ods-anchor-picker
                  .value=${String(this.value ?? "") || Qw}
                  @anchor-change=${this.onAnchorChange}
                ></ods-anchor-picker>
              `}
      </ods-popover>
    `;
	}
	render() {
		return N`
      ${this.isLabelledInside() ? P : N`
          <span class="field-label">${this.field.label}</span>
        `} ${this.renderControl()} ${this.renderPicker()}
    `;
	}
};
K([L({ attribute: !1 })], $w.prototype, "hass", void 0), K([L({ attribute: !1 })], $w.prototype, "field", void 0), K([L({ attribute: !1 })], $w.prototype, "value", void 0), K([L()], $w.prototype, "palette", void 0), K([L({ attribute: !1 })], $w.prototype, "display", void 0), K([L({ type: Boolean })], $w.prototype, "disabled", void 0), K([L({ type: Boolean })], $w.prototype, "compact", void 0), K([R()], $w.prototype, "picker", void 0), $w = K([I("ods-value-field")], $w);
//#endregion
//#region src/ods-color-mapping.ts
var eT = class extends F {
	constructor(...e) {
		super(...e), this.colors = [], this.mapping = {}, this.heading = "", this.help = "";
	}
	static {
		this.styles = [W, M`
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
		typeof n == "string" && H(this, "color-mapping-change", {
			source: t,
			color: n
		});
	}
	sourceLabel({ source: e }) {
		return Do(e, this.sourcePalette);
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
		let t = wo(e.source) ?? "transparent";
		return N`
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
		return N`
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
K([L({ attribute: !1 })], eT.prototype, "hass", void 0), K([L({ attribute: !1 })], eT.prototype, "colors", void 0), K([L({ attribute: !1 })], eT.prototype, "mapping", void 0), K([L({ attribute: !1 })], eT.prototype, "sourcePalette", void 0), K([L({ attribute: !1 })], eT.prototype, "display", void 0), K([L()], eT.prototype, "heading", void 0), K([L()], eT.prototype, "help", void 0), eT = K([I("ods-color-mapping")], eT);
//#endregion
//#region node_modules/lit-html/directives/if-defined.js
var tT = (e) => e ?? P, nT = (e, t) => {
	let n = getComputedStyle(t).direction === "rtl" ? -1 : 1;
	return {
		ArrowRight: n,
		ArrowLeft: -n,
		ArrowDown: 1,
		ArrowUp: -1
	}[e] ?? 0;
}, rT = (e, t) => {
	if (e.altKey || e.ctrlKey || e.metaKey) return;
	let n = [...t.querySelectorAll("button")], r = n.findIndex((e) => e.matches(":focus")), i = nT(e.key, t), a;
	if (e.key === "Home" ? a = n[0] : e.key === "End" ? a = n.at(-1) : i !== 0 && (a = n[(r + i + n.length) % n.length]), a) return e.preventDefault(), a.focus(), a;
}, iT = class extends F {
	constructor(...e) {
		super(...e), this.tiles = [], this.value = "", this.label = "", this.pictures = !1;
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
		H(this, "tile-choose", { value: e });
	}
	onKeyDown(e) {
		let { currentTarget: t } = e;
		if (!(t instanceof Element)) return;
		let n = rT(e, t)?.dataset.value;
		n !== void 0 && n !== this.value && this.choose(n);
	}
	renderPicture({ icon: e, picture: t }) {
		return t ? N`
      <span class="picture">
        <img src=${t} alt="" />
      </span>
    ` : N`
        <span class="picture"><ha-icon icon=${e}></ha-icon></span>
      `;
	}
	renderTags({ tag: e, picture: t }) {
		return N`
      <span class="tags">
        ${e}
        ${t ? N`
                <ods-example-badge></ods-example-badge>
              ` : P}
      </span>
    `;
	}
	renderCaption(e, t) {
		let { title: n, tag: r, hint: i } = e;
		return N`
      <span>
        <strong id=${`title-${t}`}>${n}</strong>
        <span id=${`about-${t}`}>
          ${r ? this.renderTags(e) : P}
          <small>${i}</small>
        </span>
      </span>
    `;
	}
	renderContent(e, t) {
		return this.pictures ? N`
        ${this.renderPicture(e)} ${this.renderCaption(e, t)}
      ` : N`
      <ha-icon icon=${e.icon}></ha-icon>
      <span>
        <strong>${e.title}</strong>
        <small>${e.hint}</small>
      </span>
    `;
	}
	renderTile(e, t) {
		let { value: n } = e, r = this.value === n, i = (e) => this.pictures ? `${e}-${t}` : void 0;
		return N`
      <button
        class=${r ? "tile selected" : "tile"}
        type="button"
        role="radio"
        data-value=${n}
        aria-checked=${r ? "true" : "false"}
        aria-labelledby=${tT(i("title"))}
        aria-describedby=${tT(i("about"))}
        tabindex=${n === this.tabStop ? "0" : "-1"}
        @click=${() => this.choose(n)}
      >
        ${this.renderContent(e, t)}
      </button>
    `;
	}
	render() {
		return N`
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
K([L({ attribute: !1 })], iT.prototype, "tiles", void 0), K([L()], iT.prototype, "value", void 0), K([L()], iT.prototype, "label", void 0), K([L({ type: Boolean })], iT.prototype, "pictures", void 0), iT = K([I("ods-choice-tiles")], iT);
//#endregion
//#region src/display-shape.ts
var aT = .03, oT = 2.5, sT = 5, cT = (e, t, n) => Math.min(n, Math.max(t, e)), lT = (e) => e === 90 || e === 270, uT = (e, t) => lT(t) ? {
	width: e.height,
	height: e.width
} : e, dT = (e, t) => {
	let n = uT(e, e.rotation), r = cT(Math.min(t.width, t.height) * aT, oT, sT), i = Math.min((t.width - 2 * r) / n.width, (t.height - 2 * r) / n.height), a = {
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
}, fT = (e) => e * Math.PI / 180, pT = (e, t) => {
	let n = Math.abs(Math.cos(fT(t))), r = Math.abs(Math.sin(fT(t)));
	return {
		width: e.width * n + e.height * r,
		height: e.width * r + e.height * n
	};
}, mT = (e, t, n) => {
	let r = pT(e, t);
	return Math.min(1, n.width / r.width, n.height / r.height);
}, hT = (e, t) => {
	let n = Math.abs(Math.cos(fT(t))), r = Math.abs(Math.sin(fT(t))), i = pT(e, t), a = i.width / i.height, o = Math.min(e.width / (n + r / a), e.height / (r + n / a));
	return {
		width: o,
		height: o / a
	};
}, gT = 6, _T = 9, vT = .13, yT = .76, bT = (e) => Math.sin(Math.PI / 2 * e), xT = (e) => 1 - (1 - e) ** 3, ST = (e) => Math.min(1, Math.max(0, e)), CT = (e, t, n) => {
	let r = Math.sign(t - e);
	if (r === 0) return t;
	let i = ST(n);
	if (i >= 1) return t;
	if (i < vT) {
		let t = bT(i / vT);
		return e - r * gT * t;
	}
	if (i < yT) {
		let n = xT((i - vT) / .63);
		return e - r * gT + (t - e + r * 15) * n;
	}
	let a = xT((i - yT) / .24);
	return t + r * _T * (1 - a);
}, wT = (e, t) => {
	let n = (t - (e % 360 + 360) % 360 + 540) % 360 - 180;
	return n === -180 ? 180 : n;
}, TT = {
	width: 240,
	height: 92
}, ET = class extends F {
	constructor(...e) {
		super(...e), this.width = 800, this.height = 480, this.rotation = 0, this.background = "white", this.accent = "#202124", this.box = TT, this.picture = "", this.turns = !1, this.angle = 0, this.target = 0, this.frame = 0;
	}
	static {
		this.styles = M`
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
		if (this.target += wT(this.target, e), !this.turns || DT()) {
			this.angle = this.target;
			return;
		}
		let n = this.target, r = performance.now(), i = (e) => {
			let a = (e - r) / 860;
			this.angle = CT(t, n, a), a < 1 && (this.frame = requestAnimationFrame(i));
		};
		this.frame = requestAnimationFrame(i);
	}
	renderSkeleton(e) {
		let t = -e.width / 2, n = -e.height / 2, r = Math.max(3, e.height * .04), i = n + e.height * .25;
		return jf`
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
		return jf`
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
		return jf`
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
		let e = this.box, t = dT({
			width: this.width,
			height: this.height,
			rotation: this.rotation
		}, e), n = mT(t.housing, this.angle, e), r = hT(t.screen, this.angle), i = `${A.common.sizeInPixels(this.width, this.height)} · ${this.rotation}°`, a = `${e.width / 2} ${e.height / 2}`, o = this.picture ? this.renderPicture(r) : this.renderSkeleton(r), s = `translate(${a}) rotate(${this.angle}) scale(${n})`;
		return N`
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
K([L({ type: Number })], ET.prototype, "width", void 0), K([L({ type: Number })], ET.prototype, "height", void 0), K([L({ type: Number })], ET.prototype, "rotation", void 0), K([L()], ET.prototype, "background", void 0), K([L()], ET.prototype, "accent", void 0), K([L({ attribute: !1 })], ET.prototype, "box", void 0), K([L()], ET.prototype, "picture", void 0), K([L({ type: Boolean })], ET.prototype, "turns", void 0), K([R()], ET.prototype, "angle", void 0), ET = K([I("ods-display-preview")], ET);
var DT = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, OT = 220, kT = 108, AT = ({ width: e, height: t }) => {
	let n = OT / Math.max(e, t);
	return {
		width: Math.max(kT, e * n),
		height: Math.max(kT, t * n)
	};
}, jT = class extends F {
	constructor(...e) {
		super(...e), this.step = "closed", this.sending = !1, this.error = "", this.round = 0, this.focusNext = "";
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
		this.go("answered"), this.focusNext = ".start ha-button", H(this, "rotation-found", { rotation: fm(e) });
	}
	async send() {
		if (!this.hass || !this.device || this.sending) return;
		this.round += 1;
		let { round: e } = this;
		this.sending = !0, this.error = "", this.focusNext = ".panel";
		try {
			await t_(this.hass, this.device.id), e === this.round && (this.step = "question");
		} catch (t) {
			e === this.round && (this.error = this.reasonFrom(t));
		} finally {
			e === this.round && (this.sending = !1);
		}
	}
	reasonFrom(e) {
		let t = A.orientation;
		return ig(e) === "no_device" ? t.notAvailable : V(e, t.failed);
	}
	renderStart() {
		let e = A.orientation;
		return N`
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
		return N`
      <p>${t.offer(e.name)}</p>
      <p class="hint">${t.replaces}</p>
    `;
	}
	renderQuestion(e) {
		let t = A.orientation, { width: n, height: r } = AT(e);
		return N`
      <p id="question"><strong>${t.question}</strong></p>
      <p class="hint">${t.asleep}</p>
      <div
        class="card"
        role="group"
        aria-labelledby="question"
        style=${`width:${n}px;height:${r}px`}
      >
        ${dm.map((e) => N`
            <button type="button" @click=${() => this.answer(e)}>
              ${e}
            </button>
          `)}
      </div>
    `;
	}
	renderError() {
		return this.error ? N`
      <ha-alert alert-type="error" role="alert">${this.error}</ha-alert>
    ` : P;
	}
	get sendLabel() {
		let e = A.orientation;
		return this.sending ? e.sending : this.step === "question" ? e.sendAgain : e.send;
	}
	renderPanel(e) {
		let t = this.step === "question";
		return N`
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
		return e ? t === "offer" || t === "question" ? this.renderPanel(e) : this.renderStart() : N`
        <p class="hint">${A.orientation.notAvailable}</p>
      `;
	}
};
K([L({ attribute: !1 })], jT.prototype, "hass", void 0), K([L({ attribute: !1 })], jT.prototype, "device", void 0), K([R()], jT.prototype, "step", void 0), K([R()], jT.prototype, "sending", void 0), K([R()], jT.prototype, "error", void 0), jT = K([I("ods-orientation")], jT);
//#endregion
//#region src/ods-display-picker.ts
var MT = {
	width: 420,
	height: 150
}, NT = () => {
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
}, PT = (e) => e.map((e) => ({
	value: e.id,
	label: `${e.name} · ${A.common.size(e.width, e.height)}`
})), FT = () => Wm.map((e) => ({
	value: e.id,
	label: `${e.manufacturer} · ${e.name}`
})), IT = class extends F {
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
			M`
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
		}, this.reportedBackground = t), !this.hasUpdated && (this.source = bh(this.display), this.deviceId = this.display.deviceId ?? "");
	}
	change(e) {
		let { wanted: t } = this, n = e.palette === t.palette ? t.background : wm(e.palette, t.background);
		this.reportedBackground = n, H(this, "display-change", { display: {
			...e,
			background: n
		} });
	}
	changeFields(e) {
		this.change(Tm(this.display, e));
	}
	formChanged(e) {
		this.changeFields(e.detail.value);
	}
	sourceChosen(e) {
		let t = NT().find(({ value: t }) => t === e.detail.value);
		!t || t.value === this.source || (this.source = t.value, this.source === "device" ? this.useDevice(this.deviceId || this.devices[0]?.id) : this.source === "preset" ? this.useProfile(this.display.profileId ?? "") : this.change(_h(this.display)));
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
			this.deviceId = e, this.change(vh(t, this.display));
			return;
		}
		let n = this.devices.find(({ id: t }) => t === e);
		n && (this.deviceId = n.id, this.change(ph(this.display, n)));
	}
	useProfile(e) {
		let { now: t } = this, n = yh(e) ?? Wm[0], r = t && bh(t) === "preset";
		this.change(r && t.profileId === n.id ? vh(t, this.display) : hh(this.display, n, t?.palette));
	}
	renderForm(e) {
		return N`
      <ha-form
        .hass=${this.hass}
        .data=${Sm(this.display)}
        .schema=${e}
        .computeLabel=${ih}
        @value-changed=${this.formChanged}
      ></ha-form>
    `;
	}
	renderList(e, t, n, r, i) {
		return N`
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
        .computeLabel=${ih}
        @value-changed=${i}
      ></ha-form>
    `;
	}
	get deviceOptions() {
		let e = PT(this.devices), t = this.now?.deviceId;
		return !t || e.some(({ value: e }) => e === t) ? e : [{
			value: t,
			label: A.displayPicker.missingDevice
		}, ...e];
	}
	renderDevices() {
		let e = this.deviceOptions;
		return e.length === 0 ? N`
        <ha-alert alert-type="info">${A.newDashboard.noDevices}</ha-alert>
        <slot name="beside"></slot>
      ` : N`
      <div class="fields">
        ${this.renderList("deviceId", A.newDashboard.device, e, this.display.deviceId ?? "", this.deviceChanged)}
        <slot name="beside"></slot>
      </div>
      ${this.renderMisfit()} ${this.renderPalettes()}
    `;
	}
	renderProfiles() {
		return N`
      <div class="fields">
        ${this.renderList("profileId", A.newDashboard.display, FT(), this.display.profileId ?? "", this.profileChanged)}
        <slot name="beside"></slot>
      </div>
      ${this.renderPalettes()}
    `;
	}
	renderCustom() {
		return N`
      <div class="fields">
        <slot name="beside"></slot>
        ${this.renderPalettes()}
      </div>
      ${this.renderForm(qm())}
    `;
	}
	renderPalettes() {
		let e = xh(this.display, this.source, this.now);
		return e.length > 1 ? this.renderForm(Jm(e)) : P;
	}
	renderMisfit() {
		let e = Sh(this.display, this.devices);
		if (!e) return P;
		let t = mh(this.display, e), n = A.displayPicker;
		return N`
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
		let t = um(this.display.rotation, e);
		this.changeFields({ rotation: String(t) });
	}
	rotationFound(e) {
		this.changeFields({ rotation: String(e.detail.rotation) });
	}
	renderTurnButton(e, t, n) {
		return N`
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
		return N`
      <span class="colors" title=${yo[e]}>
        <span class="swatches">
          ${bo[e].map((e) => N`
              <i class="swatch" style=${`background:${e}`}></i>
            `)}
        </span>
        ${yo[e]}
      </span>
    `;
	}
	renderPreview() {
		let { display: e } = this, t = A.newDashboard;
		return N`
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
            .accent=${oh(e.palette)}
            .box=${MT}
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
		return e ? N`
      <ods-orientation
        .hass=${this.hass}
        .device=${this.devices.find(({ id: t }) => t === e)}
        @rotation-found=${this.rotationFound}
      ></ods-orientation>
    ` : P;
	}
	render() {
		return N`
      <ods-choice-tiles
        .tiles=${NT()}
        .value=${this.source}
        .label=${A.newDashboard.sources}
        @tile-choose=${this.sourceChosen}
      ></ods-choice-tiles>
      ${this.renderChoice()} ${this.renderPreview()} ${this.renderOrientation()}
    `;
	}
};
K([L({ attribute: !1 })], IT.prototype, "hass", void 0), K([L({ attribute: !1 })], IT.prototype, "display", void 0), K([L({ attribute: !1 })], IT.prototype, "devices", void 0), K([L({ attribute: !1 })], IT.prototype, "now", void 0), K([R()], IT.prototype, "source", void 0), IT = K([I("ods-display-picker")], IT);
//#endregion
//#region src/ods-note.ts
var LT = class extends F {
	static {
		this.styles = [W, M`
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
		return e.length === 0 ? P : N`
      <ul>
        ${e.map((e) => N`
            <li>${e}</li>
          `)}
      </ul>
    `;
	}
	render() {
		return N`
      <ha-alert alert-type="info">
        <strong>${this.note.title}</strong>
        <br />
        ${this.note.help} ${this.renderNames()}
      </ha-alert>
    `;
	}
};
K([L({ attribute: !1 })], LT.prototype, "note", void 0), LT = K([I("ods-note")], LT);
//#endregion
//#region src/ods-dashboard-settings.ts
var RT = class extends F {
	constructor(...e) {
		super(...e), this.devices = [], this.languages = [], this.busy = !1, this.error = "", this.step = "settings", this.pickedColors = {}, this.onKeyDown = (e) => {
			e.key === "Escape" && (e.stopPropagation(), this.close());
		};
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
		e.has("review") && (this.step = this.review ? "review" : "settings"), !(this.hasUpdated || !e.has("dashboard")) && (this.draft = Dm(this.dashboard), this.now = this.draft.display);
	}
	updated(e) {
		e.get("step") !== void 0 && this.renderRoot.querySelector(".content")?.focus();
	}
	close() {
		H(this, "dashboard-settings-close");
	}
	apply() {
		let e = this.step === "review" && this.review;
		H(this, "dashboard-settings-apply", {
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
		return Gx(e, this.pickedColors, this.draft.display.palette);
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
		this.draft = Em(this.draft, e.detail.value);
	}
	displayChanged(e) {
		this.draft = {
			...this.draft,
			display: e.detail.display
		};
	}
	renderForm(e, t = !1) {
		let { display: n, timeFormat: r } = this.draft;
		return N`
      <ha-form
        ?autofocus=${t}
        .hass=${this.hass}
        .data=${Cm(this.draft)}
        .schema=${e}
        .computeLabel=${ih}
        .computeHelper=${Qm(n.rotation, r)}
        @value-changed=${this.formChanged}
      ></ha-form>
    `;
	}
	renderError(e) {
		return e ? N`
      <ha-alert alert-type="error">${e}</ha-alert>
    ` : P;
	}
	renderBack() {
		return N`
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
		return N`
      <ha-dialog-footer slot="footer">
        <ha-button
          slot="secondaryAction"
          appearance="plain"
          @click=${this.close}
        >
          ${A.common.cancel}
        </ha-button>
        ${this.step === "review" ? this.renderBack() : P}
        <ha-button
          slot="primaryAction"
          appearance="filled"
          .disabled=${this.busy || !Nm(this.draft)}
          @click=${this.apply}
        >
          ${this.busy ? A.common.applying : A.common.apply}
        </ha-button>
      </ha-dialog-footer>
    `;
	}
	renderColors(e) {
		if (e.colors.length === 0) return P;
		let { title: t, help: n } = A.displayReview.colors;
		return N`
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
		return N`
      ${this.renderColors(e)}
      ${Kx(e).map((e) => N`
          <ods-note .note=${e}></ods-note>
        `)}
    `;
	}
	renderSettings() {
		let { display: e, language: t } = this.draft;
		return N`
      ${this.renderForm(nh(this.languages, t), !0)}
      <span class="form-label">${A.dashboardSettings.display}</span>
      <ods-display-picker
        .hass=${this.hass}
        .display=${e}
        .devices=${this.devices}
        .now=${this.now}
        @display-change=${this.displayChanged}
      ></ods-display-picker>
      ${this.renderForm(rh(e))}
      ${this.renderError(jm(e))}
      ${this.renderForm(sm(e, this.uploadSettings))}
    `;
	}
	render() {
		let e = this.step === "review" ? this.review : void 0, t = e ? A.displayReview : A.dashboardSettings;
		return N`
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
K([L({ attribute: !1 })], RT.prototype, "hass", void 0), K([L({ attribute: !1 })], RT.prototype, "dashboard", void 0), K([L({ attribute: !1 })], RT.prototype, "devices", void 0), K([L({ attribute: !1 })], RT.prototype, "uploadSettings", void 0), K([L({ attribute: !1 })], RT.prototype, "languages", void 0), K([L({ type: Boolean })], RT.prototype, "busy", void 0), K([L()], RT.prototype, "error", void 0), K([L({ attribute: !1 })], RT.prototype, "review", void 0), K([R()], RT.prototype, "draft", void 0), K([R()], RT.prototype, "step", void 0), K([R()], RT.prototype, "pickedColors", void 0), RT = K([I("ods-dashboard-settings")], RT);
//#endregion
//#region src/ods-delivery-status.ts
var zT = class extends F {
	static {
		this.styles = [
			W,
			cS,
			M`
      .place {
        display: flex;
        justify-content: center;
      }
    `
		];
	}
	renderMessage() {
		return this.message ? N`
      <ha-alert
        class="hint"
        alert-type=${this.message.type}
        dismissable
        @alert-dismissed-clicked=${() => H(this, "delivery-status-close")}
      >
        <div class="hint-text" role="group" tabindex="0">
          ${this.message.text}
        </div>
      </ha-alert>
    ` : P;
	}
	render() {
		return N`
      <div class="place">${this.renderMessage()}</div>
    `;
	}
};
K([L({ attribute: !1 })], zT.prototype, "message", void 0), zT = K([I("ods-delivery-status")], zT);
//#endregion
//#region src/ods-conflict-dialog.ts
var BT = () => ({
	id: "open",
	icon: "mdi:folder-open-outline",
	label: A.conflict.open,
	help: A.conflict.openHelp
}), VT = (e) => ({
	id: "copy",
	icon: "mdi:content-copy",
	label: A.conflict.copy,
	help: e
}), HT = () => ({
	id: "overwrite",
	icon: "mdi:content-save-alert-outline",
	label: A.conflict.overwrite,
	help: A.conflict.overwriteHelp
}), UT = class extends F {
	constructor(...e) {
		super(...e), this.language = "en", this.error = "", this.busy = !1, this.modal = new IC(this, () => this.cancel());
	}
	static {
		this.styles = [
			W,
			G,
			PC,
			FC,
			M`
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
		this.busy || H(this, "conflict-cancel");
	}
	choose(e) {
		this.busy || H(this, "conflict-choose", { choice: e });
	}
	get choices() {
		if (this.conflict?.kind === "deleted") return [VT(A.conflict.copyDeletedHelp)];
		let e = [VT(A.conflict.copyHelp), HT()];
		return this.conflict?.kind === "newer" ? [BT(), ...e] : e;
	}
	get explanation() {
		let { conflict: e } = this;
		if (!e || e.kind === "deleted") return A.conflict.deletedBody;
		let t = lh(e.dashboard, this.language);
		return e.kind === "newer" ? A.conflict.newerBody(t) : A.conflict.brokenBody(t, e.dashboard.error);
	}
	renderChoice(e) {
		return N`
      <button
        type="button"
        class=${MS({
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
		return this.error ? N`
      <ha-alert alert-type="error" role="alert">${this.error}</ha-alert>
    ` : P;
	}
	render() {
		let e = this.conflict?.kind === "deleted" ? A.conflict.deletedTitle : A.conflict.newerTitle;
		return N`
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
K([L({ attribute: !1 })], UT.prototype, "conflict", void 0), K([L()], UT.prototype, "language", void 0), K([L()], UT.prototype, "error", void 0), K([L({ type: Boolean })], UT.prototype, "busy", void 0), UT = K([I("ods-conflict-dialog")], UT);
//#endregion
//#region src/ods-versions-dialog.ts
var WT = () => A.dashboardStatus, GT = class extends F {
	constructor(...e) {
		super(...e), this.language = "en", this.notice = "", this.error = "", this.busy = !1, this.loadError = "", this.pictures = /* @__PURE__ */ new Map(), this.reading = 0, this.modal = new IC(this, () => this.close());
	}
	static {
		this.styles = [
			W,
			G,
			PC,
			FC,
			M`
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
		this.busy || H(this, "versions-close");
	}
	restore(e) {
		this.busy || H(this, "version-restore", { version: e });
	}
	async read() {
		let { hass: e, dashboard: t } = this;
		if (!e) return;
		this.reading += 1;
		let { reading: n } = this;
		try {
			let r = await qg(e, t.id);
			if (n !== this.reading) return;
			this.versions = r, this.loadError = "";
		} catch (e) {
			n === this.reading && (this.loadError = this.reasonFor(e));
			return;
		}
		await this.draw(e, t.id, n);
	}
	reasonFor(e) {
		let t = ig(e);
		return t === "not_found" ? A.app.dashboardChanged : t === "versions_unreadable" ? A.versions.unreadable : V(e, A.versions.loadFailed);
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
			return { url: await Jg(e, t, n) };
		} catch (e) {
			return { error: V(e, A.versions.noPicture) };
		}
	}
	renderPicture(e) {
		if (e.error) return N`
        ${A.versions.noPicture}
      `;
		let t = this.pictures.get(e.updatedAt);
		if (!t) return N`
        ${A.versions.drawing}
      `;
		if ("error" in t) return N`
        <span title=${t.error}>${A.versions.noPicture}</span>
      `;
		let n = uh(e, this.language);
		return N`
      <img src=${t.url} alt=${A.versions.picture(n)} />
    `;
	}
	renderChoice(e) {
		if (e.error) return N`
        <span>${A.versions.broken} ${e.error}</span>
      `;
		let t = uh(e, this.language);
		return N`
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
		let t = WT()[e.status], n = e.name || A.gallery.broken.unnamed;
		return N`
      <li class="version">
        <div class="picture">${this.renderPicture(e)}</div>
        <div class="copy">
          <strong>${uh(e, this.language)}</strong>
          <span>${t ? `${n} · ${t}` : n}</span>
          ${this.renderChoice(e)}
        </div>
      </li>
    `;
	}
	renderList() {
		return this.versions?.length ? N`
      <ul class="versions" aria-label=${A.versions.list}>
        ${cC(this.versions, ({ updatedAt: e }) => e, (e) => this.renderVersion(e))}
      </ul>
    ` : P;
	}
	renderPlaceholder() {
		return this.loadError || this.versions?.length ? P : N`
      <p>${this.versions ? A.versions.empty : A.versions.loading}</p>
    `;
	}
	renderMessage() {
		let e = this.error || this.loadError;
		return e ? N`
        <ha-alert alert-type="error" role="alert">${e}</ha-alert>
      ` : this.notice ? N`
      <ha-alert alert-type="success" role="status">${this.notice}</ha-alert>
    ` : P;
	}
	render() {
		let e = uh(this.dashboard, this.language);
		return N`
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
K([L({ attribute: !1 })], GT.prototype, "hass", void 0), K([L({ attribute: !1 })], GT.prototype, "dashboard", void 0), K([L()], GT.prototype, "language", void 0), K([L()], GT.prototype, "notice", void 0), K([L()], GT.prototype, "error", void 0), K([L({ type: Boolean })], GT.prototype, "busy", void 0), K([R()], GT.prototype, "versions", void 0), K([R()], GT.prototype, "loadError", void 0), K([R()], GT.prototype, "pictures", void 0), GT = K([I("ods-versions-dialog")], GT);
//#endregion
//#region src/visible-text.ts
var KT = /[\p{C}\p{Z}\p{White_Space}\p{Default_Ignorable_Code_Point}\u2800]+/gu, qT = /(.)\1*/gsu, JT = 2048, YT = (e) => e === " " ? e : e.replace(qT, (e, t) => {
	let n = (t.codePointAt(0) ?? 0).toString(16), r = e.length / t.length, i = r > 1 ? `×${r}` : "";
	return `\\u{${n.padStart(4, "0")}}${i}`;
}), XT = (e) => {
	let t = [...e.replace(KT, YT)];
	return {
		text: t.slice(0, JT).join(""),
		hidden: Math.max(0, t.length - JT)
	};
}, ZT = (e) => e.map((e) => XT(e).text).join(", "), QT = class extends F {
	constructor(...e) {
		super(...e), this.addresses = [], this.leftOut = /* @__PURE__ */ new Set();
	}
	static {
		this.styles = [W, M`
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
		t.target instanceof HTMLInputElement && H(this, "import-leave-out", {
			ids: [e],
			leaveOut: t.target.checked
		});
	}
	chooseEvery(e) {
		let t = this.addresses.map(({ id: e }) => e);
		H(this, "import-leave-out", {
			ids: t,
			leaveOut: e
		});
	}
	renderEvery() {
		if (this.addresses.length < 2) return P;
		let e = A.importDialog.webAddresses;
		return N`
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
		return [...t.length > 0 ? [r.imagesLeftOut(ZT(t))] : [], ...n.length > 0 ? [r.optionsLeftOut(ZT(n))] : []];
	}
	renderChoice(e, t) {
		let n = A.importDialog.webAddresses, r = e.servers.length > 0 ? n.otherServerUnknown : n.serverUnknown, i = [...e.servers, ...e.serverUnknown ? [r] : []];
		return N`
      <label>
        <input
          type="checkbox"
          aria-describedby=${t}
          .checked=${this.leftOut.has(e.id)}
          @change=${(t) => this.onChange(e.id, t)}
        />
        <span>
          ${n.leaveOut}
          ${i.map((e) => N`
              <span class="server">${e}</span>
            `)}
        </span>
      </label>
    `;
	}
	renderEntry(e, t) {
		let n = A.importDialog.webAddresses, r = XT(e.address), i = `address-${t}`;
		return N`
      <li>
        ${this.renderChoice(e, i)}
        <code id=${i} tabindex="0">${r.text}</code>
        ${r.hidden > 0 ? N`
                <p>${n.shortened(r.hidden)}</p>
              ` : P}
        <p>${n.usedBy(ZT([...e.images, ...e.widgets]))}</p>
        ${e.template ? N`
                <p class="template">${n.template}</p>
              ` : P}
        <div class="effect" aria-live="polite">
          ${this.effectsOf(e).map((e) => N`
              <p>${e}</p>
            `)}
        </div>
      </li>
    `;
	}
	render() {
		let e = A.importDialog.webAddresses;
		return N`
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
K([L({ attribute: !1 })], QT.prototype, "addresses", void 0), K([L({ attribute: !1 })], QT.prototype, "leftOut", void 0), QT = K([I("ods-import-addresses")], QT);
//#endregion
//#region src/ods-import-entities.ts
var $T = "entity", eE = class extends F {
	constructor(...e) {
		super(...e), this.missingWidgets = [], this.entities = {}, this.slots = {}, this.busy = !1, this.schemas = /* @__PURE__ */ new Map();
	}
	static {
		this.styles = [W, M`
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
			name: $T,
			label: A.importDialog.entities.yours,
			selector: { entity: o }
		}];
		return this.schemas.set(r, s), s;
	}
	renderPicker(e, t, n) {
		return N`
      <ha-form
        .hass=${this.hass}
        .data=${t === void 0 ? {} : { [$T]: t }}
        .schema=${e}
        .computeLabel=${(e) => e.label}
        .disabled=${this.busy}
        @value-changed=${(e) => {
			e.stopPropagation();
			let t = e.detail.value[$T];
			n(typeof t == "string" && t ? t : void 0);
		}}
      ></ha-form>
    `;
	}
	renderChoice({ fits: e, unknownFilter: t }, n) {
		let { questions: r } = this, i = A.importDialog.entities;
		return !r || t ? N`
        <p class="important">${i.unknownFilter}</p>
      ` : ib(r, e)?.length === 0 ? N`
      <p class="important">${i.nothingFits}</p>
    ` : n(r);
	}
	renderUsers(e) {
		return N`
      <p>${A.importDialog.entities.usedBy(ZT(e))}</p>
    `;
	}
	renderEntity(e, t) {
		let n = A.importDialog.entities, r = this.hass?.states?.[e.id]?.attributes?.friendly_name, i = typeof r == "string" ? r : e.id;
		return N`
      <li>
        <div role="group" aria-labelledby=${`entity-${t}`}>
          <code id=${`entity-${t}`}>${XT(e.id).text}</code>
          <p class=${e.exists ? "" : "important"}>
            ${e.exists ? n.exists(XT(i).text) : n.missing}
          </p>
          ${this.renderUsers(ab(e.usedBy))}
          ${this.renderChoice(e, (t) => this.renderPicker(this.schemaFor(t, e.fits), this.entities[e.id], (t) => H(this, "import-entity-choose", {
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
		H(this, "import-slot-choose", {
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
		return N`
      <li>
        <div role="group" aria-labelledby=${`slot-${t}`}>
          <span id=${`slot-${t}`} class="name">
            ${XT(e.label).text}
          </span>
          ${this.renderUsers(e.usedBy)}
          ${e.max > 1 ? N`
                  <p>${n.upTo(e.max)}</p>
                ` : P}
          ${this.renderChoice(e, (t) => this.renderSlotPickers(e, t))}
        </div>
      </li>
    `;
	}
	renderTemplate(e) {
		let t = A.importDialog.entities;
		return N`
      <li>
        <div>
          <code tabindex="0">${XT(e.template).text}</code>
          ${e.unclear ? N`
                  <p class="important">${t.unclear}</p>
                ` : P}
          ${e.entities.length > 0 ? N`
                  <p>${t.inTemplate(ZT(e.entities))}</p>
                ` : P}
          ${this.renderUsers(ab(e.usedBy))}
        </div>
      </li>
    `;
	}
	renderTemplates(e) {
		if (e.length === 0) return P;
		let t = A.importDialog.entities;
		return N`
      <h3>${t.templatesTitle}</h3>
      <p>${t.templatesHelp}</p>
      <ul>
        ${e.map((e) => this.renderTemplate(e))}
      </ul>
    `;
	}
	renderWidgets(e, t) {
		return e.length === 0 ? P : N`
      <ha-alert alert-type="info">${t(ZT(e))}</ha-alert>
    `;
	}
	render() {
		if (!this.questions) return P;
		let { entities: e, slots: t, templates: n, unclearWidgets: r, tooMany: i } = this.questions, a = A.importDialog.entities;
		return N`
      ${i ? N`
              <ha-alert alert-type="warning">${a.tooMany}</ha-alert>
            ` : P}
      ${e.length > 0 ? N`
              <p>${a.help}</p>
            ` : P}
      ${t.length > 0 ? N`
              <p>${a.slotsHelp}</p>
              <ul>
                ${t.map((e, t) => this.renderSlot(e, t))}
              </ul>
            ` : P}
      <ul>
        ${e.map((e, t) => this.renderEntity(e, t))}
      </ul>
      ${this.renderTemplates(n)}
      ${this.renderWidgets(r, a.unclearWidgets)}
      ${this.renderWidgets(this.missingWidgets, a.notInstalled)}
    `;
	}
};
K([L({ attribute: !1 })], eE.prototype, "hass", void 0), K([L({ attribute: !1 })], eE.prototype, "questions", void 0), K([L({ attribute: !1 })], eE.prototype, "missingWidgets", void 0), K([L({ attribute: !1 })], eE.prototype, "entities", void 0), K([L({ attribute: !1 })], eE.prototype, "slots", void 0), K([L({ type: Boolean })], eE.prototype, "busy", void 0), eE = K([I("ods-import-entities")], eE);
//#endregion
//#region src/ods-import-dialog.ts
var Y = class extends F {
	constructor(...e) {
		super(...e), this.colors = [], this.busy = !1, this.reviewsYaml = !1, this.forStarter = !1, this.adjusted = !1, this.mapping = {}, this.leftOut = /* @__PURE__ */ new Set(), this.chosen = {
			entities: {},
			slots: {}
		}, this.step = "report", this.modal = new IC(this, () => this.cancel());
	}
	static {
		this.styles = [
			W,
			G,
			PC,
			FC,
			M`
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
		e.has("report") && (this.leftOut = /* @__PURE__ */ new Set()), e.has("colors") && (this.mapping = Tg(this.colors)), e.has("entities") && (this.chosen = {
			entities: {},
			slots: {}
		}, this.step = this.hasReport ? "report" : "entities"), (e.has("entities") || e.has("leftOut")) && (this.questions = this.remainingQuestions());
	}
	updated(e) {
		e.get("step") !== void 0 && this.renderRoot.querySelector("h2")?.focus();
	}
	get hasReport() {
		return this.display !== void 0 || this.report !== void 0 && Zx(this.report);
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
		H(this, "import-cancel");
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
		H(this, "import-confirm", { choices: {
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
		return this.colors.length === 0 ? P : N`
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
		if (!this.replaces) return P;
		let e = A.importDialog;
		return N`
      <p>${this.replaces === "basic" ? e.replacesBasic : e.replaces}</p>
    `;
	}
	renderNotes() {
		return this.report ? Xx(this.report).map((e) => N`
        <ods-note .note=${e}></ods-note>
      `) : [];
	}
	renderAddresses() {
		let e = this.report?.webAddresses ?? [];
		return e.length === 0 ? P : N`
      <ods-import-addresses
        .addresses=${e}
        .leftOut=${this.leftOut}
        @import-leave-out=${this.onLeaveOut}
      ></ods-import-addresses>
    `;
	}
	renderAdjusted() {
		return this.adjusted ? N`
      <ha-alert alert-type="info">${A.importDialog.adjusted}</ha-alert>
    ` : P;
	}
	renderReport() {
		return N`
      ${this.renderReplaceNotice()} ${this.renderNotes()}
      ${this.renderAdjusted()} ${this.renderMapping()} ${this.renderAddresses()}
    `;
	}
	renderEntities() {
		return N`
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
		return N`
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
		return this.step === "report" ? t : N`
      ${this.hasReport ? this.renderButton(e.entities.back, "plain", () => this.showStep("report")) : P}
      ${this.offersEntities ? this.renderButton(e.entities.skip, "plain", () => this.skip()) : P}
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
		return N`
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
K([L({ attribute: !1 })], Y.prototype, "hass", void 0), K([L({ attribute: !1 })], Y.prototype, "report", void 0), K([L({ attribute: !1 })], Y.prototype, "entities", void 0), K([L({ attribute: !1 })], Y.prototype, "colors", void 0), K([L({ attribute: !1 })], Y.prototype, "sourcePalette", void 0), K([L({ attribute: !1 })], Y.prototype, "replaces", void 0), K([L({ type: Boolean })], Y.prototype, "busy", void 0), K([L({ type: Boolean })], Y.prototype, "reviewsYaml", void 0), K([L({ type: Boolean })], Y.prototype, "forStarter", void 0), K([L({ type: Boolean })], Y.prototype, "adjusted", void 0), K([L({ attribute: !1 })], Y.prototype, "display", void 0), K([R()], Y.prototype, "mapping", void 0), K([R()], Y.prototype, "leftOut", void 0), K([R()], Y.prototype, "chosen", void 0), K([R()], Y.prototype, "step", void 0), K([R()], Y.prototype, "questions", void 0), Y = K([I("ods-import-dialog")], Y);
//#endregion
//#region src/menu-step.ts
var tE = ({ key: e, shiftKey: t }, n, r) => {
	if (r !== 0) {
		if (e === "Home") return 0;
		if (e === "End") return r - 1;
		if (e === "ArrowDown" || e === "Tab" && !t) return (n + 1) % r;
		if (e === "ArrowUp" || e === "Tab" && t) return n <= 0 ? r - 1 : n - 1;
	}
}, nE = class extends F {
	constructor(...e) {
		super(...e), this.entries = [], this.label = "", this.floating = new vw(this, () => {
			H(this, "menu-close");
		});
	}
	static {
		this.styles = [W, M`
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
		let t = [...this.menu.querySelectorAll("button:enabled")], n = tE(e, t.findIndex((e) => e.matches(":focus")), t.length);
		n !== void 0 && (e.preventDefault(), t.at(n)?.focus());
	}
	select(e, t) {
		e.stopPropagation(), this.floating.returnFocus(), H(this, "menu-select", { id: t.id });
	}
	renderEntry(e) {
		return N`
      ${e.separatorBefore ? N`
              <div class="separator" role="separator"></div>
            ` : P}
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
		return N`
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
K([L({ attribute: !1 })], nE.prototype, "entries", void 0), K([L()], nE.prototype, "label", void 0), K([z(".menu")], nE.prototype, "menu", void 0), nE = K([I("ods-context-menu")], nE);
//#endregion
//#region src/ods-shortcuts-dialog.ts
var rE = [
	"edit",
	"arrange",
	"group",
	"view",
	"history"
], iE = class extends F {
	constructor(...e) {
		super(...e), this.basic = !1, this.modal = new IC(this, () => this.close());
	}
	static {
		this.styles = [
			W,
			G,
			PC,
			M`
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
		H(this, "shortcuts-close");
	}
	renderGroup(e) {
		let t = Nh(), n = {
			canUndo: !0,
			canRedo: !0,
			basic: this.basic
		}, r = Vp.filter((t) => t.group === e && t.shortcuts.length > 0).map((e) => {
			let r = Yp(e, n, t), i = e.shortcuts.map((r) => Yp({
				...e,
				shortcuts: [r]
			}, n, t).shortcut).join(" · ");
			return N`
        <dt>${r.label}</dt>
        <dd>${i}</dd>
      `;
		});
		return N`
      <section>
        <h3>${A.shortcuts.groups[e]}</h3>
        <dl>${r}</dl>
      </section>
    `;
	}
	render() {
		return N`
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
          ${rE.map((e) => this.renderGroup(e))}
        </div>
      </dialog>
    `;
	}
};
K([L({ type: Boolean })], iE.prototype, "basic", void 0), iE = K([I("ods-shortcuts-dialog")], iE);
//#endregion
//#region src/ods-basic-steps.ts
var aE = class extends F {
	constructor(...e) {
		super(...e), this.step = "layout";
	}
	static {
		this.styles = [
			W,
			G,
			dS,
			M`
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
		return N`
      <button
        type="button"
        aria-pressed=${this.step === e ? "true" : "false"}
        @click=${() => H(this, "basic-step-change", { step: e })}
      >
        ${t}
      </button>
    `;
	}
	render() {
		return N`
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
K([L()], aE.prototype, "step", void 0), aE = K([I("ods-basic-steps")], aE);
//#endregion
//#region src/ods-broken-card.ts
var oE = class extends F {
	constructor(...e) {
		super(...e), this.language = "en";
	}
	static {
		this.styles = [
			W,
			G,
			lS,
			uS,
			M`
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
		H(this, "broken-dashboard-open", { dashboardId: this.dashboard.id });
	}
	render() {
		let { id: e, name: t, error: n } = this.dashboard, r = ch(this.dashboard, this.language);
		return N`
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
K([L({ attribute: !1 })], oE.prototype, "dashboard", void 0), K([L()], oE.prototype, "language", void 0), K([z(".dashboard-card-open")], oE.prototype, "openButton", void 0), oE = K([I("ods-broken-card")], oE);
//#endregion
//#region src/ods-broken-dialog.ts
var sE = class extends F {
	constructor(...e) {
		super(...e), this.saving = !1, this.error = "";
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
		H(this, "broken-dashboard-close");
	}
	exportRecord() {
		H(this, "broken-dashboard-export", { dashboard: this.dashboard });
	}
	showVersions() {
		H(this, "broken-dashboard-versions", { dashboard: this.dashboard });
	}
	requestDelete() {
		H(this, "broken-dashboard-delete", { dashboard: this.dashboard });
	}
	render() {
		let e = A.gallery.broken;
		return N`
      <ha-dialog
        .open=${!0}
        width="small"
        header-title=${e.title}
        header-subtitle=${this.dashboard.name}
        @closed=${this.close}
      >
        <div class="content">
          ${this.error ? N`
                  <ha-alert alert-type="error">${this.error}</ha-alert>
                ` : P}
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
K([L({ attribute: !1 })], sE.prototype, "dashboard", void 0), K([L({ type: Boolean })], sE.prototype, "saving", void 0), K([L()], sE.prototype, "error", void 0), sE = K([I("ods-broken-dialog")], sE);
//#endregion
//#region src/ods-dashboard-card.ts
var cE = {
	width: 240,
	height: 92
}, lE = () => ({
	id: "copy-as-advanced",
	label: A.gallery.menu.copyAsAdvanced,
	icon: "mdi:arrow-all"
}), uE = ({ mode: e }) => [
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
	...e === "basic" ? [lE()] : [],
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
], dE = class extends F {
	constructor(...e) {
		super(...e), this.language = "en", this.menuOpen = !1, this.renaming = !1, this.picture = "", this.draftName = "";
	}
	static {
		this.styles = [
			W,
			G,
			lS,
			uS,
			M`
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
		H(this, "dashboard-open", { dashboard: this.dashboard });
	}
	toggleMenu(e) {
		e.stopPropagation(), H(this, "dashboard-menu-toggle", { dashboardId: this.dashboard.id });
	}
	onMenuSelect(e) {
		let t = uE(this.dashboard).find((t) => t.id === e.detail.id);
		t && (e.stopPropagation(), H(this, "dashboard-menu-action", {
			dashboard: this.dashboard,
			action: t.id
		}));
	}
	onRenameInput(e) {
		H(this, "dashboard-rename-input", { name: wh(e) });
	}
	onRenameKeyDown(e) {
		e.stopPropagation(), e.key === "Enter" ? (e.preventDefault(), H(this, "dashboard-rename-commit")) : e.key === "Escape" && (e.preventDefault(), H(this, "dashboard-rename-cancel"));
	}
	commitRename() {
		H(this, "dashboard-rename-commit");
	}
	renderMiniature() {
		let { display: e } = this.dashboard;
		return N`
      <div class="dashboard-card-preview">
        <span class="mode-badge">${this.modeLabel()}</span>
        <ods-display-preview
          .width=${e.width}
          .height=${e.height}
          .rotation=${e.rotation}
          .background=${e.background}
          .accent=${oh(e.palette)}
          .box=${cE}
          .picture=${this.picture}
        ></ods-display-preview>
        ${this.renderPaletteDots()}
        <span class="dashboard-resolution">${this.resolutionLabel()}</span>
      </div>
    `;
	}
	renderTitle() {
		let { name: e, status: t } = this.dashboard;
		return N`
      <span class="dashboard-card-title">
        ${this.renaming ? N`
                <input
                  class="dashboard-rename-input"
                  aria-label=${A.gallery.renameField(e)}
                  .value=${this.draftName}
                  @input=${this.onRenameInput}
                  @keydown=${this.onRenameKeyDown}
                  @blur=${this.commitRename}
                />
              ` : N`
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
		return N`
      <span
        class="palette-dots"
        role="img"
        aria-label=${yo[e]}
        title=${yo[e]}
      >
        ${bo[e].map((e) => N`
            <i style=${B({ background: e })}></i>
          `)}
      </span>
    `;
	}
	renderMenu() {
		return this.menuOpen ? N`
      <ods-context-menu
        class="dashboard-menu"
        id=${this.menuId}
        label=${A.gallery.menuFor(this.dashboard.name)}
        .entries=${uE(this.dashboard)}
        @menu-select=${this.onMenuSelect}
        @menu-close=${this.toggleMenu}
      ></ods-context-menu>
    ` : P;
	}
	render() {
		let e = this.dashboard;
		return N`
      <article class=${MS({
			"dashboard-card": !0,
			"menu-open": this.menuOpen
		})} data-dashboard-id=${e.id}>
        ${this.renderMiniature()}
        <div class="dashboard-card-copy">
          ${this.renderTitle()}
          <small>
            ${A.gallery.updated(ch(e, this.language))}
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
K([L({ attribute: !1 })], dE.prototype, "dashboard", void 0), K([L()], dE.prototype, "language", void 0), K([L({ type: Boolean })], dE.prototype, "menuOpen", void 0), K([L({ type: Boolean })], dE.prototype, "renaming", void 0), K([L()], dE.prototype, "picture", void 0), K([L()], dE.prototype, "draftName", void 0), K([z(".dashboard-card")], dE.prototype, "box", void 0), K([z(".dashboard-rename-input")], dE.prototype, "renameInput", void 0), K([z(".dashboard-menu-trigger")], dE.prototype, "menuTrigger", void 0), dE = K([I("ods-dashboard-card")], dE);
//#endregion
//#region src/ods-gallery.ts
var X = class extends F {
	constructor(...e) {
		super(...e), this.dashboards = [], this.brokenDashboards = [], this.pictures = /* @__PURE__ */ new Map(), this.error = "", this.saving = !1, this.searchText = "", this.sort = "updated", this.menuDashboardId = "", this.brokenDashboardId = "", this.boxesOnScreen = /* @__PURE__ */ new Set(), this.screen = new IntersectionObserver((e) => this.onScreenChange(e)), this.seen = [], this.onOutsidePointerDown = (e) => {
			this.menuDashboardId && (e.composedPath().some((e) => e instanceof HTMLElement && (e.classList.contains("dashboard-menu") || e.classList.contains("dashboard-menu-trigger"))) || (this.menuDashboardId = ""));
		}, this.onKeyDown = (e) => {
			e.key === "Escape" && (this.brokenDashboardId ? (this.closeBroken(), e.stopPropagation()) : this.dialog && (H(this, "dashboard-dialog-close"), e.stopPropagation()));
		};
	}
	static {
		this.styles = [
			W,
			G,
			lS,
			M`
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
		e.join() !== this.seen.join() && (this.seen = e, H(this, "dashboards-seen", { dashboardIds: e }));
	}
	focus() {
		this.page && Lh(this.page);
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
		H(this, "settings-open");
	}
	importFile() {
		H(this, "dashboard-new-from-file");
	}
	onSearchInput(e) {
		this.searchText = wh(e);
	}
	onSortChange(e) {
		this.sort = wh(e) === "name" ? "name" : "updated";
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
		return N`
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
		return N`
      <ods-broken-card
        .dashboard=${e}
        .language=${this.language}
        @broken-dashboard-open=${this.openBroken}
      ></ods-broken-card>
    `;
	}
	renderBrokenDialog() {
		let e = this.namedBroken.find((e) => e.id === this.brokenDashboardId);
		return e ? N`
      <ods-broken-dialog
        .dashboard=${e}
        .saving=${this.saving}
        .error=${this.failureInDialog}
        @broken-dashboard-close=${this.closeBroken}
        @broken-dashboard-versions=${this.closeBroken}
        @broken-dashboard-delete=${this.closeBroken}
      ></ods-broken-dialog>
    ` : P;
	}
	renderDeleteDialog() {
		return this.dialog !== "delete" || !this.deleting ? P : N`
      <ha-dialog
        .open=${!0}
        width="small"
        header-title=${A.gallery.deleteTitle}
        @closed=${() => H(this, "dashboard-dialog-close")}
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
            @click=${() => H(this, "dashboard-dialog-close")}
          >
            ${A.common.cancel}
          </ha-button>
          <ha-button
            slot="primaryAction"
            variant="danger"
            appearance="filled"
            .disabled=${this.saving}
            @click=${() => H(this, "dashboard-delete-confirm")}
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
		return e ? N`
      <ha-alert alert-type="error">${e}</ha-alert>
    ` : P;
	}
	renderNothing() {
		if (this.dashboards.length + this.brokenDashboards.length > 0) return N`
        <div class="dashboard-no-results">
          <ha-icon icon="mdi:magnify"></ha-icon>
          <strong>${A.gallery.noResults}</strong>
          <span>${A.gallery.noResultsHint}</span>
        </div>
      `;
		let e = A.guide;
		return N`
      <div class="dashboard-no-results dashboard-first">
        <strong>${e.emptyTitle}</strong>
        <span>${e.emptyHint}</span>
        <ha-button
          appearance="filled"
          size="large"
          @click=${() => H(this, "guide-open")}
        >
          ${e.start}
        </ha-button>
      </div>
    `;
	}
	render() {
		let e = Pm(this.dashboards, this.searchText, this.sort, this.language), t = Pm(this.namedBroken, this.searchText, this.sort, this.language);
		return N`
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
              @click=${() => H(this, "dashboard-new")}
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
            @click=${() => H(this, "dashboard-new")}
          >
            <ha-icon icon="mdi:plus"></ha-icon>
            <strong>${A.gallery.newDashboard}</strong>
          </button>
          ${t.map((e) => this.renderBrokenCard(e))}
          ${e.map((e) => this.renderCard(e))}
          ${e.length + t.length === 0 ? this.renderNothing() : P}
        </section>
      </main>
      ${this.renderDeleteDialog()} ${this.renderBrokenDialog()}
    `;
	}
};
K([L({ attribute: !1 })], X.prototype, "dashboards", void 0), K([L({ attribute: !1 })], X.prototype, "brokenDashboards", void 0), K([L({ attribute: !1 })], X.prototype, "pictures", void 0), K([L({ attribute: !1 })], X.prototype, "hass", void 0), K([L()], X.prototype, "error", void 0), K([L({ attribute: !1 })], X.prototype, "failure", void 0), K([L({ type: Boolean })], X.prototype, "saving", void 0), K([L()], X.prototype, "dialog", void 0), K([L({ attribute: !1 })], X.prototype, "draft", void 0), K([L({ attribute: !1 })], X.prototype, "deleting", void 0), K([R()], X.prototype, "searchText", void 0), K([R()], X.prototype, "sort", void 0), K([R()], X.prototype, "menuDashboardId", void 0), K([R()], X.prototype, "brokenDashboardId", void 0), K([z(".dashboard-library")], X.prototype, "page", void 0), K([tp("ods-dashboard-card")], X.prototype, "cards", void 0), X = K([I("ods-gallery")], X);
//#endregion
//#region src/ods-starter-picker.ts
var fE = "", pE = (e) => {
	let t = A.basic;
	return {
		value: e.id,
		icon: e.icon,
		title: e.name,
		hint: e.description,
		tag: e.mode === "basic" ? t.basic : t.advanced,
		picture: e.picture ?? void 0
	};
}, mE = () => ({
	value: fE,
	icon: "mdi:selection",
	title: A.starters.empty,
	hint: A.starters.emptyHint
}), hE = class extends F {
	constructor(...e) {
		super(...e), this.language = "en", this.withoutEmpty = !1, this.gone = "", this.offers = new wy((e) => this.ask(e), () => this.takeOffers());
	}
	static {
		this.styles = [W, M`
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
		!(e.has("display") || e.has("language")) || !this.hass || (Mm(this.display) ? this.offers.clear() : this.offers.update(Sy(this)));
	}
	ask(e) {
		return this.hass ? c_(this.hass, e) : Promise.resolve([]);
	}
	takeOffers() {
		let { starters: e = [] } = this.offers, t = this.wanted ?? this.starter, n = Ty(e, t, this.withoutEmpty);
		this.gone = t && n?.id !== t.id ? t.name : "", this.requestUpdate(), n !== this.starter && H(this, "starter-pick", { starter: n });
	}
	onChoose(e) {
		e.stopPropagation();
		let { value: t } = e.detail;
		this.gone = "";
		let n = this.offers.starters?.find(({ id: e }) => e === t);
		this.wanted = n, H(this, "starter-pick", { starter: n });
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
		return N`
      <ods-choice-tiles
        pictures
        .tiles=${[...this.withoutEmpty ? [] : [mE()], ...e.map(pE)]}
        .value=${this.starter?.id ?? fE}
        .label=${A.starters.title}
        @tile-choose=${this.onChoose}
      ></ods-choice-tiles>
      <div aria-live="polite">
        ${this.notice ? N`
                <p>${this.notice}</p>
              ` : P}
      </div>
    `;
	}
};
K([L({ attribute: !1 })], hE.prototype, "hass", void 0), K([L({ attribute: !1 })], hE.prototype, "display", void 0), K([L()], hE.prototype, "language", void 0), K([L({ attribute: !1 })], hE.prototype, "starter", void 0), K([L({
	type: Boolean,
	attribute: "without-empty"
})], hE.prototype, "withoutEmpty", void 0), K([R()], hE.prototype, "gone", void 0), hE = K([I("ods-starter-picker")], hE);
//#endregion
//#region src/ods-guide-dialog.ts
var gE = "/config/integrations/dashboard", _E = {
	width: 380,
	height: 260
}, vE = class extends F {
	constructor(...e) {
		super(...e), this.devices = [], this.unavailable = [], this.modal = new IC(this, () => this.close(), { staysOnClickBeside: !0 }), this.shownPart = "";
	}
	static {
		this.styles = [
			W,
			G,
			PC,
			FC,
			M`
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
		H(this, "guide-close");
	}
	press(e, t) {
		(t === "send" || t === "keep") && e.detail > 1 || (H(this, "guide-action", { action: t }), t === "redraw" && this.focusHeading());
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
		if (!this.missesDisplays) return P;
		let n = A.guide;
		return N`
      <ha-alert alert-type="info">
        <p>${e.length > 0 ? n.unavailable(e.join(", ")) : n.noDisplay}</p>
        <div class="actions">
          <a href=${gE}>${n.openIntegrations}</a>
          ${this.renderAction({ action: "look-again" })}
        </div>
      </ha-alert>
      ${t.length === 0 ? N`
              <p class="hint">${n.sizeHint}</p>
            ` : P}
    `;
	}
	renderDisplay() {
		let { draft: e, displayRound: t } = this.guide, n = N`
      <ods-display-picker
        .hass=${this.hass}
        .display=${e.display}
        .devices=${this.devices}
      ></ods-display-picker>
    `;
		return N`
      ${this.renderMissingDisplays()} ${US(t, n)}
    `;
	}
	renderStarters() {
		let { draft: e, starter: t } = this.guide, n = A.guide;
		return N`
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
		return N`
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
		return N`
      <div class="picture">
        <ods-display-preview
          .width=${n}
          .height=${r}
          .rotation=${i}
          .background=${a}
          .box=${_E}
          .picture=${t?.imageUrl ?? ""}
        ></ods-display-preview>
        ${Sb(this.guide) ? this.renderAction({ action: "redraw" }) : P}
      </div>
    `;
	}
	renderPrompts() {
		let { picture: e, result: t, isSendUnsure: n } = this.guide, r = e?.sourcePrompts ?? [], i = t !== void 0 && !n;
		return r.length === 0 || i ? P : N`
      <p>${A.guide.withoutSource(r.join(", "))}</p>
      ${Cb(this.guide) ? this.renderAction({ action: "choose-sources" }) : P}
    `;
	}
	renderResult() {
		let { result: e } = this.guide;
		return e ? N`
      <ha-alert alert-type=${e.type}>${e.text}</ha-alert>
    ` : P;
	}
	renderDestination() {
		let { draft: e, result: t } = this.guide, n = A.guide;
		return t ? P : N`
      <p>
        ${e.display.deviceId ? n.goesTo(this.deviceName) : n.noDestination}
      </p>
    `;
	}
	renderRefreshing() {
		return this.guide.draft.display.deviceId ? N`
      <p class="hint">${A.guide.refreshing}</p>
    ` : P;
	}
	renderSend() {
		let { prepared: e } = this.guide;
		return N`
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
		return e ? N`
      <ha-alert alert-type="error">${e}</ha-alert>
    ` : P;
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
		return N`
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
		return N`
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
K([L({ attribute: !1 })], vE.prototype, "hass", void 0), K([L({ attribute: !1 })], vE.prototype, "guide", void 0), K([L({ attribute: !1 })], vE.prototype, "devices", void 0), K([L({ attribute: !1 })], vE.prototype, "unavailable", void 0), vE = K([I("ods-guide-dialog")], vE);
//#endregion
//#region src/ods-layout-picker.ts
var yE = {
	width: 56,
	height: 40
}, bE = 3, xE = 22, SE = (e) => {
	let t = Math.min(yE.width / e.width, yE.height / e.height);
	return {
		width: Math.round(Math.max(e.width * t, xE)),
		height: Math.round(Math.max(e.height * t, xE))
	};
}, CE = class extends F {
	constructor(...e) {
		super(...e), this.focusedId = "";
	}
	static {
		this.styles = [W, M`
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
		t instanceof Element && rT(e, t);
	}
	pick(e) {
		H(this, "ready-made-pick", { layout: e });
	}
	renderRegion(e, t, n) {
		let r = (n.width + bE) / t.columns, i = (n.height + bE) / t.rows;
		return jf`
      <rect
        x=${e.column * r + .5}
        y=${e.row * i + .5}
        width=${e.columnSpan * r - bE - 1}
        height=${e.rowSpan * i - bE - 1}
        rx="2"
      ></rect>
    `;
	}
	renderPicture(e) {
		let t = SE(this.space);
		return N`
      <svg width=${t.width} height=${t.height} aria-hidden="true">
        ${e.regions.map((n) => this.renderRegion(n, e, t))}
      </svg>
    `;
	}
	renderLayout(e, t, n) {
		return N`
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
		return N`
      <div
        class="layouts"
        role="radiogroup"
        aria-label=${A.basic.readyMadeHeading}
        @keydown=${this.onKeyDown}
        @focusout=${this.onFocusOut}
      >
        ${cC(e, ({ id: e }) => e, (e) => this.renderLayout(e, e.id === t, e.id === n))}
      </div>
    `;
	}
};
K([L({ attribute: !1 })], CE.prototype, "space", void 0), K([L({ attribute: !1 })], CE.prototype, "layout", void 0), K([R()], CE.prototype, "focusedId", void 0), CE = K([I("ods-layout-picker")], CE);
//#endregion
//#region src/ods-split-tools.ts
var wE = ["columns", "rows"], TE = class extends F {
	static {
		this.styles = [W, M`
      :host {
        display: block;
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .title {
        color: var(--studio-text);
      }
      .buttons,
      .reasons p {
        margin-top: var(--ha-space-2, 8px);
      }
      .buttons {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ha-space-2, 8px);
      }
      button {
        display: grid;
        justify-items: center;
        align-content: start;
        gap: var(--ha-space-1, 4px);
        padding: var(--ha-space-2, 8px) var(--ha-space-1, 4px);
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font-size: 12px;
        line-height: 1.3;
        overflow-wrap: anywhere;
        cursor: pointer;
      }
      button:hover {
        border-color: var(--studio-accent);
      }
      button[aria-disabled="true"] {
        border-color: var(--studio-border);
        opacity: 0.5;
        cursor: default;
      }
    `];
	}
	get context() {
		return {
			canUndo: !1,
			canRedo: !1,
			basic: !0,
			splitting: this.choice
		};
	}
	onKeyDown(e) {
		e.repeat && e.key === "Enter" && e.preventDefault();
	}
	renderButton(e) {
		let t = `split-${e}`, { label: n, icon: r, enabled: i } = Yp(Up(t), this.context);
		return N`
      <button
        type="button"
        aria-disabled=${i ? "false" : "true"}
        aria-describedby="why-${e}"
        @keydown=${this.onKeyDown}
        @click=${() => H(this, "command", { id: t })}
      >
        <ha-icon .icon=${r}></ha-icon>
        <span>${n}</span>
      </button>
    `;
	}
	reasonText({ letter: e }, t, n) {
		let { tooNarrow: r, tooLow: i, gridTooLarge: a, tooManySplits: o } = A.split;
		if (t.reason === "grid") return a;
		if (t.reason === "many") return o;
		let { pixels: s, needed: c } = t;
		return n === "columns" ? r(e, s, c) : i(e, s, c);
	}
	renderReasons(e) {
		let t = wE.map((t) => {
			let n = e.refusals[t];
			return n ? this.reasonText(e, n, t) : "";
		});
		return t.map((e, n) => {
			if (!e) return P;
			let r = t.indexOf(e) < n;
			return N`
        <p id="why-${wE[n]}" ?hidden=${r}>${e}</p>
      `;
		});
	}
	render() {
		let { choice: e } = this;
		return N`
      <p id="title" class="title">
        ${e ? A.split.title(e.letter) : A.split.selectFirst}
      </p>
      <div class="buttons" role="group" aria-labelledby="title">
        ${wE.map((e) => this.renderButton(e))}
      </div>
      <div class="reasons" role="status">
        ${e ? this.renderReasons(e) : P}
      </div>
    `;
	}
};
K([L({ attribute: !1 })], TE.prototype, "choice", void 0), TE = K([I("ods-split-tools")], TE);
//#endregion
//#region src/ods-layout-panel.ts
var EE = (e) => e === "columns" || e === "rows" || e === "gap", DE = "padding", OE = 1024, kE = class extends F {
	constructor(...e) {
		super(...e), this.showsRegions = !1;
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
		n === "" || !Number.isFinite(r) || (EE(t) && H(this, "grid-change", { [t]: this.withinLimits(t, r) }), t === DE && H(this, "display-number-change", {
			key: DE,
			value: r
		}));
	}
	renderField(e, t, n, r, i) {
		return N`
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
		return N`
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
		return N`
      <div class="section">
        <h3>${A.basic.gridHeading}</h3>
        <div class="fields">
          ${this.renderField("columns", this.layout.columns, A.basic.columns, e, t)}
          ${this.renderField("rows", this.layout.rows, A.basic.rows, e, t)}
          ${this.renderField("gap", this.layout.gap, A.basic.gap, 0, n)}
          ${this.renderField(DE, r, A.fields.padding, 0, OE)}
        </div>
      </div>
    `;
	}
	renderRegions() {
		return N`
      <div class="section">
        <h3>${A.basic.regionsHeading}</h3>
        <span class="count" role="status">
          ${A.basic.regionCount(x_(this.layout).length)}
        </span>
        ${this.showsRegions ? N`
                <ods-split-tools .choice=${this.splitting}></ods-split-tools>
              ` : P}
        <p>${A.basic.regionsHint}</p>
      </div>
    `;
	}
	render() {
		return !this.layout || !this.limits ? P : N`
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
K([L({ attribute: !1 })], kE.prototype, "layout", void 0), K([L({ attribute: !1 })], kE.prototype, "limits", void 0), K([L({ attribute: !1 })], kE.prototype, "display", void 0), K([L({ attribute: !1 })], kE.prototype, "splitting", void 0), K([L({ type: Boolean })], kE.prototype, "showsRegions", void 0), kE = K([I("ods-layout-panel")], kE);
//#endregion
//#region src/ods-settings-fonts.ts
var AE = 6, jE = (e, t) => {
	let n = ig(e);
	return (n ? A.settings.fonts.errors[n] : void 0) ?? V(e, t);
}, ME = class extends F {
	constructor(...e) {
		super(...e), this.fonts = [], this.error = "", this.busy = !1, this.dragging = !1;
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
			this.show(await d_(this.hass));
		} catch (e) {
			this.error = V(e, A.settings.fonts.loadFailed);
		}
	}
	willUpdate(e) {
		e.has("hass") && this.fonts.length === 0 && this.refresh();
	}
	show(e) {
		this.fonts = e, g_(e);
	}
	async installFile(e) {
		if (this.hass) {
			if (!fg(e.name)) {
				this.error = A.settings.fonts.notFontFile(e.name);
				return;
			}
			if (e.size > 2097152) {
				this.error = A.settings.fonts.errors.invalid_size;
				return;
			}
			try {
				let t = await pg(e);
				this.show(await f_(this.hass, e.name, t));
			} catch (e) {
				this.error = jE(e, A.settings.fonts.installFailed);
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
				this.show(await p_(this.hass, e.name, !0));
			} catch (e) {
				this.error = jE(e, A.settings.fonts.removeFailed);
			}
		}
	}
	removalBody(e) {
		if (e.usedBy.length === 0) return A.settings.fonts.removeUnusedBody;
		let t = e.usedBy.slice(0, AE).map((e) => e.name).join(", "), n = e.usedBy.length - AE;
		return A.settings.fonts.removeUsedBody(e.usedBy.length, n > 0 ? `${t}, +${n}` : t);
	}
	renderDrop() {
		return N`
      <div
        class="drop ${this.dragging ? "over" : ""}"
        @dragover=${this.onDragOver}
        @dragleave=${this.onDragLeave}
        @drop=${this.onDrop}
      >
        <ha-icon icon="mdi:file-upload-outline"></ha-icon>
        <span class="hint">
          <strong>${A.settings.fonts.dropHint}</strong>
          ${A.settings.fonts.limit(mg(dg))}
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
          accept=${ug}
          multiple
          hidden
          aria-label=${A.settings.fonts.install}
          @change=${this.onFilesChosen}
        />
      </div>
    `;
	}
	renderUsage(e) {
		return e.usedBy.length === 0 ? N`
        <span class="chip">${A.settings.fonts.unused}</span>
      ` : N`
      <span class="chip used" title=${e.usedBy.map((e) => e.name).join(", ")}>
        ${A.settings.fonts.usedIn(e.usedBy.length)}
      </span>
    `;
	}
	renderAction(e) {
		if (e.bundled) return N`
        <span class="chip">${A.settings.fonts.bundled}</span>
      `;
		let t = A.settings.fonts.remove(e.name);
		return N`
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
		return N`
      <li class="font" data-font=${e.name}>
        <ods-font-sample .hass=${this.hass} .font=${e}></ods-font-sample>
        <div>
          <span class="family">${e.family} ${e.style}</span>
          <span class="file">${e.name} · ${mg(e.size)}</span>
          <div class="chips">${this.renderUsage(e)}</div>
        </div>
        ${this.renderAction(e)}
      </li>
    `;
	}
	renderError() {
		return this.error ? N`
      <ha-alert alert-type="error">${this.error}</ha-alert>
    ` : P;
	}
	renderRemoval() {
		let e = this.removing;
		return e ? N`
      <ods-confirm-dialog
        .eyebrow=${A.settings.fonts.eyebrow}
        .heading=${A.settings.fonts.removeTitle(e.name)}
        .body=${this.removalBody(e)}
        .confirmLabel=${A.settings.fonts.removeAction}
        @confirm-cancel=${this.cancelRemoval}
        @confirm-accept=${this.confirmRemoval}
      ></ods-confirm-dialog>
    ` : P;
	}
	render() {
		return N`
      ${this.renderError()} ${this.renderDrop()}
      <ul class="list" aria-label=${A.settings.fonts.list}>
        ${this.fonts.map((e) => this.renderFont(e))}
      </ul>
      ${this.renderRemoval()}
    `;
	}
};
K([L({ attribute: !1 })], ME.prototype, "hass", void 0), K([R()], ME.prototype, "fonts", void 0), K([R()], ME.prototype, "error", void 0), K([R()], ME.prototype, "busy", void 0), K([R()], ME.prototype, "dragging", void 0), K([R()], ME.prototype, "removing", void 0), ME = K([I("ods-settings-fonts")], ME);
//#endregion
//#region src/settings-stats.ts
var NE = (e) => {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) for (let e of l(n.items)) {
		if (e.kind !== "widget") continue;
		let n = e.widget.type;
		t.set(n, (t.get(n) ?? 0) + 1);
	}
	return t;
}, PE = (e, t) => {
	let n = new Map(t.map((e) => [e.id, e.name])), r = [...NE(e)].map(([e, t]) => ({
		id: e,
		name: n.get(e) ?? e,
		count: t
	})).sort((e, t) => t.count - e.count || e.name.localeCompare(t.name));
	return {
		dashboards: e.length,
		elements: e.reduce((e, t) => e + l(t.items).length, 0),
		widgetUse: r
	};
}, FE = class extends F {
	constructor(...e) {
		super(...e), this.dashboards = [], this.widgets = [], this.fontCount = 0;
	}
	static {
		this.styles = [W, M`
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
		return N`
      <li class="tile">
        <strong>${t}</strong>
        <span>${e}</span>
      </li>
    `;
	}
	renderUse(e, t) {
		return N`
      <li data-widget=${e.id}>
        <span>${e.name}</span>
        <span
          class="bar"
          style=${B({ width: `${e.count / t * 100}%` })}
        ></span>
        <span class="count">${A.settings.overview.times(e.count)}</span>
      </li>
    `;
	}
	renderWidgetUse(e) {
		if (e.length === 0) return N`
        <p class="none">${A.settings.overview.noneUsed}</p>
      `;
		let t = e[0].count;
		return N`
      <ul class="use">
        ${e.map((e) => this.renderUse(e, t))}
      </ul>
    `;
	}
	render() {
		let e = PE(this.dashboards, this.widgets), t = A.settings.overview;
		return N`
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
K([L({ attribute: !1 })], FE.prototype, "dashboards", void 0), K([L({ attribute: !1 })], FE.prototype, "widgets", void 0), K([L({ type: Number })], FE.prototype, "fontCount", void 0), FE = K([I("ods-settings-overview")], FE);
//#endregion
//#region src/ods-settings-widgets.ts
var IE = class extends F {
	constructor(...e) {
		super(...e), this.widgets = [], this.errors = [];
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
		H(this, "widgets-reload");
	}
	renderPicture(e) {
		return e.preview ? N`
      <div class="picture">
        <img
          src=${e.preview}
          alt=${e.name}
          loading="lazy"
          decoding="async"
        />
      </div>
    ` : N`
        <div class="picture" title=${A.settings.widgets.noPreview}>
          <ha-icon icon=${e.icon}></ha-icon>
        </div>
      `;
	}
	renderWidget(e) {
		let { width: t, height: n } = e.layout.defaultSize, r = e.builtin ? A.settings.widgets.builtin : A.settings.widgets.custom;
		return N`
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
		return this.errors.length === 0 ? P : N`
      <ha-alert alert-type="warning" title=${A.settings.widgets.errors}>
        ${this.errors.map((e) => N`
            <div>
              <strong>${e.folder}</strong>
              : ${e.message}
            </div>
          `)}
      </ha-alert>
    `;
	}
	render() {
		return N`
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
K([L({ attribute: !1 })], IE.prototype, "widgets", void 0), K([L({ attribute: !1 })], IE.prototype, "errors", void 0), IE = K([I("ods-settings-widgets")], IE);
//#endregion
//#region src/ods-settings.ts
var LE = () => ({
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
}), RE = () => [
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
], zE = class extends F {
	constructor(...e) {
		super(...e), this.dashboards = [], this.widgets = [], this.widgetErrors = [], this.tab = "overview", this.fontCount = 0;
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
			this.fontCount = (await h_(this.hass)).length;
		} catch {
			this.fontCount = 0;
		}
	}
	close() {
		H(this, "settings-close");
	}
	select(e) {
		this.tab = e, e === "overview" && this.countFonts();
	}
	renderTab(e) {
		return N`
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
		return N`
      <li class=${e.soon ? "soon" : ""}>
        <ha-icon
          icon=${e.soon ? "mdi:clock-outline" : "mdi:check"}
        ></ha-icon>
        ${e.label}
        ${e.soon ? N`
                <small>${A.settings.soon}</small>
              ` : P}
      </li>
    `;
	}
	renderAbout() {
		let e = LE()[this.tab];
		return N`
      <div class="about">
        <p>${e.text}</p>
        <ul>
          ${e.abilities.map((e) => this.renderAbility(e))}
        </ul>
      </div>
    `;
	}
	renderBody() {
		return this.tab === "fonts" ? N`
        <ods-settings-fonts .hass=${this.hass}></ods-settings-fonts>
      ` : this.tab === "widgets" ? N`
        <ods-settings-widgets
          .widgets=${this.widgets}
          .errors=${this.widgetErrors}
        ></ods-settings-widgets>
      ` : N`
      <ods-settings-overview
        .dashboards=${this.dashboards}
        .widgets=${this.widgets}
        .fontCount=${this.fontCount}
      ></ods-settings-overview>
    `;
	}
	render() {
		return N`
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
          ${RE().map((e) => this.renderTab(e))}
        </nav>
        <div class="body" role="tabpanel">
          ${this.renderAbout()} ${this.renderBody()}
        </div>
      </main>
    `;
	}
};
K([L({ attribute: !1 })], zE.prototype, "hass", void 0), K([L({ attribute: !1 })], zE.prototype, "dashboards", void 0), K([L({ attribute: !1 })], zE.prototype, "widgets", void 0), K([L({ attribute: !1 })], zE.prototype, "widgetErrors", void 0), K([R()], zE.prototype, "tab", void 0), K([R()], zE.prototype, "fontCount", void 0), zE = K([I("ods-settings")], zE);
//#endregion
//#region src/ods-export-button.ts
var BE = [{
	format: "json",
	icon: "mdi:code-json"
}, {
	format: "yaml",
	icon: "mdi:format-list-bulleted-type"
}], VE = 190, HE = class extends F {
	constructor(...e) {
		super(...e), this.closedAt = 0;
	}
	static {
		this.styles = [W, M`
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
		this.anchor = void 0, H(this, "dashboard-export", { format: e });
	}
	renderFormats() {
		return this.anchor ? N`
      <ods-popover
        .heading=${A.header.exportAs}
        .anchor=${this.anchor}
        .width=${VE}
        @popover-close=${this.close}
      >
        ${BE.map(({ format: e, icon: t }) => N`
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
    ` : P;
	}
	render() {
		return N`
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
K([R()], HE.prototype, "anchor", void 0), K([z(".format")], HE.prototype, "firstFormat", void 0), HE = K([I("ods-export-button")], HE);
//#endregion
//#region src/ods-header.ts
var UE = class extends F {
	constructor(...e) {
		super(...e), this.deviceName = "", this.view = "design", this.dirty = !1, this.saving = !1, this.sending = !1;
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
		H(this, "dashboard-name-change", { name: wh(e) });
	}
	get statusToggleLabel() {
		return this.dashboard.status === "ready" ? A.header.setDraft : A.header.setReady;
	}
	sendToDevice() {
		H(this, "send-to-device");
	}
	renderDisplayButton() {
		let { width: e, height: t } = this.dashboard.display, n = [A.common.size(e, t), this.deviceName].filter(Boolean).join(" · "), r = A.header.settings(n);
		return N`
      <button
        class="display-button"
        type="button"
        title=${r}
        aria-label=${r}
        @click=${() => H(this, "dashboard-settings-open")}
      >
        <ha-icon icon="mdi:monitor"></ha-icon>
        <span>${n}</span>
      </button>
    `;
	}
	renderFileButtons() {
		return N`
      <ods-export-button></ods-export-button>
      <ha-button
        appearance="plain"
        title=${A.header.importTitle}
        @click=${() => H(this, "dashboard-import")}
      >
        <ha-icon slot="start" icon="mdi:upload"></ha-icon>
        ${A.header.importDashboard}
      </ha-button>
    `;
	}
	renderSendButton() {
		return this.dashboard.display.deviceId ? N`
      <ha-button
        appearance="plain"
        .disabled=${this.sending}
        @click=${this.sendToDevice}
      >
        <ha-icon slot="start" icon="mdi:send"></ha-icon>
        ${this.sending ? A.header.sendingToDevice : A.header.sendToDevice}
      </ha-button>
    ` : P;
	}
	renderTab(e, t) {
		let n = this.view === e;
		return N`
      <button
        class=${n ? "active" : ""}
        aria-pressed=${n}
        @click=${() => H(this, "view-change", { view: e })}
      >
        <ha-icon icon=${t}></ha-icon>
        ${A.header[e]}
      </button>
    `;
	}
	render() {
		let e = this.dashboard;
		return N`
      <header class="topbar">
        <div class="editor-title">
          <div class="editor-breadcrumb">
            <strong class="studio-name">${A.header.studio}</strong>
            <span class="breadcrumb-divider">/</span>
            <button
              class="breadcrumb-link"
              @click=${() => H(this, "show-dashboards")}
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
            @click=${() => H(this, "toggle-ready")}
          >
            ${this.statusToggleLabel}
          </ha-button>
          <button
            class="icon-button"
            title=${A.header.help}
            aria-label=${A.header.help}
            @click=${() => H(this, "help-open")}
          >
            <ha-icon icon="mdi:keyboard-outline"></ha-icon>
          </button>
          <ha-button
            appearance="filled"
            .disabled=${!this.dirty || this.saving}
            @click=${() => H(this, "dashboard-save")}
          >
            ${this.saving ? A.header.saving : A.header.save}
          </ha-button>
        </div>
      </header>
    `;
	}
};
K([L({ attribute: !1 })], UE.prototype, "dashboard", void 0), K([L()], UE.prototype, "deviceName", void 0), K([L()], UE.prototype, "view", void 0), K([L({ type: Boolean })], UE.prototype, "dirty", void 0), K([L({ type: Boolean })], UE.prototype, "saving", void 0), K([L({ type: Boolean })], UE.prototype, "sending", void 0), K([z(".display-button")], UE.prototype, "displayButton", void 0), UE = K([I("ods-header")], UE);
//#endregion
//#region src/item-labels.ts
var WE = (e, t, n) => {
	if (e.kind === "widget") return t.find((t) => t.id === e.widget.type);
	if (e.kind !== "container") return n.find((t) => t.type === e.primitive.type);
}, GE = (e, t, n) => e.kind === "container" ? e.grouped ? "mdi:group" : "mdi:select-all" : WE(e, t, n)?.icon ?? "mdi:puzzle", KE = (e, t) => JSON.stringify(e ?? null) === JSON.stringify(t ?? null), qE = (e, t, n = {}) => e.filter((e) => e.key in n || !KE(t[e.key], e.default)), JE = (e) => Object.fromEntries(e.map((e) => [e.key, e.default ?? null])), YE = "{{  }}", XE = class extends F {
	constructor(...e) {
		super(...e), this.label = "", this.fieldKey = "", this.disabled = !1, this.focusEditor = !1;
	}
	static {
		this.styles = [W, M`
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
		H(this, "expression-change", {
			key: this.fieldKey,
			template: e
		});
	}
	toggle() {
		this.change(this.expression === void 0 ? void 0 : null);
	}
	onLiteralInput(e) {
		let t = e.composedPath()[0];
		t instanceof HTMLInputElement && t.type === "text" && t.value.trimStart().startsWith("{") && (this.focusEditor = !0, this.change(YE));
	}
	onEditorChange(e) {
		if (!(e.target instanceof HTMLTextAreaElement)) return;
		let t = e.target.value;
		this.change(Re(t) ? t : null);
	}
	renderEditor(e) {
		return N`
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
		return N`
      <div class="row" @input=${e ? P : this.onLiteralInput}>
        ${this.expression === void 0 ? N`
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
K([L()], XE.prototype, "label", void 0), K([L()], XE.prototype, "fieldKey", void 0), K([L()], XE.prototype, "expression", void 0), K([L({ type: Boolean })], XE.prototype, "disabled", void 0), K([z("textarea")], XE.prototype, "editor", void 0), XE = K([I("ods-expression-field")], XE);
//#endregion
//#region src/ods-size-field.ts
var ZE = class extends F {
	constructor(...e) {
		super(...e), this.label = "", this.disabled = !1, this.focusNumber = !1;
	}
	static {
		this.styles = [
			W,
			dS,
			M`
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
		H(this, "layout-rule-change", {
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
		let t = Bs.find((t) => t === wh(e));
		t && this.change(ic(this.key, t, this.value, this.context));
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
		return N`
      <div class="box ${this.disabled ? "disabled" : ""}">
        <select
          aria-label=${A.layoutRules.unitOf(this.label)}
          .disabled=${this.disabled}
          @change=${this.onUnitChange}
        >
          ${Bs.map((e) => N`
              <option value=${e} .selected=${e === this.unit}>
                ${this.unitLabel(e)}
              </option>
            `)}
        </select>
      </div>
    `;
	}
	renderReset() {
		if (this.unit === "auto") return N`
        <span class="reset"></span>
      `;
		let { removeLimit: e, resetSize: t } = A.layoutRules, n = (Ws(this.key) ? e : t)(this.label);
		return N`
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
		return N`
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
K([L()], ZE.prototype, "label", void 0), K([L({ attribute: !1 })], ZE.prototype, "key", void 0), K([L({ attribute: !1 })], ZE.prototype, "value", void 0), K([L({ attribute: !1 })], ZE.prototype, "context", void 0), K([L({ type: Boolean })], ZE.prototype, "disabled", void 0), K([z("ods-property-field")], ZE.prototype, "number", void 0), ZE = K([I("ods-size-field")], ZE);
//#endregion
//#region src/ods-yaml-rules.ts
var QE = class extends F {
	constructor(...e) {
		super(...e), this.rules = [], this.disabled = !1;
	}
	static {
		this.styles = [
			W,
			fS,
			M`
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
		H(this, "layout-rule-change", {
			key: e,
			value: null
		});
	}
	renderRule({ key: e, text: t }) {
		let n = A.layoutRules;
		return N`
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
		return this.rules.length === 0 ? P : N`
      <div class="yaml-rules">
        <h3>${A.layoutRules.fromYaml}</h3>
        ${this.rules.map((e) => this.renderRule(e))}
      </div>
    `;
	}
};
K([L({ attribute: !1 })], QE.prototype, "rules", void 0), K([L({ type: Boolean })], QE.prototype, "disabled", void 0), QE = K([I("ods-yaml-rules")], QE);
//#endregion
//#region src/ods-child-rules.ts
var $E = class extends F {
	constructor(...e) {
		super(...e), this.limitsOpen = !1;
	}
	static {
		this.styles = [
			W,
			fS,
			M`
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
		let { value: t } = e.detail, n = Os(this.context.layout, this.item).find((t) => t.key === e.detail.key)?.key, r = typeof t == "boolean" ? Number(t) : t;
		n && H(this, "layout-rule-change", {
			key: n,
			value: r
		});
	}
	renderPlace(e, t) {
		let n = this.context.frame?.[t];
		return N`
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
		return N`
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
		return N`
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
		return N`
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
		let e = A.fields, t = Os(this.context.layout, this.item), n = Ms(this.item).filter(({ key: e }) => Se(e));
		return N`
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
        .rules=${n}
        .disabled=${this.item.locked}
        @layout-rule-change=${this.onTakenOut}
      ></ods-yaml-rules>
    `;
	}
};
K([L({ attribute: !1 })], $E.prototype, "item", void 0), K([L({ attribute: !1 })], $E.prototype, "context", void 0), K([R()], $E.prototype, "limitsOpen", void 0), $E = K([I("ods-child-rules")], $E);
//#endregion
//#region src/ods-layout-rules.ts
var eD = class extends F {
	constructor(...e) {
		super(...e), this.primitives = [], this.gapsOpen = !1;
	}
	static {
		this.styles = [
			W,
			fS,
			M`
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
		H(this, "layout-rule-change", {
			key: e,
			value: t
		});
	}
	replace(e, t) {
		this.focusNext = e, this.change(e, t);
	}
	focusLayout() {
		this.focusNext = vs().key;
	}
	onChoice(e) {
		e.stopPropagation();
		let { value: t } = e.detail, n = as.find((e) => e === t);
		this.refusedLayout = void 0, !(!n || n === hs(this.rules)) && (!r(this.item) && this.refused ? this.refusedLayout = n : H(this, "layout-choose", { choice: n }));
	}
	onGapsToggle(e) {
		e.currentTarget instanceof HTMLDetailsElement && (this.gapsOpen = e.currentTarget.open);
	}
	get refused() {
		return dc(this.item.children, this.primitives);
	}
	renderRefusal() {
		let { refused: e, refusedLayout: t } = this;
		return !e || !t || r(this.item) ? P : N`
      <p class="field-help refusal" role="alert">
        ${Jl(e, t)}
      </p>
    `;
	}
	renderChoice() {
		let e = hs(this.rules);
		return N`
      <div class="value-field wide">
        <ods-value-field
          .field=${vs()}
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
		let t = Ms(this.item).find(({ key: t }) => t === e.key);
		return t ? this.renderCustom(e, t) : N`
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
		return N`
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
		return N`
      <details
        class="disclosure"
        .open=${this.gapsOpen}
        @toggle=${this.onGapsToggle}
      >
        <summary>${A.layoutRules.gaps}</summary>
        <div class="value-fields">
          ${bs(this.rules).map((e) => this.renderField(e))}
        </div>
        ${n ? N`
                <p class="field-help">${A.layoutRules.gapUnused}</p>
              ` : P}
      </details>
    `;
	}
	renderRules() {
		let e = ws(ms(this.rules)), t = Ms(this.item).filter(({ key: e, replacement: t }) => t === void 0 && !Se(e));
		return N`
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
		let e = r(this.item), t = e ? ys() : [];
		return N`
      <div class="value-fields">
        ${this.renderChoice()}
        ${t.map((e) => this.renderField(e))}
      </div>
      ${e ? this.renderRules() : P}
    `;
	}
};
K([L({ attribute: !1 })], eD.prototype, "item", void 0), K([L({ attribute: !1 })], eD.prototype, "primitives", void 0), K([R()], eD.prototype, "gapsOpen", void 0), K([R()], eD.prototype, "refusedLayout", void 0), eD = K([I("ods-layout-rules")], eD);
//#endregion
//#region src/structure-model.ts
var tD = (e, t) => `${e.name} ${xc(e)}`.toLocaleLowerCase().includes(t), nD = (e, t) => {
	let n = /* @__PURE__ */ new Set();
	for (let r of l(e)) if (tD(r, t)) {
		n.add(r.id);
		for (let t of d(e, r.id)) n.add(t.id);
	}
	return n;
}, rD = (e, n, r, i, o) => a(e, o).flatMap((e) => {
	if (i && !i.has(e.id)) return [];
	let a = {
		item: e,
		depth: n
	};
	return t(e) && (i || !r.has(e.id)) ? [a, ...rD(e.children, n + 1, r, i, e)] : [a];
}), iD = (e, t, n = "") => {
	let r = n.trim().toLocaleLowerCase();
	return rD(e, 0, t, r ? nD(e, r) : void 0);
}, aD = (e, t) => t && e >= .25 && e <= .75 ? "inside" : e < .5 ? "before" : "after", oD = (e, t, n) => {
	let r = e.findIndex((e) => e.item.id === t);
	return r < 0 ? e[0] : e[Math.min(e.length - 1, Math.max(0, r + n))];
}, sD = 4, cD = 16, lD = (e) => {
	let n = [
		"toggle-hidden",
		"toggle-locked",
		"delete-item"
	];
	return t(e) ? [...e.grouped ? ["enter-group", "ungroup"] : ["group"], ...n] : n;
}, Z = class extends F {
	constructor(...e) {
		super(...e), this.items = [], this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.renameRequestId = "", this.collapsed = /* @__PURE__ */ new Set(), this.searchText = "", this.renamingId = "", this.draggingId = "", this.suppressClick = !1;
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
        padding: 2px 3px 2px calc(var(--depth, 0) * ${cD}px + 3px);
        border: 1px solid transparent;
        border-radius: 5px;
      }
      .layer-row[data-depth]:not([data-depth="0"])::after {
        content: "";
        position: absolute;
        left: calc(var(--depth) * ${cD}px - 5px);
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
			e && this.startRename(e), H(this, "rename-handled");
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
		this.searchText = wh(e);
	}
	startRename(e) {
		this.renamingId = e.id, this.updateComplete.then(() => this.shadowRoot?.querySelector(".rename")?.select());
	}
	commitRename(e, t) {
		this.renamingId === t.id && (this.renamingId = "", H(this, "item-rename", {
			itemId: t.id,
			name: wh(e)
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
		this.stopGesture = oC({
			origin: e,
			threshold: sD,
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
				}, 0), n && H(this, "layers-reorder", {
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
		let o = r.getBoundingClientRect(), s = aD((e.clientY - o.top) / o.height, t(a));
		if (this.policy.allows("structure", [n])) return {
			itemId: a.id,
			zone: s
		};
	}
	clearDrag() {
		this.draggingId = "", this.dropTarget = void 0;
	}
	runCommand(e, t, n) {
		e.stopPropagation(), H(this, "command", {
			id: t,
			itemId: n.id
		});
	}
	collapse() {
		H(this, "inspector-collapse", { collapsed: !0 });
	}
	selectRow(e, t) {
		this.suppressClick || H(this, "item-select", {
			itemId: t.id,
			additive: Ph(e)
		});
	}
	selectRoot() {
		H(this, "item-select", { itemId: "" });
	}
	exitGroup() {
		H(this, "command", { id: "exit-group" });
	}
	onRowContextMenu(e, t) {
		e.preventDefault(), e.stopPropagation(), H(this, "context-menu", {
			source: "tree",
			itemId: t.id,
			clientX: e.clientX,
			clientY: e.clientY
		});
	}
	isSpaceForRow(e) {
		return e.key === " " && Mh(e, this.focusSource.isPointer);
	}
	onRootKeyDown(e) {
		(e.key === "Enter" || this.isSpaceForRow(e)) && (e.preventDefault(), this.selectRoot());
	}
	onRowKeyDown(e, t) {
		e.target === e.currentTarget && (this.isSpaceForRow(e) && (e.preventDefault(), H(this, "item-select", { itemId: t.id })), e.key === "F2" && (e.preventDefault(), this.startRename(t)));
	}
	onTreeKeyDown(e) {
		if (e.target instanceof HTMLInputElement) return;
		if (e.altKey) {
			this.selectFocusedRow(e);
			return;
		}
		let t = iD(this.items, this.collapsed, this.searchText), n = c(this.items, this.selectedItemId);
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			e.preventDefault();
			let n = oD(t, this.selectedItemId, e.key === "ArrowDown" ? 1 : -1);
			n && this.focusAndSelect(n);
		}
		e.key === "ArrowLeft" && n && (e.preventDefault(), this.foldOrGoUp(n, t)), e.key === "ArrowRight" && n && (e.preventDefault(), this.unfoldOrGoDown(n, t));
	}
	selectFocusedRow({ key: e }) {
		if (e !== "ArrowUp" && e !== "ArrowDown") return;
		let t = this.itemIdOfFocus();
		t && !this.selectedItemIds.includes(t) && H(this, "item-select", { itemId: t });
	}
	focusAndSelect(e) {
		H(this, "item-select", { itemId: e.item.id }), this.updateComplete.then(() => this.rowOf(e.item.id)?.focus());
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
			...Sp(t),
			policy: this.policy
		}, r = Up(e);
		if (!r.isEnabled(n)) return P;
		let i = Yp(r, n, Nh());
		return N`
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
		if (!t(e)) return N`
        <span></span>
      `;
		let n = !this.collapsed.has(e.id);
		return N`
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
		return this.renamingId === e.id ? N`
      <input
        class="rename"
        aria-label=${A.structure.rename}
        .value=${e.name}
        @click=${(e) => e.stopPropagation()}
        @keydown=${(t) => this.onRenameKeyDown(t, e)}
        @blur=${(t) => this.commitRename(t, e)}
      />
    ` : N`
        <strong>${e.name}</strong>
      `;
	}
	kindLabel(e) {
		return e.kind === "widget" ? A.structure.widget : e.kind === "container" ? e.grouped ? A.structure.group : A.structure.container : e.primitive.type;
	}
	renderCaption(e) {
		return N`
      <small>
        ${this.kindLabel(e)}
        ${t(e) ? N`
                <span>(${e.children.length})</span>
              ` : P}
        ${t(e) && e.grouped ? N`
                <span class="badge">${A.structure.groupBadge}</span>
              ` : P}
      </small>
    `;
	}
	renderRow(e) {
		let { item: n, depth: r } = e, i = this.dropTarget?.itemId === n.id ? this.dropTarget.zone : void 0, a = MS({
			"layer-row": !0,
			active: this.selectedItemIds.includes(n.id),
			"is-hidden": n.hidden,
			dragging: n.id === this.draggingId,
			"drop-before": i === "before",
			"drop-after": i === "after",
			"drop-inside": i === "inside"
		});
		return N`
      <div
        role="treeitem"
        tabindex="0"
        aria-label=${n.name}
        aria-level=${r + 1}
        aria-expanded=${t(n) ? !this.collapsed.has(n.id) : P}
        aria-selected=${this.selectedItemIds.includes(n.id)}
        data-item-id=${n.id}
        data-depth=${r}
        style=${B({ "--depth": String(r) })}
        class=${a}
        @pointerdown=${(e) => this.onRowPointerDown(e, n)}
        @click=${(e) => this.selectRow(e, n)}
        @contextmenu=${(e) => this.onRowContextMenu(e, n)}
        @keydown=${(e) => this.onRowKeyDown(e, n)}
      >
        ${this.renderChevron(n)}
        <ha-icon
          class="layer-type-icon"
          .icon=${GE(n, this.widgets, this.primitives)}
        ></ha-icon>
        <span>${this.renderName(n)} ${this.renderCaption(n)}</span>
        <div class="layer-actions">
          ${lD(n).map((e) => this.renderCommandButton(e, n))}
        </div>
      </div>
    `;
	}
	renderRootRow() {
		let e = this.dropTarget?.itemId === "" && this.dropTarget.zone === "inside";
		return N`
      <div
        class=${MS({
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
		return e ? N`
      <nav class="breadcrumb" aria-label=${A.structure.breadcrumb}>
        <span>${A.structure.rootName}</span>
        <span>›</span>
        <strong>${e.name}</strong>
        <button @click=${this.exitGroup}>${A.structure.exit}</button>
      </nav>
    ` : P;
	}
	renderRows() {
		let e = iD(this.items, this.collapsed, this.searchText);
		return this.items.length === 0 ? N`
        <p class="empty-layers">${A.structure.empty}</p>
      ` : N`
      ${this.renderRootRow()} ${e.map((e) => this.renderRow(e))}
    `;
	}
	render() {
		return N`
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
K([L({ attribute: !1 })], Z.prototype, "policy", void 0), K([L({ attribute: !1 })], Z.prototype, "items", void 0), K([L({ attribute: !1 })], Z.prototype, "widgets", void 0), K([L({ attribute: !1 })], Z.prototype, "primitives", void 0), K([L()], Z.prototype, "selectedItemId", void 0), K([L({ attribute: !1 })], Z.prototype, "selectedItemIds", void 0), K([L()], Z.prototype, "enteredGroupId", void 0), K([L({ attribute: !1 })], Z.prototype, "focusSource", void 0), K([L()], Z.prototype, "renameRequestId", void 0), K([R()], Z.prototype, "collapsed", void 0), K([R()], Z.prototype, "searchText", void 0), K([R()], Z.prototype, "renamingId", void 0), K([R()], Z.prototype, "draggingId", void 0), K([R()], Z.prototype, "dropTarget", void 0), K([z(".layer-list")], Z.prototype, "layerList", void 0), Z = K([I("ods-structure")], Z);
//#endregion
//#region src/ods-inspector.ts
var uD = 340, dD = 560, fD = () => ({
	key: "background",
	label: A.fields.background,
	shape: "color",
	section: "appearance"
}), pD = (e) => {
	let { pictureWidth: t, pictureHeight: n } = A.fields;
	return e.key === "xsize" ? {
		...e,
		label: t
	} : e.key === "ysize" ? {
		...e,
		label: n
	} : e;
}, mD = ["padding", "snapSize"], hD = (e) => mD.some((t) => t === e), gD = (e) => e.label, Q = class extends F {
	constructor(...e) {
		super(...e), this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.renameRequestId = "", this.collapsed = !1, this.width = 350, this.showCorners = !1;
	}
	static {
		this.styles = [
			W,
			G,
			fS,
			M`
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
		this.stopGesture = oC({
			origin: e,
			onMove: (e) => {
				let r = n + t - e.clientX;
				H(this, "inspector-resize", { width: S(r, uD, dD) });
			}
		});
	}
	expand() {
		H(this, "inspector-collapse", { collapsed: !1 });
	}
	numberFrom(e) {
		let t = Math.round(Number(e.detail.value));
		return Number.isFinite(t) ? t : void 0;
	}
	onItemFieldChange(e, t) {
		e.stopPropagation();
		let n = this.numberFrom(e);
		n !== void 0 && (t.stored && t.key.includes("_") ? H(this, "primitive-change", { value: { [t.key]: n } }) : H(this, "item-number-change", {
			key: t.key,
			value: n
		}));
	}
	onDisplayFieldChange(e) {
		e.stopPropagation();
		let { key: t } = e.detail, n = this.numberFrom(e);
		n !== void 0 && hD(t) && H(this, "display-number-change", {
			key: t,
			value: n
		});
	}
	onPicksChange(e, t, n) {
		let r = n.widget.sources[t.key] ?? [], i = e.detail.value[t.key];
		H(this, "widget-picks-change", {
			sourceKey: t.key,
			picks: $c(r, i)
		});
	}
	reloadWidgets() {
		H(this, "widgets-reload");
	}
	unlock(e) {
		H(this, "command", {
			id: "toggle-locked",
			itemId: e.id
		});
	}
	renderHeader(e, t, n) {
		return N`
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
		return e.map((e) => N`
        <ha-alert class="warning" alert-type="warning">
          ${Mx(e)}
        </ha-alert>
      `);
	}
	renderSelectionWarnings() {
		let e = this.preview?.warnings ?? [];
		return this.renderWarnings(e.filter((e) => this.isSelected(e)));
	}
	renderMetrics() {
		let e = this.preview;
		if (!e) return P;
		let { timings: t } = e, n = A.inspector.metrics, r = [
			[n.queue, t.queue],
			[n.data, t.data],
			[n.compile, t.compile],
			[n.render, t.render],
			[n.encode, t.encode],
			[n.total, t.pipeline]
		];
		return N`
      ${this.renderWarnings(e.warnings.filter((e) => !this.isSelected(e)))}
      <details class="inspector-section telemetry">
        <summary>${A.inspector.diagnostics}</summary>
        <div class="section-body metrics">
          ${r.map(([e, t]) => N`
              <span>${e}</span>
              <strong>${A.common.milliseconds(t)}</strong>
            `)}
        </div>
      </details>
    `;
	}
	renderDisplayField(e, t, n, r) {
		return N`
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
		typeof t == "string" && H(this, "display-background-change", { color: t });
	}
	renderDashboardBackground() {
		return N`
      <ods-value-field
        .field=${fD()}
        .value=${this.dashboard.display.background}
        .palette=${this.dashboard.display.palette}
        .display=${this.dashboard.display}
        @primitive-field-change=${this.onDashboardBackgroundChange}
      ></ods-value-field>
    `;
	}
	renderWorkingArea() {
		return N`
      <div class="field-grid">
        ${this.renderDisplayField(A.fields.padding, "padding", 0, 1024)}
        ${this.renderDisplayField(A.fields.snapSize, "snapSize", 1, 256)}
      </div>
      <p class="field-help">${A.inspector.workingAreaHelp}</p>
    `;
	}
	renderDashboardInspector() {
		return N`
      ${this.renderHeader(A.inspector.dashboard, A.inspector.dashboardHint, "mdi:monitor")}
      <details class="inspector-section" open>
        <summary>${A.inspector.appearance}</summary>
        <div class="section-body">
          ${this.renderDashboardBackground()}
          ${this.isBasic ? P : this.renderWorkingArea()}
        </div>
      </details>
      ${this.renderMetrics()}
    `;
	}
	renderLayoutField(e, t) {
		let n = this.policy.allows(Ne(e.key), [t.id]), r = N`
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
		return N`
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
		return this.renderExpressible(e, Le, A.expression.visibleLabel, N`
        <span class="field-help">${A.expression.alwaysVisible}</span>
      `);
	}
	renderCornerToggle(e) {
		return Zo(e, this.primitives) ? N`
      <button
        type="button"
        class="text-button"
        @click=${() => this.showCorners = !this.showCorners}
      >
        ${this.showCorners ? A.expression.derivedFields : A.expression.cornerFields}
      </button>
    ` : P;
	}
	renderLockedNotice(e) {
		return e.locked ? N`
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
    ` : P;
	}
	onAlignChoice(e) {
		e.stopPropagation(), H(this, "align-in-parent", { place: e.detail.anchor });
	}
	renderAlignInParent(e) {
		let t = md(e, this.primitives), n = e.locked || t.position.length > 0;
		return N`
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
		return N`
      <div class="locked-notice">${e}</div>
      ${this.renderUnplacedNotice(t)}
    `;
	}
	renderUnplacedNotice(e) {
		return e.some(this.policy.withoutFrame) ? N`
      <div class="locked-notice">${A.inspector.unplaced}</div>
    ` : P;
	}
	renderLayoutRules(e) {
		return e.kind !== "container" || !this.policy.allows("rules", [e.id]) ? P : N`
      <ods-layout-rules
        .item=${e}
        .primitives=${this.primitives}
      ></ods-layout-rules>
    `;
	}
	onChildRuleChange(e) {
		As(e.detail.key) && this.layoutRules?.focusLayout();
	}
	renderArranged(e, t) {
		let n = ({ key: t }) => this.policy.allows(Ne(t), [e.id]), { grid: r, extra: i } = Qo(e, this.dashboard, this.primitives), a = [...r, ...i].filter(n).map(pD), o = uc(e, t, ms(t.layoutRules ?? {}), this.dashboard.display, this.preview?.itemBounds);
		return this.policy.withoutFrame(e.id) && (o.frame = void 0), N`
      ${this.renderUnplacedNotice([e.id])}
      <ods-child-rules
        .item=${e}
        .context=${o}
        @layout-rule-change=${this.onChildRuleChange}
      ></ods-child-rules>
      ${a.length > 0 ? N`
              <div class="field-grid">
                ${a.map((t) => this.renderLayoutField(t, e))}
              </div>
            ` : P}
      ${e.kind === "primitive" ? this.renderValueFields(e, "layout", n) : P}
    `;
	}
	renderPlacement(e) {
		let t = s(this.dashboard.items, e.id)?.parent;
		if (t && this.policy.allows("request", [e.id])) return this.renderArranged(e, t);
		if (!this.policy.allows("place", [e.id])) return this.renderLayoutNotice(A.inspector.automaticLayout, [e.id]);
		let { grid: n, extra: r } = Qo(e, this.dashboard, this.primitives, this.showCorners);
		return N`
      ${this.renderUnplacedNotice([e.id])}
      <div class="field-grid">
        ${n.map((t) => this.renderLayoutField(t, e))}
      </div>
      ${this.policy.allows("size", [e.id]) ? P : N`
              <p class="field-help">${A.inspector.automaticInGroup}</p>
            `}
      ${r.map((t) => this.renderLayoutField(t, e))}
      ${e.kind === "primitive" ? this.renderValueFields(e, "layout") : P}
      ${this.renderCornerToggle(e)}
      ${this.policy.allows("align", [e.id]) ? this.renderAlignInParent(e) : P}
    `;
	}
	renderLayoutSection(e) {
		return N`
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
			selector: Hc(e.selector, this.dashboard.display.palette)
		};
	}
	renderWidgetField(e, t, n) {
		let r = Kc(e);
		return r ? N`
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
		return N`
      <div class="value-field wide">
        <ha-form
          .hass=${this.hass}
          .data=${{ [e.key]: t }}
          .schema=${[this.formSchema(e)]}
          .computeLabel=${gD}
          @value-changed=${(t) => n(e.key, t.detail.value[e.key])}
        ></ha-form>
      </div>
    `;
	}
	setWidgetOption(e, t) {
		H(this, "widget-options-change", { value: { [e]: t } });
	}
	setPickField(e, t, n, r, i) {
		let a = e.widget.sources[t.key] ?? [];
		H(this, "widget-picks-change", {
			sourceKey: t.key,
			picks: el(a, n, { [r]: i }, t)
		});
	}
	renderPickFields(e, t, n) {
		let r = typeof n.label == "string" && n.label ? n.label : n.id;
		return N`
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
		return N`
      <div class="widget-source" data-source=${t.key}>
        <ha-form
          .hass=${this.hass}
          .data=${{ [t.key]: Qc(t, n) }}
          .schema=${[this.formSchema(t, t.required)]}
          .computeLabel=${gD}
          @value-changed=${(n) => this.onPicksChange(n, t, e)}
        ></ha-form>
        ${t.perSource.length > 0 ? n.map((n) => this.renderPickFields(e, t, n)) : P}
      </div>
    `;
	}
	renderSources(e, t) {
		return t.sources.length === 0 ? P : N`
      ${this.preview?.exampleItems.includes(e.id) ? N`
              <p>${A.inspector.exampleHint}</p>
            ` : P}
      <details class="inspector-section" open>
        <summary>${A.inspector.dataSources}</summary>
        <div class="section-body">
          ${t.sources.map((t) => this.renderSource(e, t))}
        </div>
      </details>
    `;
	}
	renderResettableSummary(e, t, n) {
		return N`
      <summary>
        ${e}
        ${t ? N`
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
              ` : P}
      </summary>
    `;
	}
	renderOptionSection(e, t, n) {
		let r = qE(t.fields.filter((e) => e.default !== void 0), e.widget.options);
		return N`
      <details class="inspector-section" ?open=${n}>
        ${this.renderResettableSummary(t.section, r.length > 0, () => H(this, "widget-options-change", { value: JE(r) }))}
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
		return N`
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
		return t ? N`
      ${this.renderSources(e, t)}
      ${tl(t.options, this.dashboard.timeFormat).map((t, n) => this.renderOptionSection(e, t, n === 0))}
    ` : this.renderUnknownSettings(e);
	}
	fieldSpan(e) {
		return e.shape === "number" ? "" : "wide";
	}
	renderValueField(e, t) {
		let n = { ...e.primitive }, r = N`
      <ods-value-field
        .hass=${this.hass}
        .field=${t}
        .value=${n[t.key]}
        .palette=${this.dashboard.display.palette}
        .display=${this.dashboard.display}
        .disabled=${e.locked}
      ></ods-value-field>
    `;
		return N`
      <div class=${`value-field ${this.fieldSpan(t)}`}>
        ${this.renderExpressible(e, t.key, t.label, r)}
      </div>
    `;
	}
	renderValueFields(e, t, n = (e) => !e.advanced) {
		return N`
      <div class="value-fields">
        ${rs(e, this.primitives, t).filter(n).map((t) => this.renderValueField(e, t))}
      </div>
    `;
	}
	renderAdvancedFields(e) {
		let t = rs(e, this.primitives, "appearance").filter((e) => e.advanced);
		return t.length === 0 ? P : N`
      <details class="disclosure" ?open=${qE(t, { ...e.primitive }, e.expressions).length > 0}>
        <summary>${A.inspector.advanced}</summary>
        ${this.renderValueFields(e, "appearance", ({ advanced: e }) => !!e)}
      </details>
    `;
	}
	renderAppearance(e) {
		let t = qE(rs(e, this.primitives, "appearance").filter((e) => !e.required || e.default !== void 0), { ...e.primitive }, e.expressions);
		return N`
      <details class="inspector-section" open>
        ${this.renderResettableSummary(A.inspector.appearance, t.length > 0, () => H(this, "primitive-fields-reset", { values: JE(t) }))}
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
		H(this, "container-background-change", { value: {
			...Nu(e),
			[n]: r
		} });
	}
	renderBackgroundField(e, t) {
		let n = Nu(e);
		return N`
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
		return e.grouped ? P : N`
      <details class="inspector-section" open>
        <summary>${A.inspector.background}</summary>
        <div class="section-body">
          <div class="value-fields">
            ${Mu().map((t) => this.renderBackgroundField(e, t))}
          </div>
        </div>
      </details>
    `;
	}
	renderItemSections(e) {
		return e.kind === "widget" ? N`
        ${this.isBasic ? P : this.renderLayoutSection(e)}
        ${this.renderWidgetSettings(e)}
      ` : e.kind === "container" ? N`
        ${this.renderLayoutSection(e)}
        ${this.renderContainerBackground(e)}
      ` : N`
      ${this.renderLayoutSection(e)} ${this.renderAppearance(e)}
    `;
	}
	kindOf(e) {
		return e.kind === "widget" ? A.inspector.kindWidget : e.kind === "container" ? e.grouped ? A.inspector.kindGroup : A.inspector.kindContainer : A.inspector.kindPrimitive;
	}
	renderGroupedChip(e) {
		return e.kind !== "container" || !e.grouped ? P : N`
      <div class="locked-notice grouped-chip">
        <span>
          <ha-icon icon="mdi:group"></ha-icon>
          ${A.inspector.groupedChip}
        </span>
      </div>
    `;
	}
	renderItemInspector(e) {
		return N`
      ${this.renderHeader(e.name, A.inspector.subtitle(this.kindOf(e), e.locked), GE(e, this.widgets, this.primitives))}
      ${this.renderSelectionWarnings()} ${this.renderGroupedChip(e)}
      ${this.renderLockedNotice(e)} ${this.renderItemSections(e)}
      ${this.renderMetrics()}
    `;
	}
	renderMultiInspector() {
		let e = this.selectedItemIds.length, t = rC(this.dashboard, this.selectedItemIds, (e) => this.preview?.itemBounds[e.id]);
		return N`
      ${this.renderHeader(A.inspector.selectedElements(e), A.inspector.selectionHint, "mdi:select-multiple")}
      ${this.renderSelectionWarnings()}
      ${this.selectedItemIds.every(this.policy.isAbsolute) ? P : this.renderLayoutNotice(A.inspector.automaticSelection, this.selectedItemIds)}
      ${t ? N`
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
            ` : P}
    `;
	}
	renderBoxValue(e, t) {
		return N`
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
		if (e === 0) return P;
		let t = A.warnings.count(e);
		return N`
      <span class="rail-warning" role="img" title=${t} aria-label=${t}>
        <ha-icon icon="mdi:alert-outline"></ha-icon>
      </span>
    `;
	}
	renderRail() {
		return N`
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
		return this.isBasic ? P : N`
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
		return N`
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
K([L({ attribute: !1 })], Q.prototype, "policy", void 0), K([L({ attribute: !1 })], Q.prototype, "hass", void 0), K([L({ attribute: !1 })], Q.prototype, "dashboard", void 0), K([L({ attribute: !1 })], Q.prototype, "widgets", void 0), K([L({ attribute: !1 })], Q.prototype, "widgetDefinition", void 0), K([L({ attribute: !1 })], Q.prototype, "primitives", void 0), K([L({ attribute: !1 })], Q.prototype, "preview", void 0), K([L()], Q.prototype, "selectedItemId", void 0), K([L({ attribute: !1 })], Q.prototype, "selectedItemIds", void 0), K([L()], Q.prototype, "enteredGroupId", void 0), K([L({ attribute: !1 })], Q.prototype, "focusSource", void 0), K([L()], Q.prototype, "renameRequestId", void 0), K([L({ type: Boolean })], Q.prototype, "collapsed", void 0), K([L({ type: Number })], Q.prototype, "width", void 0), K([R()], Q.prototype, "showCorners", void 0), K([z(".properties")], Q.prototype, "propertiesPanel", void 0), K([z("ods-layout-rules")], Q.prototype, "layoutRules", void 0), K([z("ods-structure")], Q.prototype, "structure", void 0), Q = K([I("ods-inspector")], Q);
//#endregion
//#region src/catalog.ts
var _D = (e, t) => {
	let n = t.trim().toLocaleLowerCase();
	return n ? e.filter((e) => `${e.name} ${e.description}`.toLocaleLowerCase().includes(n)) : e;
}, vD = [
	"text",
	"shapes",
	"media",
	"data",
	"debug"
], yD = (e) => {
	let t = [...vD], n = [...new Set(e.map((e) => e.category).filter((e) => !t.includes(e)))];
	return [...t, ...n].map((t) => ({
		id: t,
		entries: e.filter((e) => e.category === t)
	})).filter((e) => e.entries.length > 0);
}, bD = (e) => {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) t.set(n.category, [...t.get(n.category) ?? [], n]);
	return [...t.entries()];
}, xD = 4, SD = () => ({
	id: "container",
	name: A.library.container,
	description: A.library.containerHint,
	icon: "mdi:select-all"
}), CD = class extends F {
	constructor(...e) {
		super(...e), this.widgets = [], this.widgetErrors = [], this.primitives = [], this.collapsed = !1, this.widgetsOnly = !1, this.searchText = "", this.foldedSections = /* @__PURE__ */ new Set(), this.suppressClick = !1;
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
		let r = e.currentTarget.getBoundingClientRect(), i = e.clientX - r.left, a = e.clientY - r.top, o = this.watchEscape(), s = oC({
			origin: e,
			threshold: xD,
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
				H(this, "catalog-drag", {
					active: !0,
					value: t,
					clientX: s,
					clientY: c
				});
			},
			onEnd: (e, n) => {
				o(), this.ghost = void 0, n && (H(this, "catalog-drag", { active: !1 }), this.ignoreClick(), H(this, "catalog-drop", {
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
		this.ghost = void 0, H(this, "catalog-drag", { active: !1 });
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
	renderSection(e, t, n, r, i = P) {
		let a = this.isOpen(e);
		return N`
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
        ${a ? r : P}
      </section>
    `;
	}
	onSearchInput(e) {
		this.searchText = wh(e);
	}
	addFromClick(e) {
		this.suppressClick || H(this, "catalog-add", { value: e });
	}
	renderEntry(e, t) {
		let n = `${t}:${e.id}`;
		return N`
      <button
        class="catalog-item"
        title=${A.library.entryHint(e.description)}
        @click=${() => this.addFromClick(n)}
        @pointerdown=${(t) => this.startDrag(t, n, e)}
      >
        <ha-icon .icon=${e.icon}></ha-icon>
        <strong>${e.name}</strong>
        ${e.user ? N`
                <span class="user-badge">${A.library.userWidget}</span>
              ` : P}
        <small>${e.description}</small>
      </button>
    `;
	}
	renderEntries(e, t) {
		return N`
      ${e.map((e) => this.renderEntry(e, t))}
    `;
	}
	reloadWidgets() {
		H(this, "widgets-reload");
	}
	renderWidgetErrors() {
		return this.widgetErrors.length === 0 ? P : N`
      <details class="widget-errors">
        <summary>
          <ha-icon icon="mdi:alert-outline"></ha-icon>
          ${A.library.widgetErrors(this.widgetErrors.length)}
        </summary>
        <ul>
          ${this.widgetErrors.map((e) => N`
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
		return e.length === 0 ? N`
        <p class="empty-result">${A.library.noWidgets}</p>
      ` : N`
      ${bD(e).map(([e, t]) => N`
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
		if (!e) return P;
		let t = B({
			left: `${e.x}px`,
			top: `${e.y}px`,
			width: `${e.width}px`,
			height: `${e.height}px`
		});
		return N`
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
		return this.renderSection("containers", A.library.containers, e.length, N`
        <div class="catalog-grid">
          ${this.renderEntries(e, "container")}
        </div>
      `);
	}
	renderPrimitiveSection(e, t) {
		return this.renderSection(e, this.sectionName(e), t.length, N`
        <div class="catalog-grid">
          ${this.renderEntries(t, "primitive")}
        </div>
      `);
	}
	renderWidgetSection(e) {
		let t = N`
      <button
        class="icon-button"
        title=${A.library.reloadWidgets}
        aria-label=${A.library.reloadWidgets}
        @click=${this.reloadWidgets}
      >
        <ha-icon icon="mdi:refresh"></ha-icon>
      </button>
    `;
		return this.renderSection("widgets", A.library.widgets, e.length, N`
        ${this.renderWidgetErrors()} ${this.renderWidgetEntries(e)}
      `, t);
	}
	renderSections(e, t, n) {
		if (this.widgetsOnly) return this.renderWidgetSection(n);
		let r = this.searchText !== "";
		return r && !e.length && !t.length && !n.length ? N`
        <p class="empty-result">${A.library.noMatches}</p>
      ` : N`
      ${r && e.length === 0 ? P : this.renderContainerSection(e)}
      ${yD(t).map((e) => this.renderPrimitiveSection(e.id, e.entries))}
      ${r && n.length === 0 ? P : this.renderWidgetSection(n)}
    `;
	}
	get heading() {
		return this.widgetsOnly ? A.basic.widgetsHeading : A.library.heading;
	}
	render() {
		if (this.collapsed) return N`
        <aside class="panel panel-rail">
          <button
            class="icon-button"
            title=${A.library.expand}
            aria-label=${A.library.expand}
            @click=${() => H(this, "library-collapse", { collapsed: !1 })}
          >
            <ha-icon icon="mdi:chevron-right"></ha-icon>
          </button>
          <span class="rail-label">${A.library.title}</span>
        </aside>
      `;
		let e = _D(this.widgets, this.searchText), t = _D([SD()], this.searchText), n = _D(this.primitives, this.searchText).map((e) => ({
			...e,
			id: e.type
		}));
		return N`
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
            @click=${() => H(this, "library-collapse", { collapsed: !0 })}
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
K([L({ attribute: !1 })], CD.prototype, "widgets", void 0), K([L({ attribute: !1 })], CD.prototype, "widgetErrors", void 0), K([L({ attribute: !1 })], CD.prototype, "primitives", void 0), K([L({ type: Boolean })], CD.prototype, "collapsed", void 0), K([L({ type: Boolean })], CD.prototype, "widgetsOnly", void 0), K([R()], CD.prototype, "searchText", void 0), K([R()], CD.prototype, "foldedSections", void 0), K([R()], CD.prototype, "ghost", void 0), CD = K([I("ods-library")], CD);
//#endregion
//#region src/ods-new-dashboard-dialog.ts
var wD = () => {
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
}, TD = class extends F {
	constructor(...e) {
		super(...e), this.dashboards = [], this.devices = [], this.saving = !1, this.showsAdvanced = !1;
	}
	static {
		this.styles = [
			W,
			G,
			M`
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
		(!n || !gm(n, t)) && (this.showsAdvanced = !1), Mm(t) && (this.showsAdvanced = !0);
	}
	formChanged(e) {
		H(this, "new-dashboard-change", { value: e.detail.value });
	}
	modeChosen(e) {
		let t = wD().find(({ value: t }) => t === e.detail.value);
		t && H(this, "new-dashboard-mode", { mode: t.value });
	}
	close() {
		H(this, "new-dashboard-close");
	}
	openGuide() {
		H(this, "guide-open");
	}
	create() {
		H(this, "dashboard-create");
	}
	get isReady() {
		let { dashboard: e, starter: t } = this;
		return t ? Am(e.display) && Cy(t, e) : Nm(e);
	}
	renderModes() {
		let e = A.basic;
		return N`
      <span class="form-label">${e.modeTitle}</span>
      <ods-choice-tiles
        .tiles=${wD()}
        .value=${this.dashboard.mode}
        .label=${e.modeTitle}
        @tile-choose=${this.modeChosen}
      ></ods-choice-tiles>
    `;
	}
	renderForm(e) {
		return N`
      <ha-form
        .hass=${this.hass}
        .data=${Cm(this.dashboard)}
        .schema=${e}
        .computeLabel=${ih}
        @value-changed=${this.formChanged}
      ></ha-form>
    `;
	}
	renderPickerAndName() {
		return N`
      <ods-display-picker
        .hass=${this.hass}
        .display=${this.dashboard.display}
        .devices=${this.devices}
      >
        <ha-form
          slot="beside"
          autofocus
          .hass=${this.hass}
          .data=${Cm(this.dashboard)}
          .schema=${eh(!this.starter)}
          .computeLabel=${ih}
          @value-changed=${this.formChanged}
        ></ha-form>
      </ods-display-picker>
    `;
	}
	renderStarters() {
		return N`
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
		return N`
      ${this.starter ? P : N`
              ${this.renderModes()} ${this.renderLayouts()}
            `}
      ${this.renderAdvanced()} ${this.renderNameHint()}
    `;
	}
	renderNameHint() {
		let { starter: e, dashboard: t } = this;
		return !e || t.name.trim() ? P : N`
      <p class="hint">
        ${A.starters.nameHint(Ey(e, t, this.dashboards))}
      </p>
    `;
	}
	renderLayouts() {
		let { layout: e, display: t } = this.dashboard;
		return e ? N`
      <span class="form-label">${A.basic.stepLayout}</span>
      <ods-layout-picker
        .space=${t}
        .layout=${e}
      ></ods-layout-picker>
    ` : P;
	}
	renderAdvanced() {
		let { showsAdvanced: e } = this, { display: t, mode: n } = this.dashboard;
		if (!(!this.starter && n === "advanced") && !e) return P;
		let r = Mm(t) ? jm(t) : "";
		return N`
      ${this.renderForm($m(e))}
      ${r ? N`
              <ha-alert alert-type="error">${r}</ha-alert>
            ` : P}
    `;
	}
	render() {
		return N`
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
K([L({ attribute: !1 })], TD.prototype, "hass", void 0), K([L({ attribute: !1 })], TD.prototype, "dashboard", void 0), K([L({ attribute: !1 })], TD.prototype, "dashboards", void 0), K([L({ attribute: !1 })], TD.prototype, "devices", void 0), K([L({ attribute: !1 })], TD.prototype, "starter", void 0), K([L({ type: Boolean })], TD.prototype, "saving", void 0), TD = K([I("ods-new-dashboard-dialog")], TD);
//#endregion
//#region src/ods-app.ts
var ED = (e, t) => d(e.items, t).map((e) => e.id), DD = "opendisplay_studio.clipboard", OD = 228, kD = 36, AD = 9, jD = 8, MD = () => {
	try {
		let e = window.localStorage.getItem(DD), t = e ? JSON.parse(e) : void 0;
		return ND(t) ? t : void 0;
	} catch {
		return;
	}
}, ND = (e) => typeof e == "object" && !!e && "items" in e && Array.isArray(e.items), PD = (e) => {
	try {
		window.localStorage.setItem(DD, JSON.stringify(e));
	} catch {}
}, FD = 300, ID = "debug_grid", LD = (e, t) => V_(x_(e).indexOf(t ?? "")), RD = (e, t) => e === "left" ? {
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
}, zD = ["current", "widgets"], BD = 220, VD = ({ of: e }, t) => e === t || JSON.stringify([e.layout, e.display]) === JSON.stringify([t.layout, t.display]), $ = class extends F {
	constructor(...e) {
		super(...e), this.dashboards = [], this.brokenDashboards = [], this.view = "dashboards", this.closedWarnings = [], this.itemsReplaced = !1, this.widgets = [], this.widgetErrors = [], this.notice = "", this.sending = !1, this.applyingYaml = !1, this.yamlRound = 0, this.importRound = 0, this.primitives = [], this.selection = [], this.enteredGroupId = "", this.shortcutsOpen = !1, this.renameRequestId = "", this.clipboard = MD(), this.loading = !0, this.saving = !1, this.saveAgain = !1, this.dirty = !1, this.conflictError = "", this.error = "", this.draggingCatalog = !1, this.undoCount = 0, this.redoCount = 0, this.pendingDeleteIds = [], this.refusal = "", this.layoutRound = 0, this.restoreRound = 0, this.leftCollapsed = !1, this.rightCollapsed = !1, this.inspectorWidth = 350, this.snapEnabled = !0, this.alignTo = "selection", this.viewport = yd, this.focusSource = new tb(this), this.newDashboardOpen = !1, this.newDashboard = xm("en"), this.openingRound = 0, this.displayDevices = [], this.unavailableDisplays = [], this.guideNews = [], this.devicesAsked = 0, this.devicesShown = 0, this.versionsOf = "", this.versionsNotice = "", this.versionsLostOf = /* @__PURE__ */ new Map(), this.versionsError = "", this.dashboardLanguages = [], this.asksForDraft = !1, this.basicStep = "layout", this.selectedRegionId = "", this.moveMessage = "", this.previewRequest = 0, this.hasPreviewFailed = !1, this.layoutRequest = 0, this.layoutArea = "", this.layoutKey = "", this.bootstrapStarted = !1, this.history = new Lb(), this.widgetVersions = new jS(), this.pictures = new jy((e, t) => this.askForPicture(e, t), () => this.requestUpdate()), this.deliveries = new Qy(() => this.requestUpdate()), this.guide = new Fb({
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
				for (let r of e) dl(n, r, t);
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
			split: (e) => this.splitSelectedRegion(e),
			showShortcuts: () => {
				this.shortcutsOpen = !0;
			}
		}, this.onKeyDown = (e) => {
			if (e.defaultPrevented || this.settingsDialog || Th(e) || Dh(e) || jh(e, this.focusSource.isPointer) || this.view === "dashboards" || this.view === "settings") return;
			let t = Kp(e, this.commandContext());
			!t || this.view !== "design" && !t.anywhere || (e.preventDefault(), !(e.repeat && t.ignoresRepeat?.(this.commandContext())) && this.runCommand(t.id));
		}, this.measured = (e) => this.preview?.itemBounds[e.id], this.onBeforeUnload = (e) => {
			e.preventDefault();
		};
	}
	static {
		this.styles = [
			W,
			G,
			cS,
			M`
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
		this.ensureBootstrap(), vu(customElements, (e) => document.createElement(e));
	}
	willUpdate(e) {
		e.has("hass") && this.hass && ku(this.hass.language), [...e.keys()].some((e) => zD.includes(e)) && this.convertWidgets(), this.pictures.update(this.dashboards), this.followDeliveries();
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
				let t = await Lg(e);
				this.dashboards = t.dashboards, this.brokenDashboards = t.brokenDashboards, this.useWidgets(t.widgets), this.widgetErrors = t.widgetErrors, this.primitives = t.primitives, g_(t.fonts), this.layoutLimits = t.layoutLimits, this.dashboardLanguages = t.dashboardLanguages, this.current = void 0, this.preview = void 0, this.show("dashboards"), this.clearHistory(), this.newDashboard = this.dashboardFromProfileSettings(), this.offerGuide();
			} catch (e) {
				this.error = V(e, A.app.loadFailed);
			} finally {
				this.loading = !1;
			}
		}
	}
	async askForPicture(e, t) {
		return this.hass ? Yg(this.hass, e, t) : {
			picture: null,
			display: null,
			isCurrent: !1
		};
	}
	dashboardFromProfileSettings() {
		return xm(this.language, "custom", ym(this.hass?.locale));
	}
	async openNewDashboard(e) {
		if (!await this.readyToOpen()) return;
		this.newDashboard = this.dashboardFromProfileSettings(), this.newDashboardLayout = void 0, this.newStarter = void 0, this.clearErrors(), this.newDashboardOpen = !0;
		let { display: t } = this.newDashboard;
		this.newDashboard.display = e ?? gh(t, this.displayDevices);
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
		await this.updateComplete, zh() === document.body && this.gallery?.focus();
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
			({devices: t, unavailable: n, uploadSettings: r} = await e_(this.hass));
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
			let { report: t, entities: r } = await s_(this.hass, e.file);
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
				this.error = V(e, A.app.createFailed);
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
				let { dashboard: i, versionLost: a } = await Ug(n, {
					...r,
					updatedAt: e
				}, t);
				a && this.noteLostVersion(i), this.renewOpenDraft(i), this.showLists(rS(this.lists, i)), this.takeSaved(i), this.closeConflict();
			} catch (e) {
				await this.failToStore(n, r.id, e);
			} finally {
				this.beingSaved = void 0, this.saving = !1;
			}
		}
	}
	renewOpenDraft(e) {
		let t = this.dashboards.find(({ id: t }) => t === e.id), n = this.dashboardDraft;
		!t || n?.id !== e.id || (this.dashboardDraft = sS(n, t, e));
	}
	takeSaved(e) {
		let { current: t } = this;
		if (t?.id === e.id) {
			if (t === this.beingSaved) {
				this.current = structuredClone(e), this.dirty = !1;
				return;
			}
			this.current = aS(t, e);
		}
	}
	async failToStore(e, t, n) {
		let r = this.conflict !== void 0, i = n;
		try {
			let i = await $x(e, t, n);
			if (i) {
				let e = r && i.kind !== "deleted";
				this.conflict = i, this.conflictError = e ? A.conflict.changedAgain : "";
				return;
			}
		} catch (e) {
			i = e;
		}
		let a = eS(i, A.app.saveFailed);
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
		this.closeConflict(), this.showLists(rS(this.lists, e)), this.loadDashboard(e), this.view !== "code" && this.show("design");
	}
	async saveAsCopy(e) {
		let { hass: t, current: n } = this;
		if (!t || !n) return;
		let r = iS(this.lists, n.id, e), i = Rm(n, [...r.dashboards, ...r.brokenDashboards], this.language);
		this.dropSettings(), this.saving = !0, this.conflictError = "";
		try {
			let e = await Vg(t, zm(n, i));
			this.showLists(rS(r, e)), this.current = structuredClone(e), this.dirty = !1, this.clearHistory(), this.closeConflict(), this.showNotice(A.conflict.savedAsCopy(e.name));
		} catch (e) {
			this.conflictError = V(e, A.app.saveFailed);
		} finally {
			this.saving = !1;
		}
	}
	async exportDashboard(e) {
		if (!(!this.hass || !this.current)) {
			this.error = "";
			try {
				let t = await i_(this.hass, this.current);
				this.download(this.current.name, t, e.detail.format);
			} catch (e) {
				this.error = V(e, A.app.exportFailed);
			}
		}
	}
	download(e, t, n) {
		let { text: r, type: i } = wg(t, n);
		Fh(Cg(e, n), r, i);
	}
	failInGallery(e, t, n) {
		let r = ig(t) === "not_found" ? A.app.dashboardChanged : V(t, n);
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
			let e = await a_(this.hass, t);
			this.download(n, e, "json");
		} catch (e) {
			this.failInGallery(t, e, A.app.exportFailed);
		}
	}
	async importNewDashboard() {
		if (!this.hass || this.saving) return;
		let e = this.importRound, t = await Ih(vg);
		if (!(!t || this.saving || e !== this.importRound)) {
			this.importRound += 1, this.saving = !0, this.clearErrors();
			try {
				let e = await Fg(t), { design: n, report: r, entities: i } = await s_(this.hass, e);
				Zx(r) || rb(i) ? this.importing = {
					into: "new",
					file: e,
					report: r,
					entities: i
				} : await this.createImported(n);
			} catch (e) {
				this.galleryFailure = { message: Ig(e) };
			} finally {
				this.saving = !1;
			}
		}
	}
	async createImported(e) {
		await this.createAndEdit(Hm(e, this.dashboards, this.language));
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
			return await Vg(e, t);
		} catch (e) {
			if (!og(e)) throw e;
		}
		try {
			this.showLists(await Lg(e)), this.gallery?.clearSearch();
		} catch {
			throw new sg(!0);
		}
		throw new sg(!1);
	}
	async confirmNewImport(e, t) {
		if (!(!this.hass || this.saving)) {
			this.saving = !0, this.clearErrors();
			try {
				let { design: n } = await s_(this.hass, e, t);
				await this.createImported(n);
			} catch (e) {
				if (cg(e)) {
					this.error = A.app.saveUnconfirmed;
					return;
				}
				this.galleryFailure = { message: Ig(e) };
			} finally {
				this.saving = !1;
			}
			this.importing = void 0;
		}
	}
	async chooseImport() {
		let e = this.current;
		if (!this.hass || !e) return;
		let t = this.importRound, n = () => t === this.importRound && this.isBeingEdited(e.id), r = await Ih(vg), { current: i } = this;
		if (!(!r || !i || !n())) {
			this.clearErrors();
			try {
				let e = await Fg(r), t = await o_(this.hass, e, i);
				n() && (this.importing = {
					into: "open",
					file: e,
					plan: t
				});
			} catch (e) {
				n() && (this.error = Ig(e));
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
			let { content: a } = await o_(n, e.file, r, t);
			if (!i()) return;
			this.leaveCurrentItems(), this.mutate((e) => Object.assign(e, a)), this.showNotice(A.app.imported(a.items.length));
		} catch (e) {
			if (!i()) return;
			this.error = Ig(e);
		}
		this.importing = void 0;
	}
	async sendToDevice() {
		if (!this.hass || !this.current) return;
		this.sending = !0, this.error = "";
		let e = this.deliveries.beginSend();
		try {
			e.answer(await n_(this.hass, this.current));
		} catch (t) {
			if (!e.isWanted()) return;
			this.error = V(t, A.app.sendFailed);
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
		this.leaveCurrentItems(), this.current = structuredClone(e), this.basicStep = dv(e).length > 0 ? "widgets" : "layout", this.dirty = !1, this.clearHistory(), this.viewedDisplay = void 0, this.checkDisplay(), this.composePreview();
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
				let i = await Xg(t, n, e.updatedAt);
				this.showLists(rS(this.lists, i)), r && this.loadDashboard(i);
				let a = uh(e, this.language);
				this.versionsNotice = Bm(n, i) ? A.versions.sameAlready(a) : A.versions.restored(a);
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
			let r = await $x(e, t, n);
			if (r?.kind === "deleted") {
				this.closeVersions(), this.failInGallery(t, void 0, A.app.dashboardChanged);
				return;
			}
			if (r) {
				this.showLists(iS(this.lists, t, r)), this.versionsError = A.versions.changedMeanwhile;
				return;
			}
		} catch (e) {
			r = e;
		}
		this.versionsError = eS(r, A.versions.restoreFailed);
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
			let { dashboard: t, versionLost: i } = await Ug(n, e);
			return i && this.noteLostVersion(t), this.showLists(rS(this.lists, t)), this.takeSettings(r ?? t, t), t;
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
		this.preview = void 0, r && this.history.update((n) => oS(n, e, t)), this.dirty ? r && (this.current = oS(n, e, t)) : (this.current = structuredClone(t), r || this.clearHistory(), this.keepExistingSelection(t));
	}
	async failToUpdate(e, t, n, r) {
		let i;
		try {
			i = await $x(e, t.id, n);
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
		if (this.showLists(iS(this.lists, t.id, i)), i.kind === "broken") {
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
		let r = Lm(e, this.dashboards, this.language);
		try {
			let n = await t(this.hass, zm(e, r));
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
			await Zg(this.hass, e), this.dashboards = this.dashboards.filter((t) => t.id !== e), this.brokenDashboards = this.brokenDashboards.filter((t) => t.id !== e), this.current?.id === e && (this.current = void 0, this.clearSelection(), this.preview = void 0, this.dirty = !1, this.clearHistory()), this.closeAction();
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
		if (n && r && Vm(n.composedFrom, t)) return n;
		try {
			return await Qg(e, t);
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
			let e = () => this.settingsDialog === o && this.isBeingEdited(i.id), a = await Yx(r, t, {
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
				error: V(e, A.app.settingsFailed),
				review: a
			};
		}
	}
	renderSettingsDialog() {
		let { settingsDialog: e, current: t } = this;
		return !e || !t ? P : N`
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
		return Sh(e.display, this.displayDevices) ? N`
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
    ` : P;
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
		!t || !n || n === t || (this.keepExistingSelection(n), gm(t.display, n.display) ? this.composePreview() : this.showNewCanvas());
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
		this.current = aS(e, this.current), this.layoutRound += 1, this.restoreRound += 1, this.refusal = "", this.dropPassedNote(this.current), this.dirty = !0, this.keepExistingSelection(e), this.syncHistory(), gm(t, e.display) ? this.schedulePreview() : this.showNewCanvas();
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
			let n = Fe(e.items, t?.itemBounds, () => t !== void 0 && Vm(t.composedFrom, e));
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
			canGroup: r ? kc(r, a) : !1,
			canUngroup: r && o ? Ac(r, o.id) : !1,
			canEnter: o ? n(o) : !1,
			entered: this.enteredGroupId !== "",
			canPaste: (this.clipboard?.items.length ?? 0) > 0,
			dirty: this.dirty,
			basic: this.isBasic,
			fillingRegions: this.basicStep === "widgets",
			splitting: this.splitting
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
		let n = Up(e), r = this.commandContext(t);
		n.isEnabled(r) && n.run(r, this.commandActions);
	}
	onCommand(e) {
		let { id: t, itemId: n } = e.detail, r = n ? c(this.current?.items ?? [], n) : void 0;
		this.runCommand(t, r);
	}
	copy(e) {
		let t = this.current;
		t && (this.clipboard = Lu(t, e), PD(this.clipboard));
	}
	cut(e) {
		this.copy(e), this.mutate((t) => {
			for (let n of e) fl(t, n);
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
		let n = this.current, r = this.clipboard ?? MD();
		if (!n || !r) return;
		let i = t ?? Bu(n, this.selection);
		if (this.isRefused(r.items, i.parentId)) return;
		let { parentId: a } = i, o = a ? c(n.items, a) : void 0, s = A.structure;
		this.askAboutSettings({
			heading: s.pasteTitle,
			body: s.pasteBody,
			confirmLabel: A.commands.paste,
			discarded: lu(r.items, o),
			failure: s.pasteFailed,
			asked: this.askAboutPaste(n),
			goOn: () => this.pasteAt(n, r, i, e)
		});
	}
	pasteAt(e, t, n, r) {
		if (this.widgetVersions.outdated([t]).length > 0 || Uu(e, t, n)) {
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
			o = s && r(s) ? Ku(a, e, t, this.primitives) : Gu(a, e, t, n, this.primitives, i);
		}), a.dashboard = this.current, a.round = this.layoutRound, o.length > 0 && this.setSelection(o), o;
	}
	isRefused(e, t, n = !1) {
		return !this.current || this.refuse(Gl(this.current, e, t, this.primitives), n);
	}
	refuse(e, t = !1) {
		return this.refusal = e ? Yl(e, t) : "", e !== void 0;
	}
	async placesOf(e, t, n) {
		try {
			return await tu(t, n, () => this.pictureOf(e, t), (n) => Gg(e, t, n));
		} catch {
			return;
		}
	}
	async pasteLater(e, t, n, r) {
		let { openingRound: i, widgetVersions: a } = this, { restoreRound: o } = this, s = this.askAboutPaste(e), c = Uu(e, t, n), l = a.outdated([t]);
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
		if (!Uu(r, e, t)) return {
			data: e,
			changed: /* @__PURE__ */ new Set()
		};
		let { source: i } = e, a = e.items.map(({ id: e }) => e), [o, s] = await Promise.all([i && this.placesOf(n, i, a), t.parentId ? this.placesOf(n, r, []) : void 0]);
		if (!(i && !o || t.parentId && !s)) return {
			data: o ? Ru(e, o) : e,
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
			n = qu(t, e, this.primitives);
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
			movable: (e) => md(e, this.primitives).position.length === 0
		};
	}
	applyArrangement(e) {
		e.length !== 0 && this.mutate((t) => xp(t, e));
	}
	align(e, t) {
		this.current && this.applyArrangement(vp(this.current, e, t, this.arrangeOptions));
	}
	distribute(e, t) {
		this.current && this.applyArrangement(bp(this.current, e, t, this.arrangeOptions));
	}
	onAlignTargetChange(e) {
		this.alignTo = e.detail.target;
	}
	mutateInBurst(e, t, n = !1) {
		let { burst: r, current: i } = this, a = r?.name === e && r.left === i && (n || Date.now() - r.at <= FD);
		this.mutate(t, !0, !a);
		let { current: o } = this;
		o && o !== i && (this.burst = {
			name: e,
			at: Date.now(),
			left: o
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
		let { dx: i, dy: a } = RD(t, n ? r.display.snapSize : 1);
		this.mutateInBurst(`nudge ${e}`, (t) => {
			Ju(t, e, i, a, pn(t), (e) => md(e, this.primitives).position.length === 0);
		});
	}
	zoom(e) {
		if (e === "reset") {
			this.canvas?.resetView();
			return;
		}
		this.viewport = Sd(this.viewport, e === "in" ? 1 : -1);
	}
	closeMenu() {
		this.menu = void 0;
	}
	menuLayout(e) {
		return e === "empty" ? Qp : e === "tree" ? Zp : Xp;
	}
	onContextMenu(e) {
		let { source: t, itemId: n, clientX: r, clientY: i, point: a } = e.detail, o = this.current;
		if (!o) return;
		n && !this.selection.includes(n) && this.selectItem(n), !n && t === "empty" && this.clearSelection();
		let s = n ? c(o.items, n) : void 0, l = s ? this.targetsForMenu(s) : [], u = this.commandContext(s, l), d = $p(this.menuLayout(t), u, Nh());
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
		let r = this.getBoundingClientRect(), i = n.length * kD + n.filter((e) => e.separatorBefore).length * AD + 16, a = e - r.left, o = t - r.top;
		return {
			x: a + OD + jD > r.width ? Math.max(jD, a - OD) : a,
			y: o + i + jD > r.height ? Math.max(jD, r.height - i - jD) : o
		};
	}
	onMenuSelect(e) {
		let t = this.menu;
		if (this.closeMenu(), !t || !this.current) return;
		let n = t.itemId ? c(this.current.items, t.itemId) : void 0;
		if (!Hp(e.detail.id)) return;
		let r = Up(e.detail.id), i = this.commandContext(n, n ? this.targetsForMenu(n) : []);
		r.isEnabled(i) && (this.menu = t, r.run(i, this.commandActions), this.menu = void 0);
	}
	renderMenu() {
		let e = this.menu;
		return e ? N`
      <div
        class="menu-scrim"
        @pointerdown=${this.closeMenu}
        @contextmenu=${this.dismissMenu}
      ></div>
      <div
        class="menu-layer"
        style=${B({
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
    ` : P;
	}
	dismissMenu(e) {
		e.preventDefault(), this.closeMenu();
	}
	renderShortcutsDialog() {
		return this.shortcutsOpen ? N`
      <ods-shortcuts-dialog
        .basic=${this.isBasic}
        @shortcuts-close=${() => {
			this.shortcutsOpen = !1;
		}}
      ></ods-shortcuts-dialog>
    ` : P;
	}
	schedulePreview() {
		this.previewTimer && window.clearTimeout(this.previewTimer), this.previewTimer = window.setTimeout(() => void this.composePreview(), BD);
	}
	refreshOnStateChange(e) {
		let t = this.preview?.dependencies;
		!t || !Rd(t, e?.states, this.hass?.states) || (this.stateTimer && window.clearTimeout(this.stateTimer), this.stateTimer = window.setTimeout(() => void this.composePreview(), 500));
	}
	scheduleClockRefresh() {
		this.clockTimer && window.clearTimeout(this.clockTimer), this.preview?.dependencies.usesTime && (this.clockTimer = window.setTimeout(() => void this.composePreview(), Fd));
	}
	async composePreview() {
		if (!this.hass || !this.current) return;
		this.error = "", this.hasPreviewFailed = !1;
		let e = ++this.previewRequest, t = structuredClone(this.current);
		try {
			let n = await Qg(this.hass, t);
			e === this.previewRequest && (this.keepClosedWarnings(t.id, n.warnings), this.preview = {
				...n,
				composedFrom: t
			}, this.scheduleClockRefresh());
		} catch (t) {
			this.error = V(t, A.app.previewFailed), e === this.previewRequest && (this.hasPreviewFailed = !0);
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
		return !n || [t, ...ED(e, t)].includes(n) || ED(e, n).includes(t);
	}
	showNewCanvas() {
		this.preview = void 0, this.composePreview();
	}
	fitNewCanvas() {
		let { canvas: e, current: t, viewedDisplay: n } = this;
		!e || !t || n && gm(n, t.display) || (this.viewedDisplay = t.display, e.resetView(), requestAnimationFrame(() => this.canvas?.fitView()));
	}
	get appliedYaml() {
		let { current: e } = this;
		return e ? (this.yamlCache?.dashboard !== e && (this.yamlCache = {
			dashboard: e,
			text: yS(e)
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
			let a = await Fg(bS(i.text)), { design: s, report: c } = await s_(n, a, t, r.mode), l = t ? [] : await this.addressesToReview(n, r, c.webAddresses);
			if (!o()) return;
			l.length > 0 ? this.importing = {
				into: "yaml",
				report: TS(l),
				next: e
			} : (this.closeYaml(), xS(a, r, i.name) || this.takeYaml(s, i), e());
		} catch (e) {
			o() && (this.yamlProblem = DS(e));
		} finally {
			o() && (this.applyingYaml = !1);
		}
	}
	async addressesToReview(e, t, n) {
		if (n.length === 0) return [];
		try {
			let { report: r } = await s_(e, vS(t));
			return wS(n, r.webAddresses);
		} catch {
			return n;
		}
	}
	takeYaml(e, t) {
		let n = this.current?.display;
		this.changeDocument((n) => CS(n, e, t.name)), n?.deviceId && !this.current?.display.deviceId && this.showNotice(A.yaml.displayUnlinked);
	}
	renderLeaveYamlDialog() {
		if (!this.leavingYaml) return P;
		let e = A.yaml;
		return N`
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
		return N`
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
			if (i === "container") return Dc(r, t, n);
			if (i === "widget") {
				let e = this.widgets.find((e) => e.id === a);
				return e ? bl(e, t, n, r) : void 0;
			}
			return xl(this.primitives, a, t, n, r);
		}
	}
	createFromCatalog(e, t, n, r) {
		let [i, a] = e.split(":");
		if (a === ID && this.selectExistingGrid(r)) return;
		let o = this.newItem(e, t, n, r);
		return !o && i === "primitive" && a && (this.error = A.app.unsupportedPrimitive(a)), o;
	}
	selectExistingGrid(e) {
		let t = l(e.items).find((e) => e.kind === "primitive" && e.primitive.type === ID);
		return t ? (this.selectItem(t.id), !0) : !1;
	}
	addAt(e, t, n, r) {
		let i = this.current;
		if (!i) return;
		let a = this.createFromCatalog(e, t, n, i);
		if (!a) return;
		let { itemBounds: o = {} } = this.preview ?? {}, s = Bv(i.items, o);
		this.mutate((e) => Pc(e, a, r, s)), this.selectItem(a.id), this.announcePlace(a.id), this.composePreview();
	}
	addFromCatalog(e) {
		if (!this.current) return;
		if (this.isBasic) {
			this.addToRegion(e, this.selectedRegionId);
			return;
		}
		let { x: t, y: n } = Sl(this.current, this.snapEnabled), { parentId: i, afterId: a } = Bu(this.current, this.selection), o = c(this.current.items, i ?? ""), s = e === `primitive:${ID}`;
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
		let r = Zl(e, this.widgets);
		this.mutate((e) => {
			let i = n && x(e.items, n.id, n.edge)?.index;
			Xl(e, [r], t, i, this.primitives);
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
		let n = pn(e);
		return {
			x: S(mn(t.x, e, this.snapEnabled), n.x, n.x + n.width - 1),
			y: S(mn(t.y, e, this.snapEnabled), n.y, n.y + n.height - 1)
		};
	}
	catalogPlace(e, t) {
		let { current: n, canvas: r } = this, i = n && this.newItem(e, t.x, t.y, n);
		if (!i || !r) return;
		let a = r.dropPlaceAt(i, t);
		return e === `primitive:${ID}` && a.kind !== "absolute" ? { kind: "absolute" } : a;
	}
	get isBasic() {
		return this.current?.mode === "basic";
	}
	regionAtPoint(e) {
		return this.layoutFrames ? lv(this.layoutFrames, e) ?? "" : "";
	}
	async refreshLayoutFrames() {
		let e = this.current, t = e?.layout;
		if (!this.hass || !e || !t) {
			this.layoutFrames = void 0, this.layoutKey = "";
			return;
		}
		let { width: n, height: r, padding: i } = e.display;
		this.layoutDraft && !VD(this.layoutDraft, e) && (this.layoutDraft = void 0);
		let a = this.layoutDraft?.layout;
		if (a && this.asksForDraft) return;
		let o = a ?? t, s = JSON.stringify([
			n,
			r,
			i,
			o
		]);
		if (s === this.layoutKey || e === this.layoutFailedFor) return;
		this.asksForDraft = a !== void 0, this.layoutKey = s, this.layoutFailedFor = void 0;
		let c = this.layoutRequest += 1, l = [
			n,
			r,
			i
		].join();
		l !== this.layoutArea && (this.layoutFrames = void 0), this.layoutArea = l;
		try {
			let t = await Rg(this.hass, e.display, o);
			c === this.layoutRequest && (this.layoutFrames = {
				...t,
				layout: o
			});
		} catch (e) {
			if (c !== this.layoutRequest || (this.layoutKey = "", this.layoutDraft)) return;
			this.layoutFrames = void 0, this.layoutFailedFor = this.current, this.error = V(e, A.app.previewFailed);
		} finally {
			a && (this.asksForDraft = !1, this.layoutDraft?.layout !== a && this.refreshLayoutFrames());
		}
	}
	onDividerDrag(e) {
		let { layout: t } = e.detail, { layoutDraft: n, current: r } = this;
		if (t && r) {
			let e = n ? n.placed : this.layoutFrames;
			n || this.endDraftWithPress(), this.layoutDraft = {
				layout: t,
				of: r,
				placed: e
			};
			return;
		}
		this.dropLayoutDraft();
	}
	dropLayoutDraft() {
		this.layoutDraft &&= (this.layoutFrames = this.layoutDraft.placed, void 0);
	}
	endDraftWithPress() {
		let e = new AbortController(), t = () => {
			e.abort(), this.dropLayoutDraft();
		};
		for (let n of ["pointerup", "pointercancel"]) window.addEventListener(n, t, { signal: e.signal });
	}
	onDividerMove(e) {
		let { layout: t, press: n } = e.detail;
		this.layoutDraft = void 0;
		let r = (e) => {
			e.layout = t;
		};
		n ? this.mutateInBurst(`divider ${n.divider}`, r, n.isHeld) : this.mutate(r);
	}
	addToRegion(e, t) {
		let n = this.current, r = n?.layout, [i, a] = e.split(":"), o = this.widgets.find((e) => e.id === a);
		if (!n || !r || i !== "widget" || !o) return;
		let s = mv(n, r, t);
		if (!s) {
			this.showNotice(A.basic.noEmptyRegion);
			return;
		}
		let c = this.layoutFrames?.regions.find(({ id: e }) => e === s);
		this.mutate((e) => hv(e, o, s, c)), this.selectRegion(s), this.composePreview();
	}
	selectRegion(e) {
		let t = this.current && fv(this.current, e);
		this.setSelection(t ? [t.id] : []), this.selectedRegionId = e, this.moveMessage = "";
	}
	onRegionMove(e) {
		this.moveToRegion(e.detail.itemId, e.detail.regionId);
	}
	moveToNeighbour(e, t, n) {
		let r = (this.current && dv(this.current).find(({ id: t }) => t === e))?.region, i = r && L_(t, r, n);
		i && this.moveToRegion(e, i);
	}
	moveToRegion(e, t) {
		let n = this.current;
		n?.layout && (this.mutate((n) => gv(n, e, t)), this.current !== n && (this.selectRegion(t), this.moveMessage = this.describeMove(n, e, t), this.composePreview()));
	}
	describeMove(e, t, n) {
		let r = dv(e).find(({ id: e }) => e === t);
		if (!e.layout || !r) return "";
		let i = LD(e.layout, n), a = fv(e, n);
		if (!a) return A.basic.movedTo(r.name, i);
		let o = LD(e.layout, r.region);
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
	applyLayoutChange({ change: e, select: t }) {
		let n = this.current?.layout;
		this.mutate(e);
		let r = this.current?.layout;
		!this.current || !r || !n || (t ? this.selectRegion(t(n, r) ?? "") : this.keepExistingSelection(this.current), this.composePreview());
	}
	confirmLayoutChange() {
		let e = this.pendingLayout;
		this.pendingLayout = void 0, e && this.applyLayoutChange(e);
	}
	cancelLayoutChange() {
		this.pendingLayout = void 0;
	}
	keepSelectedRegion(e) {
		let t = dv(e).find((e) => e.id === this.selectedItemId)?.region ?? this.selectedRegionId, { layout: n } = e, r = n && x_(n).includes(t);
		this.selectRegion(r ? t : "");
	}
	onRegionsMerge(e) {
		let { rectangle: t } = e.detail;
		this.changeLayout({
			change: (e) => yv(e, t),
			select: (e, n) => q_(n, t)?.id
		});
	}
	onRegionBreakUp(e) {
		let { regionId: t } = e.detail;
		this.changeLayout({
			change: (e) => bv(e, t),
			select: (e, n) => P_(e, n, t)
		});
	}
	get splitting() {
		let { current: e, layoutFrames: t, layoutLimits: n, selectedRegionId: r } = this, { layout: i, display: a } = e ?? {};
		if (!i || !a || !t || !n || this.basicStep !== "layout" || !r) return;
		let { maxSplits: o } = n, s = (e) => kx(t, a, o, r, e);
		return {
			letter: LD(i, r),
			refusals: {
				columns: s("columns"),
				rows: s("rows")
			}
		};
	}
	splitSelectedRegion(e) {
		let { current: t, layoutFrames: n, selectedRegionId: r } = this;
		JSON.stringify(n?.layout) === JSON.stringify(t?.layout) && this.changeLayout({ change: (t) => (xv(t, r, e), []) });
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
		let t = Kl(this.current, e, this.primitives);
		if (this.refuse(t)) return;
		let n;
		this.mutate((t) => {
			n = jc(t, e, this.measured);
		}), n && this.selectItem(n);
	}
	ungroup(e) {
		let t = [];
		this.mutate((n) => {
			t = Mc(n, e);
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
			for (let n of e) fl(t, n);
		}), this.setSelection(this.selection.filter((t) => !e.includes(t))));
	}
	onDashboardOpen(e) {
		this.openDashboard(e.detail.dashboard);
	}
	onDashboardMenuAction(e) {
		let { dashboard: t, action: n } = e.detail;
		if (n === "duplicate") {
			this.copyDashboard(t, Vg, A.app.duplicateFailed);
			return;
		}
		if (n === "copy-as-advanced") {
			this.copyDashboard(t, Hg, A.app.copyAsAdvancedFailed);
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
		this.newDashboard = Em(this.newDashboard, e.detail.value);
	}
	onNewDashboardMode(e) {
		let t = this.layoutLimits?.defaultGap ?? 8;
		this.newDashboardLayout = this.newDashboard.layout ?? this.newDashboardLayout, this.newDashboard = uv(this.newDashboard, e.detail.mode, t, this.newDashboardLayout);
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
		this.mutate((e) => ml(e, t, n));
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
		this.current && (this.dirty = this.dirtyBeforeGesture ?? this.dirty, this.dirtyBeforeGesture = void 0, e.updatedAt !== this.current.updatedAt && (this.dirty = !0), this.current = aS(e, this.current), this.schedulePreview());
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
				this.mutate((t) => ou(t, e, r.containerId, this.primitives), !1, !1);
			}
			this.dirtyBeforeGesture = void 0, this.recordHistory(t), this.schedulePreview();
		}
	}
	isPlainDrop(e) {
		if (!this.current || e.kind !== "absolute") return !1;
		let { containerId: t } = e;
		return !t || !eu(this.current.items, [t]);
	}
	onItemDrop(e) {
		let { itemId: t, place: n, by: r } = e.detail;
		this.dropElement(t, n, r);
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
		if (!t || !this.policy.allows("structure", [e.itemId]) || this.refuse(cu(t, e, this.primitives))) return;
		this.layoutRound += 1;
		let n = A.structure;
		this.askAboutSettings({
			heading: n.moveTitle(c(t.items, e.itemId)?.name ?? ""),
			body: n.moveBody,
			confirmLabel: n.move,
			discarded: uu(t.items, e),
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
			if (du(n.items, e)) {
				this.moveToPlace(t, n, e);
				return;
			}
			this.mutate((t) => hu(t, e, this.primitives)), this.announcePlace(e.itemId);
		}
	}
	async moveToPlace(e, t, n) {
		let { itemId: r } = n, i = this.layoutRound, a = await this.placesOf(e, t, [r]);
		if (!this.isStillAsked(t, i)) return;
		if (!a) {
			this.refusal = A.structure.moveFailed;
			return;
		}
		let o = (e) => hu(e, n, this.primitives, a), s = c(t.items, r), l = a.freed.some(({ changed: e }) => e.includes(r));
		s && l ? this.setContainerLayout(o, {
			names: [s.name],
			isCurrent: (e) => c(e, r) !== void 0 && !$l(e, r)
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
		let n = t.kind === "primitive" ? rs(t, this.primitives, "appearance") : [];
		return e.every((e) => e === "visible" || this.policy.allows(Ne(e), this.selection) || n.some((t) => t.key === e));
	}
	onItemNumberChange(e) {
		let { key: t, value: n } = e.detail;
		this.policy.allows(Ne(t), this.selection) && this.mutate((e) => sl(e, this.selectedItemId, t, n, this.primitives));
	}
	onLayoutRuleChange(e) {
		let { key: t, value: n } = e.detail;
		this.policy.allows(Pe(t), this.selection) && this.mutate((e) => wl(e, this.selectedItemId, t, n));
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
		t === "absolute" ? this.freeContainer(n, i, e) : a && r(a) ? this.setContainerLayout((n) => El(n, e, t, this.primitives)) : this.arrangeContainer(n, i, e, t);
	}
	setContainerLayout(e, t) {
		this.mutate(e), this.layoutNote = t;
	}
	dropLayoutChange() {
		this.layoutRound += 1, this.layoutNote = void 0;
	}
	isStillAsked(e, t) {
		let n = this.widgetVersions.convert(e);
		return t === this.layoutRound && this.isBeingEdited(e.id) && !this.yamlDraft && this.current !== void 0 && Vm(n, this.current);
	}
	async arrangeContainer(e, t, n, r) {
		this.error = "";
		let i = this.layoutRound, a = await this.pictureOf(e, t);
		if (this.isStillAsked(t, i)) {
			if (!a) {
				this.error = A.layoutRules.changeFailed;
				return;
			}
			this.setContainerLayout((e) => El(e, n, r, this.primitives, a.itemBounds));
		}
	}
	async freeContainer(e, t, n) {
		this.error = "";
		let i = this.layoutRound;
		try {
			let a = await Gg(e, t, n);
			if (!this.isStillAsked(t, i)) return;
			let o = l(t.items).filter(({ id: e }) => a.changed.includes(e)).map(({ name: e }) => e);
			this.setContainerLayout((e) => Dl(e, a.container), o.length > 0 ? {
				names: o,
				isCurrent: (e) => {
					let t = c(e, n);
					return t !== void 0 && !r(t);
				}
			} : void 0);
		} catch (e) {
			if (!this.isStillAsked(t, i)) return;
			this.error = V(e, A.layoutRules.changeFailed);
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
		this.mutate((e) => kl(e, this.selectedItemId, t, n));
	}
	onDisplayNumberChange(e) {
		let { key: t, value: n } = e.detail;
		this.mutate((e) => ll(e, t, n));
	}
	onDisplayBackgroundChange(e) {
		this.mutate((t) => ul(t, e.detail.color));
	}
	onWidgetOptionsChange(e) {
		let t = this.selectedItem;
		if (t?.kind !== "widget") return;
		let n = this.widgetVersions.definitionOf(t.widget);
		if (!n) return;
		let r = Xc(e.detail.value, n);
		this.mutate((e) => hl(e, t.id, r));
	}
	onWidgetPicksChange(e) {
		let { sourceKey: t, picks: n } = e.detail;
		this.mutate((e) => gl(e, this.selectedItemId, t, n));
	}
	async reloadWidgets() {
		if (this.hass) try {
			let e = await zg(this.hass);
			this.useWidgets(e.widgets), this.widgetErrors = e.widgetErrors, this.dashboards = e.dashboards, this.brokenDashboards = e.brokenDashboards, this.pictures.askAgain(), this.layoutRound += 1, this.previewBeforeReload = this.preview, this.showNotice(A.library.widgetsReloaded(e.widgets.length, e.widgetErrors.length)), this.composePreview();
		} catch (e) {
			this.error = V(e, A.library.reloadFailed);
		}
	}
	useWidgets(e) {
		this.widgetVersions.useCatalog(e), this.widgets = e;
	}
	async askToConvert(e) {
		let { hass: t, widgetVersions: n } = this;
		if (!t) return !1;
		let r = await n.ask(e, (e) => Bg(t, e));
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
		let t = Fu(e.detail.value);
		this.mutate((e) => Rc(e, this.selectedItemId, t));
	}
	onAlignInParent(e) {
		if (!this.policy.allows("align", this.selection)) return;
		let t = this.selectedItemId, n = this.preview?.itemBounds[t];
		this.mutate((r) => Fx(r, t, e.detail.place, n));
	}
	onPrimitiveFieldChange(e) {
		if (!this.canEditFields([e.detail.key])) return;
		let { key: t, value: n } = e.detail, r = this.selectedItemId, i = this.preview?.itemBounds[r];
		this.mutate((e) => _l(e, r, t, n, i));
	}
	onPrimitiveFieldsReset(e) {
		if (!this.canEditFields(Object.keys(e.detail.values))) return;
		let { values: t } = e.detail;
		this.mutate((e) => vl(e, this.selectedItemId, t));
	}
	onPrimitiveChange(e) {
		if (!this.canEditFields(Object.keys(e.detail.value))) return;
		let { value: t } = e.detail;
		this.mutate((e) => yl(e, this.selectedItemId, t, this.primitives));
	}
	renderDeleteDialog() {
		let e = this.pendingDeleteIds.flatMap((e) => c(this.current?.items ?? [], e) ?? []), [n] = e;
		if (!n) return P;
		let r = e.some((e) => t(e) && e.children.length > 0), i = e.length === 1 ? A.app.deleteElementTitle(n.name) : A.app.deleteElementsTitle(e.length);
		return N`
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
		if (!r || !t(r)) return P;
		let i = A.layoutRules, { discarded: a } = Rs(r, e.choice);
		return N`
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
		return e ? N`
      <ods-confirm-dialog
        eyebrow=${A.inspector.layout}
        heading=${e.heading}
        body=${e.body}
        .names=${this.discardedNames(e.discarded)}
        confirmLabel=${e.confirmLabel}
        @confirm-accept=${this.acceptLostSettings}
        @confirm-cancel=${this.cancelLostSettings}
      ></ods-confirm-dialog>
    ` : P;
	}
	nameWithRegion(e, t) {
		let n = LD(t, e.region);
		return `${e.name} (${A.basic.region(n)})`;
	}
	renderLayoutDialog() {
		let e = this.current?.layout;
		if (!this.pendingLayout || !e) return P;
		let { leftOut: t } = this.pendingLayout, n = A.basic;
		return N`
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
		if (!e) return P;
		let n = e.into === "starter";
		if (n || e.into === "new") return N`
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
		if (!t) return P;
		if (e.into === "yaml") return N`
        <ods-import-dialog
          .hass=${this.hass}
          .report=${e.report}
          .reviewsYaml=${!0}
          @import-confirm=${this.onImportConfirm}
          @import-cancel=${this.cancelImport}
        ></ods-import-dialog>
      `;
		let { colorsToMap: r, sourcePalette: i, adjusted: a, report: o, entities: s } = e.plan, c = t.mode === "basic" || t.items.length > 0;
		return N`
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
		return this.conflict ? N`
      <ods-conflict-dialog
        .conflict=${this.conflict}
        .language=${this.language}
        .error=${this.conflictError}
        .busy=${this.saving}
        @conflict-choose=${this.onConflictChoose}
        @conflict-cancel=${this.closeConflict}
      ></ods-conflict-dialog>
    ` : P;
	}
	renderVersionsDialog() {
		let e = this.versionsDashboard;
		return e ? N`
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
    ` : P;
	}
	renderNewDashboardDialog() {
		return this.newDashboardOpen ? N`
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
        ${this.importing ? P : this.renderError()}
      </ods-new-dashboard-dialog>
    ` : P;
	}
	renderGuide() {
		let e = this.guide.shown;
		return e ? N`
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
    ` : P;
	}
	renderGallery() {
		return N`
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
		return N`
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
		return B({
			"--toolbox-width": this.leftCollapsed ? "48px" : "255px",
			"--inspector-width": this.rightCollapsed ? "48px" : `${this.inspectorWidth}px`
		});
	}
	renderLibrary(e) {
		return N`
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
		return N`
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
        .layoutLimits=${this.layoutLimits}
        .basicStep=${this.basicStep}
        .selectedRegionId=${this.selectedRegionId}
        .moveMessage=${this.moveMessage}
        @viewport-change=${this.onViewportChange}
        @items-transform=${this.onItemsTransform}
        @item-transform-end=${this.onItemTransformEnd}
        @item-drop=${this.onItemDrop}
        @gesture-cancel=${this.onGestureCancel}
        @primitive-field-change=${this.onPrimitiveFieldChange}
        @snap-toggle=${this.toggleSnap}
        @align-target-change=${this.onAlignTargetChange}
        @region-select=${this.onRegionSelect}
        @region-move=${this.onRegionMove}
        @regions-merge=${this.onRegionsMerge}
        @region-break-up=${this.onRegionBreakUp}
        @divider-drag=${this.onDividerDrag}
        @divider-move=${this.onDividerMove}
      ></ods-canvas>
    `;
	}
	renderInspector(e) {
		return N`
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
		return N`
      ${this.renderDeleteDialog()} ${this.renderLayoutDialog()}
      ${this.renderLayoutChoiceDialog()} ${this.renderSettingsQuestion()}
      ${this.renderMenu()}
    `;
	}
	renderDesign(e) {
		return N`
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
		return N`
      <div class="basic-left">
        <ods-basic-steps
          .step=${this.basicStep}
          @basic-step-change=${this.onBasicStepChange}
        ></ods-basic-steps>
        ${this.basicStep === "layout" ? N`
                <ods-layout-panel
                  .layout=${e.layout}
                  .limits=${this.layoutLimits}
                  .display=${e.display}
                  .splitting=${this.splitting}
                  .showsRegions=${this.layoutFrames !== void 0}
                  @ready-made-pick=${this.onReadyMadePick}
                  @grid-change=${this.onGridChange}
                  @display-number-change=${this.onDisplayNumberChange}
                ></ods-layout-panel>
              ` : this.renderLibrary(!0)}
      </div>
    `;
	}
	renderBasicDesign(e) {
		return N`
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
		return this.error ? N`
      <ha-alert alert-type="error">${this.error}</ha-alert>
    ` : P;
	}
	closeRefusal() {
		this.refusal = "", this.focusPage();
	}
	renderRefusal() {
		return this.refusal ? N`
      <ha-alert
        alert-type="warning"
        class="hint"
        dismissable
        @alert-dismissed-clicked=${this.closeRefusal}
      >
        ${this.refusal}
      </ha-alert>
    ` : P;
	}
	renderNotice() {
		return this.notice ? N`
      <ha-alert alert-type="success" class="notice">${this.notice}</ha-alert>
    ` : P;
	}
	closeGuideNews(e) {
		this.guideNews = this.guideNews.filter((t) => t !== e), this.focusPage();
	}
	renderGuideNews() {
		return this.guideNews.map((e) => N`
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
		return N`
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
		return e?.isCurrent(t?.items ?? []) ? N`
      <ha-alert alert-type="info" class="hint layout-note">
        <div class="hint-text" role="group" tabindex="0">
          ${A.layoutRules.looksDifferent(e.names.join(", "))}
        </div>
        <ha-button slot="action" @click=${this.closeLayoutNote}>
          ${A.common.close}
        </ha-button>
      </ha-alert>
    ` : P;
	}
	noteLostVersion({ id: e, name: t }) {
		this.versionsLostOf = new Map(this.versionsLostOf).set(e, t);
	}
	closeVersionLost() {
		this.versionsLostOf = /* @__PURE__ */ new Map(), this.focusPage();
	}
	async focusPage() {
		await this.updateComplete, this.gallery?.focus(), this.editor && Lh(this.editor);
	}
	renderVersionLost() {
		return this.versionsLostOf.size === 0 ? P : N`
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
		let r = n ? t.map(Nx) : [];
		this.closedWarnings = this.closedWarnings.filter((e) => r.includes(e));
	}
	closeWarnings() {
		this.closedWarnings = (this.preview?.warnings ?? []).map(Nx), this.focusPage();
	}
	renderNarrowWarning() {
		if (this.view !== "design") return P;
		let e = (this.preview?.warnings ?? []).filter((e) => !this.closedWarnings.includes(Nx(e))), [t] = e;
		return t ? N`
      <div class="hint narrow-warning">
        <ha-alert
          alert-type="warning"
          dismissable
          @alert-dismissed-clicked=${this.closeWarnings}
        >
          <div class="hint-text" role="group" tabindex="0">
            ${e.length === 1 ? Mx(t) : A.warnings.several(e.length)}
          </div>
        </ha-alert>
      </div>
    ` : P;
	}
	renderHints() {
		return N`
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
		return this.view === "yaml" ? this.renderYaml() : this.view === "code" ? N`
        <ods-code-view
          .preview=${this.preview}
          .automatic=${l(e.items).some(r)}
        ></ods-code-view>
      ` : this.renderEditorBody(e);
	}
	renderEditor(e) {
		return N`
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
		return N`
      ${this.renderView()} ${this.renderConflictDialog()}
    `;
	}
	renderView() {
		if (this.loading) return N`
        <div class="dashboard-empty">
          <p>${A.app.loading}</p>
        </div>
      `;
		if (this.view === "settings") return this.renderSettings();
		let e = this.current;
		return this.view === "dashboards" || !e ? this.renderGallery() : this.renderEditor(e);
	}
};
K([L({ attribute: !1 })], $.prototype, "hass", void 0), K([R()], $.prototype, "dashboards", void 0), K([R()], $.prototype, "brokenDashboards", void 0), K([R()], $.prototype, "view", void 0), K([R()], $.prototype, "closedWarnings", void 0), K([R()], $.prototype, "widgets", void 0), K([R()], $.prototype, "widgetErrors", void 0), K([R()], $.prototype, "notice", void 0), K([R()], $.prototype, "sending", void 0), K([R()], $.prototype, "importing", void 0), K([R()], $.prototype, "yamlDraft", void 0), K([R()], $.prototype, "yamlProblem", void 0), K([R()], $.prototype, "applyingYaml", void 0), K([R()], $.prototype, "leavingYaml", void 0), K([R()], $.prototype, "primitives", void 0), K([R()], $.prototype, "current", void 0), K([R()], $.prototype, "selection", void 0), K([R()], $.prototype, "enteredGroupId", void 0), K([R()], $.prototype, "menu", void 0), K([R()], $.prototype, "shortcutsOpen", void 0), K([R()], $.prototype, "renameRequestId", void 0), K([R()], $.prototype, "preview", void 0), K([R()], $.prototype, "loading", void 0), K([R()], $.prototype, "saving", void 0), K([R()], $.prototype, "dirty", void 0), K([R()], $.prototype, "conflict", void 0), K([R()], $.prototype, "conflictError", void 0), K([R()], $.prototype, "error", void 0), K([R()], $.prototype, "galleryFailure", void 0), K([R()], $.prototype, "draggingCatalog", void 0), K([R()], $.prototype, "undoCount", void 0), K([R()], $.prototype, "redoCount", void 0), K([R()], $.prototype, "pendingDeleteIds", void 0), K([R()], $.prototype, "pendingLayout", void 0), K([R()], $.prototype, "pendingLayoutChoice", void 0), K([R()], $.prototype, "pendingSettings", void 0), K([R()], $.prototype, "refusal", void 0), K([R()], $.prototype, "layoutNote", void 0), K([R()], $.prototype, "leftCollapsed", void 0), K([R()], $.prototype, "rightCollapsed", void 0), K([R()], $.prototype, "inspectorWidth", void 0), K([R()], $.prototype, "snapEnabled", void 0), K([R()], $.prototype, "alignTo", void 0), K([R()], $.prototype, "viewport", void 0), K([R()], $.prototype, "newDashboardOpen", void 0), K([R()], $.prototype, "newDashboard", void 0), K([R()], $.prototype, "newStarter", void 0), K([R()], $.prototype, "settingsDialog", void 0), K([R()], $.prototype, "displayDevices", void 0), K([R()], $.prototype, "unavailableDisplays", void 0), K([R()], $.prototype, "uploadSettings", void 0), K([R()], $.prototype, "guideNews", void 0), K([R()], $.prototype, "dashboardDialog", void 0), K([R()], $.prototype, "dashboardDraft", void 0), K([R()], $.prototype, "deleting", void 0), K([R()], $.prototype, "versionsOf", void 0), K([R()], $.prototype, "versionsNotice", void 0), K([R()], $.prototype, "versionsLostOf", void 0), K([R()], $.prototype, "versionsError", void 0), K([R()], $.prototype, "dashboardLanguages", void 0), K([R()], $.prototype, "layoutLimits", void 0), K([R()], $.prototype, "layoutFrames", void 0), K([R()], $.prototype, "layoutDraft", void 0), K([R()], $.prototype, "basicStep", void 0), K([R()], $.prototype, "selectedRegionId", void 0), K([R()], $.prototype, "moveMessage", void 0), K([z("ods-canvas")], $.prototype, "canvas", void 0), K([z("ods-gallery")], $.prototype, "gallery", void 0), K([z("ods-header")], $.prototype, "header", void 0), K([z(".shell")], $.prototype, "editor", void 0), K([z("ods-inspector")], $.prototype, "inspector", void 0), $ = K([I("ods-app")], $);
//#endregion
export { $ as OdsApp };
